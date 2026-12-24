import { CharacterId, CustomAudioSlot } from './types';
import { loadAllCustomClips } from './customAudio';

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
  private isPlayingMusic = false;
  private isGamePausedFn: () => boolean;
  private onMemeVisual: (character: CharacterId, text: string) => void;

  private lastVoiceTime = 0;
  private availableVoices: SpeechSynthesisVoice[] = [];

  // Preloaded trimmed two-chant "Modi! Modi!" death sound effect (Blue team deaths)
  private modiDeathAudio: HTMLAudioElement | null = null;
  private modiDeathLoadFailed = false;
  private activeDeathAudios = new Set<HTMLAudioElement>();

  // Preloaded real-world meme voice clips uploaded by user
  private memeAudios = new Map<string, HTMLAudioElement>();
  private activeMemeAudios = new Set<HTMLAudioElement>();

  // Custom user-uploaded clips persisted in IndexedDB
  private customClipUrls: Partial<Record<CustomAudioSlot, string>> = {};
  private customClipAudios: Partial<Record<CustomAudioSlot, HTMLAudioElement>> = {};
  private previewAudio: HTMLAudioElement | null = null;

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

    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      try {
        const deathAudio = new Audio('modi_death.mp3');
        deathAudio.preload = 'auto';
        deathAudio.addEventListener('error', () => {
          this.modiDeathLoadFailed = true;
        });
        deathAudio.addEventListener('canplaythrough', () => {
          this.modiDeathLoadFailed = false;
        });
        deathAudio.load();
        this.modiDeathAudio = deathAudio;
      } catch {
        this.modiDeathLoadFailed = true;
      }

      const memeSources: Record<string, string> = {
        'modi:Bhaiyon behno!': '/assets/aistudio/bhaiya_bheno_21eb1e10.m4a',
        'modi:Wah kya scene hai!': '/assets/aistudio/modi_vah_kya_scene_21408e3d.m4a',
        'rahul:Maza aaya!': '/assets/aistudio/maza_aaya_07441412.m4a',
        'rahul:Daro mat!': '/assets/aistudio/daro_mat_11550afd.m4a',
        'rahul:Khatam! Bye-bye! Tata! Good bye! Gaya!': '/assets/aistudio/khatam__bye_bye_2ea6fc17.m4a',
      };
      for (const [key, src] of Object.entries(memeSources)) {
        try {
          const el = new Audio(src);
          el.preload = 'auto';
          el.load();
          this.memeAudios.set(key, el);
        } catch {
          // Ignore preload error on unsupported codec
        }
      }

      void this.reloadCustomClips();
    }
  }

  public async reloadCustomClips(): Promise<void> {
    try {
      const clips = await loadAllCustomClips();
      for (const slot of ['evolve', 'ultimate', 'kejriwal', 'victory'] as CustomAudioSlot[]) {
        const oldUrl = this.customClipUrls[slot];
        if (oldUrl) {
          URL.revokeObjectURL(oldUrl);
          delete this.customClipUrls[slot];
        }
        delete this.customClipAudios[slot];

        const record = clips[slot];
        if (record && record.blob) {
          const url = URL.createObjectURL(record.blob);
          this.customClipUrls[slot] = url;
          const audio = new Audio(url);
          audio.preload = 'auto';
          audio.volume = 0.42;
          this.customClipAudios[slot] = audio;
        }
      }
    } catch {
      // Ignore IndexedDB unavailability
    }
  }

  public playCustomClip(slot: CustomAudioSlot): boolean {
    if (this.sfxMuted) return false;
    const base = this.customClipAudios[slot];
    if (!base) return false;
    try {
      const el = base.cloneNode(true) as HTMLAudioElement;
      el.volume = 0.42;
      el.currentTime = 0;
      void el.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  public previewCustomClip(blob: Blob): void {
    try {
      if (this.previewAudio) {
        this.previewAudio.pause();
        const oldSrc = this.previewAudio.src;
        if (oldSrc.startsWith('blob:')) URL.revokeObjectURL(oldSrc);
        this.previewAudio = null;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.volume = 0.42;
      audio.addEventListener('ended', () => URL.revokeObjectURL(url), { once: true });
      this.previewAudio = audio;
      void audio.play().catch(() => {});
    } catch {
      // Ignore playback error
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
    // Real-world meme audio clips are preloaded at construction; no AI TTS voices used.
  }

  public stopActiveVoice(): void {
    for (const el of this.activeDeathAudios) {
      el.pause();
      el.currentTime = 0;
    }
    this.activeDeathAudios.clear();
    for (const el of this.activeMemeAudios) {
      el.pause();
      el.currentTime = 0;
    }
    this.activeMemeAudios.clear();
  }

  public dispose(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.isPlayingMusic = false;
    this.stopActiveVoice();
    if (this.previewAudio) {
      this.previewAudio.pause();
      this.previewAudio = null;
    }
    for (const url of Object.values(this.customClipUrls)) {
      if (url) URL.revokeObjectURL(url);
    }
    this.customClipUrls = {};
    this.customClipAudios = {};
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  public updateMusicState(paused: boolean, combatLevel: number, _dt: number): void {
    this.combatIntensity += (combatLevel - this.combatIntensity) * 0.15;
    if (!this.ctx || !this.musicBus || !this.musicFilter) return;

    const targetVol = this.musicMuted || paused ? 0.0001 : 0.4;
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

  public speakMeme(character: CharacterId, text: string, priority = false): void {
    const key = `${character}:${text}`;
    const baseClip = this.memeAudios.get(key);
    if (!baseClip) return;

    const nowMs = performance.now();
    if (!priority && nowMs - this.lastVoiceTime < 2800) return;
    this.lastVoiceTime = nowMs;

    if (this.voiceMuted) return;
    this.onMemeVisual(character, text);

    try {
      // Keep at most 2 overlapping meme voices so real clips stay crystal clear
      if (this.activeMemeAudios.size >= 2) {
        const oldest = this.activeMemeAudios.values().next().value;
        if (oldest) {
          oldest.pause();
          this.activeMemeAudios.delete(oldest);
        }
      }
      const clone = baseClip.cloneNode(true) as HTMLAudioElement;
      clone.volume = priority ? 0.68 : 0.56;
      clone.currentTime = 0;
      const cleanup = () => {
        this.activeMemeAudios.delete(clone);
      };
      clone.addEventListener('ended', cleanup, { once: true });
      clone.addEventListener('error', cleanup, { once: true });
      this.activeMemeAudios.add(clone);
      void clone.play().catch(cleanup);
    } catch {
      // Ignore autoplay/decode errors safely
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

  public lightningThunder(): void {
    if (this.sfxMuted || !this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    // Sharp electric crack transient
    if (this.noiseBuffer) {
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2200, now);
      hp.frequency.exponentialRampToValueAtTime(380, now + 0.28);
      hp.Q.value = 0.85;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now);
      cg.gain.linearRampToValueAtTime(0.24, now + 0.01);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      crack.connect(hp);
      hp.connect(cg);
      cg.connect(this.sfxBus);
      crack.start(now);
      crack.stop(now + 0.36);

      // Deep rolling thunder tail
      const rumble = this.ctx.createBufferSource();
      rumble.buffer = this.noiseBuffer;
      rumble.loop = true;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now + 0.04);
      lp.frequency.exponentialRampToValueAtTime(95, now + 1.05);
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.0001, now + 0.03);
      rg.gain.linearRampToValueAtTime(0.18, now + 0.14);
      rg.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
      rumble.connect(lp);
      lp.connect(rg);
      rg.connect(this.sfxBus);
      rumble.start(now + 0.03);
      rumble.stop(now + 1.18);
    }
    this.playSfxTone(92, 'sawtooth', 0.45, 0.075, 28, 280);
  }

  public heroDrop(): void {
    this.playSfxTone(140, 'triangle', 0.36, 0.12, 48, 900);
    setTimeout(() => this.playSfxTone(523.25, 'triangle', 0.18, 0.08, 659.25, 2400), 60);
    setTimeout(() => this.playSfxTone(783.99, 'sine', 0.28, 0.08, null, 2800), 140);
  }

  public bossHorn(): void {
    this.playSfxTone(98, 'sawtooth', 0.55, 0.1, 82.4, 520);
    setTimeout(() => this.playSfxTone(130.8, 'sawtooth', 0.65, 0.09, 110, 620), 220);
  }

  public boothCapture(): void {
    this.playSfxTone(587.33, 'triangle', 0.12, 0.075, null, 2800);
    setTimeout(() => this.playSfxTone(880, 'triangle', 0.2, 0.08, null, 3000), 90);
  }

  public jackpot(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      setTimeout(() => this.playSfxTone(f, 'sine', 0.18, 0.08, null, 3600), i * 65);
    });
  }

  private playModiDeathSpeechFallback(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const utter = new SpeechSynthesisUtterance('Modi Modi');
      const preferred =
        this.availableVoices.find((v) => /en[-_]IN|hi[-_]IN/i.test(v.lang)) ||
        this.availableVoices.find((v) => /en/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      utter.pitch = 1.8;
      utter.rate = 1.2;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore browser speech errors
    }
  }

  public playModiDeath(): void {
    if (this.sfxMuted) return;

    if (!this.modiDeathAudio || this.modiDeathLoadFailed) {
      this.playModiDeathSpeechFallback();
      return;
    }

    try {
      // Cap overlapping nodes so massive AoE wipes stay punchy without distorting
      if (this.activeDeathAudios.size >= 6) {
        const oldest = this.activeDeathAudios.values().next().value;
        if (oldest) {
          oldest.pause();
          this.activeDeathAudios.delete(oldest);
        }
      }

      const clone = this.modiDeathAudio.cloneNode(true) as HTMLAudioElement;
      clone.volume = 0.42;
      clone.currentTime = 0;

      const cleanup = () => {
        this.activeDeathAudios.delete(clone);
      };
      clone.addEventListener('ended', cleanup, { once: true });
      clone.addEventListener('error', () => {
        cleanup();
        this.playModiDeathSpeechFallback();
      }, { once: true });

      this.activeDeathAudios.add(clone);
      const playPromise = clone.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          cleanup();
          const name = (err as { name?: string })?.name;
          if (name === 'NotSupportedError' || name === 'NetworkError') {
            this.modiDeathLoadFailed = true;
          }
          this.playModiDeathSpeechFallback();
        });
      }
    } catch {
      this.playModiDeathSpeechFallback();
    }
  }
}
