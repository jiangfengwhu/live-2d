import { useState } from 'react';
import { ArrowUpRight, Film, Smile, Sparkles } from 'lucide-react';
import type { ExpressionPreset, ModelStats, MotionClipOption } from '../cubism/types';
import { REFERENCE_VIDEO_PATH } from '../data/githubResearch';

type SourceFilter = 'all' | 'official' | 'extended';

interface ActionDockProps {
  expressions: ExpressionPreset[];
  activeExpressionId: string | null;
  onSelectExpression: (preset: ExpressionPreset) => void;
  motions: MotionClipOption[];
  activeMotionId: string | null;
  onPlayMotion: (clip: MotionClipOption) => void;
  stats: ModelStats | null;
  onOpenCompare: () => void;
}

export function ActionDock({
  expressions,
  activeExpressionId,
  onSelectExpression,
  motions,
  activeMotionId,
  onPlayMotion,
  stats,
  onOpenCompare,
}: ActionDockProps) {
  const [expFilter, setExpFilter] = useState<SourceFilter>('all');
  const [motionFilter, setMotionFilter] = useState<SourceFilter>('all');

  const officialExpCount = expressions.filter((e) => e.source !== 'extended').length;
  const extendedExpCount = expressions.filter((e) => e.source === 'extended').length;
  const filteredExpressions = expressions.filter((e) => {
    if (expFilter === 'all') return true;
    return expFilter === 'extended' ? e.source === 'extended' : e.source !== 'extended';
  });

  const officialMotionCount = motions.filter((m) => m.source !== 'extended').length;
  const extendedMotionCount = motions.filter((m) => m.source === 'extended').length;
  const filteredMotions = motions.filter((m) => {
    if (motionFilter === 'all') return true;
    return motionFilter === 'extended' ? m.source === 'extended' : m.source !== 'extended';
  });

  return (
    <aside
      aria-label="表情预设与动作面板"
      className="flex h-full flex-col overflow-y-auto border-l border-slate-200 bg-white"
    >
      {/* Expression Presets */}
      <section className="border-b border-slate-200 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Smile className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            表情预设
          </h2>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {filteredExpressions.length}/{expressions.length} 组
          </span>
        </div>

        <div
          className="grid grid-cols-3 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="表情来源筛选"
        >
          {(
            [
              { id: 'all', label: `全部 ${expressions.length}` },
              { id: 'official', label: `官方 ${officialExpCount}` },
              { id: 'extended', label: `扩展 ${extendedExpCount}` },
            ] as const
          ).map((tab) => {
            const active = expFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setExpFilter(tab.id)}
                className={`rounded-md py-1 text-[11px] font-medium transition-colors whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {filteredExpressions.map((exp) => {
            const active = activeExpressionId === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => onSelectExpression(exp)}
                title={exp.description}
                className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {exp.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Official & Extended .motion3.json Motions */}
      <section className="border-b border-slate-200 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Sparkles className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Motion3 动作库
          </h2>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            {filteredMotions.length}/{motions.length} 段
          </span>
        </div>

        <div
          className="grid grid-cols-3 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="动作来源筛选"
        >
          {(
            [
              { id: 'all', label: `全部 ${motions.length}` },
              { id: 'official', label: `官方 ${officialMotionCount}` },
              { id: 'extended', label: `扩展 ${extendedMotionCount}` },
            ] as const
          ).map((tab) => {
            const active = motionFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMotionFilter(tab.id)}
                className={`rounded-md py-1 text-[11px] font-medium transition-colors whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          {filteredMotions.map((clip) => {
            const active = activeMotionId === clip.id;
            const isExtended = clip.source === 'extended';
            return (
              <button
                key={clip.id}
                type="button"
                onClick={() => onPlayMotion(clip)}
                className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 font-medium'
                }`}
              >
                <span className="truncate">{clip.label}</span>
                <span className="inline-flex items-center gap-1.5 shrink-0 ml-2">
                  <span
                    className={`text-[10px] font-normal ${
                      active ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  >
                    {isExtended ? '扩展' : '官方'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {clip.duration.toFixed(1)}s
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Uploaded Reference Video Preview */}
      <section className="border-b border-slate-200 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Film className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            参考视频对照
          </h2>
          <button
            type="button"
            onClick={onOpenCompare}
            className="inline-flex items-center gap-0.5 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            并排对比
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          <video
            src={REFERENCE_VIDEO_PATH}
            controls
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="用户上传的 Live2D 参考演示视频"
            className="aspect-[4/3] w-full bg-white object-contain"
          />
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          左侧滑块模拟视频中的 Cubism Editor 参数轨，红点表示模型关键帧位置。
        </p>
      </section>

      {/* Runtime Technical Summary */}
      {stats && (
        <section className="p-4 space-y-2">
          <h2 className="text-xs font-semibold text-slate-900">Cubism Core 运行时指标</h2>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
            <div className="text-slate-500">Core 版本</div>
            <div className="text-right font-mono text-slate-800 tabular-nums">
              v{stats.coreVersion}
            </div>
            <div className="text-slate-500">ArtMesh 数量</div>
            <div className="text-right font-mono text-slate-800 tabular-nums">
              {stats.drawableCount}（含 {stats.maskedDrawableCount} 蒙版）
            </div>
            <div className="text-slate-500">实时形变顶点</div>
            <div className="text-right font-mono text-slate-800 tabular-nums">
              {stats.totalVertices.toLocaleString()}
            </div>
            <div className="text-slate-500">三角面片</div>
            <div className="text-right font-mono text-slate-800 tabular-nums">
              {stats.totalTriangles.toLocaleString()}
            </div>
            <div className="text-slate-500">参数通道</div>
            <div className="text-right font-mono text-slate-800 tabular-nums">
              {stats.parameterCount}
            </div>
          </dl>
        </section>
      )}
    </aside>
  );
}
