import { CustomAudioSlot } from './types';

const DB_NAME = 'age_of_elections_audio_db';
const DB_VERSION = 1;
const STORE_NAME = 'custom_clips';
const MAX_CLIP_SECONDS = 4.5;
const TARGET_PEAK = 0.86; // Played at 0.42 element volume to match modi_death.mp3

export interface CustomClipRecord {
  slot: CustomAudioSlot;
  blob: Blob;
  filename: string;
  durationSec: number;
  updatedAt: number;
}

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function encodeWavFromAudioBuffer(
  buffer: AudioBuffer,
  startFrame: number,
  endFrame: number
): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const frameCount = Math.max(1, endFrame - startFrame);

  // Measure peak for normalization
  let peak = 0;
  for (let ch = 0; ch < numChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = startFrame; i < endFrame; i++) {
      const abs = Math.abs(data[i]);
      if (abs > peak) peak = abs;
    }
  }
  const gain = peak > 0.005 ? Math.min(3.5, TARGET_PEAK / peak) : 1.0;

  // Apply short fade-in/out to prevent clicks
  const fadeInFrames = Math.min(Math.floor(sampleRate * 0.03), Math.floor(frameCount * 0.15));
  const fadeOutFrames = Math.min(Math.floor(sampleRate * 0.14), Math.floor(frameCount * 0.25));

  const dataByteLen = frameCount * numChannels * 2;
  const ab = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(ab);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLen, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    let env = 1.0;
    if (i < fadeInFrames) env = i / Math.max(1, fadeInFrames);
    else if (i > frameCount - fadeOutFrames) env = (frameCount - i) / Math.max(1, fadeOutFrames);

    for (let ch = 0; ch < numChannels; ch++) {
      const sample = buffer.getChannelData(ch)[startFrame + i] * gain * env;
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([ab], { type: 'audio/wav' });
}

export async function processAndTrimAudioFile(
  file: File
): Promise<{ blob: Blob; durationSec: number }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return { blob: file, durationSec: 0 };
  }

  const ctx = new AudioCtx();
  try {
    const rawBytes = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(rawBytes);

    // Detect leading & trailing silence
    const threshold = 0.015;
    const len = decoded.length;
    const numCh = decoded.numberOfChannels;
    let start = 0;
    let end = len;

    outerStart: for (let i = 0; i < len; i += 32) {
      for (let ch = 0; ch < numCh; ch++) {
        if (Math.abs(decoded.getChannelData(ch)[i]) > threshold) {
          start = Math.max(0, i - 160);
          break outerStart;
        }
      }
    }

    outerEnd: for (let i = len - 1; i >= start; i -= 32) {
      for (let ch = 0; ch < numCh; ch++) {
        if (Math.abs(decoded.getChannelData(ch)[i]) > threshold) {
          end = Math.min(len, i + 320);
          break outerEnd;
        }
      }
    }

    // Cap length to MAX_CLIP_SECONDS (4.5s)
    const maxFrames = Math.floor(decoded.sampleRate * MAX_CLIP_SECONDS);
    if (end - start > maxFrames) {
      end = start + maxFrames;
    }
    if (end <= start) {
      start = 0;
      end = Math.min(len, maxFrames);
    }

    const blob = encodeWavFromAudioBuffer(decoded, start, end);
    const durationSec = (end - start) / decoded.sampleRate;
    return { blob, durationSec };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function saveCustomClip(record: CustomClipRecord): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      db.close();
    }
  });
}

export async function deleteCustomClip(slot: CustomAudioSlot): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    } finally {
      db.close();
    }
  });
}

export async function loadAllCustomClips(): Promise<Partial<Record<CustomAudioSlot, CustomClipRecord>>> {
  const db = await openAudioDb();
  if (!db) return {};
  return new Promise((resolve) => {
    const out: Partial<Record<CustomAudioSlot, CustomClipRecord>> = {};
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as CustomClipRecord[];
        for (const item of list) {
          out[item.slot] = item;
        }
        resolve(out);
      };
      req.onerror = () => resolve(out);
    } catch {
      resolve(out);
    } finally {
      db.close();
    }
  });
}
