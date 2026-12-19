export type SpeechMood =
  | 'auto'
  | 'conversational'
  | 'happy'
  | 'curious'
  | 'surprised'
  | 'tsundere';

export type ResolvedSpeechMood = Exclude<SpeechMood, 'auto'>;

export interface VowelWeights {
  a: number;
  i: number;
  u: number;
  e: number;
  o: number;
}

export interface LipSyncSample {
  /** Crisp vertical mouth opening 0 (closed) .. 1 (wide open /a/) */
  open: number;
  /** Anime lip corner width/rounding offset: negative = rounded u/o, positive = wide i/e */
  mouthFormOffset: number;
  /** Instantaneous vocal energy 0..1 for brows/nods */
  energy: number;
  /** Syllable onset accent pulse 0..1 */
  onset: number;
  /** Sharp 5-vowel blend weights for models like Mao */
  vowels: VowelWeights;
}

export interface LipSyncTrack {
  fps: number;
  duration: number;
  frames: LipSyncSample[];
}

export type SpeechEnergyLevel = 'soft' | 'lively' | 'hyper';

export interface SmoothedVtuberMotion {
  angleX: number;
  angleY: number;
  angleZ: number;
  bodyX: number;
  bodyY: number;
  bodyZ: number;
  shoulder: number;
  shoulderSkew: number;
  armL: number;
  armR: number;
  elbowL: number;
  elbowR: number;
  wristL: number;
  wristR: number;
  handL: number;
  handR: number;
  legShift: number;
  allX: number;
  allY: number;
  allRotate: number;
  // Independent L/R fine brow sculpting (all 8 Cubism brow parameters)
  browLY: number;
  browRY: number;
  browLX: number;
  browRX: number;
  browLAngle: number;
  browRAngle: number;
  browLForm: number;
  browRForm: number;
  // Independent L/R eyelid aperture, smile, shape & pupil focus
  eyeLOpen: number;
  eyeROpen: number;
  eyeLSmile: number;
  eyeRSmile: number;
  eyeLForm: number;
  eyeRForm: number;
  eyeBallX: number;
  eyeBallY: number;
  eyeBallForm: number;
  cheek: number;
  breath: number;
}

export interface VtuberSpeechFrame {
  speakingWeight: number; // 0..1 smooth fade envelope
  elapsed: number; // smooth monotonic seconds since speech started
  energy: number; // 0..1 instantaneous vocal amplitude
  phraseEnergy?: number; // 0..1 slow phrase-level vocal activity (~2Hz) for smooth body/head groove
  mouthOpen: number; // 0..1 crisp syllable mouth opening (0 on pauses/consonants)
  mouthFormOffset: number; // -0.8..+0.6 anime vowel lip-width modulation
  emphasis: number; // 0..1 syllable / accent pulse
  vowels: VowelWeights;
  mood: ResolvedSpeechMood;
  energyLevel?: SpeechEnergyLevel;
  /** Optional 2nd-order spring-smoothed head/body motion state for butter-smooth C2 trajectories */
  smoothedMotion?: SmoothedVtuberMotion;
}

export interface VtuberVoicePreset {
  id: string;
  label: string;
  engine: 'cloud' | 'browser';
  lang: 'zh-CN' | 'zh-TW' | 'ja' | 'ko' | 'en';
  voiceName?: string;
  msRate?: string;
  msPitch?: string;
  playbackRate: number;
  detuneCents: number;
  browserPitch: number;
  browserRate: number;
}

export interface VtuberSampleScript {
  id: string;
  label: string;
  text: string;
  recommendedVoiceId?: string;
  recommendedMood?: SpeechMood;
}

export const VTUBER_VOICE_PRESETS: VtuberVoicePreset[] = [
  {
    id: 'ms_xiaoyi_zh',
    label: '微软晓伊 · 元气女声',
    engine: 'cloud',
    lang: 'zh-CN',
    voiceName: 'zh-CN-XiaoyiNeural',
    msRate: '+6%',
    msPitch: '+4Hz',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 1.18,
    browserRate: 1.05,
  },
  {
    id: 'ms_xiaoxiao_zh',
    label: '微软晓晓 · 温柔女声',
    engine: 'cloud',
    lang: 'zh-CN',
    voiceName: 'zh-CN-XiaoxiaoNeural',
    msRate: '+2%',
    msPitch: '+0Hz',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 1.05,
    browserRate: 1.0,
  },
  {
    id: 'ms_yunxi_zh',
    label: '微软云希 · 阳光男声',
    engine: 'cloud',
    lang: 'zh-CN',
    voiceName: 'zh-CN-YunxiNeural',
    msRate: '+4%',
    msPitch: '+0Hz',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 0.96,
    browserRate: 1.02,
  },
  {
    id: 'ms_hsiaochen_tw',
    label: '微软晓臻 · 温柔台腔',
    engine: 'cloud',
    lang: 'zh-TW',
    voiceName: 'zh-TW-HsiaoChenNeural',
    msRate: '+4%',
    msPitch: '+2Hz',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 1.1,
    browserRate: 1.0,
  },
  {
    id: 'ms_nanami_ja',
    label: '微软七海 · 日语少女',
    engine: 'cloud',
    lang: 'ja',
    voiceName: 'ja-JP-NanamiNeural',
    msRate: '+6%',
    msPitch: '+4Hz',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 1.15,
    browserRate: 1.04,
  },
  {
    id: 'ms_sunhi_ko',
    label: '微软善熙 · 韩语女声',
    engine: 'cloud',
    lang: 'ko',
    voiceName: 'ko-KR-SunHiNeural',
    msRate: '+4%',
    msPitch: '+2Hz',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 1.1,
    browserRate: 1.02,
  },
  {
    id: 'ms_ana_en',
    label: '微软 Ana · 英语少女',
    engine: 'cloud',
    lang: 'en',
    voiceName: 'en-US-AnaNeural',
    msRate: '+4%',
    msPitch: '+2Hz',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 1.12,
    browserRate: 1.02,
  },
  {
    id: 'browser_local',
    label: '浏览器本地语音 (免费)',
    engine: 'browser',
    lang: 'zh-CN',
    playbackRate: 1.0,
    detuneCents: 0,
    browserPitch: 1.15,
    browserRate: 1.04,
  },
];

export const VTUBER_MOOD_OPTIONS: Array<{ id: SpeechMood; label: string }> = [
  { id: 'auto', label: '自动情绪' },
  { id: 'happy', label: '元气开心' },
  { id: 'conversational', label: '温柔讲解' },
  { id: 'curious', label: '好奇疑问' },
  { id: 'surprised', label: '惊讶激动' },
  { id: 'tsundere', label: '傲娇微怒' },
];

export const VTUBER_ENERGY_OPTIONS: Array<{ id: SpeechEnergyLevel; label: string }> = [
  { id: 'soft', label: '柔和' },
  { id: 'lively', label: '元气' },
  { id: 'hyper', label: '超嗨' },
];

export const VTUBER_SAMPLE_SCRIPTS: VtuberSampleScript[] = [
  {
    id: 'greet',
    label: '直播问候',
    text: '大家好呀！欢迎来到我的 Live2D 直播间，今天也要一起元气满满地聊聊天哦！',
    recommendedVoiceId: 'ms_xiaoyi_zh',
    recommendedMood: 'auto',
  },
  {
    id: 'curious',
    label: '好奇提问',
    text: '咦，你注意到我的眼睛和头发在跟着节奏一起动吗？猜猜我现在是什么心情呢？',
    recommendedMood: 'auto',
  },
  {
    id: 'tsundere',
    label: '傲娇吐槽',
    text: '哼，才不是特意为你准备的表演呢！不过既然你都来了，就好好看完吧。',
    recommendedMood: 'auto',
  },
  {
    id: 'jp_greet',
    label: '日语问候',
    text: 'みんなこんにちは！ライブ配信へようこそ、今日も楽しくお話ししましょうね！',
    recommendedVoiceId: 'ms_nanami_ja',
    recommendedMood: 'happy',
  },
];

