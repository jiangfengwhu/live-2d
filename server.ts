import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_LANGS = new Set(['zh-CN', 'zh-TW', 'ja', 'en', 'ko']);
const ALLOWED_MS_VOICES = new Set([
  'zh-CN-XiaoyiNeural',
  'zh-CN-XiaoxiaoNeural',
  'zh-CN-YunxiNeural',
  'zh-TW-HsiaoChenNeural',
  'ja-JP-NanamiNeural',
  'ko-KR-SunHiNeural',
  'en-US-AnaNeural',
]);
const DEFAULT_VOICE_BY_LANG: Record<string, string> = {
  'zh-CN': 'zh-CN-XiaoyiNeural',
  'zh-TW': 'zh-TW-HsiaoChenNeural',
  ja: 'ja-JP-NanamiNeural',
  ko: 'ko-KR-SunHiNeural',
  en: 'en-US-AnaNeural',
};
const RATE_RE = /^[+-]\d{1,2}%$/;
const PITCH_RE = /^[+-]\d{1,2}(Hz|%)$/;
const MAX_TEXT_LENGTH = 400;
const CHUNK_MAX_LENGTH = 160;

function escapeXmlForSsml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function splitForTts(raw: string): string[] {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned
    .split(/(?<=[。！？!?；;，,.\n])/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  const flush = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const part of sentences) {
    if (part.length > CHUNK_MAX_LENGTH) {
      flush();
      for (let i = 0; i < part.length; i += CHUNK_MAX_LENGTH) {
        chunks.push(part.slice(i, i + CHUNK_MAX_LENGTH));
      }
      continue;
    }
    if (current.length + part.length <= CHUNK_MAX_LENGTH) {
      current += part;
    } else {
      flush();
      current = part;
    }
  }
  flush();
  return chunks;
}

async function synthesizeMsEdgeTts(
  text: string,
  voiceName: string,
  rate?: string,
  pitch?: string
): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 8000,
    synthesisTimeoutMs: 15000,
  });

  try {
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const prosody: { rate?: string; pitch?: string } = {};
    if (rate && RATE_RE.test(rate)) prosody.rate = rate;
    if (pitch && PITCH_RE.test(pitch)) prosody.pitch = pitch;

    const safeText = escapeXmlForSsml(text);
    const { audioStream } = tts.toStream(
      safeText,
      Object.keys(prosody).length > 0 ? prosody : undefined
    );

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const result = Buffer.concat(chunks);
    if (result.byteLength === 0) {
      throw new Error('Microsoft Edge TTS returned empty audio');
    }
    return result;
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore socket close error
    }
  }
}

async function synthesizeGoogleFreeTts(text: string, lang: string): Promise<Buffer> {
  const chunks = splitForTts(text);
  if (chunks.length === 0) {
    throw new Error('Empty text');
  }

  const audioBuffers: Buffer[] = [];
  for (const chunk of chunks) {
    const params = new URLSearchParams({
      ie: 'UTF-8',
      client: 'tw-ob',
      tl: lang,
      q: chunk,
    });
    const url = `https://translate.googleapis.com/translate_tts?${params.toString()}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Upstream TTS returned ${response.status}`);
    }
    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength === 0) {
      throw new Error('Upstream TTS returned empty audio');
    }
    audioBuffers.push(Buffer.from(arrayBuf));
  }

  return Buffer.concat(audioBuffers);
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '32kb' }));

  app.post('/api/tts', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const rawLang = typeof req.body?.lang === 'string' ? req.body.lang.trim() : 'zh-CN';
    const rawVoice = typeof req.body?.voice === 'string' ? req.body.voice.trim() : '';
    const rawRate = typeof req.body?.rate === 'string' ? req.body.rate.trim() : '';
    const rawPitch = typeof req.body?.pitch === 'string' ? req.body.pitch.trim() : '';

    if (!rawText) {
      res.status(400).json({ error: '请输入需要朗读的文字内容。' });
      return;
    }
    if (rawText.length > MAX_TEXT_LENGTH) {
      res.status(400).json({ error: `单次朗读文字请不超过 ${MAX_TEXT_LENGTH} 字。` });
      return;
    }

    const lang = ALLOWED_LANGS.has(rawLang) ? rawLang : 'zh-CN';
    const voice = ALLOWED_MS_VOICES.has(rawVoice)
      ? rawVoice
      : DEFAULT_VOICE_BY_LANG[lang] || 'zh-CN-XiaoyiNeural';

    try {
      const mp3Buffer = await synthesizeMsEdgeTts(rawText, voice, rawRate, rawPitch);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-TTS-Provider', 'msedge');
      res.setHeader('X-TTS-Voice', voice);
      res.send(mp3Buffer);
      return;
    } catch (msErr) {
      console.warn('[Microsoft Edge TTS Fallback]', msErr instanceof Error ? msErr.message : msErr);
    }

    try {
      const mp3Buffer = await synthesizeGoogleFreeTts(rawText, lang);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-TTS-Provider', 'google');
      res.send(mp3Buffer);
    } catch (err) {
      console.error('[TTS Proxy Error]', err);
      res.status(502).json({
        error: '微软免费语音服务暂时不可用，已自动建议切换至浏览器本地语音。',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cubism Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
