import { useState, type FormEvent } from 'react';
import { Loader2, Mic, Square, Volume2 } from 'lucide-react';
import {
  VTUBER_ENERGY_OPTIONS,
  VTUBER_MOOD_OPTIONS,
  VTUBER_SAMPLE_SCRIPTS,
  VTUBER_VOICE_PRESETS,
  type SpeechEnergyLevel,
  type SpeechMood,
  type VtuberSampleScript,
} from '../cubism/vtuberSpeechEngine';
import type { TtsStatusSnapshot } from '../cubism/ttsController';

interface VtuberSpeechBarProps {
  ttsStatus: TtsStatusSnapshot;
  onSpeak: (text: string, voiceId: string, mood: SpeechMood, energy: SpeechEnergyLevel) => void;
  onChangeEnergy: (energy: SpeechEnergyLevel) => void;
  onStop: () => void;
  disabled?: boolean;
}

const MOOD_ZH_LABELS: Record<string, string> = {
  conversational: '温柔讲解',
  happy: '元气开心',
  curious: '好奇疑问',
  surprised: '惊讶激动',
  tsundere: '傲娇微怒',
};

export function VtuberSpeechBar({
  ttsStatus,
  onSpeak,
  onChangeEnergy,
  onStop,
  disabled = false,
}: VtuberSpeechBarProps) {
  const [text, setText] = useState(VTUBER_SAMPLE_SCRIPTS[0].text);
  const [voiceId, setVoiceId] = useState(VTUBER_VOICE_PRESETS[0].id);
  const [mood, setMood] = useState<SpeechMood>('auto');
  const [energy, setEnergy] = useState<SpeechEnergyLevel>('lively');
  const [validationError, setValidationError] = useState('');

  const isSpeaking = ttsStatus.status === 'speaking';
  const isLoading = ttsStatus.status === 'loading';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSpeaking || isLoading) {
      onStop();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) {
      setValidationError('请输入台词文字后再点击朗读驱动。');
      return;
    }
    setValidationError('');
    onSpeak(trimmed, voiceId, mood, energy);
  };

  const handlePickSample = (sample: VtuberSampleScript) => {
    setText(sample.text);
    setValidationError('');
    const nextVoice = sample.recommendedVoiceId || voiceId;
    const nextMood = sample.recommendedMood || mood;
    if (sample.recommendedVoiceId) setVoiceId(sample.recommendedVoiceId);
    if (sample.recommendedMood) setMood(sample.recommendedMood);
    if (!disabled) {
      onSpeak(sample.text, nextVoice, nextMood, energy);
    }
  };

  const handleEnergyChange = (nextEnergy: SpeechEnergyLevel) => {
    setEnergy(nextEnergy);
    onChangeEnergy(nextEnergy);
  };

  return (
    <section
      aria-label="VTuber 微软免费语音驱动台"
      className="border-t border-slate-200 bg-white px-3.5 py-2.5 shrink-0 space-y-2"
    >
      {/* Row 1: Header, quick sample lines, voice, mood & energy controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 whitespace-nowrap shrink-0 mr-1">
            <Mic className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            微软语音驱动
          </span>

          {VTUBER_SAMPLE_SCRIPTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={disabled}
              onClick={() => handlePickSample(sample)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSpeaking && (
            <span className="hidden 2xl:inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 whitespace-nowrap mr-1">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              {MOOD_ZH_LABELS[ttsStatus.mood] || '表演中'}
            </span>
          )}

          <select
            aria-label="选择微软免费语音音色"
            value={voiceId}
            onChange={(e) => setVoiceId(e.target.value)}
            disabled={disabled}
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            {VTUBER_VOICE_PRESETS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          <select
            aria-label="选择表演情绪"
            value={mood}
            onChange={(e) => setMood(e.target.value as SpeechMood)}
            disabled={disabled}
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            {VTUBER_MOOD_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            aria-label="选择动作活力幅度"
            value={energy}
            onChange={(e) => handleEnergyChange(e.target.value as SpeechEnergyLevel)}
            disabled={disabled}
            className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            {VTUBER_ENERGY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                活力·{opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 2: Text input + Speak / Stop button */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={text}
          maxLength={400}
          disabled={disabled}
          onChange={(e) => {
            setText(e.target.value);
            if (validationError) setValidationError('');
          }}
          aria-label="输入角色台词"
          placeholder="输入任意中文、日语、韩语或英文台词，微软免费神经语音将同步驱动角色表演…"
          className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={disabled}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 ${
            isSpeaking || isLoading
              ? 'bg-red-600 text-white hover:bg-red-700'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              合成中…
            </>
          ) : isSpeaking ? (
            <>
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              停止朗读
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              朗读驱动
            </>
          )}
        </button>
      </form>

      {(validationError || ttsStatus.notice) && (
        <p
          role={validationError ? 'alert' : 'status'}
          className={`text-[11px] ${validationError ? 'text-red-600' : 'text-slate-500'}`}
        >
          {validationError || ttsStatus.notice}
        </p>
      )}
    </section>
  );
}
