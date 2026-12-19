import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMotionJson,
  evaluateMotionAtTime,
  parseMotionSegments,
} from './motionEvaluator';
import { CubismPhysicsSolver, normalizePhysicsValue } from './physicsSolver';
import {
  applyExpressionBlend,
  buildParameterDescriptors,
  evaluateShowcaseSequence,
  EXTENDED_MOTION_CLIPS,
  HIYORI_EXPRESSION_PRESETS,
  inferParameterCategory,
  MAO_EXTENDED_EXPRESSION_PRESETS,
} from './parameterUtils';
import type { CubismMotion3Json, CubismPhysics3Json } from './types';
import {
  analyzeSpectrumForLipSync,
  detectSpeechMood,
  evaluateVtuberSpeechPose,
  precomputeAudioLipTrack,
  sampleLipTrackAtTime,
  splitTextIntoTtsChunks,
  synthesizeFallbackSpeechEnvelope,
  VTUBER_VOICE_PRESETS,
  VtuberMotionSpring,
} from './vtuberSpeechEngine';

test('motionEvaluator parses and evaluates linear, bezier, and stepped segments accurately', () => {
  const sampleMotion: CubismMotion3Json = {
    Version: 3,
    Meta: { Duration: 3, Fps: 30, Loop: false, CurveCount: 2 },
    Curves: [
      {
        Target: 'Parameter',
        Id: 'ParamAngleX',
        // Linear 0->10 over [0,1], Stepped 10 over [1,2], Bezier 10->20 over [2,3]
        Segments: [0, 0, 0, 1, 10, 2, 2, 10, 1, 2.33, 10, 2.66, 20, 3, 20],
      },
      {
        Target: 'PartOpacity',
        Id: 'PartArmA',
        Segments: [0, 1, 0, 3, 0],
      },
    ],
  };

  const parsed = parseMotionJson(sampleMotion);
  assert.equal(parsed.curves.length, 2);
  assert.equal(parseMotionSegments(sampleMotion.Curves[0].Segments).length, 3);

  const midLinear = evaluateMotionAtTime(parsed, 0.5);
  assert.ok(Math.abs(midLinear.parameters.ParamAngleX - 5) < 1e-4);
  assert.equal(midLinear.finished, false);

  const midStepped = evaluateMotionAtTime(parsed, 1.5);
  assert.equal(midStepped.parameters.ParamAngleX, 10);

  const midBezier = evaluateMotionAtTime(parsed, 2.5);
  assert.ok(Math.abs(midBezier.parameters.ParamAngleX - 15) < 1e-4);

  const endState = evaluateMotionAtTime(parsed, 3.2);
  assert.equal(endState.finished, true);
  assert.equal(endState.parameters.ParamAngleX, 20);
  assert.equal(endState.partOpacities.PartArmA, 0);
});

