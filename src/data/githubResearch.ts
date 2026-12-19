import type { ModelConfig } from '../cubism/types';

export interface GitHubRepoSurveyItem {
  id: string;
  repo: string;
  url: string;
  category: 'official' | 'wrapper' | 'alternative';
  categoryLabel: string;
  stars: number;
  forks: number;
  language: string;
  license: string;
  lastUpdated: string;
  cubismSupport: string;
  summary: string;
  highlights: string[];
  caveat: string;
}

export interface ArchitectureLayer {
  index: string;
  name: string;
  artifact: string;
  role: string;
  details: string;
}

export interface VideoChapterSync {
  id: string;
  timestamp: number;
  timeLabel: string;
  title: string;
  observation: string;
  keyParams: string[];
  pose: Record<string, number>;
}

export const MODEL_CATALOG: ModelConfig[] = [
  {
    id: 'Hiyori',
    name: 'Hiyori 日和',
    subtitle: 'Cubism 4/5 官方标准教学模型（双 2048 贴图 · 完整面部/物理骨骼）',
    basePath: '/live2d/models/Hiyori',
    modelFile: 'Hiyori.model3.json',
    defaultPortraitOffsetY: -0.32,
    defaultPortraitScale: 2.25,
    defaultFullOffsetY: 0,
    defaultFullScale: 1.0,
  },
  {
    id: 'Mao',
    name: 'Mao 真央',
    subtitle: 'Cubism 4.2+ 官方高阶模型（8 组 .exp3.json 表情 · 乘算/滤色支持）',
    basePath: '/live2d/models/Mao',
    modelFile: 'Mao.model3.json',
    defaultPortraitOffsetY: -0.24,
    defaultPortraitScale: 1.95,
    defaultFullOffsetY: 0,
    defaultFullScale: 1.0,
  },
];

