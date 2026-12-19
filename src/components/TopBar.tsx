import { Play, Square } from 'lucide-react';

export type AppView = 'stage' | 'research' | 'compare';

interface TopBarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  showcaseMode: boolean;
  onToggleShowcase: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'stage', label: '角色渲染台' },
  { id: 'research', label: 'GitHub 生态调研' },
  { id: 'compare', label: '参考视频对照' },
];

export function TopBar({
  activeView,
  onChangeView,
  showcaseMode,
  onToggleShowcase,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-8 px-4 sm:px-6">
        <a
          href="#stage"
          onClick={(e) => {
            e.preventDefault();
            onChangeView('stage');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Cubism Studio
        </a>

        <nav
          aria-label="主导航"
          className="flex items-center gap-6 overflow-x-auto text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm ${
                  isActive
                    ? 'text-slate-900 font-semibold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleShowcase}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
              showcaseMode
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {showcaseMode ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                停止演示
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                自动演示
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
