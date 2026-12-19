import { RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORY_META } from '../cubism/parameterUtils';
import type { ModelConfig, ParameterCategory, ParameterDescriptor } from '../cubism/types';
import { MODEL_CATALOG } from '../data/githubResearch';

interface ParameterDeckProps {
  selectedModelId: ModelConfig['id'];
  onSelectModel: (id: ModelConfig['id']) => void;
  descriptors: ParameterDescriptor[];
  values: Record<string, number>;
  onChangeParam: (id: string, value: number) => void;
  onResetAll: () => void;
  loading: boolean;
}

const FILTER_TABS: Array<{ id: 'all' | ParameterCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'face', label: '面部' },
  { id: 'eyes', label: '眼睛' },
  { id: 'brows', label: '眉毛' },
  { id: 'mouth', label: '嘴巴' },
  { id: 'body', label: '身体' },
];

export function ParameterDeck({
  selectedModelId,
  onSelectModel,
  descriptors,
  values,
  onChangeParam,
  onResetAll,
  loading,
}: ParameterDeckProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ParameterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredDescriptors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return descriptors.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (q) {
        return (
          d.label.toLowerCase().includes(q) ||
          d.id.toLowerCase().includes(q) ||
          d.originalName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [descriptors, categoryFilter, searchQuery]);

  return (
    <aside
      aria-label="Live2D 参数调节面板"
      className="flex h-full flex-col border-r border-slate-200 bg-white"
    >
      {/* Model Selector */}
      <div className="border-b border-slate-200 p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-900">角色模型库</h2>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            title="重置全部参数到默认值"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            重置全部
          </button>
        </div>

        <div
          role="group"
          aria-label="选择模型"
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
        >
          {MODEL_CATALOG.map((model) => {
            const active = model.id === selectedModelId;
            return (
              <button
                key={model.id}
                type="button"
                disabled={loading}
                onClick={() => onSelectModel(model.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {model.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter & Search */}
      <div className="border-b border-slate-200 px-3.5 py-3 space-y-2.5">
        <div className="grid grid-cols-6 gap-0.5 rounded-lg bg-slate-100 p-1">
          {FILTER_TABS.map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`rounded-md px-1 py-1 text-[11px] font-medium text-center transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索参数名或 ID（如 AngleX）"
            aria-label="搜索参数"
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>

      {/* Cubism Editor-inspired Parameter Sliders List */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
          <span>参数列表（双击数值恢复默认）</span>
          <span className="font-mono tabular-nums">{filteredDescriptors.length} 项</span>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="space-y-1.5 animate-pulse">
                <div className="h-3 w-28 rounded bg-slate-200" />
                <div className="h-2 w-full rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredDescriptors.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            没有匹配的 Cubism 参数，请清空搜索词重试。
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredDescriptors.map((param) => {
              const current = values[param.id] ?? param.defaultValue;
              const catMeta = CATEGORY_META[param.category];
              const range = Math.max(param.max - param.min, 0.0001);
              const isModified = Math.abs(current - param.defaultValue) > 0.02;

              return (
                <div key={param.id} className="py-2.5">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <label
                      htmlFor={`slider-${param.id}`}
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-800 truncate"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block h-2.5 w-0.5 rounded-full shrink-0"
                        style={{ backgroundColor: catMeta.accentColor }}
                      />
                      <span className="truncate">{param.label}</span>
                    </label>
                    <button
                      type="button"
                      onDoubleClick={() => onChangeParam(param.id, param.defaultValue)}
                      onClick={() => onChangeParam(param.id, param.defaultValue)}
                      title={`点击恢复默认值 (${param.defaultValue})`}
                      className={`font-mono text-[11px] tabular-nums shrink-0 transition-colors ${
                        isModified
                          ? 'font-semibold text-blue-600'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {current.toFixed(2)}
                    </button>
                  </div>

                  {/* Keyform markers + precision slider echoing Cubism Editor */}
                  <div className="relative pt-1">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-1.5 top-[9px] flex justify-between"
                    >
                      {param.keyforms.map((kf, idx) => {
                        const pct = ((kf - param.min) / range) * 100;
                        const active = Math.abs(current - kf) <= range * 0.06;
                        return (
                          <span
                            key={idx}
                            style={{ left: `${pct}%` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full border ${
                              active
                                ? 'border-red-500 bg-red-500'
                                : 'border-slate-300 bg-white'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <input
                      id={`slider-${param.id}`}
                      type="range"
                      min={param.min}
                      max={param.max}
                      step={range > 5 ? 0.5 : 0.01}
                      value={current}
                      onChange={(e) => onChangeParam(param.id, parseFloat(e.target.value))}
                      className="cubism-slider relative z-10 w-full"
                    />
                  </div>

                  <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span className="truncate">{param.id}</span>
                    <span className="tabular-nums shrink-0">
                      {Number(param.min.toFixed(2))} / {Number(param.max.toFixed(2))}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