export const GITHUB_LIVE2D_SURVEY: GitHubRepoSurveyItem[] = [
  {
    id: 'cubism-web-samples',
    repo: 'Live2D/CubismWebSamples',
    url: 'https://github.com/Live2D/CubismWebSamples',
    category: 'official',
    categoryLabel: '官方 SDK',
    stars: 400,
    forks: 120,
    language: 'TypeScript',
    license: 'Live2D Open Software',
    lastUpdated: '2026-04-02',
    cubismSupport: 'Cubism 3 / 4 / 5',
    summary:
      'Live2D 官方 Web 端示例仓库，提供完整的 TypeScript/WebGL 渲染演示以及 Haru、Hiyori、Mao、Natori 等 8 套官方 .moc3 样板模型资源。',
    highlights: [
      '包含标准 .moc3、.physics3.json、.pose3.json、.cdi3.json 全套工程结构',
      '展示模型加载、口型同步、触摸命中区域与多模型切换范式',
    ],
    caveat: '仓库本身不含专有的 live2dcubismcore.min.js，需遵循协议从官网 SDK 包获取。',
  },
  {
    id: 'cubism-web-framework',
    repo: 'Live2D/CubismWebFramework',
    url: 'https://github.com/Live2D/CubismWebFramework',
    category: 'official',
    categoryLabel: '官方 SDK',
    stars: 238,
    forks: 46,
    language: 'TypeScript',
    license: 'Live2D Open Software',
    lastUpdated: '2026-04-02',
    cubismSupport: 'Cubism 3 / 4 / 5',
    summary:
      '位于 Cubism Core 之上的官方开源中间层框架，负责 WebGL 渲染管线、蒙版 FBO、物理摆动、自动眨眼、呼吸与动画曲线队列管理。',
    highlights: [
      '提供 CubismRenderer_WebGL、CubismPhysics、CubismMotionQueueManager',
      '完整实现 Cubism 4.2+ 乘算色（MultiplyColor）与滤色（ScreenColor）着色器',
    ],
    caveat: '偏底层工具库，直接接入需要编写较多上下文初始化与纹理管理样板代码。',
  },
  {
    id: 'pixi-live2d-display',
    repo: 'guansss/pixi-live2d-display',
    url: 'https://github.com/guansss/pixi-live2d-display',
    category: 'wrapper',
    categoryLabel: 'Web 封装库',
    stars: 1520,
    forks: 213,
    language: 'TypeScript',
    license: 'MIT',
    lastUpdated: '2024-08-20',
    cubismSupport: 'Cubism 2.1 / 3 / 4',
    summary:
      '社区最知名的 PixiJS Live2D 插件，将 Live2D 模型封装为标准 Pixi DisplayObject，统一抹平 Cubism 2 与 Cubism 4 的 API 差异。',
    highlights: [
      '原生兼容 PixiJS 滤镜、变换矩阵、交互命中测试与自动鼠标跟随',
      '社区已有适配 PixiJS v8 与 Cubism 5 的分支（如 untitled-pixi-live2d-engine）',
    ],
    caveat: '原仓已进入低频维护，在 PixiJS v8 / React 19 现代打包环境中常需额外版本锁定。',
  },
  {
    id: 'live2d-widget',
    repo: 'stevenjoezhang/live2d-widget',
    url: 'https://github.com/stevenjoezhang/live2d-widget',
    category: 'wrapper',
    categoryLabel: 'Web 封装库',
    stars: 11046,
    forks: 2588,
    language: 'TypeScript',
    license: 'GPL-3.0',
    lastUpdated: '2026-11-28',
    cubismSupport: 'Cubism 2 / 3 / 4 / 5',
    summary:
      'GitHub 星标最高的网页端“看板娘”开源挂件，支持一行脚本嵌入博客与文档站点，内置对话气泡、换装与模型切换工具栏。',
    highlights: [
      '极低接入门槛，内置完整 UI 浮层与 CDN 模型配置体系',
      '2026 年仍持续活跃更新，已重构为 TypeScript 并扩展至 Cubism 5 兼容',
    ],
    caveat: '定位偏网页挂件，若需深度操控单个骨骼参数或自定义渲染管线，灵活度不如直接调用 Core。',
  },
  {
    id: 'l2d-widget',
    repo: 'hacxy/l2d-widget',
    url: 'https://github.com/hacxy/l2d-widget',
    category: 'wrapper',
    categoryLabel: 'Web 封装库',
    stars: 657,
    forks: 40,
    language: 'TypeScript',
    license: 'MIT',
    lastUpdated: '2026-08-12',
    cubismSupport: 'Cubism 2 / 3 / 4 / 5',
    summary:
      '前身为 oh-my-live2d 的新一代零框架依赖 Live2D Web 组件，自动侦测模型版本并按需初始化对应运行时，支持 VitePress / VuePress 插件。',
    highlights: [
      '单函数调用即可自动创建 Canvas、WebGL 上下文与自适应舞台',
      'MIT 协议友好，开箱即用且与主流静态文档工具链深度整合',
    ],
    caveat: '主要面向开箱即用的站点挂件场景，不直接暴露底层 ArtMesh 顶点与着色器管线。',
  },
  {
    id: 'inochi2d',
    repo: 'Inochi2D/inochi2d',
    url: 'https://github.com/Inochi2D/inochi2d',
    category: 'alternative',
    categoryLabel: '开源替代方案',
    stars: 1888,
    forks: 76,
    language: 'D',
    license: 'BSD-2-Clause',
    lastUpdated: '2026-11-25',
    cubismSupport: '自有格式 (.inp)',
    summary:
      '完全开源且免商业授权费的 2D 角色骨骼绑定与实时渲染生态（含 Inochi Creator 编辑器与 Inochi Session 动捕端），对标 Live2D Cubism。',
    highlights: [
      'BSD-2-Clause 宽松开源协议，无闭源 Core 二进制分发限制',
      '支持图层网格变形、物理弹簧、面部捕捉（VTube 协议）与多引擎集成',
    ],
    caveat: '生态美术师与现成模型数量仍远少于 Live2D Cubism，且与 .moc3 格式不互通。',
  },
];

export const CUBISM_ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    index: '01',
    name: '模型资产层',
    artifact: '.moc3 · .model3.json · .cdi3.json · .physics3.json',
    role: '描述网格拓扑、参数定义、物理摆动与贴图映射',
    details:
      '美术师在 Cubism Editor 中将分层立绘切分为数百个 ArtMesh，并沿 X/Y/Z 及表情参数打上关键帧（Keyform），导出紧凑的 .moc3 二进制文件。',
  },
  {
    index: '02',
    name: 'Cubism Core 运行时',
    artifact: 'live2dcubismcore.min.js (Emscripten / WASM)',
    role: '实时计算参数插值与所有 ArtMesh 顶点形变',
    details:
      '读取 .moc3 后，每一帧根据 parameters.values[] 数组实时求解所有变形器（Warp / Rotation Deformer），输出更新后的顶点坐标、不透明度与渲染排序。',
  },
  {
    index: '03',
    name: '运动与物理中间层',
    artifact: 'Motion Evaluator · Physics Solver · Pose Exclusivity',
    role: '驱动自然眨眼、呼吸、弹簧物理与手臂互斥',
    details:
      '解析 .motion3.json 贝塞尔动画曲线、按 .physics3.json 求解发丝与衣物多级单摆物理，并通过 .pose3.json 保证互斥部件（如不同姿势手臂）不会重叠绘制。',
  },
  {
    index: '04',
    name: 'WebGL 渲染管线',
    artifact: 'FBO Clipping Mask · Premultiplied Alpha · ArtMesh',
    role: '将形变网格按顺序合成到屏幕像素',
    details:
      '先将遮罩网格绘制到离屏 FBO，再按 renderOrders 升序绘制所有可见 ArtMesh，支持正向/反向蒙版裁剪、预乘 Alpha、乘算/滤色混合及网格线框叠加。',
  },
];

