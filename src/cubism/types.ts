export interface CubismCanvasInfo {
  CanvasWidth: number;
  CanvasHeight: number;
  CanvasOriginX: number;
  CanvasOriginY: number;
  PixelsPerUnit: number;
}

export interface CubismCoreParameters {
  readonly count: number;
  readonly ids: string[];
  readonly minimumValues: Float32Array;
  readonly maximumValues: Float32Array;
  readonly defaultValues: Float32Array;
  readonly values: Float32Array;
}

export interface CubismCoreParts {
  readonly count: number;
  readonly ids: string[];
  readonly opacities: Float32Array;
}

export interface CubismCoreDrawables {
  readonly count: number;
  readonly ids: string[];
  readonly constantFlags: Uint8Array;
  readonly dynamicFlags: Uint8Array;
  readonly textureIndices: Int32Array;
  readonly drawOrders: Int32Array;
  readonly renderOrders: Int32Array;
  readonly opacities: Float32Array;
  readonly maskCounts: Int32Array;
  readonly masks: Int32Array[];
  readonly vertexCounts: Int32Array;
  readonly vertexPositions: Float32Array[];
  readonly vertexUvs: Float32Array[];
  readonly indexCounts: Int32Array;
  readonly indices: Uint16Array[];
  readonly multiplyColors: Float32Array;
  readonly screenColors: Float32Array;
}

export interface CubismCoreModel {
  readonly canvasinfo: CubismCanvasInfo;
  readonly parameters: CubismCoreParameters;
  readonly parts: CubismCoreParts;
  readonly drawables: CubismCoreDrawables;
  update(): void;
  release(): void;
}

export interface CubismCoreMoc {
  release(): void;
}

export interface Live2DCubismCoreNamespace {
  Version: {
    csmGetVersion(): number;
    csmGetLatestMocVersion(): number;
  };
  Moc: {
    fromArrayBuffer(buffer: ArrayBuffer): CubismCoreMoc | null;
  };
  Model: {
    fromMoc(moc: CubismCoreMoc): CubismCoreModel | null;
  };
}

declare global {
  interface Window {
    Live2DCubismCore?: Live2DCubismCoreNamespace;
  }
}

export interface CubismModel3Json {
  Version: number;
  FileReferences: {
    Moc: string;
    Textures: string[];
    Physics?: string;
    Pose?: string;
    DisplayInfo?: string;
    Expressions?: Array<{ Name: string; File: string }>;
    Motions?: Record<
      string,
      Array<{ File: string; FadeInTime?: number; FadeOutTime?: number }>
    >;
  };
  Groups?: Array<{ Target: string; Name: string; Ids: string[] }>;
}

export interface CubismCdi3Json {
  Version: number;
  Parameters: Array<{ Id: string; GroupId: string; Name: string }>;
  ParameterGroups: Array<{ Id: string; GroupId: string; Name: string }>;
  Parts?: Array<{ Id: string; Name: string }>;
}

export interface CubismPose3Json {
  Type: string;
  FadeInTime?: number;
  Groups: Array<Array<{ Id: string; Link?: string[] }>>;
}

export interface CubismExpression3Json {
  Type: string;
  FadeInTime?: number;
  FadeOutTime?: number;
  Parameters: Array<{
    Id: string;
    Value: number;
    Blend: 'Add' | 'Multiply' | 'Overwrite';
  }>;
}

export interface CubismMotion3Curve {
  Target: 'Model' | 'Parameter' | 'PartOpacity';
  Id: string;
  FadeInTime?: number;
  FadeOutTime?: number;
  Segments: number[];
}

export interface CubismMotion3Json {
  Version: number;
  Meta: {
    Duration: number;
    Fps: number;
    Loop: boolean;
    CurveCount: number;
  };
  Curves: CubismMotion3Curve[];
}

export interface CubismPhysicsInput {
  Source: { Target: string; Id: string };
  Weight: number;
  Type: 'X' | 'Y' | 'Angle';
  Reflect: boolean;
}

export interface CubismPhysicsOutput {
  Destination: { Target: string; Id: string };
  VertexIndex: number;
  Scale: number;
  Weight: number;
  Type: 'X' | 'Y' | 'Angle';
  Reflect: boolean;
}

export interface CubismPhysicsVertex {
  Position: { X: number; Y: number };
  Mobility: number;
  Delay: number;
  Acceleration: number;
  Radius: number;
}

export interface CubismPhysicsSetting {
  Id: string;
  Input: CubismPhysicsInput[];
  Output: CubismPhysicsOutput[];
  Vertices: CubismPhysicsVertex[];
  Normalization: {
    Position: { Minimum: number; Default: number; Maximum: number };
    Angle: { Minimum: number; Default: number; Maximum: number };
  };
}

export interface CubismPhysics3Json {
  Version: number;
  Meta: {
    Fps?: number;
    EffectiveForces: {
      Gravity: { X: number; Y: number };
      Wind: { X: number; Y: number };
    };
  };
  PhysicsSettings: CubismPhysicsSetting[];
}

export type ParameterCategory = 'face' | 'eyes' | 'brows' | 'mouth' | 'body' | 'physics';

export interface ParameterDescriptor {
  index: number;
  id: string;
  label: string;
  originalName: string;
  category: ParameterCategory;
  min: number;
  max: number;
  defaultValue: number;
  keyforms: number[];
}

export interface ExpressionPreset {
  id: string;
  label: string;
  description: string;
  source?: 'official' | 'extended';
  parameters: Array<{
    id: string;
    value: number;
    blend: 'Add' | 'Multiply' | 'Overwrite';
  }>;
}

export interface MotionClipOption {
  id: string;
  label: string;
  group: string;
  file: string;
  duration: number;
  source?: 'official' | 'extended';
  data: CubismMotion3Json;
}

export interface ModelStats {
  coreVersion: string;
  modelName: string;
  drawableCount: number;
  maskedDrawableCount: number;
  totalVertices: number;
  totalTriangles: number;
  parameterCount: number;
  textureCount: number;
  rendererBackend: string;
}

export interface ModelConfig {
  id: 'Hiyori' | 'Mao';
  name: string;
  subtitle: string;
  basePath: string;
  modelFile: string;
  defaultPortraitOffsetY: number;
  defaultPortraitScale: number;
  defaultFullOffsetY: number;
  defaultFullScale: number;
}