const ZERO_VOWELS: VowelWeights = { a: 0, i: 0, u: 0, e: 0, o: 0 };

const CLOSED_LIP_SAMPLE: LipSyncSample = {
  open: 0,
  mouthFormOffset: 0,
  energy: 0,
  onset: 0,
  vowels: ZERO_VOWELS,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function splitTextIntoTtsChunks(raw: string, maxLen = 160): string[] {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned
    .split(/(?<=[。！？!?；;，,.\n])/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const part of sentences) {
    if (part.length > maxLen) {
      flush();
      for (let i = 0; i < part.length; i += maxLen) {
        chunks.push(part.slice(i, i + maxLen));
      }
      continue;
    }
    if (current.length + part.length <= maxLen) {
      current += part;
    } else {
      flush();
      current = part;
    }
  }
  flush();
  return chunks;
}

export function detectSpeechMood(text: string): ResolvedSpeechMood {
  const t = text.trim();
  if (!t) return 'conversational';

  if (/(哼|才不是|讨厌|生气|笨蛋|烦人|气死|ばか|ぷんぷん|hmph|annoying)/i.test(t)) {
    return 'tsundere';
  }
  if (/(天哪|哇塞|哇哦|居然|竟然|真的吗|吓一跳|震惊|えっ|すごい|wow|omg|shocked)/i.test(t)) {
    return 'surprised';
  }
  if (/[?？]|(为什么|怎么|吗|呢|猜猜|咦|难道|what|why|how|really\?)/i.test(t)) {
    return 'curious';
  }
  if (
    /[!！]|(哈哈|开心|元气|欢迎|太棒|喜欢|谢谢|加油|快乐|こんにちは|楽しく|happy|awesome|hello!)/i.test(
      t
    )
  ) {
    return 'happy';
  }
  return 'conversational';
}

export function estimateSpeechDurationSeconds(text: string, rate = 1): number {
  const cleaned = text.replace(/\s+/g, '');
  if (!cleaned) return 0;
  const cjkCount = (cleaned.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
  const otherCount = cleaned.length - cjkCount;
  const rawSeconds = cjkCount / 4.4 + otherCount / 12.5 + 0.45;
  return clamp(rawSeconds / Math.max(rate, 0.5), 1.0, 45);
}

/**
 * Fast in-place Radix-2 Cooley-Tukey FFT (power-of-two N = 256) for gap-free vocal formant bands.
 */
function fftInPlace(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wLenRe = Math.cos(angle);
    const wLenIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wLenRe - wIm * wLenIm;
        wIm = wRe * wLenIm + wIm * wLenRe;
        wRe = nextWRe;
      }
    }
  }
}

/**
 * Converts low/mid/high vocal formant densities + energy + sibilant ZCR into crisp
 * Japanese-anime mouth shapes (distinct a/i/u/e/o articulation + horizontal width offset).
 */
function classifyAnimeMouthShape(
  normEnergy: number,
  lowBand: number,
  midBand: number,
  highBand: number,
  zcr: number
): { open: number; mouthFormOffset: number; vowels: VowelWeights } {
  if (normEnergy <= 0.01) {
    return { open: 0, mouthFormOffset: 0, vowels: { ...ZERO_VOWELS } };
  }

  // After pre-emphasis (0.95), balance band weights for natural human/TTS formant distribution
  const bLow = lowBand * 1.1;
  const bMid = midBand * 1.35;
  const bHigh = highBand * 1.45;

  const total = bLow + bMid + bHigh + 1e-6;
  const nLow = bLow / total; // /u/, /o/ dominant (220..580Hz)
  const nMid = bMid / total; // /a/, /e/ dominant (600..1450Hz)
  const nHigh = bHigh / total; // /i/, /e/, sibilant dominant (1500..3300Hz)

  // Unvoiced fricatives/sibilants (s, sh, x, f, ch) have high zero-crossing rate:
  // in anime lip-sync, lips narrow tightly rather than opening wide.
  const sibilantFactor = clamp((zcr - 0.24) / 0.18, 0, 1);

  // Raw vowel affinities before winner-sharpening
  const rawA = Math.max(0, nMid * 1.6 + nLow * 0.12 - nHigh * 0.2) * (1 - sibilantFactor * 0.75);
  const rawI = Math.max(0, nHigh * 1.65 - nLow * 0.28);
  const rawU = Math.max(0, nLow * 1.55 - nMid * 0.35 - nHigh * 0.38) * (1 - sibilantFactor * 0.7);
  const rawE = Math.max(0, (nMid * 0.88 + nHigh * 0.92) - nLow * 0.45);
  const rawO = Math.max(0, (nLow * 0.88 + nMid * 0.9) - nHigh * 0.52) * (1 - sibilantFactor * 0.7);

  // Sharpen dominant vowel (power 2.2) so Mao and Hiyori articulate distinct shapes
  const pA = Math.pow(rawA, 2.2);
  const pI = Math.pow(rawI, 2.2);
  const pU = Math.pow(rawU, 2.2);
  const pE = Math.pow(rawE, 2.2);
  const pO = Math.pow(rawO, 2.2);
  const pSum = pA + pI + pU + pE + pO + 1e-6;

  const wA = pA / pSum;
  const wI = pI / pSum;
  const wU = pU / pSum;
  const wE = pE / pSum;
  const wO = pO / pSum;

  // Vertical opening differs strongly by vowel in anime:
  // /a/ = fullest open (1.0), /o/ = 0.82, /e/ = 0.76, /i/ = 0.50, /u/ = 0.42
  const vowelOpenFactor =
    wA * 1.0 + wO * 0.82 + wE * 0.76 + wI * 0.5 + wU * 0.42;

  const sibilantAtten = 1 - sibilantFactor * 0.65;
  const open = clamp(normEnergy * vowelOpenFactor * sibilantAtten, 0, 1);

  // Horizontal mouth form modulation (critical on Hiyori/portrait rigs!):
  // /i/ & /e/ pull corners wide (+), /u/ & /o/ pucker lips round (-), /a/ stays bright open
  const rawFormOffset =
    wI * 0.68 + wE * 0.38 + wA * 0.14 - wO * 0.58 - wU * 0.84 + sibilantFactor * 0.25;
  const mouthFormOffset = clamp(rawFormOffset * clamp(normEnergy * 1.4, 0, 1), -0.9, 0.7);

  const vowelScale = clamp(normEnergy * (1 - sibilantFactor * 0.45), 0, 1);
  return {
    open,
    mouthFormOffset,
    vowels: {
      a: clamp(wA * vowelScale * 1.3, 0, 1),
      i: clamp(wI * vowelScale * 1.3, 0, 1),
      u: clamp(wU * vowelScale * 1.3, 0, 1),
      e: clamp(wE * vowelScale * 1.3, 0, 1),
      o: clamp(wO * vowelScale * 1.3, 0, 1),
    },
  };
}

/**
 * Precomputes a sample-accurate 60fps anime lip-sync track directly from a decoded AudioBuffer's
 * mono PCM samples. Uses adaptive loudness normalization, 24ms syllable RMS, zero-crossing
 * sibilant detection, and pre-emphasized 256-pt FFT contiguous vocal formant bands so lips
 * close crisply on pauses/consonants and articulate distinct a/i/u/e/o shapes in sync with audio.
 */
