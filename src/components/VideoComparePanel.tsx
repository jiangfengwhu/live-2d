import { useRef, useState } from 'react';
import {
  REFERENCE_VIDEO_PATH,
  VIDEO_CHAPTER_SYNCS,
  type VideoChapterSync,
} from '../data/githubResearch';

interface VideoComparePanelProps {
  onApplyChapterPose: (chapter: VideoChapterSync) => void;
}

export function VideoComparePanel({ onApplyChapterPose }: VideoComparePanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>(VIDEO_CHAPTER_SYNCS[0].id);

  const handleSelectChapter = (chapter: VideoChapterSync) => {
    setActiveChapterId(chapter.id);
    if (videoRef.current) {
      videoRef.current.currentTime = chapter.timestamp;
      videoRef.current.play().catch(() => {
        // Ignore autoplay restriction if triggered programmatically
      });
    }
    onApplyChapterPose(chapter);
  };

  return (
    <section
      aria-label="参考视频与节点对照"
      className="flex h-full flex-col overflow-y-auto border-r border-slate-200 bg-white"
    >
      <div className="border-b border-slate-200 px-5 py-4">
        <h1 className="text-base font-semibold text-slate-900">参考视频与实时骨骼姿态对照</h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          点击下方关键时间点，可同时定位参考视频并驱动右侧 Cubism SDK 角色切换至对应表情与头部姿态。
        </p>
      </div>

      <div className="border-b border-slate-200 bg-slate-50 p-4">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <video
            ref={videoRef}
            src={REFERENCE_VIDEO_PATH}
            controls
            muted
            loop
            playsInline
            aria-label="参考 Live2D 演示视频播放器"
            className="max-h-[320px] w-full bg-white object-contain"
          />
        </div>
      </div>

      <div className="flex-1 p-4 space-y-2">
        <h2 className="text-xs font-semibold text-slate-900">关键姿态同步节点</h2>
        <div className="space-y-2">
          {VIDEO_CHAPTER_SYNCS.map((chapter) => {
            const active = activeChapterId === chapter.id;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => handleSelectChapter(chapter)}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{chapter.title}</span>
                  <span className="font-mono text-[11px] font-medium text-blue-600 tabular-nums shrink-0">
                    {chapter.timeLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {chapter.observation}
                </p>
                <div className="mt-2 font-mono text-[10px] text-slate-400">
                  驱动参数：{chapter.keyParams.join(' · ')}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
