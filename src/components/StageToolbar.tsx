import {
  Eye,
  Grid3X3,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { RendererOptions } from '../cubism/CubismWebGLRenderer';

interface StageToolbarProps {
  options: RendererOptions;
  framing: 'portrait' | 'full';
  backdrop: 'white' | 'grid' | 'dark';
  onToggleOption: (
    key: 'paused' | 'autoBlink' | 'gazeTracking' | 'physicsEnabled' | 'showWireframe'
  ) => void;
  onChangeFraming: (framing: 'portrait' | 'full') => void;
  onChangeBackdrop: (backdrop: 'white' | 'grid' | 'dark') => void;
  onStepZoom: (delta: number) => void;
  onResetCamera: () => void;
}

export function StageToolbar({
  options,
  framing,
  backdrop,
  onToggleOption,
  onChangeFraming,
  onChangeBackdrop,
  onStepZoom,
  onResetCamera,
}: StageToolbarProps) {
  const toggleButtonClass = (active: boolean) =>
    `inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
      active
        ? 'bg-blue-600 text-white hover:bg-blue-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div
      role="toolbar"
      aria-label="画布渲染控制工具栏"
      className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2 xl:flex-nowrap"
    >
      {/* Left: Playback & Simulation Toggles */}
      <div className="flex items-center gap-1 overflow-x-auto">
        <button
          type="button"
          onClick={() => onToggleOption('paused')}
          aria-pressed={options.paused}
          className={toggleButtonClass(options.paused)}
        >
          {options.paused ? (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              继续
            </>
          ) : (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              暂停
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onToggleOption('autoBlink')}
          aria-pressed={options.autoBlink}
          className={toggleButtonClass(options.autoBlink)}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          眨眼
        </button>

        <button
          type="button"
          onClick={() => onToggleOption('gazeTracking')}
          aria-pressed={options.gazeTracking}
          className={toggleButtonClass(options.gazeTracking)}
        >
          <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
          视线
        </button>

        <button
          type="button"
          onClick={() => onToggleOption('physicsEnabled')}
          aria-pressed={options.physicsEnabled}
          className={toggleButtonClass(options.physicsEnabled)}
        >
          <Wind className="h-3.5 w-3.5" aria-hidden="true" />
          物理
        </button>

        <button
          type="button"
          onClick={() => onToggleOption('showWireframe')}
          aria-pressed={options.showWireframe}
          className={toggleButtonClass(options.showWireframe)}
        >
          <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
          网格线框
        </button>
      </div>

      {/* Right: Camera Framing, Backdrop & Zoom */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div
          role="group"
          aria-label="取景景别"
          className="inline-flex items-center rounded-md bg-slate-100 p-0.5"
        >
          <button
            type="button"
            onClick={() => onChangeFraming('portrait')}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              framing === 'portrait'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            面部特写
          </button>
          <button
            type="button"
            onClick={() => onChangeFraming('full')}
            className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              framing === 'full'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            半身全貌
          </button>
        </div>

        <div
          role="group"
          aria-label="画布背景"
          className="inline-flex items-center rounded-md bg-slate-100 p-0.5"
        >
          {(
            [
              { id: 'white', label: '纯白' },
              { id: 'grid', label: '网格' },
              { id: 'dark', label: '深灰' },
            ] as const
          ).map((bg) => (
            <button
              key={bg.id}
              type="button"
              onClick={() => onChangeBackdrop(bg.id)}
              className={`rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                backdrop === bg.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {bg.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-0.5 border-l border-slate-200 pl-1.5">
          <button
            type="button"
            onClick={() => onStepZoom(-0.25)}
            aria-label="缩小画布"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="w-10 text-center font-mono text-[11px] text-slate-600 tabular-nums">
            {Math.round(options.zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => onStepZoom(0.25)}
            aria-label="放大画布"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            aria-label="重置视角"
            title="重置缩放与位置"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
