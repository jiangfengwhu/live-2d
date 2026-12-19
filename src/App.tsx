import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionDock } from './components/ActionDock';
import { CubismCanvas } from './components/CubismCanvas';
import { ParameterDeck } from './components/ParameterDeck';
import { ResearchView } from './components/ResearchView';
import { StageToolbar } from './components/StageToolbar';
import { TopBar, type AppView } from './components/TopBar';
import { VideoComparePanel } from './components/VideoComparePanel';
import { VtuberSpeechBar } from './components/VtuberSpeechBar';
import { VtuberTtsController, type TtsStatusSnapshot } from './cubism/ttsController';
import type { SpeechEnergyLevel, SpeechMood } from './cubism/vtuberSpeechEngine';
import type {
  CubismWebGLRenderer,
  LoadedModelPayload,
  RendererOptions,
} from './cubism/CubismWebGLRenderer';
import type {
  ExpressionPreset,
  ModelConfig,
  ModelStats,
  MotionClipOption,
  ParameterDescriptor,
} from './cubism/types';
import { MODEL_CATALOG, type VideoChapterSync } from './data/githubResearch';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('stage');
  const [selectedModelId, setSelectedModelId] = useState<ModelConfig['id']>('Hiyori');
  const [framing, setFraming] = useState<'portrait' | 'full'>('portrait');
  const [backdrop, setBackdrop] = useState<'white' | 'grid' | 'dark'>('white');

  const modelConfig = useMemo(
    () => MODEL_CATALOG.find((m) => m.id === selectedModelId) || MODEL_CATALOG[0],
    [selectedModelId]
  );

  const [options, setOptions] = useState<RendererOptions>({
    autoBlink: true,
    gazeTracking: true,
    physicsEnabled: true,
    showWireframe: false,
    showcaseMode: false,
    paused: false,
    zoom: MODEL_CATALOG[0].defaultPortraitScale,
    offsetX: 0,
    offsetY: MODEL_CATALOG[0].defaultPortraitOffsetY,
  });

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [descriptors, setDescriptors] = useState<ParameterDescriptor[]>([]);
  const [paramValues, setParamValues] = useState<Record<string, number>>({});
  const [expressions, setExpressions] = useState<ExpressionPreset[]>([]);
  const [activeExpressionId, setActiveExpressionId] = useState<string | null>(null);
  const [motions, setMotions] = useState<MotionClipOption[]>([]);
  const [activeMotionId, setActiveMotionId] = useState<string | null>(null);
  const [stats, setStats] = useState<ModelStats | null>(null);
  const [ttsStatus, setTtsStatus] = useState<TtsStatusSnapshot>({
    status: 'idle',
    activeText: '',
    mood: 'conversational',
    engineUsed: 'msedge',
    level: 0,
    notice: '',
  });

  const rendererRef = useRef<CubismWebGLRenderer | null>(null);
  const ttsRef = useRef<VtuberTtsController | null>(null);

  useEffect(() => {
    const controller = new VtuberTtsController((snapshot) => {
      setTtsStatus(snapshot);
      rendererRef.current?.setSpeechActive(snapshot.status === 'speaking');
    });
    ttsRef.current = controller;
    rendererRef.current?.setSpeechSampler((dt) => controller.sampleSpeechFrame(dt));
    return () => {
      rendererRef.current?.setSpeechSampler(null);
      controller.dispose();
      ttsRef.current = null;
    };
  }, []);

  const handleRendererReady = useCallback((renderer: CubismWebGLRenderer) => {
    rendererRef.current = renderer;
    if (ttsRef.current) {
      renderer.setSpeechSampler((dt) => ttsRef.current?.sampleSpeechFrame(dt) ?? null);
    }
  }, []);

  const handleSpeak = useCallback(
    (text: string, voiceId: string, mood: SpeechMood, energy: SpeechEnergyLevel) => {
      setActiveMotionId(null);
      setOptions((prev) => ({ ...prev, showcaseMode: false, paused: false }));
      void ttsRef.current?.speak(text, voiceId, mood, energy);
    },
    []
  );

  const handleChangeEnergy = useCallback((energy: SpeechEnergyLevel) => {
    ttsRef.current?.setEnergyLevel(energy);
  }, []);

  const handleStopSpeech = useCallback(() => {
    ttsRef.current?.stop();
  }, []);

  const handleModelLoaded = useCallback((payload: LoadedModelPayload) => {
    setDescriptors(payload.descriptors);
    setExpressions(payload.expressions);
    setMotions(payload.motions);
    setStats(payload.stats);
    setParamValues(payload.initialValues);
    setActiveExpressionId(null);
    setActiveMotionId(null);
  }, []);

  const handleSelectModel = useCallback((id: ModelConfig['id']) => {
    ttsRef.current?.stop();
    const nextConfig = MODEL_CATALOG.find((m) => m.id === id) || MODEL_CATALOG[0];
    setSelectedModelId(id);
    setOptions((prev) => ({
      ...prev,
      showcaseMode: false,
      zoom:
        framing === 'portrait'
          ? nextConfig.defaultPortraitScale
          : nextConfig.defaultFullScale,
      offsetX: 0,
      offsetY:
        framing === 'portrait'
          ? nextConfig.defaultPortraitOffsetY
          : nextConfig.defaultFullOffsetY,
    }));
  }, [framing]);

  const handleChangeFraming = useCallback(
    (nextFraming: 'portrait' | 'full') => {
      setFraming(nextFraming);
      setOptions((prev) => ({
        ...prev,
        zoom:
          nextFraming === 'portrait'
            ? modelConfig.defaultPortraitScale
            : modelConfig.defaultFullScale,
        offsetX: 0,
        offsetY:
          nextFraming === 'portrait'
            ? modelConfig.defaultPortraitOffsetY
            : modelConfig.defaultFullOffsetY,
      }));
    },
    [modelConfig]
  );

  const handleResetCamera = useCallback(() => {
    handleChangeFraming(framing);
  }, [framing, handleChangeFraming]);

  const handleToggleOption = useCallback(
    (key: 'paused' | 'autoBlink' | 'gazeTracking' | 'physicsEnabled' | 'showWireframe') => {
      setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    []
  );

  const handleToggleShowcase = useCallback(() => {
    setActiveView((view) => (view === 'research' ? 'stage' : view));
    setOptions((prev) => {
      const next = !prev.showcaseMode;
      if (next) {
        setActiveExpressionId(null);
        setActiveMotionId(null);
      }
      return { ...prev, showcaseMode: next, paused: false };
    });
  }, []);

  const handleChangeParam = useCallback((id: string, value: number) => {
    setActiveMotionId(null);
    setOptions((prev) => (prev.showcaseMode ? { ...prev, showcaseMode: false } : prev));
    setParamValues((prev) => ({ ...prev, [id]: value }));
    rendererRef.current?.setParameterValue(id, value);
  }, []);

  const handleResetAll = useCallback(() => {
    ttsRef.current?.stop();
    setActiveExpressionId(null);
    setActiveMotionId(null);
    setOptions((prev) => ({ ...prev, showcaseMode: false }));
    rendererRef.current?.resetAllParameters();
  }, []);

  const handleSelectExpression = useCallback((preset: ExpressionPreset) => {
    setOptions((prev) => ({ ...prev, showcaseMode: false, paused: false }));
    setActiveMotionId(null);
    setActiveExpressionId(preset.id);
    rendererRef.current?.applyExpression(preset);
  }, []);

  const handlePlayMotion = useCallback((clip: MotionClipOption) => {
    ttsRef.current?.stop();
    setOptions((prev) => ({ ...prev, showcaseMode: false, paused: false }));
    setActiveExpressionId(null);
    setActiveMotionId(clip.id);
    rendererRef.current?.playMotion(clip);
  }, []);

  const handleApplyChapterPose = useCallback((chapter: VideoChapterSync) => {
    setOptions((prev) => ({
      ...prev,
      showcaseMode: false,
      paused: false,
      gazeTracking: false,
    }));
    setActiveExpressionId(null);
    setActiveMotionId(null);
    rendererRef.current?.applyDirectPose(chapter.pose);
  }, []);

  const handleStepZoom = useCallback((delta: number) => {
    setOptions((prev) => ({
      ...prev,
      zoom: Math.max(0.7, Math.min(4.2, Number((prev.zoom + delta).toFixed(2)))),
    }));
  }, []);

  const handleZoomChange = useCallback((nextZoom: number) => {
    setOptions((prev) => ({ ...prev, zoom: nextZoom }));
  }, []);

  const handlePanChange = useCallback((nextX: number, nextY: number) => {
    setOptions((prev) => ({ ...prev, offsetX: nextX, offsetY: nextY }));
  }, []);

  return (
    <div
      className={`flex flex-col bg-slate-50 text-slate-900 ${
        activeView === 'research' ? 'min-h-screen' : 'min-h-screen lg:h-screen lg:overflow-hidden'
      }`}
      data-active-view={activeView}
      data-model={selectedModelId}
      data-vtuber-speaking={ttsStatus.status === 'speaking' ? 'true' : 'false'}
    >
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        showcaseMode={options.showcaseMode}
        onToggleShowcase={handleToggleShowcase}
      />

      {activeView === 'research' && (
        <ResearchView onOpenStage={() => setActiveView('stage')} />
      )}

      {/* Keep the live WebGL Cubism Canvas mounted when toggling between stage and compare */}
      <div
        className={
          activeView === 'research'
            ? 'hidden'
            : 'mx-auto flex w-full max-w-[1600px] min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden'
        }
      >
        {/* Left Column: Parameter Deck (in stage mode) OR Video Compare Panel (in compare mode) */}
        <div
          className={
            activeView === 'compare'
              ? 'w-full min-h-0 lg:w-[440px] lg:shrink-0 lg:h-full'
              : 'w-full min-h-0 lg:w-[276px] lg:shrink-0 lg:h-full'
          }
        >
          {activeView === 'compare' ? (
            <VideoComparePanel onApplyChapterPose={handleApplyChapterPose} />
          ) : (
            <ParameterDeck
              selectedModelId={selectedModelId}
              onSelectModel={handleSelectModel}
              descriptors={descriptors}
              values={paramValues}
              onChangeParam={handleChangeParam}
              onResetAll={handleResetAll}
              loading={loading}
            />
          )}
        </div>

        {/* Center Interactive WebGL Cubism Stage */}
        <main className="relative flex min-h-[540px] min-w-0 flex-1 flex-col overflow-hidden lg:min-h-0">
          {/* Compact top canvas info bar */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-2 text-xs shrink-0">
            <div className="min-w-0 truncate text-slate-700">
              <span className="font-semibold text-slate-900">{modelConfig.name}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500">{modelConfig.subtitle}</span>
            </div>
            {stats && (
              <div className="hidden xl:flex items-center gap-2 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                <span>Cubism Core v{stats.coreVersion}</span>
                <span aria-hidden="true">·</span>
                <span>{stats.drawableCount} Drawables</span>
                <span aria-hidden="true">·</span>
                <span>{stats.totalVertices.toLocaleString()} Verts</span>
              </div>
            )}
          </div>

          {/* Canvas Container */}
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <CubismCanvas
              modelConfig={modelConfig}
              options={options}
              backdrop={backdrop}
              onRendererReady={handleRendererReady}
              onModelLoaded={handleModelLoaded}
              onModelError={setErrorMsg}
              onLoadingChange={setLoading}
              onParametersSample={setParamValues}
              onZoomChange={handleZoomChange}
              onPanChange={handlePanChange}
            />

            {loading && (
              <div
                role="status"
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-[2px]"
              >
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
                <p className="mt-3 text-xs font-medium text-slate-600">
                  正在通过 Live2D Cubism Core 加载 {modelConfig.name} 网格与纹理…
                </p>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="absolute inset-x-6 top-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {/* Live VTuber Subtitle Overlay while speaking */}
            {ttsStatus.status === 'speaking' && ttsStatus.activeText && (
              <div
                aria-live="polite"
                data-testid="vtuber-subtitle"
                className="pointer-events-none absolute inset-x-8 bottom-9 flex justify-center"
              >
                <div className="max-w-xl rounded-xl border border-slate-200/90 bg-white/92 px-4 py-2 text-center text-sm font-medium text-slate-900 shadow-sm backdrop-blur-sm">
                  {ttsStatus.activeText}
                </div>
              </div>
            )}

            {/* Quiet interaction hint */}
            <div className="pointer-events-none absolute bottom-2.5 left-4 text-[11px] text-slate-400">
              移动鼠标控制视线 · 拖拽平移 · 滚轮缩放
            </div>
          </div>

          <VtuberSpeechBar
            ttsStatus={ttsStatus}
            onSpeak={handleSpeak}
            onChangeEnergy={handleChangeEnergy}
            onStop={handleStopSpeech}
            disabled={loading}
          />

          <StageToolbar
            options={options}
            framing={framing}
            backdrop={backdrop}
            onToggleOption={handleToggleOption}
            onChangeFraming={handleChangeFraming}
            onChangeBackdrop={setBackdrop}
            onStepZoom={handleStepZoom}
            onResetCamera={handleResetCamera}
          />
        </main>

        {/* Right Dock (only shown in stage mode) */}
        {activeView === 'stage' && (
          <div className="w-full min-h-0 lg:w-[268px] lg:shrink-0 lg:h-full">
            <ActionDock
              expressions={expressions}
              activeExpressionId={activeExpressionId}
              onSelectExpression={handleSelectExpression}
              motions={motions}
              activeMotionId={activeMotionId}
              onPlayMotion={handlePlayMotion}
              stats={stats}
              onOpenCompare={() => setActiveView('compare')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
