import { MEME_LINES } from './config';
import { CharacterId } from './types';

interface ChordBar {
  bass: number;
  pad: number[];
  arp: number[];
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  public sfxMuted = false;
  public musicMuted = false;
  public voiceMuted = false;

  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private delayNode: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private stepIndex = 0;
  private combatIntensity = 0;
  private voiceDuckTimer = 0;
  private isPlayingMusic = false;
  private isGamePausedFn: () => boolean;
  private onMemeVisual: (character: CharacterId, text: string) => void;

  private lastVoiceTime = 0;
  private availableVoices: SpeechSynthesisVoice[] = [];

  // Gemini TTS WAV cache + inflight deduplication
  private ttsAudioCache = new Map<string, string>();
  private ttsPending = new Map<string, Promise<string | null>>();
  private activeVoiceEl: HTMLAudioElement | null = null;

  private readonly chords: ChordBar[] = [
    { bass: 73.42, pad: [220.0, 261.63, 329.63], arp: [293.66, 349.23, 440.0, 523.25] },
    { bass: 58.27, pad: [174.61, 220.0, 293.66], arp: [233.08, 293.66, 349.23, 440.0] },
    { bass: 65.41, pad: [196.0, 246.94, 329.63], arp: [261.63, 329.63, 392.0, 440.0] },
    { bass: 55.0, pad: [196.0, 246.94, 293.66], arp: [220.0, 261.63, 329.63, 392.0] },
    { bass: 73.42, pad: [220.0, 261.63, 349.23], arp: [293.66, 440.0, 523.25, 587.33] },
    { bass: 98.0, pad: [174.61, 233.08, 293.66], arp: [196.0, 233.08, 293.66, 349.23] },
    { bass: 58.27, pad: [174.61, 220.0, 293.66], arp: [233.08, 293.66, 349.23, 523.25] },
    { bass: 55.0, pad: [196.0, 246.94, 329.63], arp: [220.0, 293.66, 329.63, 440.0] },
  ];

  constructor(
    isGamePausedFn: () => boolean,
    onMemeVisual: (character: CharacterId, text: string) => void
  ) {
    this.isGamePausedFn = isGamePausedFn;
    this.onMemeVisual = onMemeVisual;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        this.availableVoices = window.speechSynthesis.getVoices() || [];
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  public init(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      comp.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.65;
      this.sfxBus.connect(comp);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicMuted ? 0 : 0.4;

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 1300;
      this.musicFilter.Q.value = 0.7;

      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.3125;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.24;
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.21;

      this.musicFilter.connect(this.musicBus);
      this.musicFilter.connect(this.delayNode);
      this.delayNode.connect(delayFeedback);
      delayFeedback.connect(this.musicFilter);
      this.delayNode.connect(delayWet);
      delayWet.connect(this.musicBus);

      this.musicBus.connect(comp);

      const bufSize = Math.floor(this.ctx.sampleRate * 0.4);
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public startMusic(): void {
    this.init();
    if (!this.ctx || this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this.musicTimer = setInterval(() => this.tickMusic(), 312.5);
  }

  public prewarmVoices(): void {
    const samples: Array<{ c: CharacterId; t: string }> = [
      { c: 'modi', t: MEME_LINES.modi.start[0] },
      { c: 'modi', t: MEME_LINES.modi.evolve[0] },
      { c: 'rahul', t: MEME_LINES.rahul.evolve[0] },
      { c: 'kejriwal', t: MEME_LINES.kejriwal[0] },
    ];
    for (const s of samples) {
      void this.fetchGeminiTts(s.c, s.t);
    }
  }

  private async fetchGeminiTts(character: CharacterId, text: string): Promise<string | null> {
    const key = `${character}:${text}`;
    const existing = this.ttsAudioCache.get(key);
    if (existing) return existing;

    const pending = this.ttsPending.get(key);
    if (pending) return pending;

    const promise = (async () => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ character, text }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) return null;

        const mime = data.mimeType || 'audio/wav';
        const dataUrl = `data:${mime};base64,${data.audioBase64}`;
        this.ttsAudioCache.set(key, dataUrl);
        return dataUrl;
      } catch {
        return null;
      } finally {
        this.ttsPending.delete(key);
      }
    })();

