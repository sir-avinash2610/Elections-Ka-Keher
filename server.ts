import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Dedicated v1beta client for Gemini 3.8 Flash TTS Voice Design
const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

interface VoicePersona {
  voice: string;
  language: string;
  style: string;
}

const VOICE_PERSONAS: Record<'modi' | 'rahul' | 'kejriwal', VoicePersona> = {
  modi: {
    voice: 'Charon',
    language: 'en-IN',
    style:
      'Deep, warm, authoritative Indian elder statesman baritone with dramatic rally cadence, resonant pauses, and lively Hinglish emphasis.',
  },
  rahul: {
    voice: 'Puck',
    language: 'en-IN',
    style:
      'Energetic, animated, youthful Indian orator with bright playful enthusiasm, expressive pitch rises, and punchy Hinglish delivery.',
  },
  kejriwal: {
    voice: 'Fenrir',
    language: 'en-IN',
    style:
      'Brisk, assertive, sharp-tongued Delhi challenger with quick comedic timing, earnest urgency, and punchy conversational flair.',
  },
};

// In-memory WAV cache keyed by "character:text" (bounded to 120 clips)
const ttsCache = new Map<string, string>();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/tts', async (req, res) => {
    const rawCharacter = req.body?.character;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

    if (
      (rawCharacter !== 'modi' && rawCharacter !== 'rahul' && rawCharacter !== 'kejriwal') ||
      !text ||
      text.length > 220
    ) {
      res.status(400).json({ error: 'Invalid character or dialogue text.' });
      return;
    }

    const character: 'modi' | 'rahul' | 'kejriwal' = rawCharacter;
    const cacheKey = `${character}:${text}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
      return;
    }

    if (!audioAi) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const persona = VOICE_PERSONAS[character];

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: persona.style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: persona.language,
              voice: persona.voice,
            },
          ],
        },
        store: false,
      });

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.status(502).json({ error: 'Gemini TTS returned no audio payload.' });
        return;
      }

      if (ttsCache.size >= 120) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, audioData);

      res.json({
        audioBase64: audioData,
        mimeType: interaction.output_audio?.mime_type || 'audio/wav',
        cached: false,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      console.error('[TTS Error]', message);
      res.status(502).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Age of Elections server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