export function precomputeAudioLipTrack(
  pcm: Float32Array,
  sampleRate: number,
  fps = 60
): LipSyncTrack {
  if (pcm.length === 0 || sampleRate <= 0) {
    return { fps, duration: 0, frames: [] };
  }

  const duration = pcm.length / sampleRate;
  const frameCount = Math.max(1, Math.ceil(duration * fps));
  const hop = sampleRate / fps;
  const fftSize = 256;
  const winLen = Math.min(fftSize, Math.max(64, Math.round(sampleRate * 0.022)));
  const binHz = sampleRate / fftSize;

  // Precompute Hann window once
  const hann = new Float32Array(winLen);
  const invLen = winLen > 1 ? 1 / (winLen - 1) : 1;
  for (let i = 0; i < winLen; i++) {
    hann[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i * invLen));
  }

  const fftRe = new Float32Array(fftSize);
  const fftIm = new Float32Array(fftSize);

  const lowStart = Math.max(1, Math.floor(220 / binHz));
  const lowEnd = Math.min(fftSize / 2 - 1, Math.ceil(580 / binHz));
  const midStart = Math.max(lowEnd + 1, Math.floor(600 / binHz));
  const midEnd = Math.min(fftSize / 2 - 1, Math.ceil(1450 / binHz));
  const highStart = Math.max(midEnd + 1, Math.floor(1500 / binHz));
  const highEnd = Math.min(fftSize / 2 - 1, Math.ceil(3300 / binHz));

  const bandRmsDensity = (s: number, e: number): number => {
    if (e < s) return 0;
    let powerSum = 0;
    for (let k = s; k <= e; k++) {
      powerSum += fftRe[k] * fftRe[k] + fftIm[k] * fftIm[k];
    }
    return Math.sqrt(powerSum / (e - s + 1));
  };

  const rawRms = new Float32Array(frameCount);
  const rawZcr = new Float32Array(frameCount);
  const rawLow = new Float32Array(frameCount);
  const rawMid = new Float32Array(frameCount);
  const rawHigh = new Float32Array(frameCount);
  const voicedRmsList: number[] = [];

  for (let f = 0; f < frameCount; f++) {
    const start = Math.min(Math.max(0, Math.floor(f * hop)), Math.max(0, pcm.length - 1));
    const len = Math.min(winLen, pcm.length - start);
    if (len < 16) continue;

    let sumSq = 0;
    let crossings = 0;
    let prevRaw = start > 0 ? pcm[start - 1] : pcm[start];
    fftRe.fill(0);
    fftIm.fill(0);

    for (let i = 0; i < len; i++) {
      const s = pcm[start + i];
      sumSq += s * s;
      if ((s >= 0 && prevRaw < 0) || (s < 0 && prevRaw >= 0)) {
        crossings++;
      }
      // First-order pre-emphasis (0.95) removes -6dB/oct glottal tilt for clean F1/F2 vowel detection
      fftRe[i] = (s - 0.95 * prevRaw) * hann[i];
      prevRaw = s;
    }

    const rms = Math.sqrt(sumSq / len);
    rawRms[f] = rms;
    rawZcr[f] = crossings / len;
    if (rms > 0.008) {
      voicedRmsList.push(rms);
    }

    fftInPlace(fftRe, fftIm);
    rawLow[f] = bandRmsDensity(lowStart, lowEnd);
    rawMid[f] = bandRmsDensity(midStart, midEnd);
    rawHigh[f] = bandRmsDensity(highStart, highEnd);
  }

  // Compute robust 85th-percentile peak loudness & adaptive silence gate across clip
  let refPeak = 0.1;
  if (voicedRmsList.length > 0) {
    voicedRmsList.sort((a, b) => a - b);
    const p85Idx = Math.min(voicedRmsList.length - 1, Math.floor(voicedRmsList.length * 0.85));
    refPeak = Math.max(0.025, voicedRmsList[p85Idx]);
  }
  const noiseGate = refPeak * 0.18;

  // Pass 2: Convert each frame into crisp anime mouth shape with fast attack / crisp release
  const frames: LipSyncSample[] = new Array(frameCount);
  let smOpen = 0;
  let smForm = 0;
  let smEnergy = 0;
  let smVowels: VowelWeights = { ...ZERO_VOWELS };
  let prevEnergy = 0;

  for (let f = 0; f < frameCount; f++) {
    const rms = rawRms[f];
    // Local contrast enhancement: compare instant RMS against a 150ms neighborhood average
    // so rapid consecutive syllables in fluent speech still dip clearly between vowels!
    let localPeak = rms;
    const rad = Math.max(2, Math.round(fps * 0.09));
    for (let k = Math.max(0, f - rad); k <= Math.min(frameCount - 1, f + rad); k++) {
      if (rawRms[k] > localPeak) localPeak = rawRms[k];
    }

    let normEnergy = 0;
    if (rms > noiseGate) {
      const globalNorm = clamp((rms - noiseGate) / Math.max(refPeak - noiseGate, 1e-4), 0, 1.15);
      // Slight syllable-valley sharpening: when RMS dips to <45% of its local syllable peak, pull closer to closed
      const valleyRatio = localPeak > noiseGate ? clamp(rms / localPeak, 0, 1) : 1;
      const articulated = globalNorm * (0.45 + 0.55 * Math.pow(valleyRatio, 1.35));
      normEnergy = clamp(Math.pow(clamp(articulated, 0, 1), 1.15), 0, 1);
    }

    const shape = classifyAnimeMouthShape(
      normEnergy,
      rawLow[f],
      rawMid[f],
      rawHigh[f],
      rawZcr[f]
    );

    // Asymmetric 60fps smoothing: snappy open (0.65), crisp closure (0.52) so lips never smear open
    const openAlpha = shape.open > smOpen ? 0.65 : 0.52;
    smOpen += (shape.open - smOpen) * openAlpha;
    if (smOpen < 0.025 && shape.open === 0) smOpen = 0;

    const formAlpha = 0.42;
    smForm += (shape.mouthFormOffset - smForm) * formAlpha;

    const eAlpha = normEnergy > smEnergy ? 0.55 : 0.35;
    smEnergy += (normEnergy - smEnergy) * eAlpha;

    const onset = clamp((smEnergy - prevEnergy) * 5.2, 0, 1);
    prevEnergy = smEnergy;

    const vAlpha = 0.55;
    smVowels = {
      a: smVowels.a + (shape.vowels.a - smVowels.a) * vAlpha,
      i: smVowels.i + (shape.vowels.i - smVowels.i) * vAlpha,
      u: smVowels.u + (shape.vowels.u - smVowels.u) * vAlpha,
      e: smVowels.e + (shape.vowels.e - smVowels.e) * vAlpha,
      o: smVowels.o + (shape.vowels.o - smVowels.o) * vAlpha,
    };

    frames[f] = {
      open: smOpen,
      mouthFormOffset: smForm,
      energy: smEnergy,
      onset,
      vowels: smVowels,
    };
  }

  return { fps, duration, frames };
}

export function sampleLipTrackAtTime(track: LipSyncTrack, timeSeconds: number): LipSyncSample {
  if (track.frames.length === 0 || timeSeconds < 0 || timeSeconds > track.duration) {
    return CLOSED_LIP_SAMPLE;
  }
  const exactIdx = timeSeconds * track.fps;
  const i0 = Math.min(track.frames.length - 1, Math.max(0, Math.floor(exactIdx)));
  const i1 = Math.min(track.frames.length - 1, i0 + 1);
  const t = clamp(exactIdx - i0, 0, 1);
  const a = track.frames[i0];
  const b = track.frames[i1];

  return {
    open: a.open + (b.open - a.open) * t,
    mouthFormOffset: a.mouthFormOffset + (b.mouthFormOffset - a.mouthFormOffset) * t,
    energy: a.energy + (b.energy - a.energy) * t,
    onset: a.onset + (b.onset - a.onset) * t,
    vowels: {
      a: a.vowels.a + (b.vowels.a - a.vowels.a) * t,
      i: a.vowels.i + (b.vowels.i - a.vowels.i) * t,
      u: a.vowels.u + (b.vowels.u - a.vowels.u) * t,
      e: a.vowels.e + (b.vowels.e - a.vowels.e) * t,
      o: a.vowels.o + (b.vowels.o - a.vowels.o) * t,
    },
  };
}

/**
 * Extracts vocal energy and crisp anime vowel shape from an FFT byte frequency spectrum.
 */