test('physicsSolver responds to head angle input and outputs bounded hair sway', () => {
  const physicsJson: CubismPhysics3Json = {
    Version: 3,
    Meta: {
      EffectiveForces: {
        Gravity: { X: 0, Y: -1 },
        Wind: { X: 0, Y: 0 },
      },
    },
    PhysicsSettings: [
      {
        Id: 'PhysicsHairFront',
        Input: [
          {
            Source: { Target: 'Parameter', Id: 'ParamAngleX' },
            Weight: 100,
            Type: 'Angle',
            Reflect: false,
          },
        ],
        Output: [
          {
            Destination: { Target: 'Parameter', Id: 'ParamHairFront' },
            VertexIndex: 1,
            Scale: 2.5,
            Weight: 100,
            Type: 'Angle',
            Reflect: false,
          },
        ],
        Vertices: [
          { Position: { X: 0, Y: 0 }, Mobility: 1, Delay: 1, Acceleration: 1, Radius: 0 },
          { Position: { X: 0, Y: 10 }, Mobility: 0.95, Delay: 0.8, Acceleration: 1.2, Radius: 10 },
        ],
        Normalization: {
          Position: { Minimum: -10, Default: 0, Maximum: 10 },
          Angle: { Minimum: -10, Default: 0, Maximum: 10 },
        },
      },
    ],
  };

  assert.equal(normalizePhysicsValue(30, -30, 30, 0, -10, 10, 0, false), 10);
  assert.equal(normalizePhysicsValue(30, -30, 30, 0, -10, 10, 0, true), -10);

  const solver = new CubismPhysicsSolver(physicsJson);
  const values = new Map<string, number>([
    ['ParamAngleX', 25],
    ['ParamHairFront', 0],
  ]);
  const ranges = new Map<string, { min: number; max: number; def: number }>([
    ['ParamAngleX', { min: -30, max: 30, def: 0 }],
    ['ParamHairFront', { min: -1, max: 1, def: 0 }],
  ]);

  const store = {
    get: (id: string) => values.get(id),
    getRange: (id: string) => ranges.get(id),
    set: (id: string, v: number) => {
      values.set(id, v);
    },
  };

  for (let step = 0; step < 15; step++) {
    solver.evaluate(1 / 60, store);
  }

  const hairOut = values.get('ParamHairFront')!;
  assert.ok(Math.abs(hairOut) > 0.01, `Expected hair sway response, got ${hairOut}`);
  assert.ok(hairOut >= -1 && hairOut <= 1, 'Hair physics must remain within parameter bounds');
});

test('real Hiyori and Mao physics3.json stay calm at rest and settle smoothly without high-frequency fluttering', () => {
  const modelFiles = [
    path.resolve(process.cwd(), 'public/live2d/models/Hiyori/Hiyori.physics3.json'),
    path.resolve(process.cwd(), 'public/live2d/models/Mao/Mao.physics3.json'),
  ];

  for (const filePath of modelFiles) {
    const physicsJson = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as CubismPhysics3Json;
    const solver = new CubismPhysicsSolver(physicsJson);

    const values = new Map<string, number>();
    const ranges = new Map<string, { min: number; max: number; def: number }>();

    for (const setting of physicsJson.PhysicsSettings) {
      for (const inp of setting.Input) {
        const id = inp.Source.Id;
        if (!values.has(id)) {
          const isAngle = id.includes('Angle');
          values.set(id, 0);
          ranges.set(id, isAngle ? { min: -30, max: 30, def: 0 } : { min: -1, max: 1, def: 0 });
        }
      }
      for (const out of setting.Output) {
        const id = out.Destination.Id;
        if (!values.has(id)) {
          values.set(id, 0);
          const isRotation = id.includes('Rotation') || id.includes('Angle');
          ranges.set(
            id,
            isRotation ? { min: -30, max: 30, def: 0 } : { min: -1, max: 1, def: 0 }
          );
        }
      }
    }

    const store = {
      get: (id: string) => values.get(id),
      getRange: (id: string) => ranges.get(id),
      set: (id: string, v: number) => {
        values.set(id, v);
      },
    };

    const outputIds = Array.from(
      new Set(
        physicsJson.PhysicsSettings.flatMap((s) => s.Output.map((o) => o.Destination.Id))
      )
    );

    // 1. At rest for 120 frames (2 seconds at 60fps): zero spontaneous jitter/fluttering
    let maxRestMagnitude = 0;
    for (let f = 0; f < 120; f++) {
      solver.evaluate(1 / 60, store);
      for (const outId of outputIds) {
        const v = values.get(outId) ?? 0;
        assert.ok(Number.isFinite(v), `Non-finite physics output for ${outId}`);
        maxRestMagnitude = Math.max(maxRestMagnitude, Math.abs(v));
      }
    }
    assert.ok(
      maxRestMagnitude < 1e-4,
      `Expected calm rest hair physics in ${path.basename(filePath)}, got ${maxRestMagnitude}`
    );

    // 2. Smooth head turn 0 -> 24 degrees over 0.5s, then hold steady for 7.5s
    const traceByOut = new Map<string, number[]>();
    for (const outId of outputIds) traceByOut.set(outId, []);

    for (let f = 0; f < 480; f++) {
      const t = f / 60;
      const angleX = t < 0.5 ? (t / 0.5) * 24 : 24;
      const angleZ = t < 0.5 ? (t / 0.5) * 10 : 10;
      if (values.has('ParamAngleX')) values.set('ParamAngleX', angleX);
      if (values.has('ParamAngleZ')) values.set('ParamAngleZ', angleZ);
      if (values.has('ParamBodyAngleX')) values.set('ParamBodyAngleX', angleX * 0.25);

      solver.evaluate(1 / 60, store);
      for (const outId of outputIds) {
        traceByOut.get(outId)!.push(values.get(outId) ?? 0);
      }
    }

    // Check that hair responds during movement, does not rapidly whip/oscillate frame-to-frame,
    // and settles cleanly to near-zero velocity by the end of the hold.
    let anyResponded = false;
    for (const [outId, samples] of traceByOut.entries()) {
      const range = ranges.get(outId)!;
      const span = Math.max(range.max - range.min, 1);
      const peakNorm = Math.max(...samples.map((v) => Math.abs(v))) / span;
      if (peakNorm > 0.01) anyResponded = true;

      // Count high-frequency direction reversals (> 1% of full range) across the entire window
      let rapidReversals = 0;
      for (let i = 2; i < samples.length; i++) {
        const d1 = (samples[i - 1] - samples[i - 2]) / span;
        const d2 = (samples[i] - samples[i - 1]) / span;
        if (Math.abs(d1) > 0.01 && Math.abs(d2) > 0.01 && d1 * d2 < 0) {
          rapidReversals++;
        }
      }
      assert.ok(
        rapidReversals <= 6,
        `Too many high-frequency reversals (${rapidReversals}) on ${outId} in ${path.basename(filePath)}`
      );

      // In the final second (frames 420..479), max normalized frame-to-frame delta should be < 0.2% of span
      let maxLateDeltaNorm = 0;
      for (let i = 421; i < samples.length; i++) {
        maxLateDeltaNorm = Math.max(maxLateDeltaNorm, Math.abs(samples[i] - samples[i - 1]) / span);
      }
      assert.ok(
        maxLateDeltaNorm < 0.002,
        `Expected settled physics in late hold for ${outId} in ${path.basename(filePath)}, got normalized delta ${maxLateDeltaNorm}`
      );
    }
    assert.ok(anyResponded, `Expected physics outputs to respond in ${path.basename(filePath)}`);
  }
});

