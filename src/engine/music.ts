export type MusicTheme = 'menu' | 'shop' | 'combat' | 'boss' | 'gameover';

interface ThemeConfig {
  bpm: number;
  cutoffHz: number;
  filterQ: number;
}

const THEME_CONFIG: Record<MusicTheme, ThemeConfig> = {
  menu: { bpm: 94, cutoffHz: 2400, filterQ: 0.9 },
  shop: { bpm: 88, cutoffHz: 1100, filterQ: 1.1 },
  combat: { bpm: 114, cutoffHz: 4200, filterQ: 0.7 },
  boss: { bpm: 128, cutoffHz: 5600, filterQ: 0.85 },
  gameover: { bpm: 66, cutoffHz: 950, filterQ: 0.8 },
};

// D Dorian / D Minor / D Harmonic Minor pitch table (all >= 36.7 Hz)
const N = {
  D1: 36.71,
  F1: 43.65,
  G1: 49.0,
  A1: 55.0,
  Bb1: 58.27,
  C2: 65.41,
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  Bb5: 932.33,
  C6: 1046.5,
  Cs6: 1108.73,
  D6: 1174.66,
} as const;

// Lounge 9th chord progression: Dm9 -> Bbmaj7 -> Gm9 -> A7
const LOUNGE_CHORDS: readonly (readonly number[])[] = [
  [N.D3, N.F3, N.A3, N.C4, N.E4],
  [N.Bb2, N.D3, N.F3, N.A3, N.D4],
  [N.G2, N.Bb2, N.D3, N.F3, N.A3],
  [N.A2, N.Cs3, N.E3, N.G3, N.E4],
];

const LOUNGE_BASS_LINES: readonly (readonly (number | null)[])[] = [
  [N.D2, null, null, null, null, null, N.A2, null, N.F2, null, null, null, N.D2, null, N.C2, null],
  [N.Bb1, null, null, null, null, null, N.F2, null, N.D2, null, null, null, N.Bb1, null, N.A1, null],
  [N.G1, null, null, null, null, null, N.D2, null, N.Bb1, null, null, null, N.G1, null, N.G2, null],
  [N.A1, null, null, null, null, null, N.E2, null, N.Cs3, null, null, null, N.A1, null, N.C2, null],
];

const MENU_BELLS: readonly (readonly (number | null)[])[] = [
  [null, null, N.E5, null, null, null, null, N.A4, null, null, N.C5, null, null, null, N.F5, null],
  [null, null, N.D5, null, null, null, null, N.A4, null, null, N.F5, null, null, null, N.E5, null],
  [null, null, N.D5, null, null, null, null, N.Bb4, null, null, N.A4, null, null, null, N.F4, null],
  [null, null, N.E5, null, null, null, null, N.Cs5, null, null, N.G4, null, null, null, N.E4, null],
];

const SHOP_PLUCKS: readonly (readonly (number | null)[])[] = [
  [N.D4, null, null, N.F4, null, null, N.A4, null, null, N.C5, null, null, N.E5, null, N.A4, null],
  [N.Bb3, null, null, N.D4, null, null, N.F4, null, null, N.A4, null, null, N.D5, null, N.F4, null],
  [N.G3, null, null, N.Bb3, null, null, N.D4, null, null, N.F4, null, null, N.A4, null, N.D4, null],
  [N.A3, null, null, N.Cs4, null, null, N.E4, null, null, N.G4, null, null, N.E4, null, N.Cs4, null],
];

// Combat D Dorian progression: Dm -> C -> Bb -> C
const COMBAT_CHORDS: readonly (readonly number[])[] = [
  [N.D3, N.F3, N.A3, N.D4],
  [N.C3, N.E3, N.G3, N.C4],
  [N.Bb2, N.D3, N.F3, N.Bb3],
  [N.C3, N.E3, N.G3, N.C4],
];

const COMBAT_BASS_ROOTS: readonly number[] = [N.D2, N.C2, N.Bb1, N.C2];
const COMBAT_BASS_FIFTHS: readonly number[] = [N.A2, N.G2, N.F2, N.G2];

