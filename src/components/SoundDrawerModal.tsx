import React, { useEffect, useState } from 'react';
import { Play, RotateCcw, Upload, X } from 'lucide-react';
import {
  CustomClipRecord,
  deleteCustomClip,
  loadAllCustomClips,
  processAndTrimAudioFile,
  saveCustomClip,
} from '../game/customAudio';
import { CustomAudioSlot } from '../game/types';

interface SoundDrawerModalProps {
  open: boolean;
  onClose: () => void;
  onClipsChanged: () => void;
  onPreviewBlob: (blob: Blob) => void;
}

const SLOTS: Array<{ id: CustomAudioSlot; label: string; desc: string }> = [
  { id: 'evolve', label: 'Era Evolve', desc: 'Plays when advancing to a new Era.' },
  { id: 'ultimate', label: 'Ultimate Strike', desc: 'Plays when firing your sky hazard.' },
  { id: 'kejriwal', label: 'Kejriwal Raid', desc: 'Plays when a surprise raid spawns.' },
  { id: 'victory', label: 'Victory Fanfare', desc: 'Plays after destroying the enemy base.' },
];

export const SoundDrawerModal: React.FC<SoundDrawerModalProps> = ({
  open,
  onClose,
  onClipsChanged,
  onPreviewBlob,
}) => {
  const [clips, setClips] = useState<Partial<Record<CustomAudioSlot, CustomClipRecord>>>({});
  const [busySlot, setBusySlot] = useState<CustomAudioSlot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    void loadAllCustomClips().then(setClips).catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleUpload = async (slot: CustomAudioSlot, file: File | undefined) => {
    if (!file) return;
    setBusySlot(slot);
    setErrorMsg(null);
    try {
      const processed = await processAndTrimAudioFile(file);
      const record: CustomClipRecord = {
        slot,
        filename: file.name,
        blob: processed.blob,
        durationSec: processed.durationSec,
        updatedAt: Date.now(),
      };
      await saveCustomClip(record);
      setClips((prev) => ({ ...prev, [slot]: record }));
      onClipsChanged();
    } catch {
      setErrorMsg('Could not decode audio file. Please upload a valid MP3/WAV clip.');
    } finally {
      setBusySlot(null);
    }
  };

  const handleReset = async (slot: CustomAudioSlot) => {
    setBusySlot(slot);
    setErrorMsg(null);
    try {
      await deleteCustomClip(slot);
      setClips((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
      onClipsChanged();
    } finally {
      setBusySlot(null);
    }
  };

  return (
    <div className="safe-modal-pad pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 short:p-2">
      <div className="animate-modal-pop max-h-[92dvh] w-full max-w-[540px] overflow-y-auto rounded-2xl border-2 border-zinc-500/45 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black px-6 py-5 text-zinc-100 shadow-[0_24px_70px_rgba(0,0,0,0.85)] short:px-4 short:py-3.5">
        <div className="mb-3 flex items-center justify-between gap-3 short:mb-2">
          <div>
            <h2 className="font-display bg-gradient-to-b from-zinc-200 via-zinc-400 to-zinc-600 bg-clip-text text-xl font-extrabold text-transparent short:text-lg">
              Custom Audio Clips
            </h2>
            <p className="text-xs text-zinc-400 short:text-[11px]">
              Upload MP3/WAV clips. Auto-trimmed to 4.5s max, faded, and peak-normalized to match{' '}
              <span className="font-mono text-zinc-200">modi_death.mp3</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom audio drawer"
            className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200 short:mb-2 short:py-1.5">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col gap-2.5 short:gap-1.5">
          {SLOTS.map(({ id, label, desc }) => {
            const rec = clips[id];
            const isBusy = busySlot === id;
            return (
              <div
                key={id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/75 px-3.5 py-2.5 short:gap-2 short:px-3 short:py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-zinc-100">{label}</span>
                    {rec ? (
                      <span className="font-mono rounded bg-emerald-950 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {rec.durationSec.toFixed(1)}s
                      </span>
                    ) : (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                        Default SFX
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-zinc-400">
                    {rec ? rec.filename : desc}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-600/60 bg-gradient-to-b from-zinc-700 to-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-100 transition hover:brightness-110 ${
                      isBusy ? 'pointer-events-none opacity-50' : ''
                    }`}
                  >
                    <Upload className="h-3 w-3" />
                    <span>{isBusy ? 'Trimming...' : rec ? 'Replace' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleUpload(id, e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>

                  {rec && (
                    <>
                      <button
                        type="button"
                        onClick={() => onPreviewBlob(rec.blob)}
                        title="Preview trimmed clip"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-950/70 px-2 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-900"
                      >
                        <Play className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReset(id)}
                        disabled={isBusy}
                        title="Reset to default SFX"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/70 px-2 py-1.5 text-[11px] font-bold text-rose-200 transition hover:bg-rose-900"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px] text-zinc-500">
          <span>Stored locally in IndexedDB. `modi_death.mp3` stays unchanged.</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-zinc-600 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black px-4 py-1.5 text-xs font-extrabold text-zinc-100 hover:brightness-110"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
