import {
  evaluateMotionAtTime,
  parseMotionJson,
  type ParsedMotion,
} from './motionEvaluator';
import { CubismPhysicsSolver } from './physicsSolver';
import {
  applyExpressionBlend,
  buildParameterDescriptors,
  convertExp3ToPreset,
  evaluateShowcaseSequence,
  EXTENDED_MOTION_CLIPS,
  HIYORI_EXPRESSION_PRESETS,
  MAO_EXTENDED_EXPRESSION_PRESETS,
} from './parameterUtils';
import {
  evaluateVtuberSpeechPose,
  type VtuberSpeechFrame,
} from './vtuberSpeechEngine';
import type {
  CubismCdi3Json,
  CubismCoreMoc,
  CubismCoreModel,
  CubismExpression3Json,
  CubismModel3Json,
  CubismMotion3Json,
  CubismPhysics3Json,
  CubismPose3Json,
  ExpressionPreset,
  ModelConfig,
  ModelStats,
  MotionClipOption,
  ParameterDescriptor,
} from './types';

const VERT_MAIN = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
uniform vec2 u_scale;
uniform vec2 u_offset;
varying vec2 v_texCoord;
varying vec2 v_screenUv;

void main() {
  vec2 ndc = (a_position + u_offset) * u_scale;
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_texCoord = vec2(a_texCoord.x, 1.0 - a_texCoord.y);
  v_screenUv = ndc * 0.5 + 0.5;
}
`;

const FRAG_MAIN = `
precision mediump float;
varying vec2 v_texCoord;
varying vec2 v_screenUv;
uniform sampler2D u_texture;
uniform sampler2D u_maskTexture;
uniform float u_opacity;
uniform vec4 u_multiplyColor;
uniform vec4 u_screenColor;
uniform float u_useMask;
uniform float u_invertMask;

void main() {
  vec4 texColor = texture2D(u_texture, v_texCoord);
  texColor.rgb = texColor.rgb * u_multiplyColor.rgb;
  texColor.rgb = (texColor.rgb + u_screenColor.rgb * texColor.a) - (texColor.rgb * u_screenColor.rgb);
  vec4 color = texColor * u_opacity;

  if (u_useMask > 0.5) {
    float maskAlpha = texture2D(u_maskTexture, v_screenUv).a;
    float factor = u_invertMask > 0.5 ? (1.0 - maskAlpha) : maskAlpha;
    color *= factor;
  }

  gl_FragColor = color;
}
`;

const VERT_MASK = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
uniform vec2 u_scale;
uniform vec2 u_offset;
varying vec2 v_texCoord;

void main() {
  vec2 ndc = (a_position + u_offset) * u_scale;
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_texCoord = vec2(a_texCoord.x, 1.0 - a_texCoord.y);
}
`;

const FRAG_MASK = `
precision mediump float;
varying vec2 v_texCoord;
uniform sampler2D u_texture;

void main() {
  float a = texture2D(u_texture, v_texCoord).a;
  gl_FragColor = vec4(1.0, 1.0, 1.0, a);
}
`;

const VERT_WIRE = `
attribute vec2 a_position;
uniform vec2 u_scale;
uniform vec2 u_offset;

void main() {
  vec2 ndc = (a_position + u_offset) * u_scale;
  gl_Position = vec4(ndc, 0.0, 1.0);
}
`;

const FRAG_WIRE = `
precision mediump float;
uniform vec4 u_color;

void main() {
  gl_FragColor = u_color;
}
`;

export interface LoadedModelPayload {
  descriptors: ParameterDescriptor[];
  expressions: ExpressionPreset[];
  motions: MotionClipOption[];
  stats: ModelStats;
  initialValues: Record<string, number>;
}

export interface RendererOptions {
  autoBlink: boolean;
  gazeTracking: boolean;
  physicsEnabled: boolean;
  showWireframe: boolean;
  showcaseMode: boolean;
  paused: boolean;
  zoom: number;
  offsetX: number;
  offsetY: number;
}

const MAO_EXPRESSION_LABELS: Record<string, { label: string; desc: string }> = {
  exp_01: { label: '默认平静', desc: '官方表情文件 exp_01.exp3.json' },
  exp_02: { label: '开心微笑', desc: '官方表情文件 exp_02.exp3.json' },
  exp_03: { label: '惊讶睁大', desc: '官方表情文件 exp_03.exp3.json' },
  exp_04: { label: '害羞红晕', desc: '官方表情文件 exp_04.exp3.json' },
  exp_05: { label: '生气鼓嘴', desc: '官方表情文件 exp_05.exp3.json' },
  exp_06: { label: '困倦眯眼', desc: '官方表情文件 exp_06.exp3.json' },
  exp_07: { label: '俏皮吐舌', desc: '官方表情文件 exp_07.exp3.json' },
  exp_08: { label: '魔法特效', desc: '官方表情文件 exp_08.exp3.json' },
};

const MOTION_LABELS: Record<string, string> = {
  Hiyori_m01: '待机呼吸 01',
  Hiyori_m02: '轻快点头 02',
  Hiyori_m04: '挥手互动 04',
  Hiyori_m05: '微笑摆姿 05',
  mtn_01: '待机施法 01',
  mtn_02: '兴奋挥棒 02',
  mtn_03: '优雅鞠躬 03',
};

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create WebGL shader');
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${log}`);
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext, vert: string, frag: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vert);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, frag);
  const program = gl.createProgram();
  if (!program) throw new Error('Failed to create WebGL program');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program link error: ${log}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return program;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load texture: ${url}`));
    img.src = url;
  });
}

function formatCoreVersion(v: number): string {
  const major = (v >> 24) & 0xff;
  const minor = (v >> 16) & 0xff;
  const patch = v & 0xffff;
  return `${major}.${minor}.${patch}`;
}