export function analyzeSpectrumForLipSync(
  freqData: Uint8Array,
  sampleRate: number,
  fftSize: number
): { energy: number; mouthFormOffset: number; vowels: VowelWeights } {
  if (freqData.length === 0 || sampleRate <= 0 || fftSize <= 0) {
    return { energy: 0, mouthFormOffset: 0, vowels: { ...ZERO_VOWELS } };
  }

  const binHz = sampleRate / fftSize;
  const avgBand = (loHz: number, hiHz: number) => {
    const start = Math.max(1, Math.floor(loHz / binHz));
    const end = Math.min(freqData.length - 1, Math.ceil(hiHz / binHz));
    if (end < start) return 0;
    let sum = 0;
    for (let i = start; i <= end; i++) {
      sum += freqData[i];
    }
    return sum / ((end - start + 1) * 255);
  };

  const low = avgBand(200, 620);
  const mid = avgBand(620, 1450);
  const high = avgBand(1450, 3200);

  const rawEnergy = low * 0.32 + mid * 0.48 + high * 0.2;
  const gated = Math.max(0, rawEnergy - 0.14) / 0.58;
  const energy = clamp(Math.pow(clamp(gated, 0, 1), 1.3), 0, 1);

  const shape = classifyAnimeMouthShape(energy, low, mid, high, 0.1);
  return {
    energy,
    mouthFormOffset: shape.mouthFormOffset,
    vowels: shape.vowels,
  };
}

/**
 * Crisp phoneme-cycle fallback envelope used ONLY for browser Web Speech API
 * (where the browser does not expose PCM audio). Every character articulates an
 * anime syllable pulse (open -> vowel shape -> close down to 0 between syllables)
 * and shuts cleanly on punctuation pauses.
 */
export function synthesizeFallbackSpeechEnvelope(
  elapsedSeconds: number,
  text: string,
  estimatedDuration: number
): LipSyncSample {
  const cleaned = text.trim();
  if (!cleaned || elapsedSeconds < 0 || elapsedSeconds > estimatedDuration) {
    return CLOSED_LIP_SAMPLE;
  }

  const totalChars = cleaned.length;
  const charFloat = clamp(elapsedSeconds / Math.max(estimatedDuration, 0.2), 0, 0.9999) * totalChars;
  const charIdx = Math.min(totalChars - 1, Math.floor(charFloat));
  const localPhase = charFloat - charIdx; // 0..1 within this character's syllable slot
  const ch = cleaned[charIdx];

  // Full crisp lip closure on punctuation and whitespace pauses
  if (/[，,。！？!?；;、：:.\s]/.test(ch)) {
    return CLOSED_LIP_SAMPLE;
  }

  // Realistic syllable envelope: snappy attack (0..0.18), vowel peak (0.18..0.68), crisp close (0.68..1.0)
  let sylEnv = 0;
  if (localPhase < 0.18) {
    sylEnv = localPhase / 0.18;
  } else if (localPhase < 0.68) {
    const midT = (localPhase - 0.18) / 0.5;
    sylEnv = 1 - midT * 0.18;
  } else if (localPhase < 0.88) {
    sylEnv = (1 - (localPhase - 0.68) / 0.2) * 0.82;
  } else {
    // Brief consonant closure gap between syllables
    sylEnv = 0;
  }

  const code = ch.charCodeAt(0);
  // Deterministic vowel selection per character (a/i/u/e/o)
  const vowelBucket = (code + charIdx) % 5;
  const amplitudeMod = 0.72 + ((code * 17) % 28) / 100;
  const energy = clamp(sylEnv * amplitudeMod, 0, 1);

  const low = vowelBucket === 2 ? 0.9 : vowelBucket === 4 ? 0.65 : 0.18;
  const mid = vowelBucket === 0 ? 0.95 : vowelBucket === 3 ? 0.55 : vowelBucket === 4 ? 0.52 : 0.18;
  const high = vowelBucket === 1 ? 0.95 : vowelBucket === 3 ? 0.62 : 0.15;
  const shape = classifyAnimeMouthShape(energy, low, mid, high, 0.08);

  return {
    open: shape.open,
    mouthFormOffset: shape.mouthFormOffset,
    energy,
    onset: localPhase < 0.2 ? energy : 0,
    vowels: shape.vowels,
  };
}

interface SpringChannel {
  value: number;
  velocity: number;
}

function stepSpringChannel(
  ch: SpringChannel,
  target: number,
  omega: number,
  zeta: number,
  dt: number
): number {
  const safeDt = clamp(dt, 0, 0.05);
  if (safeDt <= 0) return ch.value;
  // Sub-step at <= 1/120s so spring integration is unconditionally stable and C2-smooth
  const subSteps = Math.max(1, Math.ceil(safeDt * 120));
  const h = safeDt / subSteps;
  const k = omega * omega;
  const c = 2 * zeta * omega;

  for (let i = 0; i < subSteps; i++) {
    const accel = k * (target - ch.value) - c * ch.velocity;
    ch.velocity += accel * h;
    ch.value += ch.velocity * h;
  }
  return ch.value;
}

function getEnergyScale(level: SpeechEnergyLevel = 'lively'): number {
  if (level === 'soft') return 0.65;
  if (level === 'hyper') return 1.15;
  return 0.92;
}

/**
 * Computes richly layered, finely detailed VTuber facial micro-expressions, composed head/torso
 * arcs, independent L/R brow & eyelid sculpting, saccade gaze, and cascading multi-joint
 * shoulder -> upper-arm -> elbow -> wrist follow-through driven by smooth phrase harmonics.
 */