test('parameterUtils handles categorization, blending, extended presets/motions, and showcase interpolation', () => {
  assert.equal(inferParameterCategory('ParamAngleX'), 'face');
  assert.equal(inferParameterCategory('ParamEyeLOpen'), 'eyes');
  assert.equal(inferParameterCategory('ParamBrowLY'), 'brows');
  assert.equal(inferParameterCategory('ParamMouthOpenY'), 'mouth');
  assert.equal(inferParameterCategory('ParamHairFront'), 'physics');
  assert.equal(inferParameterCategory('ParamBodyAngleX'), 'body');

  assert.equal(applyExpressionBlend(0.5, 0.4, 'Add', 1, 0, 1), 0.9);
  assert.equal(applyExpressionBlend(0.8, 0.5, 'Multiply', 1, 0, 1), 0.4);
  assert.equal(applyExpressionBlend(0.2, 0.9, 'Overwrite', 0.5, 0, 1), 0.55);

  const descriptors = buildParameterDescriptors(
    ['ParamAngleX', 'ParamEyeLOpen'],
    [-30, 0],
    [30, 1],
    [0, 1]
  );
  assert.equal(descriptors[0].label, '头部偏转 X');
  assert.deepEqual(descriptors[0].keyforms, [-30, 0, 30]);

  const startPose = evaluateShowcaseSequence(0);
  const curiousPose = evaluateShowcaseSequence(6.2);
  const poutPose = evaluateShowcaseSequence(9.2);
  const laughPose = evaluateShowcaseSequence(20.6);
  // Composed, natural head angles paired with ultra-fine independent L/R micro-expressions
  assert.equal(startPose.ParamAngleX, 0);
  assert.ok(startPose.ParamEyeLOpen < 0.7, 'Start pose opens with serene half-lidded gaze');
  assert.ok(Math.abs(curiousPose.ParamAngleX) <= 18 && Math.abs(curiousPose.ParamAngleZ) <= 14);
  assert.ok(
    Math.abs(curiousPose.ParamBrowLY - curiousPose.ParamBrowRY) > 0.5,
    'Curious showcase pose should sculpt clearly asymmetric L/R eyebrows'
  );
  assert.ok(
    Math.abs(curiousPose.ParamEyeLOpen - curiousPose.ParamEyeROpen) > 0.08,
    'Curious showcase pose should sculpt subtle L/R eyelid aperture asymmetry'
  );
  assert.ok(
    poutPose.ParamBrowLX < -0.5 && poutPose.ParamBrowLForm < -0.5 && poutPose.ParamMouthForm < -0.8,
    'Pout showcase pose should coordinate pinched BrowX, curved BrowForm, and tight MouthForm'
  );
  assert.ok(laughPose.ParamMouthOpenY > 0.7 && laughPose.ParamEyeLSmile === 1);
  assert.ok(
    Number.isFinite(laughPose.ParamArmLA02) && Number.isFinite(laughPose.ParamArmLA03),
    'Showcase should map articulated elbow & wrist channels for Mao'
  );

  // Verify extended expressions & 14 richly choreographed Motion3 clips (including micro-expression reels)
  assert.equal(HIYORI_EXPRESSION_PRESETS.length, 16);
  assert.equal(
    HIYORI_EXPRESSION_PRESETS.filter((p) => p.source === 'extended').length,
    10
  );
  assert.equal(MAO_EXTENDED_EXPRESSION_PRESETS.length, 8);
  assert.equal(EXTENDED_MOTION_CLIPS.length, 14);

  const microReel = EXTENDED_MOTION_CLIPS.find((c) => c.id === 'ext_micro_emotion_reel');
  const thoughtful = EXTENDED_MOTION_CLIPS.find((c) => c.id === 'ext_thoughtful_listening');
  assert.ok(microReel && microReel.data.Curves.length >= 25, 'Micro-emotion reel should animate >= 25 channels');
  assert.ok(thoughtful && thoughtful.data.Curves.length >= 25, 'Thoughtful listening should animate >= 25 channels');

  for (const clip of EXTENDED_MOTION_CLIPS) {
    assert.equal(clip.source, 'extended');
    const parsed = parseMotionJson(clip.data);
    assert.ok(parsed.curves.length >= 10, `Motion ${clip.id} should animate rich face + limb parameters`);
    const curveIds = new Set(parsed.curves.map((c) => c.id));
    assert.ok(
      curveIds.has('ParamArmLA') || curveIds.has('ParamArmRA'),
      `Motion ${clip.id} should drive real arm parameters`
    );
    const mid = evaluateMotionAtTime(parsed, clip.duration * 0.45);
    assert.ok(Object.keys(mid.parameters).length >= 10);
    for (const val of Object.values(mid.parameters)) {
      assert.ok(Number.isFinite(val), `Non-finite motion curve value in ${clip.id}`);
    }
  }
});

