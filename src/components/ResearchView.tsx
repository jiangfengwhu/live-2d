import { ArrowRight, ExternalLink } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CUBISM_ARCHITECTURE_LAYERS,
  GITHUB_LIVE2D_SURVEY,
  type GitHubRepoSurveyItem,
} from '../data/githubResearch';

interface ResearchViewProps {
  onOpenStage: () => void;
}

const REPO_FILTERS: Array<{ id: 'all' | GitHubRepoSurveyItem['category']; label: string }> = [
  { id: 'all', label: '全部项目' },
  { id: 'official', label: '官方 SDK' },
  { id: 'wrapper', label: 'Web 封装库' },
  { id: 'alternative', label: '开源替代方案' },
];

export function ResearchView({ onOpenStage }: ResearchViewProps) {
  const [filter, setFilter] = useState<'all' | GitHubRepoSurveyItem['category']>('all');

  const visibleRepos = useMemo(() => {
    if (filter === 'all') return GITHUB_LIVE2D_SURVEY;
    return GITHUB_LIVE2D_SURVEY.filter((r) => r.category === filter);
  }, [filter]);

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:py-10 space-y-12">
      {/* Editorial Intro Header */}
      <section className="flex flex-col gap-6 border-b border-slate-200 pb-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium text-blue-600">
            GitHub 开源生态调研 · Live2D Cubism Web 技术路线
          </p>
          <h1
            className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            从官方 Cubism SDK 到社区 Web 渲染方案选型
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            汇总 GitHub 上主流的 Live2D 相关开源项目、许可协议差异与 WebGL 渲染管线结构。本演示直接接入官方
            <span className="mx-1 font-mono text-xs text-slate-800">live2dcubismcore.min.js</span>
            与 WebGL 自定义蒙版/物理/动画求解器，避开第三方封装库的版本兼容瓶颈。
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenStage}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 md:self-auto"
        >
          返回实时渲染台
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* Repository Directory */}
      <section aria-labelledby="repo-survey-heading" className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="repo-survey-heading" className="text-lg font-semibold text-slate-900">
              01. GitHub 核心项目调研清单
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              数据采集自 GitHub API 公开仓库指标，按技术定位分类对比
            </p>
          </div>

          <div
            role="group"
            aria-label="筛选开源项目分类"
            className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1 sm:self-auto"
          >
            {REPO_FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {visibleRepos.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-mono text-sm font-semibold text-slate-900 truncate">
                      {item.repo}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-medium text-blue-600">{item.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.stars.toLocaleString()} Stars</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.language}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.license}</span>
                    </div>
                  </div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`访问 ${item.repo} GitHub 仓库`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-900 transition-colors shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>

                <p className="text-sm leading-relaxed text-slate-700">{item.summary}</p>

                <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600">
                  {item.highlights.map((hl, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="text-slate-400 select-none">—</span>
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 flex flex-col gap-1 text-xs text-slate-500">
                <div className="flex items-center justify-between">
                  <span>支持版本：{item.cubismSupport}</span>
                  <span className="font-mono tabular-nums">更新 {item.lastUpdated}</span>
                </div>
                <p className="text-slate-600">工程注意点：{item.caveat}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 4-Layer Cubism SDK Rendering Pipeline */}
      <section aria-labelledby="pipeline-heading" className="space-y-5">
        <div>
          <h2 id="pipeline-heading" className="text-lg font-semibold text-slate-900">
            02. 本演示采用的 Cubism SDK 四层渲染架构
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            与您上传的 Live2D Editor 演示视频对应，完整复现参数变形、离屏蒙版裁剪与物理摆动
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {CUBISM_ARCHITECTURE_LAYERS.map((layer) => (
            <div
              key={layer.index}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5"
            >
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums">
                  {layer.index}
                </span>
                <h3 className="text-sm font-semibold text-slate-900">{layer.name}</h3>
              </div>
              <p className="font-mono text-[11px] leading-snug text-slate-500">{layer.artifact}</p>
              <p className="text-xs font-medium text-slate-800">{layer.role}</p>
              <p className="text-xs leading-relaxed text-slate-600">{layer.details}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Comparison Matrix Table */}
      <section aria-labelledby="matrix-heading" className="space-y-4">
        <h2 id="matrix-heading" className="text-lg font-semibold text-slate-900">
          03. 技术路线选型对比
        </h2>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-4 py-3 font-semibold">方案</th>
                <th className="px-4 py-3 font-semibold">渲染底层</th>
                <th className="px-4 py-3 font-semibold">参数级控制力</th>
                <th className="px-4 py-3 font-semibold">许可与分发约束</th>
                <th className="px-4 py-3 font-semibold">适用场景</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-900">
                  Cubism Core + 自研 WebGL（本演示）
                </td>
                <td className="px-4 py-3 font-mono">WebGL + FBO Mask</td>
                <td className="px-4 py-3">极高（直接读写顶点/参数/线框）</td>
                <td className="px-4 py-3">遵循 Live2D 专有 Core 协议</td>
                <td className="px-4 py-3">虚拟主播工具、参数编辑器、自定义着色器</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-900">pixi-live2d-display</td>
                <td className="px-4 py-3 font-mono">PixiJS v6/v7</td>
                <td className="px-4 py-3">高（封装内部 CoreModel）</td>
                <td className="px-4 py-3">插件 MIT，Core 需单独引入</td>
                <td className="px-4 py-3">2D 网页游戏、互动叙事、视觉小说</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-900">l2d-widget / live2d-widget</td>
                <td className="px-4 py-3 font-mono">封装 Canvas / Pixi</td>
                <td className="px-4 py-3">中（以预设动作与对话为主）</td>
                <td className="px-4 py-3">MIT / GPL-3.0</td>
                <td className="px-4 py-3">个人博客、文档站悬浮看板娘</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-slate-900">Inochi2D</td>
                <td className="px-4 py-3 font-mono">OpenGL / 自研引擎</td>
                <td className="px-4 py-3">高（全栈开源格式 .inp）</td>
                <td className="px-4 py-3">BSD-2-Clause（无闭源依赖）</td>
                <td className="px-4 py-3">要求 100% 开源授权的独立 VTuber 软件</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