export function evaluateVtuberMotionTargets(
  elapsed: number,
  phraseEnergy: number,
  mood: ResolvedSpeechMood,
  energyLevel: SpeechEnergyLevel = 'lively'
): SmoothedVtuberMotion {
  const t = elapsed;
  const pe = clamp(phraseEnergy, 0, 1);
  const amp = getEnergyScale(energyLevel);

  // Smooth phrase engagement envelope (refined, never erratic)
  const groove = 0.62 + pe * 0.38;

  let baseHeadY = 2.5;
  let baseHeadZ = 0;
  let baseHeadXBias = 0;
  let baseBrowY = 0.22;
  let baseBrowAngle = 0.12;
  let baseBrowForm = 0.14;
  let baseBrowAsym = 0.08;
  let baseEyeSmile = 0.36;
  let baseCheek = 0.38;
  let moodGain = 0.95;

  if (mood === 'happy') {
    baseHeadY = 4.2;
    baseBrowY = 0.42;
    baseBrowAngle = 0.22;
    baseBrowForm = 0.34;
    baseBrowAsym = 0.1;
    baseEyeSmile = 0.64;
    baseCheek = 0.72;
    moodGain = 1.05;
  } else if (mood === 'curious') {
    baseHeadY = 3.8;
    baseHeadZ = -8.5;
    baseBrowY = 0.34;
    baseBrowAngle = 0.14;
    baseBrowForm = 0.22;
    baseBrowAsym = 0.46; // signature asymmetric inquisitive brow arch!
    baseEyeSmile = 0.18;
    baseCheek = 0.34;
    moodGain = 0.96;
  } else if (mood === 'surprised') {
    baseHeadY = 7.5;
    baseBrowY = 0.82;
    baseBrowAngle = 0.36;
    baseBrowForm = 0.44;
    baseBrowAsym = 0.12;
    baseEyeSmile = 0.1;
    baseCheek = 0.52;
    moodGain = 1.08;
  } else if (mood === 'tsundere') {
    baseHeadXBias = 9.0;
    baseHeadY = -4.5;
    baseHeadZ = 6.5;
    baseBrowY = -0.56;
    baseBrowAngle = -0.78;
    baseBrowForm = -0.64;
    baseBrowAsym = -0.2;
    baseEyeSmile = 0.06;
    baseCheek = 0.82;
    moodGain = 0.96;
  }

  const g = moodGain * amp * groove;

  // 1. Composed, natural head choreography (balanced angles, rich multi-frequency figure-8 cadence)
  const angleX = clamp(
    baseHeadXBias + (Math.sin(t * 1.28) * 11.5 + Math.sin(t * 0.56 + 1.1) * 5.8) * g,
    -24,
    24
  );
  const nodWave =
    Math.sin(t * 2.15) * 7.5 * g +
    Math.sin(t * 0.96 + 0.7) * 4.2 * g +
    (pe - 0.3) * 4.2 * amp;
  const angleY = clamp(baseHeadY + nodWave, -22, 22);
  const angleZ = clamp(
    baseHeadZ + (Math.sin(t * 1.08 + 0.85) * 9.8 + Math.cos(t * 1.82 + 0.3) * 4.0) * g,
    -22,
    22
  );

  // 2. Refined upper-body posture following head with natural phase lag
  const bodyX = clamp(
    (Math.sin(t * 1.28 - 0.3) * 4.6 + Math.sin(t * 0.56 + 0.75) * 1.8) * g,
    -8,
    8
  );
  const bodyY = clamp(
    (Math.sin(t * 2.15 - 0.22) * 3.8 + Math.sin(t * 0.96 + 0.45) * 1.8) * g + pe * 1.5 * amp,
    -8,
    8
  );
  const bodyZ = clamp(
    (Math.sin(t * 1.08 + 0.45) * 4.8 + Math.cos(t * 1.82) * 1.6) * g,
    -8,
    8
  );

  // 3. Cascading multi-joint shoulder -> upper arm -> elbow -> wrist -> hand follow-through
  const shoulderPulse =
    (Math.sin(t * 2.15 - 0.15) * 0.34 + Math.sin(t * 1.08 + 0.3) * 0.2 + pe * 0.32) * amp;
  const shoulder = clamp(
    (mood === 'surprised' ? 0.48 : mood === 'happy' ? 0.24 : 0.1) + shoulderPulse,
    -0.75,
    0.85
  );
  const shoulderSkew = clamp(Math.sin(t * 1.08 + 0.4) * 0.58 * amp, -1, 1);

  const gestureWaveL = Math.sin(t * 1.52 + 0.2) * 5.8 + Math.sin(t * 0.84 + 0.9) * 2.8;
  const gestureWaveR = Math.sin(t * 1.52 + 2.55) * 5.8 + Math.sin(t * 0.84 + 3.5) * 2.8;
  const happyArmLift = mood === 'happy' || mood === 'surprised' ? 1.8 * pe * amp : 0;
  const tsundereArmTuck = mood === 'tsundere' ? -2.8 : 0;

  const armL = clamp((gestureWaveL * groove + happyArmLift + tsundereArmTuck) * amp, -9, 9);
  const armR = clamp((gestureWaveR * groove + happyArmLift + tsundereArmTuck) * amp, -9, 9);

  // Secondary forearm/elbow & wrist waves lag behind upper arm by ~0.35rad and ~0.68rad
  const elbowL = clamp(
    (Math.sin(t * 1.52 - 0.15) * 7.2 + Math.sin(t * 2.15 + 0.4) * 3.4) * groove * amp,
    -14,
    14
  );
  const elbowR = clamp(
    (Math.sin(t * 1.52 + 2.2) * 7.2 + Math.sin(t * 2.15 + 2.7) * 3.4) * groove * amp,
    -14,
    14
  );
  const wristL = clamp(
    (Math.sin(t * 1.52 - 0.52) * 6.5 + Math.cos(t * 2.45 + 0.2) * 3.8) * groove * amp,
    -12,
    12
  );
  const wristR = clamp(
    (Math.sin(t * 1.52 + 1.85) * 6.5 + Math.cos(t * 2.45 + 2.5) * 3.8) * groove * amp,
    -12,
    12
  );

  const handL = clamp(Math.sin(t * 1.85 - 0.35) * 0.78 * amp + pe * 0.22, -1, 1);
  const handR = clamp(Math.cos(t * 1.82 + 0.15) * 0.78 * amp + pe * 0.22, -1, 1);
  const legShift = clamp(Math.sin(t * 1.08 - 0.1) * 0.52 * amp, -1, 1);

  const allX = clamp(Math.sin(t * 1.08 + 0.2) * 0.22 * g, -0.5, 0.5);
  const allY = clamp((Math.sin(t * 2.15 - 0.1) * 0.2 + pe * 0.12) * g, -0.5, 0.5);
  const allRotate = clamp(Math.sin(t * 1.08 + 0.6) * 0.22 * g, -0.5, 0.5);

  // 4. Ultra-fine independent L/R eyebrow sculpting (all 8 Cubism brow parameters!)
  const browBreath = pe * 0.34 * amp + Math.sin(t * 2.15 + 0.2) * 0.18 * amp;
  const asymWave = Math.sin(t * 0.88 + 0.4) * 0.22 * amp + baseBrowAsym;
  const pinchWave =
    mood === 'tsundere'
      ? -0.58 - pe * 0.22
      : Math.sin(t * 1.35 + 1.1) * 0.28 * amp + (pe - 0.4) * 0.2;

  const browLY = clamp(baseBrowY + browBreath + asymWave * 0.65, -1, 1);
  const browRY = clamp(baseBrowY + browBreath - asymWave * 0.45, -1, 1);
  const browLX = clamp(pinchWave + Math.sin(t * 1.1) * 0.14 * amp, -1, 1);
  const browRX = clamp(pinchWave - Math.sin(t * 1.1 + 0.4) * 0.14 * amp, -1, 1);
  const browLAngle = clamp(
    baseBrowAngle + Math.sin(t * 1.62 + 0.3) * 0.22 * amp + asymWave * 0.45 + pe * 0.14,
    -1,
    1
  );
  const browRAngle = clamp(
    baseBrowAngle + Math.sin(t * 1.62 + 0.7) * 0.2 * amp - asymWave * 0.35 + pe * 0.12,
    -1,
    1
  );
  const browLForm = clamp(
    baseBrowForm + Math.sin(t * 1.88 + 0.2) * 0.24 * amp + asymWave * 0.4,
    -1,
    1
  );
  const browRForm = clamp(
    baseBrowForm + Math.sin(t * 1.88 + 0.8) * 0.22 * amp - asymWave * 0.3,
    -1,
    1
  );

  // 5. Fine L/R eyelid aperture, micro-asymmetry, eyelid shape & pupil focus (reference-video nuance!)
  const subtleAperture = Math.sin(t * 1.55) * 0.08 * pe;
  const lidAsym = Math.sin(t * 0.92 + 0.3) * 0.055;
  let eyeLOpen = mood === 'surprised' ? 1.18 : 0.96 + subtleAperture + lidAsym;
  let eyeROpen = mood === 'surprised' ? 1.18 : 0.96 + subtleAperture - lidAsym;
  let bonusEyeSmileL = 0;
  let bonusEyeSmileR = 0;

  if (mood === 'happy' || energyLevel === 'hyper') {
    const cycle = t % 3.2;
    if (cycle > 1.25 && cycle < 1.9 && pe > 0.18) {
      const phase = (cycle - 1.25) / 0.65;
      const bell = Math.sin(phase * Math.PI);
      const isDoubleSquint = Math.floor(t / 3.2) % 2 === 1;
      if (isDoubleSquint) {
        eyeLOpen = 1.0 - bell * 0.92;
        eyeROpen = 1.0 - bell * 0.92;
        bonusEyeSmileL = bell * 0.52;
        bonusEyeSmileR = bell * 0.52;
      } else {
        // Delicate asymmetric single-eye wink with subtle contralateral lid lift
        eyeLOpen = 1.0 - bell * 0.96;
        eyeROpen = 1.0 + bell * 0.1;
        bonusEyeSmileL = bell * 0.58;
        bonusEyeSmileR = bell * 0.24;
      }
    }
  } else if (mood === 'tsundere') {
    eyeLOpen = 0.72 + Math.sin(t * 1.55) * 0.08 + lidAsym;
    eyeROpen = 0.74 + Math.sin(t * 1.55) * 0.08 - lidAsym;
  } else if (mood === 'curious') {
    // Classic reference-video asymmetric inquisitive eye aperture
    eyeLOpen = 0.9 + Math.sin(t * 1.3) * 0.08;
    eyeROpen = 1.06 + Math.sin(t * 1.3 + 0.4) * 0.06;
  }

  const eyeLSmile = clamp(
    baseEyeSmile + pe * 0.26 * amp + Math.max(0, Math.sin(t * 1.65)) * 0.18 * amp + bonusEyeSmileL,
    0,
    1
  );
  const eyeRSmile = clamp(
    baseEyeSmile + pe * 0.26 * amp + Math.max(0, Math.sin(t * 1.65 + 0.28)) * 0.18 * amp + bonusEyeSmileR,
    0,
    1
  );

  // Mao eyelid curvature & subtle pupil focus modulation
  const eyeLForm = clamp(browLAngle * 0.35 + Math.sin(t * 1.3) * 0.12, -1, 1);
  const eyeRForm = clamp(browRAngle * 0.35 + Math.sin(t * 1.3 + 0.4) * 0.12, -1, 1);
  const eyeBallForm = clamp(
    (mood === 'surprised' ? -0.32 : mood === 'tsundere' ? -0.15 : 0.05) +
      Math.sin(t * 1.9) * 0.12 * pe,
    -0.5,
    0.4
  );

  // 6. Pro-VTuber viewer eye-contact counter-gaze + delicate human micro-saccades
  const saccadePulse =
    Math.pow(Math.max(0, Math.sin(t * 1.08 + 0.7)), 4) *
    0.48 *
    (Math.sin(t * 0.51) >= 0 ? 1 : -1);
  const thinkingGlance =
    mood === 'curious' ? Math.sin(t * 1.25) * 0.44 + saccadePulse * 0.4 : saccadePulse;
  const eyeBallX = clamp(-angleX * 0.032 + thinkingGlance, -0.88, 0.88);
  const eyeBallY = clamp(
    -angleY * 0.024 + Math.cos(t * 1.15) * 0.24 + (mood === 'curious' ? 0.18 : 0) + pe * 0.08,
    -0.75,
    0.75
  );

  // Fine blush pulse swelling warmly on laughs/emphasis
  const cheek = clamp(
    baseCheek + pe * 0.2 + Math.max(0, Math.sin(t * 1.4)) * 0.12 + (bonusEyeSmileL > 0.2 ? 0.16 : 0),
    0,
    1
  );

  // Smooth breathing synced to phrase phrasing
  const breath = clamp(0.32 + (Math.sin(t * 2.15 - 0.35) * 0.5 + 0.5) * (0.48 + pe * 0.18), 0, 1);

  return {
    angleX,
    angleY,
    angleZ,
    bodyX,
    bodyY,
    bodyZ,
    shoulder,
    shoulderSkew,
    armL,
    armR,
    elbowL,
    elbowR,
    wristL,
    wristR,
    handL,
    handR,
    legShift,
    allX,
    allY,
    allRotate,
    browLY,
    browRY,
    browLX,
    browRX,
    browLAngle,
    browRAngle,
    browLForm,
    browRForm,
    eyeLOpen,
    eyeROpen,
    eyeLSmile,
    eyeRSmile,
    eyeLForm,
    eyeRForm,
    eyeBallX,
    eyeBallY,
    eyeBallForm,
    cheek,
    breath,
  };
}