test('vtuberSpeechEngine chunks text, detects moods, extracts formant lip-sync, and synthesizes expressive poses', () => {
  const longText =
    '大家好呀！欢迎来到我的 Live2D 直播间，今天想和大家聊一聊角色骨骼绑定和物理效果。' +
    '你们看我的头发是不是会随着点头自然摆动呢？如果喜欢的话记得点个关注哦！'.repeat(3);
  const chunks = splitTextIntoTtsChunks(longText, 120);
  assert.ok(chunks.length >= 2);
  for (const chunk of chunks) {
    assert.ok(chunk.length > 0 && chunk.length <= 120);
  }
  assert.deepEqual(splitTextIntoTtsChunks('   '), []);

  assert.equal(detectSpeechMood('大家好呀！欢迎来到直播间！'), 'happy');
  assert.equal(detectSpeechMood('猜猜我现在是什么心情呢？'), 'curious');
  assert.equal(detectSpeechMood('哼，才不是特意为你准备的呢！'), 'tsundere');
  assert.equal(detectSpeechMood('哇哦，居然真的动起来了'), 'surprised');
  assert.equal(detectSpeechMood('下面我们来看一下参数配置。'), 'conversational');

  const silence = new Uint8Array(256);
  const silentSpec = analyzeSpectrumForLipSync(silence, 44100, 512);
  assert.equal(silentSpec.energy, 0);
  assert.equal(silentSpec.vowels.a, 0);

  const voiced = new Uint8Array(256);
  for (let i = 8; i < 24; i++) voiced[i] = 200;
  const voicedSpec = analyzeSpectrumForLipSync(voiced, 44100, 512);
  assert.ok(voicedSpec.energy > 0.4, `Expected vocal energy > 0.4, got ${voicedSpec.energy}`);
  assert.ok(voicedSpec.vowels.a > 0.2);

  // Test real PCM anime lip-sync track: /a/ (850Hz) -> silence -> /u/ (360Hz) -> silence -> /i/ (2200Hz)
  const sr = 24000;
  const totalSec = 1.5;
  const pcm = new Float32Array(sr * totalSec);
  const writeTone = (startSec: number, endSec: number, hz: number, amp: number) => {
    const s0 = Math.floor(startSec * sr);
    const s1 = Math.floor(endSec * sr);
    for (let i = s0; i < s1; i++) {
      pcm[i] = Math.sin((2 * Math.PI * hz * i) / sr) * amp;
    }
  };
  writeTone(0.05, 0.35, 850, 0.7); // /a/ mid formant
  // 0.35..0.55 = pure silence pause
  writeTone(0.55, 0.85, 360, 0.7); // /u/ low formant
  // 0.85..1.05 = pure silence pause
  writeTone(1.05, 1.35, 2200, 0.7); // /i/ high formant

  const track = precomputeAudioLipTrack(pcm, sr, 60);
  const aSample = sampleLipTrackAtTime(track, 0.2);
  const pauseSample = sampleLipTrackAtTime(track, 0.48);
  const uSample = sampleLipTrackAtTime(track, 0.7);
  const iSample = sampleLipTrackAtTime(track, 1.2);

  assert.ok(aSample.open > 0.65, `Expected wide /a/ open > 0.65, got ${aSample.open}`);
  assert.ok(aSample.vowels.a > aSample.vowels.u && aSample.vowels.a > aSample.vowels.i);
  assert.equal(pauseSample.open, 0, `Expected mouth fully closed during silence, got ${pauseSample.open}`);
  assert.ok(uSample.vowels.u > uSample.vowels.i, 'Expected /u/ vowel dominant on low formant');
  assert.ok(
    uSample.mouthFormOffset < -0.25,
    `Expected rounded puckered mouthFormOffset < -0.25 for /u/, got ${uSample.mouthFormOffset}`
  );
  assert.ok(iSample.vowels.i > iSample.vowels.u, 'Expected /i/ vowel dominant on high formant');
  assert.ok(
    iSample.mouthFormOffset > 0.2,
    `Expected wide corner mouthFormOffset > 0.2 for /i/, got ${iSample.mouthFormOffset}`
  );
  assert.ok(
    aSample.open > uSample.open + 0.15,
    'Anime /a/ should open visibly taller than rounded /u/'
  );

  // Realistic human-voice glottal tilt test: strong 300Hz F0 + weaker F1/F2 formants
  const tiltedPcm = new Float32Array(sr * 1.0);
  for (let i = Math.floor(0.1 * sr); i < Math.floor(0.45 * sr); i++) {
    tiltedPcm[i] =
      Math.sin((2 * Math.PI * 300 * i) / sr) * 0.65 +
      Math.sin((2 * Math.PI * 950 * i) / sr) * 0.35; // realistic /a/ with strong F0
  }
  for (let i = Math.floor(0.55 * sr); i < Math.floor(0.9 * sr); i++) {
    tiltedPcm[i] =
      Math.sin((2 * Math.PI * 300 * i) / sr) * 0.65 +
      Math.sin((2 * Math.PI * 2200 * i) / sr) * 0.22; // realistic /i/ with strong F0
  }
  const tiltedTrack = precomputeAudioLipTrack(tiltedPcm, sr, 60);
  const tiltedA = sampleLipTrackAtTime(tiltedTrack, 0.28);
  const tiltedI = sampleLipTrackAtTime(tiltedTrack, 0.72);
  assert.ok(
    tiltedA.vowels.a > tiltedA.vowels.u && tiltedA.open > 0.6,
    `Pre-emphasis must resolve /a/ despite strong F0 (a=${tiltedA.vowels.a}, u=${tiltedA.vowels.u}, open=${tiltedA.open})`
  );
  assert.ok(
    tiltedI.vowels.i > tiltedI.vowels.u && tiltedI.mouthFormOffset > 0.1,
    `Pre-emphasis must resolve /i/ despite strong F0 (i=${tiltedI.vowels.i}, u=${tiltedI.vowels.u}, form=${tiltedI.mouthFormOffset})`
  );

  // Fallback syllable envelope must both close cleanly on pauses and open on voiced syllables
  const fbSamples: number[] = [];
  for (let t = 0; t < 2.2; t += 0.05) {
    fbSamples.push(synthesizeFallbackSpeechEnvelope(t, '大家好，欢迎来到直播间！', 2.4).open);
  }
  assert.ok(Math.min(...fbSamples) === 0, 'Fallback envelope must close mouth completely on pauses');
  assert.ok(Math.max(...fbSamples) > 0.55, 'Fallback envelope must open clearly on vowels');
  assert.equal(synthesizeFallbackSpeechEnvelope(4.5, '大家好呀', 4.0).open, 0);

  assert.deepEqual(
    evaluateVtuberSpeechPose({
      speakingWeight: 0,
      elapsed: 1.5,
      energy: 0.8,
      mouthOpen: 0.8,
      mouthFormOffset: 0,
      emphasis: 0.5,
      vowels: voicedSpec.vowels,
      mood: 'happy',
    }),
    {}
  );

  const closedPose = evaluateVtuberSpeechPose({
    speakingWeight: 1,
    elapsed: 1.0,
    energy: 0,
    mouthOpen: 0,
    mouthFormOffset: 0,
    emphasis: 0,
    vowels: { a: 0, i: 0, u: 0, e: 0, o: 0 },
    mood: 'happy',
  });
  assert.equal(closedPose.ParamMouthOpenY, 0, 'Closed silence frame must shut ParamMouthOpenY to 0');
  assert.equal(closedPose.ParamA, 0);

  const uPose = evaluateVtuberSpeechPose({
    speakingWeight: 1,
    elapsed: 1.4,
    energy: uSample.energy,
    mouthOpen: uSample.open,
    mouthFormOffset: uSample.mouthFormOffset,
    emphasis: 0.3,
    vowels: uSample.vowels,
    mood: 'conversational',
  });
  const iPose = evaluateVtuberSpeechPose({
    speakingWeight: 1,
    elapsed: 1.4,
    energy: iSample.energy,
    mouthOpen: iSample.open,
    mouthFormOffset: iSample.mouthFormOffset,
    emphasis: 0.3,
    vowels: iSample.vowels,
    mood: 'conversational',
  });
  assert.ok(
    uPose.ParamMouthForm < iPose.ParamMouthForm - 0.35,
    `Expected /u/ mouthForm (${uPose.ParamMouthForm}) visibly rounder than /i/ (${iPose.ParamMouthForm})`
  );

  const livePose = evaluateVtuberSpeechPose({
    speakingWeight: 1,
    elapsed: 1.4,
    energy: 0.78,
    mouthOpen: aSample.open,
    mouthFormOffset: aSample.mouthFormOffset,
    emphasis: 0.6,
    vowels: aSample.vowels,
    mood: 'happy',
  });
  assert.ok(livePose.ParamMouthOpenY > 0.6);
  assert.ok(livePose.ParamA > 0.4);
  assert.ok(Math.abs(livePose.ParamAngleX) > 1);
  assert.ok(Math.abs(livePose.ParamAngleZ) > 0.5);
  assert.ok(Math.abs(livePose.ParamBodyAngleZ) > 0.2);
  assert.ok(livePose.ParamBrowLY > 0.3);
  assert.ok(livePose.ParamEyeLSmile > 0.5);
});