const COMBAT_ARP: readonly (readonly (number | null)[])[] = [
  [N.D4, null, N.F4, N.A4, null, N.C5, N.E5, null, N.D4, null, N.G4, N.A4, null, N.F4, N.E4, null],
  [N.C4, null, N.E4, N.G4, null, N.C5, N.E5, null, N.C4, null, N.G4, N.E4, null, N.G4, N.A4, null],
  [N.D4, null, N.F4, N.A4, null, N.D5, N.C5, null, N.Bb3, null, N.F4, N.G4, null, N.A4, N.F4, null],
  [N.E4, null, N.G4, N.C5, null, N.E5, N.D5, null, N.C4, null, N.G4, N.A4, null, N.E4, N.G4, null],
];

// Boss D Harmonic Minor progression: Dm -> Bb -> Gm -> A
const BOSS_CHORDS: readonly (readonly number[])[] = [
  [N.D3, N.F3, N.A3, N.D4],
  [N.Bb2, N.D3, N.F3, N.Bb3],
  [N.G2, N.Bb2, N.D3, N.G3],
  [N.A2, N.Cs3, N.E3, N.A3],
];

const BOSS_BASS_ROOTS: readonly number[] = [N.D2, N.Bb1, N.G1, N.A1];
const BOSS_BASS_OCTAVES: readonly number[] = [N.D3, N.Bb2, N.G2, N.A2];

const BOSS_LEAD: readonly (readonly (number | null)[])[] = [
  [N.D5, null, N.E5, null, N.F5, null, N.A5, null, N.D6, null, N.A5, null, N.F5, null, N.E5, null],
  [N.Bb5, null, N.A5, null, N.F5, null, N.D5, null, N.F5, null, N.A5, null, N.Bb5, null, N.A5, null],
  [N.G5, null, N.Bb5, null, N.D6, null, N.Bb5, null, N.A5, null, N.F5, null, N.D5, null, N.F5, null],
  [N.E5, null, N.A5, null, N.Cs6, null, N.A5, null, N.Cs6, null, N.D6, null, N.A5, null, N.E5, N.Cs5],
];

export class ProceduralMusicEngine {
  private static readonly MIN_FREQ = 30;
  private static readonly EPSILON_GAIN = 0.0001;
  private static readonly BASE_MUSIC_GAIN = 0.3;
  private static readonly SCHEDULER_INTERVAL_MS = 80;
  private static readonly LOOKAHEAD_SEC = 0.16;
  private static readonly NOISE_DURATION_SEC = 0.6;

  private ctx: AudioContext | null = null;
  private musicBusGain: GainNode | null = null;
  private toneFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private noiseBufferCtx: AudioContext | null = null;

  private theme: MusicTheme = 'menu';
  private volume = 1;
  private muted = false;
  private unlocked = false;

  private timerId: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private stepCounter = 0;
  private gameoverPlayed = false;