/**
 * 2nd-order inertial spring-damper bank for VTuber head, torso, multi-joint limbs, and
 * independent L/R facial micro-expression channels. Guarantees C2-continuous motion with
 * organic secondary follow-through and zero robotic stepping.
 */
export class VtuberMotionSpring {
  private angleX: SpringChannel = { value: 0, velocity: 0 };
  private angleY: SpringChannel = { value: 0, velocity: 0 };
  private angleZ: SpringChannel = { value: 0, velocity: 0 };
  private bodyX: SpringChannel = { value: 0, velocity: 0 };
  private bodyY: SpringChannel = { value: 0, velocity: 0 };
  private bodyZ: SpringChannel = { value: 0, velocity: 0 };
  private shoulder: SpringChannel = { value: 0, velocity: 0 };
  private shoulderSkew: SpringChannel = { value: 0, velocity: 0 };
  private armL: SpringChannel = { value: 0, velocity: 0 };
  private armR: SpringChannel = { value: 0, velocity: 0 };
  private elbowL: SpringChannel = { value: 0, velocity: 0 };
  private elbowR: SpringChannel = { value: 0, velocity: 0 };
  private wristL: SpringChannel = { value: 0, velocity: 0 };
  private wristR: SpringChannel = { value: 0, velocity: 0 };
  private handL: SpringChannel = { value: 0, velocity: 0 };
  private handR: SpringChannel = { value: 0, velocity: 0 };
  private legShift: SpringChannel = { value: 0, velocity: 0 };
  private allX: SpringChannel = { value: 0, velocity: 0 };
  private allY: SpringChannel = { value: 0, velocity: 0 };
  private allRotate: SpringChannel = { value: 0, velocity: 0 };
  private browLY: SpringChannel = { value: 0, velocity: 0 };
  private browRY: SpringChannel = { value: 0, velocity: 0 };
  private browLX: SpringChannel = { value: 0, velocity: 0 };
  private browRX: SpringChannel = { value: 0, velocity: 0 };
  private browLAngle: SpringChannel = { value: 0, velocity: 0 };
  private browRAngle: SpringChannel = { value: 0, velocity: 0 };
  private browLForm: SpringChannel = { value: 0, velocity: 0 };
  private browRForm: SpringChannel = { value: 0, velocity: 0 };
  private eyeLOpen: SpringChannel = { value: 1, velocity: 0 };
  private eyeROpen: SpringChannel = { value: 1, velocity: 0 };
  private eyeLSmile: SpringChannel = { value: 0, velocity: 0 };
  private eyeRSmile: SpringChannel = { value: 0, velocity: 0 };
  private eyeLForm: SpringChannel = { value: 0, velocity: 0 };
  private eyeRForm: SpringChannel = { value: 0, velocity: 0 };
  private eyeBallX: SpringChannel = { value: 0, velocity: 0 };
  private eyeBallY: SpringChannel = { value: 0, velocity: 0 };
  private eyeBallForm: SpringChannel = { value: 0, velocity: 0 };
  private cheek: SpringChannel = { value: 0.25, velocity: 0 };
  private breath: SpringChannel = { value: 0.5, velocity: 0 };
  private phraseEnergy = 0;

  public reset(): void {
    this.angleX = { value: 0, velocity: 0 };
    this.angleY = { value: 0, velocity: 0 };
    this.angleZ = { value: 0, velocity: 0 };
    this.bodyX = { value: 0, velocity: 0 };
    this.bodyY = { value: 0, velocity: 0 };
    this.bodyZ = { value: 0, velocity: 0 };
    this.shoulder = { value: 0, velocity: 0 };
    this.shoulderSkew = { value: 0, velocity: 0 };
    this.armL = { value: 0, velocity: 0 };
    this.armR = { value: 0, velocity: 0 };
    this.elbowL = { value: 0, velocity: 0 };
    this.elbowR = { value: 0, velocity: 0 };
    this.wristL = { value: 0, velocity: 0 };
    this.wristR = { value: 0, velocity: 0 };
    this.handL = { value: 0, velocity: 0 };
    this.handR = { value: 0, velocity: 0 };
    this.legShift = { value: 0, velocity: 0 };
    this.allX = { value: 0, velocity: 0 };
    this.allY = { value: 0, velocity: 0 };
    this.allRotate = { value: 0, velocity: 0 };
    this.browLY = { value: 0, velocity: 0 };
    this.browRY = { value: 0, velocity: 0 };
    this.browLX = { value: 0, velocity: 0 };
    this.browRX = { value: 0, velocity: 0 };
    this.browLAngle = { value: 0, velocity: 0 };
    this.browRAngle = { value: 0, velocity: 0 };
    this.browLForm = { value: 0, velocity: 0 };
    this.browRForm = { value: 0, velocity: 0 };
    this.eyeLOpen = { value: 1, velocity: 0 };
    this.eyeROpen = { value: 1, velocity: 0 };
    this.eyeLSmile = { value: 0, velocity: 0 };
    this.eyeRSmile = { value: 0, velocity: 0 };
    this.eyeLForm = { value: 0, velocity: 0 };
    this.eyeRForm = { value: 0, velocity: 0 };
    this.eyeBallX = { value: 0, velocity: 0 };
    this.eyeBallY = { value: 0, velocity: 0 };
    this.eyeBallForm = { value: 0, velocity: 0 };
    this.cheek = { value: 0.25, velocity: 0 };
    this.breath = { value: 0.5, velocity: 0 };
    this.phraseEnergy = 0;
  }