export const REFERENCE_VIDEO_PATH = '/assets/aistudio/vWqQ9D3mEyopKgw8_a700c734.mp4';

export const VIDEO_CHAPTER_SYNCS: VideoChapterSync[] = [
  {
    id: 'ch-smile',
    timestamp: 0.5,
    timeLabel: '00:00',
    title: '正面微笑与眨眼测试',
    observation: '视频开头演示了基础正面朝向下的眼睑开合与柔和微笑，重点检验上下睫毛与瞳孔高光的遮罩跟随。',
    keyParams: ['ParamEyeLOpen', 'ParamEyeROpen', 'ParamMouthForm'],
    pose: {
      ParamAngleX: 0,
      ParamAngleY: 2,
      ParamAngleZ: 0,
      ParamEyeLOpen: 0.85,
      ParamEyeROpen: 0.85,
      ParamEyeLSmile: 0.35,
      ParamEyeRSmile: 0.35,
      ParamMouthForm: 0.75,
      ParamMouthOpenY: 0.08,
      ParamCheek: 0.35,
    },
  },
  {
    id: 'ch-tilt',
    timestamp: 3.5,
    timeLabel: '00:03',
    title: '大幅转头与伪 3D 透视',
    observation: '通过组合 Angle X/Y/Z 与五官位移，制造出接近 3D 模型的立体转头透视感，同时带动脸颊轮廓变形。',
    keyParams: ['ParamAngleX', 'ParamAngleY', 'ParamAngleZ', 'ParamEyeBallX'],
    pose: {
      ParamAngleX: -24,
      ParamAngleY: 6,
      ParamAngleZ: -12,
      ParamEyeLOpen: 1,
      ParamEyeROpen: 1,
      ParamEyeBallX: 0.5,
      ParamEyeBallY: 0.1,
      ParamBrowLY: 0.25,
      ParamBrowRY: 0.1,
      ParamMouthForm: -0.15,
      ParamMouthOpenY: 0.05,
      ParamCheek: 0.3,
    },
  },
  {
    id: 'ch-pout',
    timestamp: 7.5,
    timeLabel: '00:07',
    title: '压眉嘟嘴与微怒神态',
    observation: '眉毛下压并内旋，嘴角收紧下撇，展现面部局部变形器在不破坏脸部光影前提下的高精度形变。',
    keyParams: ['ParamBrowLY', 'ParamBrowLAngle', 'ParamMouthForm'],
    pose: {
      ParamAngleX: 2,
      ParamAngleY: -10,
      ParamAngleZ: -4,
      ParamEyeLOpen: 0.78,
      ParamEyeROpen: 0.78,
      ParamBrowLY: -0.7,
      ParamBrowRY: -0.7,
      ParamBrowLAngle: -0.75,
      ParamBrowRAngle: -0.75,
      ParamMouthForm: -0.95,
      ParamMouthOpenY: 0.02,
      ParamCheek: 0.65,
    },
  },
  {
    id: 'ch-side',
    timestamp: 13.5,
    timeLabel: '00:13',
    title: '侧颜回眸与眼球分离',
    observation: '头部向右侧偏转但眼球向左回看镜头，演示眼球参数（EyeBall X/Y）与头部角度解耦后的生动表现力。',
    keyParams: ['ParamAngleX', 'ParamEyeBallX', 'ParamEyeBallY'],
    pose: {
      ParamAngleX: 26,
      ParamAngleY: -3,
      ParamAngleZ: 6,
      ParamEyeLOpen: 0.96,
      ParamEyeROpen: 0.96,
      ParamEyeBallX: -0.7,
      ParamEyeBallY: 0.05,
      ParamMouthForm: 0.05,
      ParamMouthOpenY: 0.04,
      ParamCheek: 0.25,
    },
  },
  {
    id: 'ch-laugh',
    timestamp: 23.0,
    timeLabel: '00:23',
    title: '弯月笑眼与开怀大笑',
    observation: '双眼闭合触发笑眼变形，嘴巴大幅张开露出口腔内部蒙版，配合头肩摆动呈现出极具感染力的动态表情。',
    keyParams: ['ParamEyeLSmile', 'ParamEyeRSmile', 'ParamMouthOpenY', 'ParamCheek'],
    pose: {
      ParamAngleX: 10,
      ParamAngleY: 7,
      ParamAngleZ: 12,
      ParamEyeLOpen: 0,
      ParamEyeROpen: 0,
      ParamEyeLSmile: 1,
      ParamEyeRSmile: 1,
      ParamBrowLY: 0.55,
      ParamBrowRY: 0.55,
      ParamMouthForm: 1,
      ParamMouthOpenY: 0.9,
      ParamCheek: 0.85,
    },
  },
];