    this.ttsPending.set(key, promise);
    return promise;
  }

  public stopActiveVoice(): void {
    if (this.activeVoiceEl) {
      this.activeVoiceEl.pause();
      this.activeVoiceEl.currentTime = 0;
      this.activeVoiceEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public dispose(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.isPlayingMusic = false;
    this.stopActiveVoice();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  public updateMusicState(paused: boolean, combatLevel: number, dt: number): void {
    this.combatIntensity += (combatLevel - this.combatIntensity) * 0.15;
    if (this.voiceDuckTimer > 0) {
      this.voiceDuckTimer = Math.max(0, this.voiceDuckTimer - dt);
    }
    if (!this.ctx || !this.musicBus || !this.musicFilter) return;

    const duckFactor = this.voiceDuckTimer > 0 ? 0.35 : 1.0;
    const targetVol = this.musicMuted || paused ? 0.0001 : 0.4 * duckFactor;
    this.musicBus.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.22);

    const targetCutoff = 1120 + this.combatIntensity * 960;
    this.musicFilter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.4);
  }

  private tickMusic(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.musicMuted) return;
    if (this.isGamePausedFn()) return;

    const now = this.ctx.currentTime;
    const bar = Math.floor(this.stepIndex / 8) % this.chords.length;
    const stepInBar = this.stepIndex % 8;
    const chord = this.chords[bar];

    if (stepInBar === 0) {
      this.playWarmPad(chord.bass, 2.35, 0.17, 'triangle', now);
      chord.pad.forEach((freq, idx) => {
        this.playWarmPad(freq, 2.4, 0.055 - idx * 0.006, 'sine', now);
      });
    }

    if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6) {
      const vel = stepInBar === 0 ? 0.12 : 0.06 + this.combatIntensity * 0.05;
      this.playSoftPluck(chord.bass * 2, 0.35, vel, 'triangle', now);
    }

    const arpPattern = [0, 2, 1, 3, 2, 1, 3, 0];
    if (stepInBar % 2 === 0 || (this.combatIntensity > 0.35 && stepInBar === 5)) {
      const freq = chord.arp[arpPattern[(stepInBar + bar) % arpPattern.length]];
      const arpGain = 0.055 + (stepInBar === 0 ? 0.02 : 0);
      this.playSoftPluck(freq, 0.48, arpGain, 'sine', now);
    }

    if (stepInBar === 0 || (stepInBar === 4 && this.combatIntensity > 0.2)) {
      this.playSoftKick(0.11 + this.combatIntensity * 0.07, now);
    }
    if (
      stepInBar === 2 ||
      stepInBar === 6 ||
      (this.combatIntensity > 0.45 && stepInBar % 2 === 1)
    ) {
      this.playSoftShaker(0.018 + this.combatIntensity * 0.022, now);
    }

    this.stepIndex++;
  }

  private playWarmPad(
    freq: number,
    dur: number,
    vol: number,
    wave: OscillatorType,
    when: number
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.35);
    gain.gain.setValueAtTime(vol * 0.85, when + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  private playSoftPluck(
    freq: number,
    dur: number,
    vol: number,
    wave: OscillatorType,
    when: number
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private playSoftKick(vol: number, when: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, when);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.14);
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(when);
    osc.stop(when + 0.2);
  }

  private playSoftShaker(vol: number, when: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.065);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.musicBus);
    src.start(when);
    src.stop(when + 0.08);
  }

  private playWebSpeechFallback(character: CharacterId, text: string, priority: boolean): void {
    if (this.voiceMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      if (priority) window.speechSynthesis.cancel();
      else if (window.speechSynthesis.speaking) return;

      const utter = new SpeechSynthesisUtterance(text);
      const preferred =
        this.availableVoices.find((v) => /en[-_]IN|hi[-_]IN/i.test(v.lang)) ||
        this.availableVoices.find((v) => /en/i.test(v.lang));
      if (preferred) utter.voice = preferred;

      if (character === 'modi') {
        utter.pitch = 0.8;
        utter.rate = 0.92;
      } else if (character === 'rahul') {
        utter.pitch = 1.08;
        utter.rate = 1.06;
      } else {
        utter.pitch = 1.2;
        utter.rate = 1.14;
      }
      utter.volume = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore browser speech errors
    }
  }

  public speakMeme(character: CharacterId, text: string, priority = false): void {
    const nowMs = performance.now();
    if (!priority && nowMs - this.lastVoiceTime < 2800) return;
    this.lastVoiceTime = nowMs;
    this.voiceDuckTimer = 2.6;

    this.onMemeVisual(character, text);

    if (this.voiceMuted) return;

    const key = `${character}:${text}`;
    const cachedUrl = this.ttsAudioCache.get(key);

    if (cachedUrl) {
      this.playWavAudioUrl(cachedUrl, priority, character, text);
      return;
    }

    // Fetch Gemini TTS asynchronously; if priority and not cached yet, play once ready (or fallback if failed)
    void this.fetchGeminiTts(character, text).then((url) => {
      if (this.voiceMuted) return;
      if (url) {
        this.playWavAudioUrl(url, priority, character, text);
      } else {
        this.playWebSpeechFallback(character, text, priority);
      }
    });
  }

  private playWavAudioUrl(
    url: string,
    priority: boolean,
    character: CharacterId,
    text: string
  ): void {
    try {
      if (this.activeVoiceEl && !this.activeVoiceEl.paused) {
        if (!priority) return;
        this.activeVoiceEl.pause();
      }
      const el = new Audio(url);
      el.volume = 0.96;
      this.activeVoiceEl = el;
      this.voiceDuckTimer = 2.8;
      void el.play().catch(() => {
        this.playWebSpeechFallback(character, text, priority);
      });
    } catch {
      this.playWebSpeechFallback(character, text, priority);
    }
  }

  private playSfxTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    vol = 0.07,
    slideTo: number | null = null,
    cutoff = 2800
  ): void {
    if (this.sfxMuted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + duration);
    }
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public coin(): void {
    this.playSfxTone(880, 'sine', 0.08, 0.06, null, 3500);
    setTimeout(() => this.playSfxTone(1318, 'sine', 0.14, 0.06, null, 3500), 50);
  }

  public melee(): void {
    this.playSfxTone(165, 'triangle', 0.09, 0.07, 65, 900);
  }

  public shoot(): void {
    this.playSfxTone(480, 'triangle', 0.08, 0.045, 210, 1800);
  }

  public laser(): void {
    this.playSfxTone(760, 'sawtooth', 0.14, 0.04, 210, 2200);
  }

  public build(): void {
    this.playSfxTone(330, 'triangle', 0.08, 0.065, 440, 2200);
    setTimeout(() => this.playSfxTone(523, 'triangle', 0.11, 0.065, null, 2400), 65);
  }

  public levelUp(): void {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.playSfxTone(f, 'triangle', 0.22, 0.08, null, 2800), i * 85);
    });
  }

  public ultimate(): void {
    this.playSfxTone(196, 'triangle', 0.5, 0.11, 587, 1600);
    setTimeout(() => this.playSfxTone(392, 'sine', 0.6, 0.09, 130, 1400), 140);
  }

  public explosion(): void {
    this.playSfxTone(115, 'sawtooth', 0.28, 0.08, 35, 650);
  }
}