test('VtuberMotionSpring produces butter-smooth C2 head trajectories with generous energetic VTuber amplitude and Microsoft Neural presets', () => {
  // Verify Microsoft Free Neural TTS preset catalog
  const cloudPresets = VTUBER_VOICE_PRESETS.filter((p) => p.engine === 'cloud');
  assert.ok(cloudPresets.length >= 6, 'Expected at least 6 Microsoft Neural voice presets');
  assert.equal(cloudPresets[0].voiceName, 'zh-CN-XiaoyiNeural');
  for (const p of cloudPresets) {
    assert.ok(
      typeof p.voiceName === 'string' && p.voiceName.endsWith('Neural'),
      `Expected Neural voiceName on ${p.id}, got ${p.voiceName}`
    );
  }

  // Simulate 4.5 seconds at 60fps under harsh abrupt syllable spikes (0 -> 1 -> 0 every 6 frames)
  const spring = new VtuberMotionSpring();
  const dt = 1 / 60;
  const xTrace: number[] = [];
  const yTrace: number[] = [];
  const zTrace: number[] = [];
  const bodyZTrace: number[] = [];
  const armLTrace: number[] = [];
  const armRTrace: number[] = [];
  const shoulderTrace: number[] = [];
  const maoElbowTrace: number[] = [];
  const maoWristTrace: number[] = [];
  const browAsymTrace: number[] = [];
  const eyeLOpenTrace: number[] = [];

  for (let f = 0; f < 270; f++) {
    const t = f * dt;
    const isBurst = f % 12 < 5;
    const instantEnergy = isBurst ? 1.0 : 0.0;
    const onset = f % 12 === 0 ? 1.0 : 0.0;

    const motion = spring.step(dt, t, instantEnergy, onset, 'happy', 'lively');
    const pose = evaluateVtuberSpeechPose({
      speakingWeight: Math.min(1, t / 0.3),
      elapsed: t,
      energy: instantEnergy,
      phraseEnergy: spring.getPhraseEnergy(),
      mouthOpen: instantEnergy * 0.85,
      mouthFormOffset: 0.2,
      emphasis: onset,
      vowels: { a: instantEnergy, i: 0, u: 0, e: 0, o: 0 },
      mood: 'happy',
      energyLevel: 'lively',
      smoothedMotion: motion,
    });

    xTrace.push(pose.ParamAngleX ?? 0);
    yTrace.push(pose.ParamAngleY ?? 0);
    zTrace.push(pose.ParamAngleZ ?? 0);
    bodyZTrace.push(pose.ParamBodyAngleZ ?? 0);
    armLTrace.push(pose.ParamArmLA ?? 0);
    armRTrace.push(pose.ParamArmRA ?? 0);
    shoulderTrace.push(pose.ParamShoulder ?? 0);
    maoElbowTrace.push(pose.ParamArmLA02 ?? 0);
    maoWristTrace.push(pose.ParamArmLA03 ?? 0);
    browAsymTrace.push(Math.abs((pose.ParamBrowLY ?? 0) - (pose.ParamBrowRY ?? 0)));
    eyeLOpenTrace.push(pose.ParamEyeLOpen ?? 1);
  }

  // 1. Smoothness: max frame-to-frame delta on head angles must be small & jerk-free (no stuttering!)
  let maxDeltaX = 0;
  let maxDeltaY = 0;
  let maxDeltaZ = 0;
  let maxSecondDiffY = 0;
  for (let i = 2; i < xTrace.length; i++) {
    maxDeltaX = Math.max(maxDeltaX, Math.abs(xTrace[i] - xTrace[i - 1]));
    maxDeltaY = Math.max(maxDeltaY, Math.abs(yTrace[i] - yTrace[i - 1]));
    maxDeltaZ = Math.max(maxDeltaZ, Math.abs(zTrace[i] - zTrace[i - 1]));
    const d1 = yTrace[i - 1] - yTrace[i - 2];
    const d2 = yTrace[i] - yTrace[i - 1];
    maxSecondDiffY = Math.max(maxSecondDiffY, Math.abs(d2 - d1));
  }
  assert.ok(maxDeltaX < 1.8, `Expected smooth ParamAngleX step < 1.8 deg/frame, got ${maxDeltaX}`);
  assert.ok(maxDeltaY < 1.8, `Expected smooth ParamAngleY step < 1.8 deg/frame, got ${maxDeltaY}`);
  assert.ok(maxDeltaZ < 1.8, `Expected smooth ParamAngleZ step < 1.8 deg/frame, got ${maxDeltaZ}`);
  assert.ok(
    maxSecondDiffY < 0.75,
    `Expected low head acceleration jerk < 0.75 deg/frame^2, got ${maxSecondDiffY}`
  );

  // 2. Composed, natural head angles paired with fine-grained L/R brow asymmetry & cascading multi-joint limbs
  const span = (arr: number[]) => Math.max(...arr) - Math.min(...arr);
  assert.ok(span(xTrace) >= 18 && Math.max(...xTrace.map(Math.abs)) <= 24, `Expected composed ParamAngleX span >= 18, got ${span(xTrace)}`);
  assert.ok(span(yTrace) >= 12 && Math.max(...yTrace.map(Math.abs)) <= 22, `Expected composed ParamAngleY span >= 12, got ${span(yTrace)}`);
  assert.ok(span(zTrace) >= 12 && Math.max(...zTrace.map(Math.abs)) <= 22, `Expected composed ParamAngleZ span >= 12, got ${span(zTrace)}`);
  assert.ok(span(bodyZTrace) >= 6, `Expected natural ParamBodyAngleZ span >= 6, got ${span(bodyZTrace)}`);
  assert.ok(span(armLTrace) >= 6, `Expected expressive Hiyori ParamArmLA span >= 6, got ${span(armLTrace)}`);
  assert.ok(span(armRTrace) >= 6, `Expected expressive Hiyori ParamArmRA span >= 6, got ${span(armRTrace)}`);
  assert.ok(span(shoulderTrace) >= 0.45, `Expected expressive shoulder lift span >= 0.45, got ${span(shoulderTrace)}`);
  assert.ok(span(maoElbowTrace) >= 10, `Expected articulated Mao elbow span >= 10, got ${span(maoElbowTrace)}`);
  assert.ok(span(maoWristTrace) >= 10, `Expected articulated Mao wrist span >= 10, got ${span(maoWristTrace)}`);
  assert.ok(
    Math.max(...browAsymTrace) >= 0.14,
    `Expected living L/R eyebrow asymmetry >= 0.14, got ${Math.max(...browAsymTrace)}`
  );
  assert.ok(
    Math.min(...eyeLOpenTrace) < 0.45,
    `Expected playful happy wink/squint beat during speech (min eyeLOpen=${Math.min(...eyeLOpenTrace)})`
  );

  // 3. Energy levels scale cleanly: soft < lively < hyper
  const measurePeakZ = (level: 'soft' | 'lively' | 'hyper') => {
    const s = new VtuberMotionSpring();
    let maxAbs = 0;
    for (let f = 0; f < 200; f++) {
      const m = s.step(dt, f * dt, 0.75, 0, 'happy', level);
      maxAbs = Math.max(maxAbs, Math.abs(m.angleZ));
    }
    return maxAbs;
  };
  const softPeak = measurePeakZ('soft');
  const livelyPeak = measurePeakZ('lively');
  const hyperPeak = measurePeakZ('hyper');
  assert.ok(
    softPeak < livelyPeak && livelyPeak < hyperPeak,
    `Expected soft (${softPeak}) < lively (${livelyPeak}) < hyper (${hyperPeak})`
  );
});
