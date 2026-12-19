import {
  detectSpeechMood,
  estimateSpeechDurationSeconds,
  precomputeAudioLipTrack,
  sampleLipTrackAtTime,
  synthesizeFallbackSpeechEnvelope,
  VTUBER_VOICE_PRESETS,
  VtuberMotionSpring,
  type LipSyncTrack,
  type ResolvedSpeechMood,
  type SpeechEnergyLevel,
  type SpeechMood,
  type VowelWeights,
  type VtuberSpeechFrame,
  type VtuberVoicePreset,
} from './vtuberSpeechEngine';

export interface TtsStatusSnapshot {
  status: 'idle' | 'loading' | 'speaking';
  activeText: string;
  mood: ResolvedSpeechMood;
  engineUsed: 'msedge' | 'google' | 'browser' | 'fallback';
  level: number;
  notice: string;
}

export class VtuberTtsController {
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeLipTrack: LipSyncTrack | null = null;
  private activePlaybackRate = 1;
  private fallbackTimer: number | null = null;
  private abortController: AbortController | null = null;

  private isSpeaking = false;
  private activeText = '';
  private activeMood: ResolvedSpeechMood = 'conversational';
  private activeEnergyLevel: SpeechEnergyLevel = 'lively';
  private engineUsed: 'msedge' | 'google' | 'browser' | 'fallback' = 'msedge';
  private startTs = 0;
  private audioStartCtxTime = 0;
  private motionElapsed = 0;
  private estimatedDuration = 3;
  private smoothedEnergy = 0;
  private smoothedOpen = 0;
  private smoothedFormOffset = 0;
  private emphasis = 0;
  private smoothedVowels: VowelWeights = { a: 0, i: 0, u: 0, e: 0, o: 0 };
  private motionSpring = new VtuberMotionSpring();
  private sessionSeq = 0;

  private onStatusChange?: (snapshot: TtsStatusSnapshot) => void;

  constructor(onStatusChange?: (snapshot: TtsStatusSnapshot) => void) {
    this.onStatusChange = onStatusChange;
  }

  public setEnergyLevel(level: SpeechEnergyLevel): void {
    this.activeEnergyLevel = level;
  }