export class CubismWebGLRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private isSoftwareGl = false;
  private rendererBackend = 'WebGL';

  // Shader programs & locations
  private mainProgram: WebGLProgram;
  private maskProgram: WebGLProgram;
  private wireProgram: WebGLProgram;

  private mainLocs: {
    aPos: number;
    aUv: number;
    uScale: WebGLUniformLocation | null;
    uOffset: WebGLUniformLocation | null;
    uTex: WebGLUniformLocation | null;
    uMaskTex: WebGLUniformLocation | null;
    uOpacity: WebGLUniformLocation | null;
    uMul: WebGLUniformLocation | null;
    uScr: WebGLUniformLocation | null;
    uUseMask: WebGLUniformLocation | null;
    uInvMask: WebGLUniformLocation | null;
  };

  private maskLocs: {
    aPos: number;
    aUv: WebGLUniformLocation | number;
    uScale: WebGLUniformLocation | null;
    uOffset: WebGLUniformLocation | null;
    uTex: WebGLUniformLocation | null;
  };

  private wireLocs: {
    aPos: number;
    uScale: WebGLUniformLocation | null;
    uOffset: WebGLUniformLocation | null;
    uColor: WebGLUniformLocation | null;
  };

  // Reusable GPU buffers & mask FBO
  private posBuffer: WebGLBuffer;
  private uvBuffers: WebGLBuffer[] = [];
  private idxBuffers: WebGLBuffer[] = [];
  private wireIdxBuffers: WebGLBuffer[] = [];
  private maskFbo: WebGLFramebuffer;
  private maskTexture: WebGLTexture;
  private maskSize = 512;
  private slowRendererDetected = false;

  // Loaded model runtime state
  private moc: CubismCoreMoc | null = null;
  private model: CubismCoreModel | null = null;
  private textures: WebGLTexture[] = [];
  private paramIndexMap = new Map<string, number>();
  private partIndexMap = new Map<string, number>();
  private descriptors: ParameterDescriptor[] = [];
  private poseGroups: string[][] = [];
  private physicsSolver: CubismPhysicsSolver | null = null;
  private wireIndexCounts: number[] = [];
  private sortedDrawables: number[] = [];
  private modelBounds = { centerX: 0, centerY: 0, width: 1, height: 2 };

  // Interactive & animation state
  private manualOverrides = new Map<string, number>();
  private activeExpression: ExpressionPreset | null = null;
  private expressionWeight = 0;
  private activeMotion: { parsed: ParsedMotion; elapsed: number; id: string } | null = null;
  private gazeTargetX = 0;
  private gazeTargetY = 0;
  private gazeCurrentX = 0;
  private gazeCurrentY = 0;
  private gazeVelX = 0;
  private gazeVelY = 0;
  private blinkTimer = 2.4;
  private blinkPhase = 0;
  private breathTime = 0;
  private showcaseTime = 0;
  private speechSampler: ((dt: number) => Omit<VtuberSpeechFrame, 'speakingWeight'> | null) | null =
    null;
  private speechActive = false;
  private speechWeight = 0;
  private lastSpeechSample: Omit<VtuberSpeechFrame, 'speakingWeight'> | null = null;

  // Options & loop scheduling
  private options: RendererOptions = {
    autoBlink: true,
    gazeTracking: true,
    physicsEnabled: true,
    showWireframe: false,
    showcaseMode: false,
    paused: false,
    zoom: 2.35,
    offsetX: 0,
    offsetY: -0.45,
  };

  private rafId: number | null = null;
  private timerId: number | null = null;
  private lastFrameTs = 0;
  private disposed = false;
  private onParametersSample?: (values: Record<string, number>) => void;
  private lastSamplePushTs = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onParametersSample?: (values: Record<string, number>) => void
  ) {
    this.canvas = canvas;
    this.onParametersSample = onParametersSample;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      throw new Error('当前浏览器不支持 WebGL 上下文，无法初始化 Live2D Cubism 渲染器。');
    }
    this.gl = gl;

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const rendererStr = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
      this.rendererBackend = rendererStr;
      this.isSoftwareGl = /swiftshader|llvmpipe|software|angle.*swift/i.test(rendererStr);
    }

    this.maskSize = this.isSoftwareGl ? 256 : 512;

    this.mainProgram = createProgram(gl, VERT_MAIN, FRAG_MAIN);
    this.maskProgram = createProgram(gl, VERT_MASK, FRAG_MASK);
    this.wireProgram = createProgram(gl, VERT_WIRE, FRAG_WIRE);

    this.mainLocs = {
      aPos: gl.getAttribLocation(this.mainProgram, 'a_position'),
      aUv: gl.getAttribLocation(this.mainProgram, 'a_texCoord'),
      uScale: gl.getUniformLocation(this.mainProgram, 'u_scale'),
      uOffset: gl.getUniformLocation(this.mainProgram, 'u_offset'),
      uTex: gl.getUniformLocation(this.mainProgram, 'u_texture'),
      uMaskTex: gl.getUniformLocation(this.mainProgram, 'u_maskTexture'),
      uOpacity: gl.getUniformLocation(this.mainProgram, 'u_opacity'),
      uMul: gl.getUniformLocation(this.mainProgram, 'u_multiplyColor'),
      uScr: gl.getUniformLocation(this.mainProgram, 'u_screenColor'),
      uUseMask: gl.getUniformLocation(this.mainProgram, 'u_useMask'),
      uInvMask: gl.getUniformLocation(this.mainProgram, 'u_invertMask'),
    };

    this.maskLocs = {
      aPos: gl.getAttribLocation(this.maskProgram, 'a_position'),
      aUv: gl.getAttribLocation(this.maskProgram, 'a_texCoord'),
      uScale: gl.getUniformLocation(this.maskProgram, 'u_scale'),
      uOffset: gl.getUniformLocation(this.maskProgram, 'u_offset'),
      uTex: gl.getUniformLocation(this.maskProgram, 'u_texture'),
    };

    this.wireLocs = {
      aPos: gl.getAttribLocation(this.wireProgram, 'a_position'),
      uScale: gl.getUniformLocation(this.wireProgram, 'u_scale'),
      uOffset: gl.getUniformLocation(this.wireProgram, 'u_offset'),
      uColor: gl.getUniformLocation(this.wireProgram, 'u_color'),
    };

    const posBuffer = gl.createBuffer();
    const maskFbo = gl.createFramebuffer();
    const maskTexture = gl.createTexture();
    if (!posBuffer || !maskFbo || !maskTexture) {
      throw new Error('Failed to initialize WebGL buffers');
    }
    this.posBuffer = posBuffer;
    this.maskFbo = maskFbo;
    this.maskTexture = maskTexture;

    this.setupMaskFramebuffer();
  }

  private setupMaskFramebuffer(): void {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.maskTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      this.maskSize,
      this.maskSize,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.maskTexture,
      0
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  public setOptions(patch: Partial<RendererOptions>): void {
    const wasShowcase = this.options.showcaseMode;
    this.options = { ...this.options, ...patch };
    if (!wasShowcase && this.options.showcaseMode) {
      this.showcaseTime = 0;
      this.activeMotion = null;
      this.activeExpression = null;
      this.manualOverrides.clear();
    }
    this.requestRender();
  }

  public setGazeTarget(normX: number, normY: number): void {
    this.gazeTargetX = Math.max(-1, Math.min(1, normX));
    this.gazeTargetY = Math.max(-1, Math.min(1, normY));
    if (this.isSoftwareGl) {
      this.gazeCurrentX = this.gazeTargetX;
      this.gazeCurrentY = this.gazeTargetY;
      this.requestRender();
    }
  }

  public setParameterValue(id: string, value: number): void {
    const idx = this.paramIndexMap.get(id);
    if (idx === undefined || !this.model) return;
    const min = this.model.parameters.minimumValues[idx];
    const max = this.model.parameters.maximumValues[idx];
    const clamped = Math.max(min, Math.min(max, value));
    this.manualOverrides.set(id, clamped);
    this.activeMotion = null;
    if (this.options.showcaseMode) {
      this.options.showcaseMode = false;
    }
    this.requestRender();
  }

  public applyExpression(preset: ExpressionPreset | null): void {
    this.activeMotion = null;
    this.activeExpression = preset;
    this.expressionWeight = preset ? (this.isSoftwareGl ? 1 : 0.15) : 0;
    if (preset) {
      // Clear conflicting manual overrides so preset is immediately visible
      for (const p of preset.parameters) {
        this.manualOverrides.delete(p.id);
      }
    }
    this.requestRender();
  }

  public applyDirectPose(paramValues: Record<string, number>): void {
    this.activeMotion = null;
    this.activeExpression = null;
    this.manualOverrides.clear();
    for (const [id, value] of Object.entries(paramValues)) {
      const idx = this.paramIndexMap.get(id);
      if (idx !== undefined && this.model) {
        const min = this.model.parameters.minimumValues[idx];
        const max = this.model.parameters.maximumValues[idx];
        this.manualOverrides.set(id, Math.max(min, Math.min(max, value)));
      }
    }
    this.requestRender();
  }

  public playMotion(clip: MotionClipOption): void {
    this.manualOverrides.clear();
    this.activeExpression = null;
    this.activeMotion = {
      parsed: parseMotionJson(clip.data),
      elapsed: 0,
      id: clip.id,
    };
    this.requestRender();
  }

  public setSpeechSampler(
    sampler: ((dt: number) => Omit<VtuberSpeechFrame, 'speakingWeight'> | null) | null
  ): void {
    this.speechSampler = sampler;
  }

  public setSpeechActive(active: boolean): void {
    this.speechActive = active;
    if (active) {
      this.activeMotion = null;
      this.options.showcaseMode = false;
      this.options.paused = false;
      this.manualOverrides.clear();
      if (this.isSoftwareGl) {
        this.speechWeight = Math.max(this.speechWeight, 0.85);
      }
    }
    this.requestRender();
  }

  public resetAllParameters(): void {
    this.manualOverrides.clear();
    this.activeExpression = null;
    this.activeMotion = null;
    this.gazeTargetX = 0;
    this.gazeTargetY = 0;
    this.gazeCurrentX = 0;
    this.gazeCurrentY = 0;
    this.gazeVelX = 0;
    this.gazeVelY = 0;
    this.physicsSolver?.reset();
    if (this.model) {
      for (let i = 0; i < this.model.parameters.count; i++) {
        this.model.parameters.values[i] = this.model.parameters.defaultValues[i];
      }
      this.applyDefaultPoseExclusivity();
      this.model.update();
    }
    this.pushParameterSnapshot(true);
    this.requestRender();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr =
      this.isSoftwareGl || this.slowRendererDetected
        ? 1
        : Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      if (this.model && (this.isSoftwareGl || this.options.paused)) {
        this.drawFrame();
      }
    }
  }

  public async loadModel(config: ModelConfig): Promise<LoadedModelPayload> {
    const Core = window.Live2DCubismCore;
    if (!Core) {
      throw new Error('Live2D Cubism Core 运行时未加载，请刷新页面重试。');
    }

    this.releaseModelResources();

    const modelJsonRes = await fetch(`${config.basePath}/${config.modelFile}`);
    if (!modelJsonRes.ok) {
      throw new Error(`无法加载模型清单 ${config.modelFile}`);
    }
    const modelJson = (await modelJsonRes.json()) as CubismModel3Json;

    const mocRes = await fetch(`${config.basePath}/${modelJson.FileReferences.Moc}`);
    if (!mocRes.ok) {
      throw new Error(`无法加载模型二进制文件 ${modelJson.FileReferences.Moc}`);
    }
    const mocBuffer = await mocRes.arrayBuffer();
    const moc = Core.Moc.fromArrayBuffer(mocBuffer);
    if (!moc) {
      throw new Error('Cubism Core 无法解析 .moc3 文件。');
    }
    const model = Core.Model.fromMoc(moc);
    if (!model) {
      moc.release();
      throw new Error('Cubism Core 无法实例化角色模型。');
    }

    this.moc = moc;
    this.model = model;

    // Upload textures with premultiplied alpha (downscale to 1024px on software WebGL)
    const gl = this.gl;
    const loadedTextures: WebGLTexture[] = [];
    for (const texRelPath of modelJson.FileReferences.Textures) {
      const img = await loadImage(`${config.basePath}/${texRelPath}`);
      let source: TexImageSource = img;
      if (this.isSoftwareGl && img.width > 1024) {
        const off = document.createElement('canvas');
        off.width = 1024;
        off.height = 1024;
        const ctx2d = off.getContext('2d');
        if (ctx2d) {
          ctx2d.drawImage(img, 0, 0, 1024, 1024);
          source = off;
        }
      }
      const tex = gl.createTexture();
      if (!tex) throw new Error('Failed to create WebGL texture');
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        this.isSoftwareGl ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (!this.isSoftwareGl) {
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      loadedTextures.push(tex);
    }
    this.textures = loadedTextures;

    // Build index maps
    this.paramIndexMap.clear();
    for (let i = 0; i < model.parameters.count; i++) {
      this.paramIndexMap.set(model.parameters.ids[i], i);
    }
    this.partIndexMap.clear();
    for (let i = 0; i < model.parts.count; i++) {
      this.partIndexMap.set(model.parts.ids[i], i);
    }

    // Load optional metadata files in parallel
    const fetchOptionalJson = async <T>(rel?: string): Promise<T | null> => {
      if (!rel) return null;
      try {
        const res = await fetch(`${config.basePath}/${rel}`);
        return res.ok ? ((await res.json()) as T) : null;
      } catch {
        return null;
      }
    };

    const [cdiJson, poseJson, physicsJson] = await Promise.all([
      fetchOptionalJson<CubismCdi3Json>(modelJson.FileReferences.DisplayInfo),
      fetchOptionalJson<CubismPose3Json>(modelJson.FileReferences.Pose),
      fetchOptionalJson<CubismPhysics3Json>(modelJson.FileReferences.Physics),
    ]);

    this.descriptors = buildParameterDescriptors(
      model.parameters.ids,
      model.parameters.minimumValues,
      model.parameters.maximumValues,
      model.parameters.defaultValues,
      cdiJson
    );

    this.poseGroups = poseJson?.Groups
      ? poseJson.Groups.map((grp) => grp.map((item) => item.Id))
      : [];
    this.physicsSolver = physicsJson ? new CubismPhysicsSolver(physicsJson) : null;

    // Load expressions (.exp3.json + extended presets for Mao, official + extended presets for Hiyori)
    let expressions: ExpressionPreset[] = [];
    if (modelJson.FileReferences.Expressions && modelJson.FileReferences.Expressions.length > 0) {
      const loadedExps = await Promise.all(
        modelJson.FileReferences.Expressions.map(async (entry) => {
          const data = await fetchOptionalJson<CubismExpression3Json>(entry.File);
          if (!data) return null;
          const meta = MAO_EXPRESSION_LABELS[entry.Name];
          return convertExp3ToPreset(
            entry.Name,
            meta?.label || entry.Name,
            meta?.desc || entry.File,
            data
          );
        })
      );
      const officialExps = loadedExps.filter((e): e is ExpressionPreset => e !== null);
      expressions =
        config.id === 'Mao'
          ? [...officialExps, ...MAO_EXTENDED_EXPRESSION_PRESETS]
          : officialExps;
    } else {
      expressions = HIYORI_EXPRESSION_PRESETS;
    }

    // Load up to 4 official motion3.json clips that exist locally, then append extended custom clips
    const motions: MotionClipOption[] = [];
    const motionGroups = modelJson.FileReferences.Motions || {};
    for (const [groupName, entries] of Object.entries(motionGroups)) {
      for (const entry of entries) {
        if (motions.length >= 4) break;
        const data = await fetchOptionalJson<CubismMotion3Json>(entry.File);
        if (!data) continue;
        const baseName = entry.File.split('/').pop()?.replace('.motion3.json', '') || entry.File;
        motions.push({
          id: baseName,
          label: MOTION_LABELS[baseName] || baseName,
          group: groupName,
          file: entry.File,
          duration: data.Meta.Duration,
          source: 'official',
          data,
        });
      }
    }
    motions.push(...EXTENDED_MOTION_CLIPS);

    // Upload static UV, triangle index, and wireframe index buffers once per model
    const d = model.drawables;
    this.uvBuffers = [];
    this.idxBuffers = [];
    this.wireIdxBuffers = [];
    this.wireIndexCounts = [];
    this.sortedDrawables = Array.from({ length: d.count }, (_, i) => i);
    let maskedCount = 0;
    let totalVertices = 0;
    let totalTriangles = 0;

    for (let i = 0; i < d.count; i++) {
      if (d.maskCounts[i] > 0) maskedCount++;
      totalVertices += d.vertexCounts[i];
      const triIndices = d.indices[i];
      totalTriangles += Math.floor(triIndices.length / 3);

      const uvBuf = gl.createBuffer();
      const idxBuf = gl.createBuffer();
      const wireBuf = gl.createBuffer();
      if (!uvBuf || !idxBuf || !wireBuf) {
        throw new Error('Failed to allocate static drawable WebGL buffers');
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, d.vertexUvs[i], gl.STATIC_DRAW);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triIndices, gl.STATIC_DRAW);

      const lineIndices = new Uint16Array(triIndices.length * 2);
      let k = 0;
      for (let t = 0; t + 2 < triIndices.length; t += 3) {
        const a = triIndices[t];
        const b = triIndices[t + 1];
        const c = triIndices[t + 2];
        lineIndices[k++] = a;
        lineIndices[k++] = b;
        lineIndices[k++] = b;
        lineIndices[k++] = c;
        lineIndices[k++] = c;
        lineIndices[k++] = a;
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, lineIndices, gl.STATIC_DRAW);

      this.uvBuffers.push(uvBuf);
      this.idxBuffers.push(idxBuf);
      this.wireIdxBuffers.push(wireBuf);
      this.wireIndexCounts.push(lineIndices.length);
    }

    this.manualOverrides.clear();
    this.activeExpression = null;
    this.activeMotion = null;
    this.applyDefaultPoseExclusivity();
    model.update();

    // Compute exact visible vertex bounding box for accurate auto-framing
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < d.count; i++) {
      const isVisible = (d.dynamicFlags[i] & 0x01) !== 0;
      if (!isVisible || d.opacities[i] <= 0.05) continue;
      const verts = d.vertexPositions[i];
      for (let v = 0; v + 1 < verts.length; v += 2) {
        const vx = verts[v];
        const vy = verts[v + 1];
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
      }
    }
    if (Number.isFinite(minX) && Number.isFinite(maxY) && maxY - minY > 0.1) {
      this.modelBounds = {
        centerX: (minX + maxX) * 0.5,
        centerY: (minY + maxY) * 0.5,
        width: maxX - minX,
        height: maxY - minY,
      };
    } else {
      const h =
        model.canvasinfo.PixelsPerUnit > 0
          ? model.canvasinfo.CanvasHeight / model.canvasinfo.PixelsPerUnit
          : 2.0;
      this.modelBounds = { centerX: 0, centerY: 0, width: h * 0.6, height: h };
    }

    const initialValues: Record<string, number> = {};
    for (let i = 0; i < model.parameters.count; i++) {
      initialValues[model.parameters.ids[i]] = model.parameters.values[i];
    }

    const stats: ModelStats = {
      coreVersion: formatCoreVersion(Core.Version.csmGetVersion()),
      modelName: config.name,
      drawableCount: d.count,
      maskedDrawableCount: maskedCount,
      totalVertices,
      totalTriangles,
      parameterCount: model.parameters.count,
      textureCount: loadedTextures.length,
      rendererBackend: this.isSoftwareGl ? 'WebGL (SwiftShader)' : this.rendererBackend || 'WebGL',
    };

    this.resize();
    this.drawFrame();
    this.startLoop();

    return {
      descriptors: this.descriptors,
      expressions,
      motions,
      stats,
      initialValues,
    };
  }

  private applyDefaultPoseExclusivity(): void {
    if (!this.model) return;
    for (const group of this.poseGroups) {
      group.forEach((partId, idx) => {
        const partIndex = this.partIndexMap.get(partId);
        if (partIndex !== undefined && this.model) {
          this.model.parts.opacities[partIndex] = idx === 0 ? 1.0 : 0.0;
        }
      });
    }
  }

  private stepSimulation(dt: number): void {
    if (!this.model) return;
    const params = this.model.parameters;

    // 1. Reset parameters to defaults before layering
    for (let i = 0; i < params.count; i++) {
      params.values[i] = params.defaultValues[i];
    }

    // 2. Apply subtle natural breathing
    this.breathTime += dt;
    const breathIdx = this.paramIndexMap.get('ParamBreath');
    if (breathIdx !== undefined) {
      params.values[breathIdx] = (Math.sin(this.breathTime * 1.9) + 1) * 0.5;
    }

    // 3. Layer active motion3.json OR showcase sequence
    if (this.options.showcaseMode) {
      this.showcaseTime += dt;
      const pose = evaluateShowcaseSequence(this.showcaseTime);
      for (const [id, val] of Object.entries(pose)) {
        const idx = this.paramIndexMap.get(id);
        if (idx !== undefined) {
          params.values[idx] = Math.max(
            params.minimumValues[idx],
            Math.min(params.maximumValues[idx], val)
          );
        }
      }
      this.applyDefaultPoseExclusivity();
    } else if (this.activeMotion) {
      this.activeMotion.elapsed += dt;
      const evalResult = evaluateMotionAtTime(this.activeMotion.parsed, this.activeMotion.elapsed);
      const setClamped = (paramId: string, val: number) => {
        const idx = this.paramIndexMap.get(paramId);
        if (idx !== undefined) {
          params.values[idx] = Math.max(
            params.minimumValues[idx],
            Math.min(params.maximumValues[idx], val)
          );
        }
      };

      const hasMouthOpenY = this.paramIndexMap.has('ParamMouthOpenY');
      const hasMouthForm = this.paramIndexMap.has('ParamMouthForm');

      for (const [id, val] of Object.entries(evalResult.parameters)) {
        if (this.paramIndexMap.has(id)) {
          setClamped(id, val);
        } else if (id === 'ParamMouthOpenY' && !hasMouthOpenY) {
          setClamped('ParamA', val);
        } else if (id === 'ParamMouthForm' && !hasMouthForm) {
          if (val >= 0) {
            setClamped('ParamMouthUp', val);
            setClamped('ParamMouthDown', 0);
          } else {
            setClamped('ParamMouthUp', 0);
            setClamped('ParamMouthDown', -val);
          }
        }
      }
      for (const [partId, opacity] of Object.entries(evalResult.partOpacities)) {
        const pIdx = this.partIndexMap.get(partId);
        if (pIdx !== undefined) {
          this.model.parts.opacities[pIdx] = opacity;
        }
      }
      if (evalResult.finished) {
        this.activeMotion = null;
      }
    } else {
      this.applyDefaultPoseExclusivity();
    }

    // 4. Layer active expression preset smoothly
    if (this.activeExpression && !this.options.showcaseMode) {
      this.expressionWeight = Math.min(1, this.expressionWeight + dt * 4.5);
      for (const item of this.activeExpression.parameters) {
        const idx = this.paramIndexMap.get(item.id);
        if (idx !== undefined) {
          params.values[idx] = applyExpressionBlend(
            params.values[idx],
            item.value,
            item.blend,
            this.expressionWeight,
            params.minimumValues[idx],
            params.maximumValues[idx]
          );
        }
      }
    }

    // 5. Layer critically-damped gaze tracking + gentle living idle float when idle
    if (!this.options.showcaseMode && !this.activeMotion) {
      const addIfNotManual = (id: string, delta: number) => {
        if (this.manualOverrides.has(id)) return;
        const idx = this.paramIndexMap.get(id);
        if (idx !== undefined) {
          params.values[idx] = Math.max(
            params.minimumValues[idx],
            Math.min(params.maximumValues[idx], params.values[idx] + delta)
          );
        }
      };

      // Refined living standby nuance: composed posture with rich micro-expression life
      // (subtle asymmetric brows, independent eye micro-glances, delicate eyelid/mouth/wrist breathing)
      const tIdle = this.breathTime;
      const idleScale = this.speechWeight > 0.01 ? 1 - this.speechWeight : 1;
      if (idleScale > 0.01) {
        addIfNotManual('ParamAngleX', (Math.sin(tIdle * 0.58) * 3.8 + Math.sin(tIdle * 0.29 + 1.1) * 1.8) * idleScale);
        addIfNotManual('ParamAngleY', (Math.sin(tIdle * 0.86 + 0.4) * 2.5 + Math.cos(tIdle * 0.43) * 1.1) * idleScale);
        addIfNotManual('ParamAngleZ', (Math.sin(tIdle * 0.52 + 0.9) * 3.2 + Math.sin(tIdle * 1.04) * 1.0) * idleScale);
        addIfNotManual('ParamBodyAngleX', Math.sin(tIdle * 0.58 - 0.3) * 1.8 * idleScale);
        addIfNotManual('ParamBodyAngleY', Math.sin(tIdle * 0.86 + 0.15) * 1.4 * idleScale);
        addIfNotManual('ParamBodyAngleZ', Math.sin(tIdle * 0.52 + 0.6) * 2.0 * idleScale);
        addIfNotManual('ParamShoulder', Math.sin(tIdle * 1.9 - 0.2) * 0.16 * idleScale);
        addIfNotManual('ParamArmLA', Math.sin(tIdle * 0.68 + 0.4) * 1.8 * idleScale);
        addIfNotManual('ParamArmRA', Math.sin(tIdle * 0.68 + 2.3) * 1.8 * idleScale);
        addIfNotManual('ParamHandL', Math.sin(tIdle * 0.95 + 0.8) * 0.24 * idleScale);
        addIfNotManual('ParamHandR', Math.cos(tIdle * 0.92 + 0.2) * 0.24 * idleScale);
        addIfNotManual('ParamLeftShoulderUp', Math.sin(tIdle * 1.9 - 0.2) * 1.4 * idleScale);
        addIfNotManual('ParamRightShoulderUp', Math.sin(tIdle * 1.9 + 0.1) * 1.4 * idleScale);
        addIfNotManual('ParamArmLA01', Math.sin(tIdle * 0.68 + 0.4) * 2.6 * idleScale);
        addIfNotManual('ParamArmLA02', Math.sin(tIdle * 0.68 - 0.15) * 2.0 * idleScale);
        addIfNotManual('ParamArmLA03', Math.sin(tIdle * 0.95 + 0.7) * 2.2 * idleScale);
        addIfNotManual('ParamArmRA01', Math.sin(tIdle * 0.68 + 2.3) * 2.6 * idleScale);
        addIfNotManual('ParamArmRA02', Math.sin(tIdle * 0.68 + 1.75) * 2.0 * idleScale);
        addIfNotManual('ParamArmRA03', Math.cos(tIdle * 0.92 + 0.1) * 2.2 * idleScale);

        // Micro-expressions when no static expression preset is overriding the face
        if (!this.activeExpression) {
          const microGlance =
            Math.pow(Math.max(0, Math.sin(tIdle * 0.55 + 0.8)), 5) *
            0.38 *
            (Math.sin(tIdle * 0.27) >= 0 ? 1 : -1);
          const microBrowAsym = Math.sin(tIdle * 0.44 + 0.5) * 0.14;
          addIfNotManual('ParamEyeBallX', microGlance * idleScale);
          addIfNotManual('ParamEyeBallY', Math.sin(tIdle * 0.72 + 1.4) * 0.12 * idleScale);
          addIfNotManual('ParamBrowLY', (Math.sin(tIdle * 0.85) * 0.1 + microBrowAsym) * idleScale);
          addIfNotManual('ParamBrowRY', (Math.sin(tIdle * 0.85 + 0.3) * 0.1 - microBrowAsym * 0.45) * idleScale);
          addIfNotManual('ParamBrowLAngle', Math.sin(tIdle * 0.54 + 0.2) * 0.1 * idleScale);
          addIfNotManual('ParamBrowRAngle', Math.sin(tIdle * 0.54 + 0.6) * 0.08 * idleScale);
          addIfNotManual('ParamBrowLForm', Math.sin(tIdle * 0.62) * 0.12 * idleScale);
          addIfNotManual('ParamBrowRForm', Math.sin(tIdle * 0.62 + 0.4) * 0.1 * idleScale);
          addIfNotManual('ParamEyeLSmile', Math.max(0, Math.sin(tIdle * 0.66)) * 0.12 * idleScale);
          addIfNotManual('ParamEyeRSmile', Math.max(0, Math.sin(tIdle * 0.66 + 0.15)) * 0.12 * idleScale);
          addIfNotManual('ParamMouthForm', Math.sin(tIdle * 0.62 + 0.4) * 0.12 * idleScale);
        }
      }

      if (this.options.gazeTracking) {
        // Critically-damped 2nd-order spring for silky mouse gaze tracking (composed, natural angles)
        const safeDt = Math.min(dt, 0.05);
        const omega = 9.0;
        const ax = omega * omega * (this.gazeTargetX - this.gazeCurrentX) - 2 * omega * this.gazeVelX;
        const ay = omega * omega * (this.gazeTargetY - this.gazeCurrentY) - 2 * omega * this.gazeVelY;
        this.gazeVelX += ax * safeDt;
        this.gazeVelY += ay * safeDt;
        this.gazeCurrentX = Math.max(-1, Math.min(1, this.gazeCurrentX + this.gazeVelX * safeDt));
        this.gazeCurrentY = Math.max(-1, Math.min(1, this.gazeCurrentY + this.gazeVelY * safeDt));

        addIfNotManual('ParamAngleX', this.gazeCurrentX * 22);
        addIfNotManual('ParamAngleY', this.gazeCurrentY * 18);
        addIfNotManual('ParamAngleZ', this.gazeCurrentX * 6 + this.gazeCurrentX * this.gazeCurrentY * -6);
        addIfNotManual('ParamEyeBallX', this.gazeCurrentX * 0.85);
        addIfNotManual('ParamEyeBallY', this.gazeCurrentY * 0.72);
        addIfNotManual('ParamBodyAngleX', this.gazeCurrentX * 6);
        addIfNotManual('ParamBodyAngleY', this.gazeCurrentY * 3.8);
        addIfNotManual('ParamBodyAngleZ', this.gazeCurrentX * 3.8);
      }
    }

    // 5.5. Layer live VTuber TTS lip-sync & smooth energetic head/body/limb performance
    const liveSpeech = this.speechSampler ? this.speechSampler(dt) : null;
    if (liveSpeech) {
      this.lastSpeechSample = liveSpeech;
      this.speechWeight = Math.min(1, this.speechWeight + dt * 3.4);
    } else {
      this.speechWeight = Math.max(0, this.speechWeight - dt * 2.4);
      if (this.speechWeight <= 0.001) {
        this.lastSpeechSample = null;
      }
    }

    if (this.speechWeight > 0.001 && this.lastSpeechSample) {
      const speechPose = evaluateVtuberSpeechPose({
        ...this.lastSpeechSample,
        speakingWeight: this.speechWeight,
      });
      const w = this.speechWeight;
      const wSmooth = w * w * (3 - 2 * w);
      const additiveIds = new Set([
        'ParamAngleX',
        'ParamAngleY',
        'ParamAngleZ',
        'ParamBodyAngleX',
        'ParamBodyAngleY',
        'ParamBodyAngleZ',
        'ParamShoulder',
        'ParamArmLA',
        'ParamArmRA',
        'ParamHandL',
        'ParamHandR',
        'ParamLeg',
        'ParamLeftShoulderUp',
        'ParamRightShoulderUp',
        'ParamArmLA01',
        'ParamArmLA02',
        'ParamArmLA03',
        'ParamHandLA',
        'ParamArmRA01',
        'ParamArmRA02',
        'ParamArmRA03',
        'ParamHandRA',
        'ParamWandRotate',
        'ParamAllX',
        'ParamAllY',
        'ParamAllRotate',
        'ParamEyeBallX',
        'ParamEyeBallY',
      ]);
      const crispMouthIds = new Set([
        'ParamMouthOpenY',
        'ParamMouthForm',
        'ParamA',
        'ParamI',
        'ParamU',
        'ParamE',
        'ParamO',
        'ParamMouthUp',
        'ParamMouthDown',
        'ParamMouthAngry',
      ]);
      const multiplicativeEyeIds = new Set(['ParamEyeLOpen', 'ParamEyeROpen']);

      for (const [id, val] of Object.entries(speechPose)) {
        if (this.manualOverrides.has(id)) continue;
        const idx = this.paramIndexMap.get(id);
        if (idx === undefined) continue;
        const min = params.minimumValues[idx];
        const max = params.maximumValues[idx];
        if (additiveIds.has(id)) {
          // Gently blend energetic speech choreography with subtle mouse gaze tracking
          const base = params.values[idx] * (1 - wSmooth * 0.78);
          params.values[idx] = Math.max(min, Math.min(max, base + val));
        } else if (multiplicativeEyeIds.has(id)) {
          params.values[idx] = Math.max(min, Math.min(max, params.values[idx] * val));
        } else if (crispMouthIds.has(id)) {
          params.values[idx] = Math.max(
            min,
            Math.min(max, params.values[idx] * (1 - w) + val)
          );
        } else {
          params.values[idx] = Math.max(
            min,
            Math.min(max, params.values[idx] * (1 - wSmooth) + val)
          );
        }
      }
    }

    // 6. Apply direct manual parameter slider overrides
    for (const [id, val] of this.manualOverrides.entries()) {
      const idx = this.paramIndexMap.get(id);
      if (idx !== undefined) {
        params.values[idx] = val;
      }
    }

    // 7. Apply natural eye blink unless user manually overrode eye open or closed-eye smile is active
    if (this.options.autoBlink && !this.options.showcaseMode) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0 && this.blinkPhase === 0) {
        this.blinkPhase = 0.001;
      }
      if (this.blinkPhase > 0) {
        this.blinkPhase += dt * 5.2;
        const blinkOpen =
          this.blinkPhase < 1
            ? 1 - this.blinkPhase
            : this.blinkPhase < 2
              ? this.blinkPhase - 1
              : 1;
        if (this.blinkPhase >= 2) {
          this.blinkPhase = 0;
          this.blinkTimer = 2.6 + (Math.sin(this.breathTime * 7.3) + 1) * 1.4;
        }
        const applyBlink = (id: string) => {
          if (this.manualOverrides.has(id)) return;
          const idx = this.paramIndexMap.get(id);
          if (idx !== undefined) {
            params.values[idx] *= Math.max(0, Math.min(1, blinkOpen));
          }
        };
        applyBlink('ParamEyeLOpen');
        applyBlink('ParamEyeROpen');
      }
    }

    // 8. Run real Cubism .physics3.json spring-pendulum physics
    if (this.options.physicsEnabled && this.physicsSolver) {
      this.physicsSolver.evaluate(dt, {
        get: (id) => {
          const idx = this.paramIndexMap.get(id);
          return idx !== undefined ? params.values[idx] : undefined;
        },
        getRange: (id) => {
          const idx = this.paramIndexMap.get(id);
          if (idx === undefined) return undefined;
          return {
            min: params.minimumValues[idx],
            max: params.maximumValues[idx],
            def: params.defaultValues[idx],
          };
        },
        set: (id, value) => {
          if (this.manualOverrides.has(id)) return;
          const idx = this.paramIndexMap.get(id);
          if (idx !== undefined) {
            params.values[idx] = value;
          }
        },
      });
    }

    // 9. Update Live2D Cubism Core vertex deformations
    this.model.update();
    this.pushParameterSnapshot(false);
  }

  private pushParameterSnapshot(force: boolean): void {
    if (!this.onParametersSample || !this.model) return;
    const now = performance.now();
    if (!force && now - this.lastSamplePushTs < 200) return;
    this.lastSamplePushTs = now;
    const snapshot: Record<string, number> = {};
    const params = this.model.parameters;
    for (let i = 0; i < params.count; i++) {
      snapshot[params.ids[i]] = params.values[i];
    }
    this.onParametersSample(snapshot);
  }

  private computeProjection(): { scaleX: number; scaleY: number; offsetX: number; offsetY: number } {
    const aspect = Math.max(this.canvas.width, 1) / Math.max(this.canvas.height, 1);
    const modelHeight = Math.max(this.modelBounds.height, 0.25);
    const baseScaleY = 1.84 / modelHeight;
    const scaleY = baseScaleY * this.options.zoom;
    const scaleX = scaleY / aspect;
    return {
      scaleX,
      scaleY,
      offsetX: -this.modelBounds.centerX + this.options.offsetX * modelHeight,
      offsetY: -this.modelBounds.centerY + this.options.offsetY * modelHeight,
    };
  }

  private renderMaskSet(
    maskIndices: Int32Array,
    maskCount: number,
    proj: { scaleX: number; scaleY: number; offsetX: number; offsetY: number }
  ): void {
    const gl = this.gl;
    const drawables = this.model!.drawables;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFbo);
    gl.viewport(0, 0, this.maskSize, this.maskSize);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.maskProgram);
    gl.uniform2f(this.maskLocs.uScale, proj.scaleX, proj.scaleY);
    gl.uniform2f(this.maskLocs.uOffset, proj.offsetX, proj.offsetY);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(this.maskLocs.uTex, 0);

    for (let m = 0; m < maskCount; m++) {
      const mIdx = maskIndices[m];
      if (mIdx < 0 || mIdx >= drawables.count) continue;
      if (drawables.opacities[mIdx] <= 0.001) continue;
      const texIdx = drawables.textureIndices[mIdx];
      const tex = this.textures[texIdx];
      if (!tex) continue;

      gl.bindTexture(gl.TEXTURE_2D, tex);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, drawables.vertexPositions[mIdx], gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(this.maskLocs.aPos);
      gl.vertexAttribPointer(this.maskLocs.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffers[mIdx]);
      gl.enableVertexAttribArray(this.maskLocs.aUv as number);
      gl.vertexAttribPointer(this.maskLocs.aUv as number, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuffers[mIdx]);
      gl.drawElements(gl.TRIANGLES, drawables.indexCounts[mIdx], gl.UNSIGNED_SHORT, 0);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  private drawFrame(): void {
    if (!this.model) return;
    const gl = this.gl;
    const drawables = this.model.drawables;
    const proj = this.computeProjection();

    // Sort drawables by live Cubism renderOrders
    const renderOrders = drawables.renderOrders;
    this.sortedDrawables.sort((a, b) => renderOrders[a] - renderOrders[b]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);

    let lastMaskKey = '';

    for (let s = 0; s < this.sortedDrawables.length; s++) {
      const i = this.sortedDrawables[s];
      const isVisible = (drawables.dynamicFlags[i] & 0x01) !== 0;
      const opacity = drawables.opacities[i];
      if (!isVisible || opacity <= 0.001 || drawables.indexCounts[i] === 0) continue;

      const texIdx = drawables.textureIndices[i];
      const tex = this.textures[texIdx];
      if (!tex) continue;

      const maskCount = drawables.maskCounts[i];
      const useMask = maskCount > 0;
      const constFlags = drawables.constantFlags[i];
      const isInvertedMask = (constFlags & 0x08) !== 0;

      if (useMask) {
        const maskList = drawables.masks[i];
        let key = '';
        for (let m = 0; m < maskCount; m++) {
          key += m === 0 ? `${maskList[m]}` : `,${maskList[m]}`;
        }
        if (key !== lastMaskKey) {
          this.renderMaskSet(maskList, maskCount, proj);
          lastMaskKey = key;
        }
      }

      // Bind main shader & uniforms
      gl.useProgram(this.mainProgram);
      gl.uniform2f(this.mainLocs.uScale, proj.scaleX, proj.scaleY);
      gl.uniform2f(this.mainLocs.uOffset, proj.offsetX, proj.offsetY);
      gl.uniform1f(this.mainLocs.uOpacity, opacity);
      gl.uniform1f(this.mainLocs.uUseMask, useMask ? 1.0 : 0.0);
      gl.uniform1f(this.mainLocs.uInvMask, isInvertedMask ? 1.0 : 0.0);

      const cOff = i * 4;
      const mul = drawables.multiplyColors;
      const scr = drawables.screenColors;
      if (mul && mul.length >= cOff + 4) {
        gl.uniform4f(this.mainLocs.uMul, mul[cOff], mul[cOff + 1], mul[cOff + 2], mul[cOff + 3]);
      } else {
        gl.uniform4f(this.mainLocs.uMul, 1, 1, 1, 1);
      }
      if (scr && scr.length >= cOff + 4) {
        gl.uniform4f(this.mainLocs.uScr, scr[cOff], scr[cOff + 1], scr[cOff + 2], scr[cOff + 3]);
      } else {
        gl.uniform4f(this.mainLocs.uScr, 0, 0, 0, 0);
      }

      // Blend mode
      if ((constFlags & 0x01) !== 0) {
        // Additive
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      } else if ((constFlags & 0x02) !== 0) {
        // Multiplicative
        gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      } else {
        // Normal premultiplied alpha
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }

      // Culling
      if ((constFlags & 0x04) !== 0) {
        gl.disable(gl.CULL_FACE);
      } else {
        gl.enable(gl.CULL_FACE);
        gl.frontFace(gl.CCW);
        gl.cullFace(gl.BACK);
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(this.mainLocs.uTex, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.maskTexture);
      gl.uniform1i(this.mainLocs.uMaskTex, 1);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, drawables.vertexPositions[i], gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(this.mainLocs.aPos);
      gl.vertexAttribPointer(this.mainLocs.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffers[i]);
      gl.enableVertexAttribArray(this.mainLocs.aUv);
      gl.vertexAttribPointer(this.mainLocs.aUv, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuffers[i]);
      gl.drawElements(gl.TRIANGLES, drawables.indexCounts[i], gl.UNSIGNED_SHORT, 0);
    }

    // Optional live Cubism ArtMesh wireframe overlay
    if (this.options.showWireframe) {
      gl.disable(gl.CULL_FACE);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.wireProgram);
      gl.uniform2f(this.wireLocs.uScale, proj.scaleX, proj.scaleY);
      gl.uniform2f(this.wireLocs.uOffset, proj.offsetX, proj.offsetY);
      gl.uniform4f(this.wireLocs.uColor, 0.145, 0.388, 0.922, 0.34);

      for (let s = 0; s < this.sortedDrawables.length; s++) {
        const i = this.sortedDrawables[s];
        const isVisible = (drawables.dynamicFlags[i] & 0x01) !== 0;
        if (!isVisible || drawables.opacities[i] <= 0.05) continue;
        const lineCount = this.wireIndexCounts[i];
        if (!lineCount) continue;

        gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, drawables.vertexPositions[i], gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(this.wireLocs.aPos);
        gl.vertexAttribPointer(this.wireLocs.aPos, 2, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.wireIdxBuffers[i]);
        gl.drawElements(gl.LINES, lineCount, gl.UNSIGNED_SHORT, 0);
      }
    }
  }

  private requestRender(): void {
    if (!this.model || this.disposed) return;
    const isAnimating =
      this.options.showcaseMode ||
      this.activeMotion !== null ||
      this.speechActive ||
      this.speechWeight > 0.01;
    if (this.options.paused || this.isSoftwareGl) {
      this.resize();
      this.stepSimulation(0.032);
      this.drawFrame();
      this.pushParameterSnapshot(true);
      if (this.isSoftwareGl && !this.options.paused && isAnimating) {
        this.startLoop();
      }
    }
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastFrameTs = performance.now();

    // On software WebGL (SwiftShader), render on-demand when idle and pace active animations
    // via afterDraw (rAF + cooldown) so the browser compositor always has idle headroom.
    if (this.isSoftwareGl) {
      const needsContinuous =
        !this.options.paused &&
        (this.options.showcaseMode ||
          this.activeMotion !== null ||
          this.speechActive ||
          this.speechWeight > 0.01);
      if (!needsContinuous) {
        return;
      }

      const softwareTick = () => {
        if (this.disposed) return;
        const stillNeeds =
          !this.options.paused &&
          this.model !== null &&
          (this.options.showcaseMode ||
            this.activeMotion !== null ||
            this.speechActive ||
            this.speechWeight > 0.01);
        if (!stillNeeds) {
          this.stopLoop();
          return;
        }
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.016, (now - this.lastFrameTs) / 1000));
        this.lastFrameTs = now;
        this.resize();
        this.stepSimulation(dt);
        this.drawFrame();
        this.rafId = window.requestAnimationFrame(() => {
          if (this.disposed) return;
          this.timerId = window.setTimeout(softwareTick, 180);
        });
      };

      this.timerId = window.setTimeout(softwareTick, 180);
      return;
    }

    const tick = () => {
      if (this.disposed) return;
      const frameStart = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (frameStart - this.lastFrameTs) / 1000));
      this.lastFrameTs = frameStart;

      if (!this.options.paused && this.model) {
        this.stepSimulation(dt);
        this.drawFrame();
      }

      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private releaseModelResources(): void {
    this.stopLoop();
    this.manualOverrides.clear();
    this.activeExpression = null;
    this.activeMotion = null;
    this.expressionWeight = 0;
    for (const tex of this.textures) {
      this.gl.deleteTexture(tex);
    }
    this.textures = [];
    for (const b of this.uvBuffers) this.gl.deleteBuffer(b);
    for (const b of this.idxBuffers) this.gl.deleteBuffer(b);
    for (const b of this.wireIdxBuffers) this.gl.deleteBuffer(b);
    this.uvBuffers = [];
    this.idxBuffers = [];
    this.wireIdxBuffers = [];
    this.wireIndexCounts = [];
    if (this.model) {
      const m = this.model as unknown as { release?: () => void; _release?: () => void };
      if (typeof m.release === 'function') m.release();
      else if (typeof m._release === 'function') m._release();
      this.model = null;
    }
    if (this.moc) {
      const mc = this.moc as unknown as { release?: () => void; _release?: () => void };
      if (typeof mc.release === 'function') mc.release();
      else if (typeof mc._release === 'function') mc._release();
      this.moc = null;
    }
    this.physicsSolver = null;
  }

  public dispose(): void {
    this.disposed = true;
    this.releaseModelResources();
    const gl = this.gl;
    gl.deleteBuffer(this.posBuffer);
    gl.deleteFramebuffer(this.maskFbo);
    gl.deleteTexture(this.maskTexture);
    gl.deleteProgram(this.mainProgram);
    gl.deleteProgram(this.maskProgram);
    gl.deleteProgram(this.wireProgram);
  }
}