  public getPhraseEnergy(): number {
    return this.phraseEnergy;
  }

  /**
   * Advances all head, torso, multi-joint limb, and independent L/R facial micro-expression springs.
   */
  public step(
    dt: number,
    elapsed: number,
    instantEnergy: number,
    onsetPulse: number,
    mood: ResolvedSpeechMood,
    energyLevel: SpeechEnergyLevel = 'lively'
  ): SmoothedVtuberMotion {
    const safeDt = clamp(dt, 0, 0.05);
    const peRate = instantEnergy > this.phraseEnergy ? 2.6 : 1.8;
    this.phraseEnergy +=
      (clamp(instantEnergy, 0, 1) - this.phraseEnergy) * Math.min(1, safeDt * peRate);

    const targets = evaluateVtuberMotionTargets(elapsed, this.phraseEnergy, mood, energyLevel);
    const amp = getEnergyScale(energyLevel);

    // Subtle bounded accent impulse on phrase onsets (adds crisp brow/wrist/nod articulation without harsh head jerk)
    if (onsetPulse > 0.25) {
      const kick = Math.min(onsetPulse - 0.25, 0.75) * amp;
      const dir = Math.sin(elapsed * 2.25) >= 0 ? 1 : -1;
      this.angleY.velocity = clamp(this.angleY.velocity + kick * 14 * dir * safeDt * 18, -56, 56);
      this.angleZ.velocity = clamp(
        this.angleZ.velocity + kick * 9 * (Math.cos(elapsed * 1.35) >= 0 ? 1 : -1) * safeDt * 16,
        -48,
        48
      );
      this.shoulder.velocity = clamp(this.shoulder.velocity + kick * 1.9 * safeDt * 18, -4.5, 4.5);
      this.wristL.velocity = clamp(this.wristL.velocity + kick * 14 * dir * safeDt * 16, -42, 42);
      this.wristR.velocity = clamp(this.wristR.velocity - kick * 14 * dir * safeDt * 16, -42, 42);
      this.browLY.velocity = clamp(this.browLY.velocity + kick * 2.6 * safeDt * 18, -5, 5);
      this.browRY.velocity = clamp(this.browRY.velocity + kick * 2.0 * safeDt * 18, -5, 5);
      this.browLForm.velocity = clamp(this.browLForm.velocity + kick * 1.8 * safeDt * 16, -4, 4);
    }

    return {
      angleX: clamp(stepSpringChannel(this.angleX, targets.angleX, 5.8, 0.88, safeDt), -25, 25),
      angleY: clamp(stepSpringChannel(this.angleY, targets.angleY, 6.4, 0.85, safeDt), -24, 24),
      angleZ: clamp(stepSpringChannel(this.angleZ, targets.angleZ, 5.4, 0.88, safeDt), -24, 24),
      bodyX: clamp(stepSpringChannel(this.bodyX, targets.bodyX, 5.0, 0.9, safeDt), -8, 8),
      bodyY: clamp(stepSpringChannel(this.bodyY, targets.bodyY, 5.4, 0.88, safeDt), -8, 8),
      bodyZ: clamp(stepSpringChannel(this.bodyZ, targets.bodyZ, 5.0, 0.9, safeDt), -8, 8),
      shoulder: clamp(stepSpringChannel(this.shoulder, targets.shoulder, 6.4, 0.86, safeDt), -1, 1),
      shoulderSkew: clamp(
        stepSpringChannel(this.shoulderSkew, targets.shoulderSkew, 5.4, 0.9, safeDt),
        -1,
        1
      ),
      armL: clamp(stepSpringChannel(this.armL, targets.armL, 5.2, 0.88, safeDt), -10, 10),
      armR: clamp(stepSpringChannel(this.armR, targets.armR, 5.2, 0.88, safeDt), -10, 10),
      elbowL: clamp(stepSpringChannel(this.elbowL, targets.elbowL, 5.8, 0.84, safeDt), -16, 16),
      elbowR: clamp(stepSpringChannel(this.elbowR, targets.elbowR, 5.8, 0.84, safeDt), -16, 16),
      wristL: clamp(stepSpringChannel(this.wristL, targets.wristL, 6.6, 0.82, safeDt), -14, 14),
      wristR: clamp(stepSpringChannel(this.wristR, targets.wristR, 6.6, 0.82, safeDt), -14, 14),
      handL: clamp(stepSpringChannel(this.handL, targets.handL, 6.8, 0.88, safeDt), -1, 1),
      handR: clamp(stepSpringChannel(this.handR, targets.handR, 6.8, 0.88, safeDt), -1, 1),
      legShift: clamp(stepSpringChannel(this.legShift, targets.legShift, 4.6, 0.92, safeDt), -1, 1),
      allX: clamp(stepSpringChannel(this.allX, targets.allX, 4.8, 0.92, safeDt), -0.6, 0.6),
      allY: clamp(stepSpringChannel(this.allY, targets.allY, 5.4, 0.88, safeDt), -0.6, 0.6),
      allRotate: clamp(
        stepSpringChannel(this.allRotate, targets.allRotate, 4.8, 0.92, safeDt),
        -0.6,
        0.6
      ),
      browLY: clamp(stepSpringChannel(this.browLY, targets.browLY, 8.4, 0.86, safeDt), -1, 1),
      browRY: clamp(stepSpringChannel(this.browRY, targets.browRY, 8.0, 0.88, safeDt), -1, 1),
      browLX: clamp(stepSpringChannel(this.browLX, targets.browLX, 7.6, 0.9, safeDt), -1, 1),
      browRX: clamp(stepSpringChannel(this.browRX, targets.browRX, 7.6, 0.9, safeDt), -1, 1),
      browLAngle: clamp(
        stepSpringChannel(this.browLAngle, targets.browLAngle, 8.2, 0.88, safeDt),
        -1,
        1
      ),
      browRAngle: clamp(
        stepSpringChannel(this.browRAngle, targets.browRAngle, 7.8, 0.88, safeDt),
        -1,
        1
      ),
      browLForm: clamp(
        stepSpringChannel(this.browLForm, targets.browLForm, 7.8, 0.88, safeDt),
        -1,
        1
      ),
      browRForm: clamp(
        stepSpringChannel(this.browRForm, targets.browRForm, 7.6, 0.88, safeDt),
        -1,
        1
      ),
      eyeLOpen: clamp(
        stepSpringChannel(this.eyeLOpen, targets.eyeLOpen, 14.5, 0.94, safeDt),
        0,
        1.22
      ),
      eyeROpen: clamp(
        stepSpringChannel(this.eyeROpen, targets.eyeROpen, 14.5, 0.94, safeDt),
        0,
        1.22
      ),
      eyeLSmile: clamp(stepSpringChannel(this.eyeLSmile, targets.eyeLSmile, 7.8, 0.88, safeDt), 0, 1),
      eyeRSmile: clamp(stepSpringChannel(this.eyeRSmile, targets.eyeRSmile, 7.6, 0.88, safeDt), 0, 1),
      eyeLForm: clamp(stepSpringChannel(this.eyeLForm, targets.eyeLForm, 7.5, 0.9, safeDt), -1, 1),
      eyeRForm: clamp(stepSpringChannel(this.eyeRForm, targets.eyeRForm, 7.5, 0.9, safeDt), -1, 1),
      eyeBallX: clamp(stepSpringChannel(this.eyeBallX, targets.eyeBallX, 11.0, 0.94, safeDt), -1, 1),
      eyeBallY: clamp(stepSpringChannel(this.eyeBallY, targets.eyeBallY, 11.0, 0.94, safeDt), -1, 1),
      eyeBallForm: clamp(
        stepSpringChannel(this.eyeBallForm, targets.eyeBallForm, 8.5, 0.92, safeDt),
        -1,
        1
      ),
      cheek: clamp(stepSpringChannel(this.cheek, targets.cheek, 4.5, 0.95, safeDt), 0, 1),
      breath: clamp(stepSpringChannel(this.breath, targets.breath, 5.6, 0.9, safeDt), 0, 1),
    };
  }
}