  private emitStatus(status: 'idle' | 'loading' | 'speaking', notice = ''): void {
    this.onStatusChange?.({
      status,
      activeText: status === 'idle' ? '' : this.activeText,
      mood: this.activeMood,
      engineUsed: this.engineUsed,
      level: this.smoothedEnergy,
      notice,
    });
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;

    if (!this.audioCtx) {
      this.audioCtx = new AudioCtxCtor();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public async speak(
    text: string,
    voicePresetId: string,
    moodChoice: SpeechMood,
    energyLevel: SpeechEnergyLevel = this.activeEnergyLevel
  ): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) return;

    this.stop();
    const seq = ++this.sessionSeq;
    const preset: VtuberVoicePreset =
      VTUBER_VOICE_PRESETS.find((p) => p.id === voicePresetId) || VTUBER_VOICE_PRESETS[0];

    this.activeText = trimmed;
    this.activeMood = moodChoice === 'auto' ? detectSpeechMood(trimmed) : moodChoice;
    this.activeEnergyLevel = energyLevel;
    this.motionElapsed = 0;
    this.motionSpring.reset();
    this.smoothedEnergy = 0;
    this.smoothedOpen = 0;
    this.smoothedFormOffset = 0;
    this.emphasis = 0;
    this.smoothedVowels = { a: 0, i: 0, u: 0, e: 0, o: 0 };

    if (preset.engine === 'browser') {
      this.startBrowserSpeech(trimmed, preset, seq);
      return;
    }

    this.engineUsed = 'msedge';
    this.emitStatus('loading');

    const controller = new AbortController();
    this.abortController = controller;

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          lang: preset.lang,
          voice: preset.voiceName,
          rate: preset.msRate,
          pitch: preset.msPitch,
        }),
        signal: controller.signal,
      });

      if (seq !== this.sessionSeq) return;
      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || `TTS HTTP ${response.status}`);
      }

      const providerHeader = response.headers.get('X-TTS-Provider');
      const resolvedCloudEngine: 'msedge' | 'google' =
        providerHeader === 'google' ? 'google' : 'msedge';

      const audioBytes = await response.arrayBuffer();
      if (seq !== this.sessionSeq) return;

      const ctx = this.ensureAudioContext();
      if (!ctx) {
        this.startBrowserSpeech(trimmed, preset, seq, '当前浏览器音频上下文受限，已自动切换本地语音。');
        return;
      }

      const decoded = await ctx.decodeAudioData(audioBytes.slice(0));
      if (seq !== this.sessionSeq) return;

      // Precompute sample-accurate 60fps anime lip-sync track directly from real PCM audio!
      // Eliminates AnalyserNode smoothing lag and guarantees exact mouth closure on pauses/consonants.
      const monoPcm = decoded.getChannelData(0);
      this.activeLipTrack = precomputeAudioLipTrack(monoPcm, decoded.sampleRate, 60);
      this.activePlaybackRate = preset.playbackRate;

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.playbackRate.value = preset.playbackRate;
      if (typeof source.detune !== 'undefined' && preset.detuneCents !== 0) {
        source.detune.value = preset.detuneCents;
      }
      source.connect(ctx.destination);

      this.activeSource = source;
      this.isSpeaking = true;
      this.engineUsed = resolvedCloudEngine;
      this.startTs = performance.now();
      this.audioStartCtxTime = ctx.currentTime;
      this.motionElapsed = 0;
      this.motionSpring.reset();
      this.estimatedDuration = Math.max(
        0.5,
        decoded.duration / Math.max(preset.playbackRate, 0.5)
      );

      source.onended = () => {
        if (seq !== this.sessionSeq) return;
        this.finishSession();
      };

      source.start(0);
      this.emitStatus('speaking');

      this.fallbackTimer = window.setTimeout(() => {
        if (seq !== this.sessionSeq) return;
        this.finishSession();
      }, Math.ceil((this.estimatedDuration + 0.6) * 1000));
    } catch (err) {
      if (seq !== this.sessionSeq) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      this.startBrowserSpeech(
        trimmed,
        preset,
        seq,
        '微软云端语音暂不可达，已自动回退到浏览器免费语音。'
      );
    }
  }

  private startBrowserSpeech(
    text: string,
    preset: VtuberVoicePreset,
    seq: number,
    notice = ''
  ): void {
    this.activeLipTrack = null;
    this.estimatedDuration = estimateSpeechDurationSeconds(text, preset.browserRate);
    this.startTs = performance.now();
    this.motionElapsed = 0;
    this.motionSpring.reset();
    this.isSpeaking = true;

    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (synth && typeof SpeechSynthesisUtterance !== 'undefined') {
      try {
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = preset.lang;
        utter.rate = preset.browserRate;
        utter.pitch = preset.browserPitch;

        const voices = synth.getVoices();
        const langPrefix = preset.lang.toLowerCase().split('-')[0];
        const exactVoice =
          voices.find((v) => v.lang.toLowerCase() === preset.lang.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
        if (exactVoice) {
          utter.voice = exactVoice;
        }

        utter.onboundary = () => {
          if (seq !== this.sessionSeq) return;
          this.emphasis = Math.min(1, this.emphasis + 0.65);
        };
        utter.onend = () => {
          if (seq !== this.sessionSeq) return;
          this.finishSession();
        };
        utter.onerror = () => {
          if (seq !== this.sessionSeq) return;
        };

        this.engineUsed = 'browser';
        synth.speak(utter);
        this.emitStatus('speaking', notice);

        this.fallbackTimer = window.setTimeout(() => {
          if (seq !== this.sessionSeq) return;
          this.finishSession();
        }, Math.ceil((this.estimatedDuration + 0.6) * 1000));
        return;
      } catch {
        // Fall through to pure timed animation fallback
      }
    }

    this.engineUsed = 'fallback';
    this.emitStatus('speaking', notice || '当前环境无系统语音设备，已使用节奏口型驱动角色。');
    this.fallbackTimer = window.setTimeout(() => {
      if (seq !== this.sessionSeq) return;
      this.finishSession();
    }, Math.ceil(this.estimatedDuration * 1000));
  }

  private finishSession(): void {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Already stopped
      }
      this.activeSource = null;
    }
    this.activeLipTrack = null;
    this.isSpeaking = false;
    this.smoothedEnergy = 0;
    this.smoothedOpen = 0;
    this.smoothedFormOffset = 0;
    this.emphasis = 0;
    this.emitStatus('idle');
  }

  public stop(): void {
    this.sessionSeq++;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.finishSession();
  }

  /**
   * Polled by CubismWebGLRenderer inside requestAnimationFrame without triggering React state loops.
   * Decouples sample-accurate audio lip-sync timing from a smooth monotonic dt-driven spring clock
   * so head & upper-body movement never steps or stutters on coarse hardware audio buffer ticks.
   */
  public sampleSpeechFrame(dt: number): Omit<VtuberSpeechFrame, 'speakingWeight'> | null {
    if (!this.isSpeaking) return null;

    const safeDt = Math.max(0.001, Math.min(dt, 0.05));
    const wallElapsed = Math.max(0, (performance.now() - this.startTs) / 1000);

    // 1. Sample-accurate audio clock for crisp anime lip-sync track lookup
    let audioElapsed = wallElapsed;
    if (
      (this.engineUsed === 'msedge' || this.engineUsed === 'google') &&
      this.audioCtx &&
      this.audioCtx.state === 'running'
    ) {
      const ctxElapsed = this.audioCtx.currentTime - this.audioStartCtxTime;
      if (ctxElapsed > 0.02) {
        audioElapsed = ctxElapsed;
      }
    }

    const isCloudAudio =
      (this.engineUsed === 'msedge' || this.engineUsed === 'google') && this.activeLipTrack;
    const sample = isCloudAudio
      ? sampleLipTrackAtTime(this.activeLipTrack!, audioElapsed * this.activePlaybackRate)
      : synthesizeFallbackSpeechEnvelope(audioElapsed, this.activeText, this.estimatedDuration);

    // Crisp anime lip-sync response: ultra-snappy open/close so mouth never blurs wide open
    const openRate = sample.open > this.smoothedOpen ? 38 : 30;
    const openAlpha = Math.min(1, safeDt * openRate);
    this.smoothedOpen += (sample.open - this.smoothedOpen) * openAlpha;
    if (this.smoothedOpen < 0.018 && sample.open < 0.01) {
      this.smoothedOpen = 0;
    }

    const formAlpha = Math.min(1, safeDt * 22);
    this.smoothedFormOffset += (sample.mouthFormOffset - this.smoothedFormOffset) * formAlpha;

    const energyAlpha = Math.min(1, safeDt * 14);
    this.smoothedEnergy += (sample.energy - this.smoothedEnergy) * energyAlpha;

    this.emphasis = Math.max(0, this.emphasis * Math.exp(-safeDt * 5.5) + sample.onset * 0.55);
    this.emphasis = Math.min(1, this.emphasis);

    const vAlpha = Math.min(1, safeDt * 28);
    this.smoothedVowels.a += (sample.vowels.a - this.smoothedVowels.a) * vAlpha;
    this.smoothedVowels.i += (sample.vowels.i - this.smoothedVowels.i) * vAlpha;
    this.smoothedVowels.u += (sample.vowels.u - this.smoothedVowels.u) * vAlpha;
    this.smoothedVowels.e += (sample.vowels.e - this.smoothedVowels.e) * vAlpha;
    this.smoothedVowels.o += (sample.vowels.o - this.smoothedVowels.o) * vAlpha;

    // 2. Smooth monotonic motion clock + 2nd-order inertial spring for silky head/body choreography!
    this.motionElapsed += safeDt;
    const smoothedMotion = this.motionSpring.step(
      safeDt,
      this.motionElapsed,
      this.smoothedEnergy,
      sample.onset,
      this.activeMood,
      this.activeEnergyLevel
    );

    return {
      elapsed: this.motionElapsed,
      energy: this.smoothedEnergy,
      phraseEnergy: this.motionSpring.getPhraseEnergy(),
      mouthOpen: this.smoothedOpen,
      mouthFormOffset: this.smoothedFormOffset,
      emphasis: this.emphasis,
      vowels: { ...this.smoothedVowels },
      mood: this.activeMood,
      energyLevel: this.activeEnergyLevel,
      smoothedMotion,
    };
  }

  public dispose(): void {
    this.stop();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