  public unlock(): void {
    this.unlocked = true;
    if (this.muted) {
      this.clearScheduler();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.applyThemeFilter(ctx);
    this.updateBusGain();

    if (this.theme === 'gameover' && this.gameoverPlayed) {
      return;
    }

    this.startScheduler(ctx);
  }

  public setTheme(theme: MusicTheme): void {
    const changed = theme !== this.theme;
    const isMajorTransition = theme === 'boss' || theme === 'gameover';
    this.theme = theme;

    if (changed) {
      if (isMajorTransition) {
        this.stepCounter = 0;
      }
      if (theme === 'gameover') {
        this.gameoverPlayed = false;
      }
    }

    if (this.ctx && this.ctx.state !== 'closed') {
      this.applyThemeFilter(this.ctx);
    }

    if (!this.unlocked || this.muted) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (changed) {
      this.nextNoteTime = ctx.currentTime;
    }

    if (theme === 'gameover' && this.gameoverPlayed) {
      return;
    }

    this.startScheduler(ctx);
  }

  public setVolume(level: number): void {
    if (!Number.isFinite(level)) return;
    this.volume = Math.min(1, Math.max(0, level));
    this.updateBusGain();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateBusGain();

    if (muted) {
      this.clearScheduler();
      return;
    }

    if (!this.unlocked) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.applyThemeFilter(ctx);

    if (this.theme === 'gameover' && this.gameoverPlayed) {
      return;
    }

    this.nextNoteTime = ctx.currentTime;
    this.startScheduler(ctx);
  }

  public getTheme(): MusicTheme {
    return this.theme;
  }

  public getVolume(): number {
    return this.volume;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isRunning(): boolean {
    return this.timerId !== null;
  }

  public stop(): void {
    this.clearScheduler();
  }

  private clearScheduler(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.musicBusGain = null;
      this.toneFilter = null;
      this.noiseBuffer = null;
      this.noiseBufferCtx = null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (!this.musicBusGain || !this.toneFilter) {
      const bus = this.ctx.createGain();
      bus.gain.value = ProceduralMusicEngine.BASE_MUSIC_GAIN * (this.muted ? 0 : this.volume);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const cfg = THEME_CONFIG[this.theme];
      filter.frequency.setValueAtTime(this.clampFreq(cfg.cutoffHz, this.ctx), this.ctx.currentTime);
      filter.Q.setValueAtTime(this.clampQ(cfg.filterQ), this.ctx.currentTime);

      bus.connect(filter);
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 14;
        comp.ratio.value = 3;
        comp.attack.value = 0.01;
        comp.release.value = 0.14;
        filter.connect(comp);
        comp.connect(this.ctx.destination);
      } else {
        filter.connect(this.ctx.destination);
      }

      this.musicBusGain = bus;
      this.toneFilter = filter;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    return this.musicBusGain ?? ctx.destination;
  }

  private updateBusGain(): void {
    if (!this.musicBusGain) return;
    this.musicBusGain.gain.value = this.muted
      ? 0
      : ProceduralMusicEngine.BASE_MUSIC_GAIN * this.volume;
  }

  private applyThemeFilter(ctx: AudioContext): void {
    if (!this.toneFilter) return;
    const cfg = THEME_CONFIG[this.theme];
    const now = ctx.currentTime;
    const safeCutoff = this.clampFreq(cfg.cutoffHz, ctx);
    this.toneFilter.frequency.setValueAtTime(safeCutoff, now);
    this.toneFilter.Q.setValueAtTime(this.clampQ(cfg.filterQ), now);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBufferCtx === ctx) {
      return this.noiseBuffer;
    }

    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * ProceduralMusicEngine.NOISE_DURATION_SEC));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.noiseBuffer = buffer;
    this.noiseBufferCtx = ctx;
    return buffer;
  }

  private clampFreq(hz: number, ctx: AudioContext): number {
    const sampleRate = ctx.sampleRate || 44100;
    const maxFreq = Math.max(
      ProceduralMusicEngine.MIN_FREQ,
      Math.min(20000, sampleRate * 0.45),
    );
    const safe = Number.isFinite(hz) ? hz : ProceduralMusicEngine.MIN_FREQ;
    return Math.min(maxFreq, Math.max(ProceduralMusicEngine.MIN_FREQ, safe));
  }

  private clampQ(q: number): number {
    const safe = Number.isFinite(q) ? q : 1;
    return Math.min(18, Math.max(0.5, safe));
  }

  private clampGain(gain: number): number {
    const safe = Number.isFinite(gain) ? gain : 0.0002;
    return Math.min(1, Math.max(0.0002, safe));
  }

  private scheduleEnvelope(
    gain: GainNode,
    start: number,
    duration: number,
    peak: number,
    attack: number,
    releaseFloor = ProceduralMusicEngine.EPSILON_GAIN,
  ): void {
    const dur = Math.max(0.02, duration);
    const atk = Math.min(Math.max(0.002, attack), dur * 0.45);
    const floor = Math.max(ProceduralMusicEngine.EPSILON_GAIN, releaseFloor);
    gain.gain.setValueAtTime(ProceduralMusicEngine.EPSILON_GAIN, start);
    gain.gain.linearRampToValueAtTime(this.clampGain(peak), start + atk);
    gain.gain.exponentialRampToValueAtTime(floor, start + dur);
  }

  private disconnectNodes(nodes: AudioNode[]): void {
    for (const node of nodes) {
      node.disconnect();
    }
  }

  private startScheduler(ctx: AudioContext): void {
    if (this.timerId !== null) return;
    this.nextNoteTime = ctx.currentTime;
    this.timerId = setInterval(() => {
      this.tick();
    }, ProceduralMusicEngine.SCHEDULER_INTERVAL_MS);
  }

  private tick(): void {
    if (this.muted || !this.unlocked || !this.ctx || this.ctx.state === 'closed') {
      this.clearScheduler();
      return;
    }

    const ctx = this.ctx;

    if (this.theme === 'gameover') {
      if (!this.gameoverPlayed) {
        this.gameoverPlayed = true;
        this.scheduleGameover(ctx, ctx.currentTime + 0.02);
      }
      this.clearScheduler();
      return;
    }

    const stepDur = this.getStepDuration(this.theme);
    const horizon = ctx.currentTime + ProceduralMusicEngine.LOOKAHEAD_SEC;

    if (this.nextNoteTime < ctx.currentTime - 0.1) {
      this.nextNoteTime = ctx.currentTime;
    }

    while (this.nextNoteTime < horizon) {
      this.scheduleStep(ctx, this.stepCounter, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepCounter = (this.stepCounter + 1) % 64;
    }
  }

  private getStepDuration(theme: MusicTheme): number {
    const bpm = THEME_CONFIG[theme].bpm;
    // 16th-note step duration
    return 60 / bpm / 4;
  }

  private scheduleStep(ctx: AudioContext, step: number, time: number, stepDur: number): void {
    switch (this.theme) {
      case 'menu':
        this.scheduleMenuStep(ctx, step, time, stepDur);
        break;
      case 'shop':
        this.scheduleShopStep(ctx, step, time, stepDur);
        break;
      case 'combat':
        this.scheduleCombatStep(ctx, step, time, stepDur);
        break;
      case 'boss':
        this.scheduleBossStep(ctx, step, time, stepDur);
        break;
      case 'gameover':
        break;
    }
  }

  private scheduleMenuStep(ctx: AudioContext, step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16) % LOUNGE_CHORDS.length;
    const stepInBar = step % 16;

    // Warm detuned Rhodes-like 9th chords breathing gently once per bar
    if (stepInBar === 0) {
      const chord = LOUNGE_CHORDS[bar];
      const chordDur = stepDur * 15.5;
      chord.forEach((freq, idx) => {
        this.playPadVoice(ctx, time, chordDur, freq, 'triangle', 0.055, 0.08, 1250, 2150, 950);
        if (idx < 3) {
          this.playPadVoice(
            ctx,
            time,
            chordDur,
            freq * 1.003,
            'sine',
            0.032,
            0.12,
            1500,
            2300,
            1100,
          );
        }
      });
    }

    // Smooth walking sub-bass
    const bassNote = LOUNGE_BASS_LINES[bar][stepInBar];
    if (bassNote !== null) {
      this.playToneNote(ctx, time, stepDur * 3.4, bassNote, 'sine', 0.16, 0.015, 420);
      this.playToneNote(ctx, time, stepDur * 2.2, bassNote * 2, 'triangle', 0.04, 0.012, 360);
    }

    // Delicate high bell sparkle with subtle echo
    const bellNote = MENU_BELLS[bar][stepInBar];
    if (bellNote !== null) {
      this.playToneNote(ctx, time, stepDur * 4.2, bellNote, 'sine', 0.055, 0.008, 3600);
      this.playToneNote(
        ctx,
        time + stepDur * 2,
        stepDur * 3.2,
        bellNote,
        'triangle',
        0.024,
        0.01,
        2400,
      );
    }

    // Soft lounge brush pulse
    if (stepInBar === 4 || stepInBar === 12) {
      this.playNoiseHit(ctx, time, 0.075, 'bandpass', 1800, 1.4, 0.026, 0.006);
    } else if (stepInBar % 4 === 2) {
      this.playNoiseHit(ctx, time, 0.04, 'highpass', 5200, 1.0, 0.018, 0.003);
    }
  }

  private scheduleShopStep(ctx: AudioContext, step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16) % LOUNGE_CHORDS.length;
    const stepInBar = step % 16;

    // Warm muffled chord bed
    if (stepInBar === 0 || stepInBar === 10) {
      const chord = LOUNGE_CHORDS[bar];
      const dur = stepInBar === 0 ? stepDur * 9.5 : stepDur * 5.5;
      chord.forEach((freq) => {
        this.playPadVoice(ctx, time, dur, freq, 'triangle', 0.042, 0.07, 720, 1080, 620);
      });
    }

    // Cozy laid-back bass pulse
    if (stepInBar === 0 || stepInBar === 8 || stepInBar === 14) {
      const root = LOUNGE_BASS_LINES[bar][0] ?? N.D2;
      const fifth = LOUNGE_BASS_LINES[bar][6] ?? N.A2;
      const note = stepInBar === 8 ? fifth : stepInBar === 14 ? root * 1.122 : root;
      this.playToneNote(ctx, time, stepDur * 3.8, note, 'sine', 0.14, 0.02, 320);
    }

    // Gentle jazzy plucked arpeggio bells
    const pluck = SHOP_PLUCKS[bar][stepInBar];
    if (pluck !== null) {
      this.playToneNote(ctx, time, stepDur * 2.8, pluck, 'triangle', 0.052, 0.006, 1600);
    }

    // Soft distant shaker tick
    if (stepInBar === 4 || stepInBar === 12) {
      this.playNoiseHit(ctx, time, 0.045, 'highpass', 3200, 1.0, 0.015, 0.004);
    }
  }

  private scheduleCombatStep(ctx: AudioContext, step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16) % COMBAT_CHORDS.length;
    const stepInBar = step % 16;

    // Lush stereo-detuned cosmic synth pad in D Dorian
    if (stepInBar === 0) {
      const chord = COMBAT_CHORDS[bar];
      const padDur = stepDur * 15.8;
      chord.forEach((freq) => {
        this.playPadVoice(ctx, time, padDur, freq * 0.996, 'sawtooth', 0.026, 0.14, 650, 2400, 1250);
        this.playPadVoice(ctx, time, padDur, freq * 1.004, 'triangle', 0.036, 0.12, 850, 2600, 1400);
      });
    }

    // Hypnotic delayed plucky synth-guitar arpeggio melody
    const arpNote = COMBAT_ARP[bar][stepInBar];
    if (arpNote !== null) {
      this.playToneNote(ctx, time, stepDur * 1.9, arpNote, 'sawtooth', 0.068, 0.004, 2800, 900);
      this.playToneNote(
        ctx,
        time + stepDur * 3,
        stepDur * 1.6,
        arpNote,
        'triangle',
        0.028,
        0.005,
        1900,
        750,
      );
    }

    // Driving eighth-note synth bassline
    if (stepInBar % 2 === 0) {
      const root = COMBAT_BASS_ROOTS[bar];
      const fifth = COMBAT_BASS_FIFTHS[bar];
      const bassFreq =
        stepInBar === 14 ? fifth : stepInBar === 10 || stepInBar === 12 ? root * 2 : root;
      this.playToneNote(ctx, time, stepDur * 1.75, bassFreq, 'sawtooth', 0.115, 0.005, 920, 220);
      this.playToneNote(ctx, time, stepDur * 1.6, bassFreq, 'sine', 0.11, 0.004, 260);
    }

    // Crisp filtered kick
    if (stepInBar === 0 || stepInBar === 4 || stepInBar === 8 || stepInBar === 12 || (bar % 2 === 1 && stepInBar === 10)) {
      this.playKick(ctx, time, 0.15, 138, 44, 0.24);
    }

    // Snappy snare noise
    if (stepInBar === 4 || stepInBar === 12) {
      this.playSnare(ctx, time, 0.12, 0.11);
    }

    // Rhythmic hi-hat ticks
    if (stepInBar % 2 === 0) {
      const isOffbeat = stepInBar % 4 === 2;
      this.playNoiseHit(
        ctx,
        time,
        isOffbeat ? 0.06 : 0.035,
        'highpass',
        isOffbeat ? 6800 : 7600,
        1.1,
        isOffbeat ? 0.048 : 0.032,
        0.002,
      );
    }
  }

  private scheduleBossStep(ctx: AudioContext, step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16) % BOSS_CHORDS.length;
    const stepInBar = step % 16;

    // Bright dramatic harmonic minor pad chords
    if (stepInBar === 0) {
      const chord = BOSS_CHORDS[bar];
      const padDur = stepDur * 15.8;
      chord.forEach((freq) => {
        this.playPadVoice(ctx, time, padDur, freq * 0.995, 'sawtooth', 0.032, 0.08, 1000, 3800, 1900);
        this.playPadVoice(ctx, time, padDur, freq * 1.005, 'sawtooth', 0.028, 0.08, 1100, 3600, 1800);
      });
    }

    // Driving 16th-pulse synth bass (every single step!)
    const root = BOSS_BASS_ROOTS[bar];
    const octave = BOSS_BASS_OCTAVES[bar];
    const bassFreq = stepInBar % 4 === 2 ? octave : stepInBar % 4 === 3 ? octave : root;
    const bassAccent = stepInBar % 4 === 0 ? 0.15 : 0.105;
    this.playToneNote(ctx, time, stepDur * 0.88, bassFreq, 'sawtooth', bassAccent, 0.003, 1450, 290);
    if (stepInBar % 2 === 0) {
      this.playToneNote(ctx, time, stepDur * 1.1, root, 'sine', 0.13, 0.003, 240);
    }

    // Soaring D harmonic minor synth lead + shimmer echo
    const leadNote = BOSS_LEAD[bar][stepInBar];
    if (leadNote !== null) {
      this.playToneNote(ctx, time, stepDur * 2.1, leadNote, 'sawtooth', 0.095, 0.005, 4400, 1750);
      this.playToneNote(
        ctx,
        time,
        stepDur * 2.1,
        leadNote * 1.004,
        'triangle',
        0.068,
        0.006,
        3600,
        1500,
      );
      this.playToneNote(
        ctx,
        time + stepDur * 2,
        stepDur * 1.5,
        leadNote,
        'sawtooth',
        0.032,
        0.006,
        2400,
        900,
      );
    }

    // Fuller double-kick pattern
    if (
      stepInBar === 0 ||
      stepInBar === 2 ||
      stepInBar === 4 ||
      stepInBar === 8 ||
      stepInBar === 10 ||
      stepInBar === 12 ||
      stepInBar === 14
    ) {
      const kickGain = stepInBar % 4 === 0 ? 0.28 : 0.19;
      this.playKick(ctx, time, 0.13, 152, 42, kickGain);
    }

    // Snare with bar-4 fill
    if (stepInBar === 4 || stepInBar === 12 || (bar === 3 && stepInBar === 15)) {
      this.playSnare(ctx, time, 0.11, 0.145);
    }

    // Energetic 16th-note hi-hats
    const isOpen = stepInBar % 4 === 2;
    this.playNoiseHit(
      ctx,
      time,
      isOpen ? 0.065 : 0.032,
      'highpass',
      isOpen ? 6500 : 8000,
      1.1,
      isOpen ? 0.06 : 0.034,
      0.002,
    );
  }

  private scheduleGameover(ctx: AudioContext, start: number): void {
    // Reflective fading Dm(add9) chord decaying softly over ~2.8s
    const chord = [N.D2, N.A2, N.D3, N.F3, N.E4, N.A4];
    chord.forEach((freq, idx) => {
      const gain = idx < 2 ? 0.075 : 0.05;
      this.playPadVoice(ctx, start, 2.8, freq, idx < 2 ? 'sine' : 'triangle', gain, 0.22, 900, 720, 180);
    });

    // Soft falling minor motif
    const tailNotes = [N.F4, N.E4, N.D4];
    tailNotes.forEach((freq, idx) => {
      this.playToneNote(ctx, start + 0.35 + idx * 0.55, 1.35, freq, 'sine', 0.048, 0.04, 1400, 420);
    });

    // Gentle fading air breath noise
    this.playNoiseHit(ctx, start, 2.5, 'lowpass', 720, 0.8, 0.025, 0.25, 190);
  }

  private playPadVoice(
    ctx: AudioContext,
    start: number,
    duration: number,
    freq: number,
    oscType: OscillatorType,
    peakGain: number,
    attack: number,
    filterStart: number,
    filterMid: number,
    filterEnd: number,
  ): void {
    const dur = Math.max(0.08, duration);
    const stopTime = start + dur + 0.04;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = oscType;
    osc.frequency.setValueAtTime(this.clampFreq(freq, ctx), start);

    filter.type = 'lowpass';
    filter.Q.setValueAtTime(this.clampQ(1.0), start);
    filter.frequency.setValueAtTime(this.clampFreq(filterStart, ctx), start);
    filter.frequency.exponentialRampToValueAtTime(this.clampFreq(filterMid, ctx), start + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(this.clampFreq(filterEnd, ctx), start + dur);

    this.scheduleEnvelope(gain, start, dur, peakGain, attack);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));

    osc.onended = () => {
      this.disconnectNodes([osc, filter, gain]);
    };

    osc.start(start);
    osc.stop(stopTime);
  }

  private playToneNote(
    ctx: AudioContext,
    start: number,
    duration: number,
    freq: number,
    oscType: OscillatorType,
    peakGain: number,
    attack: number,
    filterStart: number,
    filterEnd?: number,
  ): void {
    const dur = Math.max(0.03, duration);
    const stopTime = start + dur + 0.03;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = oscType;
    osc.frequency.setValueAtTime(this.clampFreq(freq, ctx), start);

    filter.type = 'lowpass';
    filter.Q.setValueAtTime(this.clampQ(1.4), start);
    const startCut = this.clampFreq(filterStart, ctx);
    filter.frequency.setValueAtTime(startCut, start);
    if (filterEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(this.clampFreq(filterEnd, ctx), start + dur);
    }

    this.scheduleEnvelope(gain, start, dur, peakGain, attack);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));

    osc.onended = () => {
      this.disconnectNodes([osc, filter, gain]);
    };

    osc.start(start);
    osc.stop(stopTime);
  }

  private playKick(
    ctx: AudioContext,
    start: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    peakGain: number,
  ): void {
    const dur = Math.max(0.05, duration);
    const stopTime = start + dur + 0.025;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.clampFreq(freqStart, ctx), start);
    osc.frequency.exponentialRampToValueAtTime(this.clampFreq(freqEnd, ctx), start + dur * 0.72);

    this.scheduleEnvelope(gain, start, dur, peakGain, 0.003);

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));

    osc.onended = () => {
      this.disconnectNodes([osc, gain]);
    };

    osc.start(start);
    osc.stop(stopTime);
  }

  private playSnare(ctx: AudioContext, start: number, duration: number, peakGain: number): void {
    this.playNoiseHit(ctx, start, duration, 'bandpass', 2200, 1.3, peakGain, 0.002, 950);
    this.playToneNote(ctx, start, 0.065, 195, 'triangle', peakGain * 0.65, 0.002, 680, 140);
  }

  private playNoiseHit(
    ctx: AudioContext,
    start: number,
    duration: number,
    filterType: 'bandpass' | 'highpass' | 'lowpass',
    filterStart: number,
    q: number,
    peakGain: number,
    attack: number,
    filterEnd?: number,
  ): void {
    const dur = Math.max(0.02, duration);
    const stopTime = start + dur + 0.025;
    const buffer = this.getNoiseBuffer(ctx);

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const maxOffset = buffer.duration - dur - 0.02;
    let offset = 0;
    if (maxOffset <= 0) {
      source.loop = true;
    } else {
      offset = Math.random() * maxOffset;
    }

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(this.clampQ(q), start);
    filter.frequency.setValueAtTime(this.clampFreq(filterStart, ctx), start);
    if (filterEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(this.clampFreq(filterEnd, ctx), start + dur);
    }

    const gain = ctx.createGain();
    this.scheduleEnvelope(gain, start, dur, peakGain, attack);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));

    source.onended = () => {
      this.disconnectNodes([source, filter, gain]);
    };

    source.start(start, offset);
    source.stop(stopTime);
  }
}