/**
 * Computes VTuber-style composed upper-body + cascading multi-joint limbs + ultra-fine L/R
 * facial micro-expressions + crisp anime lip-sync Cubism parameters for Hiyori and Mao.
 */
export function evaluateVtuberSpeechPose(frame: VtuberSpeechFrame): Record<string, number> {
  const w = clamp(frame.speakingWeight, 0, 1);
  if (w <= 0.001) return {};

  // Smoothstep S-curve for head/body/limb crossfade so start/end velocity is C1-zero (no snapping)
  const wSmooth = w * w * (3 - 2 * w);

  const open = clamp(frame.mouthOpen, 0, 1);
  const mood = frame.mood;
  const energyLevel = frame.energyLevel ?? 'lively';
  const phraseE = clamp(frame.phraseEnergy ?? frame.energy, 0, 1);

  const motion =
    frame.smoothedMotion ??
    evaluateVtuberMotionTargets(frame.elapsed, phraseE, mood, energyLevel);

  let baseSmile = 0.44;
  if (mood === 'happy') baseSmile = 0.72;
  else if (mood === 'curious') baseSmile = 0.16;
  else if (mood === 'surprised') baseSmile = 0.04;
  else if (mood === 'tsundere') baseSmile = -0.52;

  // Fine Japanese-anime mouth articulation (sample-accurate & crisp, NOT slowed by head spring!)
  const mouthOpen = open;
  const mouthForm = clamp(baseSmile + frame.mouthFormOffset, -1, 1);

  const maoShoulderL = clamp((motion.shoulder + motion.shoulderSkew * 0.45) * 6.0, -10, 10);
  const maoShoulderR = clamp((motion.shoulder - motion.shoulderSkew * 0.45) * 6.0, -10, 10);

  const out: Record<string, number> = {
    ParamAngleX: clamp(motion.angleX * wSmooth, -25, 25),
    ParamAngleY: clamp(motion.angleY * wSmooth, -24, 24),
    ParamAngleZ: clamp(motion.angleZ * wSmooth, -24, 24),
    ParamBodyAngleX: clamp(motion.bodyX * wSmooth, -8, 8),
    ParamBodyAngleY: clamp(motion.bodyY * wSmooth, -8, 8),
    ParamBodyAngleZ: clamp(motion.bodyZ * wSmooth, -8, 8),
    ParamBreath: clamp(motion.breath * wSmooth, 0, 1),
    // Hiyori limbs & shoulders
    ParamShoulder: clamp(motion.shoulder * wSmooth, -1, 1),
    ParamArmLA: clamp(motion.armL * wSmooth, -10, 10),
    ParamArmRA: clamp(motion.armR * wSmooth, -10, 10),
    ParamHandL: clamp(motion.handL * wSmooth, -1, 1),
    ParamHandR: clamp(motion.handR * wSmooth, -1, 1),
    ParamLeg: clamp(motion.legShift * wSmooth, -1, 1),
    // Mao articulated shoulders, true 3-joint cascading arms (shoulder -> elbow -> wrist -> hand) & wand
    ParamLeftShoulderUp: clamp(maoShoulderL * wSmooth, -10, 10),
    ParamRightShoulderUp: clamp(maoShoulderR * wSmooth, -10, 10),
    ParamArmLA01: clamp(motion.armL * 1.2 * wSmooth, -16, 16),
    ParamArmLA02: clamp(motion.elbowL * wSmooth, -16, 16),
    ParamArmLA03: clamp(motion.wristL * wSmooth, -14, 14),
    ParamHandLA: clamp(motion.handL * 7.5 * wSmooth, -10, 10),
    ParamArmRA01: clamp(motion.armR * 1.2 * wSmooth, -16, 16),
    ParamArmRA02: clamp(motion.elbowR * wSmooth, -16, 16),
    ParamArmRA03: clamp(motion.wristR * wSmooth, -14, 14),
    ParamHandRA: clamp(motion.handR * 7.5 * wSmooth, -10, 10),
    ParamWandRotate: clamp((motion.armR * 0.4 + motion.wristR * 0.45) * wSmooth, -10, 10),
    ParamAllX: clamp(motion.allX * wSmooth, -1, 1),
    ParamAllY: clamp(motion.allY * wSmooth, -1, 1),
    ParamAllRotate: clamp(motion.allRotate * wSmooth, -1, 1),
    // Independent L/R eyebrow sculpting (all 8 Cubism brow parameters!)
    ParamBrowLY: clamp(motion.browLY * wSmooth, -1, 1),
    ParamBrowRY: clamp(motion.browRY * wSmooth, -1, 1),
    ParamBrowLX: clamp(motion.browLX * wSmooth, -1, 1),
    ParamBrowRX: clamp(motion.browRX * wSmooth, -1, 1),
    ParamBrowLAngle: clamp(motion.browLAngle * wSmooth, -1, 1),
    ParamBrowRAngle: clamp(motion.browRAngle * wSmooth, -1, 1),
    ParamBrowLForm: clamp(motion.browLForm * wSmooth, -1, 1),
    ParamBrowRForm: clamp(motion.browRForm * wSmooth, -1, 1),
    // Independent L/R eyelid smile, curvature, pupil focus & saccades
    ParamEyeLSmile: clamp((motion.eyeLSmile + open * 0.12) * wSmooth, 0, 1),
    ParamEyeRSmile: clamp((motion.eyeRSmile + open * 0.12) * wSmooth, 0, 1),
    ParamEyeLForm: clamp(motion.eyeLForm * wSmooth, -1, 1),
    ParamEyeRForm: clamp(motion.eyeRForm * wSmooth, -1, 1),
    ParamEyeBallX: clamp(motion.eyeBallX * wSmooth, -1, 1),
    ParamEyeBallY: clamp(motion.eyeBallY * wSmooth, -1, 1),
    ParamEyeBallForm: clamp(motion.eyeBallForm * wSmooth, -1, 1),
    ParamCheek: clamp((motion.cheek + open * 0.1) * wSmooth, 0, 1),
    ParamMouthOpenY: clamp(mouthOpen * w, 0, 1),
    ParamMouthForm: mouthForm * w,
    // Mao native 5-vowel blendshapes (sharp winner-take-most articulation)
    ParamA: clamp(frame.vowels.a * w, 0, 1),
    ParamI: clamp(frame.vowels.i * w, 0, 1),
    ParamU: clamp(frame.vowels.u * w, 0, 1),
    ParamE: clamp(frame.vowels.e * w, 0, 1),
    ParamO: clamp(frame.vowels.o * w, 0, 1),
    ParamMouthUp: mouthForm > 0 ? clamp(mouthForm * w, 0, 1) : 0,
    ParamMouthDown: mouthForm < 0 ? clamp(-mouthForm * w, 0, 1) : 0,
    ParamMouthAngry: mood === 'tsundere' ? clamp(0.76 * w, 0, 1) : 0,
    ParamMouthAngryLine: mood === 'tsundere' ? clamp(0.76 * w, 0, 1) : 0,
  };

  // Drive delicate asymmetric lids / winks / joyful crescent squints smoothly
  out.ParamEyeLOpen = clamp(1 + (motion.eyeLOpen - 1) * wSmooth, 0, 1.22);
  out.ParamEyeROpen = clamp(1 + (motion.eyeROpen - 1) * wSmooth, 0, 1.22);

  if (mood === 'surprised') {
    out.ParamEyeEffect = clamp(0.8 * wSmooth, 0, 1);
  } else if (mood === 'happy') {
    out.ParamEyeEffect = clamp((0.45 + phraseE * 0.45) * wSmooth, 0, 1);
  }

  return out;
}
