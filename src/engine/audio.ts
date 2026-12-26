interface FormantSweepOptions {
  freqStart: number;
  freqEnd: number;
  filterStart: number;
  filterEnd: number;
  filterMid?: number;
  midRatio?: number;
  filterType?: 'bandpass' | 'lowpass';
  q?: number;
  oscType?: OscillatorType;
  duration: number;
  gainPeak?: number;
  attack?: number;
  delay?: number;
  wobbleRate?: number;
  wobbleDepth?: number;
}

interface WobbleBubbleOptions {
  freqStart: number;
  freqEnd: number;
  duration: number;
  lfoRate: number;
  lfoDepth: number;
  lfoRateEnd?: number;
  oscType?: OscillatorType;
  filterFreq?: number;
  filterQ?: number;
  gainPeak?: number;
  attack?: number;
  delay?: number;
}

interface BubbleCascadeOptions {
  count: number;
  baseFreq: number;
  freqStep: number;
  chirpRatio?: number;
  popDuration?: number;
  spacing?: number;
  spacingScale?: number;
  oscType?: OscillatorType;
  gainPeak?: number;
  delay?: number;
  jitter?: number;
}

interface WetNoiseOptions {
  filterStart: number;
  filterEnd: number;
  filterMid?: number;
  midRatio?: number;
  filterType?: 'bandpass' | 'lowpass' | 'highpass';
  q?: number;
  duration: number;
  gainPeak?: number;
  attack?: number;
  delay?: number;
}

interface ToneBurstOptions {
  freqStart: number;
  freqEnd: number;
  duration: number;
  oscType?: OscillatorType;
  gainPeak?: number;
  attack?: number;
  delay?: number;
}

interface MetallicRingOptions {
  baseFreq: number;
  duration: number;
  gainPeak?: number;
  attack?: number;
  delay?: number;
  detuneHz?: number;
  partials?: readonly number[];
  decayRatio?: number;
}

interface SlashSwishProfile {
  start: number;
  mid: number;
  end: number;
  duration: number;
  gain: number;
  q: number;
}

const SLASH_SWISH_PROFILES: readonly SlashSwishProfile[] = [
  { start: 1850, mid: 920, end: 320, duration: 0.115, gain: 0.22, q: 0.72 },
  { start: 1420, mid: 760, end: 260, duration: 0.13, gain: 0.2, q: 0.62 },
  { start: 2100, mid: 1050, end: 390, duration: 0.105, gain: 0.19, q: 0.82 },
  { start: 1600, mid: 680, end: 230, duration: 0.14, gain: 0.21, q: 0.68 },
  { start: 1280, mid: 620, end: 210, duration: 0.12, gain: 0.18, q: 0.58 },
];

export class SoundEngine {
  private static readonly MIN_FREQ = 30;
  private static readonly EPSILON_GAIN = 0.0001;
  private static readonly NOISE_DURATION_SEC = 0.5;
  private static readonly BASE_MASTER_GAIN = 0.85;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;
  public volume = 1;
  private lastNonZeroVolume = 1;
  private lastSlashVariant = -1;
  private slashStepCounter = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (!this.masterGain) {
      const master = this.ctx.createGain();
      master.gain.value = SoundEngine.BASE_MASTER_GAIN * this.volume;

      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -8;
        comp.knee.value = 12;
        comp.ratio.value = 6;
        comp.attack.value = 0.003;
        comp.release.value = 0.08;
        master.connect(comp);
        comp.connect(this.ctx.destination);
      } else {
        master.connect(this.ctx.destination);
      }

      this.masterGain = master;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return this.ctx;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }

    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * SoundEngine.NOISE_DURATION_SEC));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.noiseBuffer = buffer;
    return buffer;
  }

  private clampFreq(hz: number, ctx: AudioContext): number {
    const sampleRate = ctx.sampleRate || 44100;
    const maxFreq = Math.max(SoundEngine.MIN_FREQ, Math.min(20000, sampleRate * 0.45));
    return Math.min(maxFreq, Math.max(SoundEngine.MIN_FREQ, hz));
  }

  private clampQ(q: number): number {
    return Math.min(20, Math.max(0.5, q));
  }

  private clampGain(gain: number): number {
    return Math.min(1, Math.max(0.0002, gain));
  }

  private scheduleEnvelope(
    gain: GainNode,
    start: number,
    duration: number,
    peak: number,
    attack: number,
  ): void {
    const dur = Math.max(0.015, duration);
    const atk = Math.min(Math.max(0.001, attack), dur * 0.45);
    gain.gain.setValueAtTime(SoundEngine.EPSILON_GAIN, start);
    gain.gain.linearRampToValueAtTime(this.clampGain(peak), start + atk);
    gain.gain.exponentialRampToValueAtTime(SoundEngine.EPSILON_GAIN, start + dur);
  }

  private scheduleFilterSweep(
    ctx: AudioContext,
    filter: BiquadFilterNode,
    start: number,
    duration: number,
    fStart: number,
    fEnd: number,
    fMid?: number,
    midRatio = 0.5,
  ): void {
    const dur = Math.max(0.015, duration);
    filter.frequency.setValueAtTime(this.clampFreq(fStart, ctx), start);
    if (fMid !== undefined) {
      const midTime = start + dur * Math.min(0.85, Math.max(0.15, midRatio));
      filter.frequency.exponentialRampToValueAtTime(this.clampFreq(fMid, ctx), midTime);
    }
    filter.frequency.exponentialRampToValueAtTime(this.clampFreq(fEnd, ctx), start + dur);
  }

  private disconnectNodes(nodes: AudioNode[]): void {
    for (const node of nodes) {
      node.disconnect();
    }
  }

  private playFormantSweep(ctx: AudioContext, opts: FormantSweepOptions): void {
    const start = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.015, opts.duration);
    const stopTime = start + dur + 0.025;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const nodes: AudioNode[] = [osc, filter, gain];

    osc.type = opts.oscType ?? 'sawtooth';
    osc.frequency.setValueAtTime(this.clampFreq(opts.freqStart, ctx), start);
    osc.frequency.exponentialRampToValueAtTime(this.clampFreq(opts.freqEnd, ctx), start + dur);

    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.setValueAtTime(this.clampQ(opts.q ?? 9), start);
    this.scheduleFilterSweep(
      ctx,
      filter,
      start,
      dur,
      opts.filterStart,
      opts.filterEnd,
      opts.filterMid,
      opts.midRatio,
    );

    this.scheduleEnvelope(gain, start, dur, opts.gainPeak ?? 0.15, opts.attack ?? 0.008);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));

    let lfo: OscillatorNode | null = null;
    if (opts.wobbleRate && opts.wobbleDepth) {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(Math.max(0.5, opts.wobbleRate), start);
      lfoGain.gain.setValueAtTime(Math.max(0.5, opts.wobbleDepth), start);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      nodes.push(lfo, lfoGain);
      lfo.start(start);
      lfo.stop(stopTime);
    }

    osc.onended = () => {
      this.disconnectNodes(nodes);
    };

    osc.start(start);
    osc.stop(stopTime);
  }

  private playWobbleBubble(ctx: AudioContext, opts: WobbleBubbleOptions): void {
    const start = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.015, opts.duration);
    const stopTime = start + dur + 0.025;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    const nodes: AudioNode[] = [osc, lfo, lfoGain, gain];

    osc.type = opts.oscType ?? 'sine';
    osc.frequency.setValueAtTime(this.clampFreq(opts.freqStart, ctx), start);
    osc.frequency.exponentialRampToValueAtTime(this.clampFreq(opts.freqEnd, ctx), start + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(Math.max(0.5, opts.lfoRate), start);
    if (opts.lfoRateEnd !== undefined) {
      lfo.frequency.exponentialRampToValueAtTime(Math.max(0.5, opts.lfoRateEnd), start + dur);
    }

    const depth = Math.max(0.5, opts.lfoDepth);
    lfoGain.gain.setValueAtTime(depth, start);
    lfoGain.gain.exponentialRampToValueAtTime(Math.max(0.5, depth * 0.35), start + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    this.scheduleEnvelope(gain, start, dur, opts.gainPeak ?? 0.14, opts.attack ?? 0.008);

    if (opts.filterFreq !== undefined) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.clampFreq(opts.filterFreq, ctx), start);
      filter.Q.setValueAtTime(this.clampQ(opts.filterQ ?? 8), start);
      nodes.push(filter);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.getOutput(ctx));

    osc.onended = () => {
      this.disconnectNodes(nodes);
    };

    lfo.start(start);
    osc.start(start);
    lfo.stop(stopTime);
    osc.stop(stopTime);
  }

  private playBubbleCascade(ctx: AudioContext, opts: BubbleCascadeOptions): void {
    const chirpRatio = opts.chirpRatio ?? 1.85;
    const popDur = Math.max(0.02, opts.popDuration ?? 0.04);
    const baseSpacing = Math.max(0.012, opts.spacing ?? 0.032);
    const spacingScale = opts.spacingScale ?? 0.92;
    const oscType = opts.oscType ?? 'sine';
    const peak = opts.gainPeak ?? 0.1;
    const jitter = opts.jitter ?? 0.06;

    let offset = opts.delay ?? 0;

    for (let i = 0; i < opts.count; i++) {
      const popStart = ctx.currentTime + offset;
      const jitterFactor = jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1;
      const startFreq = this.clampFreq((opts.baseFreq + i * opts.freqStep) * jitterFactor, ctx);
      const endFreq = this.clampFreq(startFreq * chirpRatio, ctx);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = oscType;
      osc.frequency.setValueAtTime(startFreq, popStart);
      osc.frequency.exponentialRampToValueAtTime(endFreq, popStart + popDur);

      this.scheduleEnvelope(gain, popStart, popDur, peak * (1 - i * 0.05), 0.004);

      osc.connect(gain);
      gain.connect(this.getOutput(ctx));

      osc.onended = () => {
        this.disconnectNodes([osc, gain]);
      };

      osc.start(popStart);
      osc.stop(popStart + popDur + 0.02);

      offset += baseSpacing * Math.pow(spacingScale, i);
    }
  }

  private playWetNoise(ctx: AudioContext, opts: WetNoiseOptions): void {
    const start = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.015, opts.duration);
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
    filter.type = opts.filterType ?? 'bandpass';
    filter.Q.setValueAtTime(this.clampQ(opts.q ?? 8), start);
    this.scheduleFilterSweep(
      ctx,
      filter,
      start,
      dur,
      opts.filterStart,
      opts.filterEnd,
      opts.filterMid,
      opts.midRatio,
    );

    const gain = ctx.createGain();
    this.scheduleEnvelope(gain, start, dur, opts.gainPeak ?? 0.18, opts.attack ?? 0.005);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));

    source.onended = () => {
      this.disconnectNodes([source, filter, gain]);
    };

    source.start(start, offset);
    source.stop(start + dur + 0.025);
  }

  private playToneBurst(ctx: AudioContext, opts: ToneBurstOptions): void {
    const start = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.015, opts.duration);
    const stopTime = start + dur + 0.02;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = opts.oscType ?? 'triangle';
    osc.frequency.setValueAtTime(this.clampFreq(opts.freqStart, ctx), start);
    osc.frequency.exponentialRampToValueAtTime(this.clampFreq(opts.freqEnd, ctx), start + dur);

    this.scheduleEnvelope(gain, start, dur, opts.gainPeak ?? 0.2, opts.attack ?? 0.0015);

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));

    osc.onended = () => {
      this.disconnectNodes([osc, gain]);
    };

    osc.start(start);
    osc.stop(stopTime);
  }

  private playMetallicRing(ctx: AudioContext, opts: MetallicRingOptions): void {
    const start = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.04, opts.duration);
    const peak = opts.gainPeak ?? 0.18;
    const attack = opts.attack ?? 0.0025;
    const detuneHz = opts.detuneHz ?? 9;
    const partials = opts.partials ?? [1.0, 1.503, 2.38, 3.17, 4.46];
    const partialWeights = [1.0, 0.62, 0.44, 0.28, 0.16];
    const decayRatio = opts.decayRatio ?? 0.78;

    const output = this.getOutput(ctx);

    for (let i = 0; i < partials.length; i++) {
      const ratio = partials[i] ?? 1.0;
      const weight = partialWeights[i] ?? Math.pow(0.6, i);
      const partialDur = Math.max(0.04, dur * Math.pow(decayRatio, i));
      const freq = this.clampFreq(opts.baseFreq * ratio, ctx);
      const endFreq = this.clampFreq(freq * 0.997, ctx);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + partialDur);

      this.scheduleEnvelope(gain, start, partialDur, peak * weight, attack);

      osc.connect(gain);
      gain.connect(output);

      osc.onended = () => {
        this.disconnectNodes([osc, gain]);
      };

      osc.start(start);
      osc.stop(start + partialDur + 0.03);
    }

    // Close detuned beating pair for forged-steel shimmer.
    const pairDur = Math.max(0.04, dur * 0.96);
    const pairFreq = this.clampFreq(opts.baseFreq + detuneHz, ctx);
    const pairEndFreq = this.clampFreq(pairFreq * 0.997, ctx);

    const pairOsc = ctx.createOscillator();
    const pairGain = ctx.createGain();

    pairOsc.type = 'sine';
    pairOsc.frequency.setValueAtTime(pairFreq, start);
    pairOsc.frequency.exponentialRampToValueAtTime(pairEndFreq, start + pairDur);

    this.scheduleEnvelope(pairGain, start, pairDur, peak * 0.52, attack);

    pairOsc.connect(pairGain);
    pairGain.connect(output);

    pairOsc.onended = () => {
      this.disconnectNodes([pairOsc, pairGain]);
    };

    pairOsc.start(start);
    pairOsc.stop(start + pairDur + 0.03);
  }

  public unlock(): void {
    if (this.muted || typeof window === 'undefined') return;
    try {
      this.ensureContext();
    } catch {
      // Ignore AudioContext unlock failures on restricted mobile browsers.
    }
  }

  public setVolume(level: number): void {
    if (!Number.isFinite(level)) return;
    const clamped = Math.min(1, Math.max(0, level));
    this.volume = clamped;

    if (clamped > 0) {
      this.lastNonZeroVolume = clamped;
      this.muted = false;
    } else {
      this.muted = true;
    }

    if (this.masterGain) {
      this.masterGain.gain.value = SoundEngine.BASE_MASTER_GAIN * (this.muted ? 0 : this.volume);
    }
  }

  public getVolume(): number {
    return this.muted ? 0 : this.volume;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.volume = this.volume > 0 ? this.volume : this.lastNonZeroVolume;
      if (this.masterGain) {
        this.masterGain.gain.value = SoundEngine.BASE_MASTER_GAIN * this.volume;
      }
    } else if (this.masterGain) {
      this.masterGain.gain.value = 0;
    }
    return this.muted;
  }

  playJump(doubleJump = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (doubleJump) {
      this.playFormantSweep(ctx, {
        freqStart: 290,
        freqEnd: 710,
        filterStart: 560,
        filterMid: 2050,
        filterEnd: 1200,
        midRatio: 0.55,
        filterType: 'bandpass',
        q: 9,
        oscType: 'triangle',
        duration: 0.145,
        gainPeak: 0.16,
        wobbleRate: 30,
        wobbleDepth: 34,
      });
      this.playWobbleBubble(ctx, {
        freqStart: 370,
        freqEnd: 890,
        duration: 0.135,
        lfoRate: 34,
        lfoRateEnd: 22,
        lfoDepth: 42,
        oscType: 'sine',
        gainPeak: 0.13,
      });
      this.playWetNoise(ctx, {
        filterStart: 900,
        filterEnd: 2650,
        q: 10,
        duration: 0.085,
        gainPeak: 0.11,
        attack: 0.004,
      });
      this.playBubbleCascade(ctx, {
        count: 3,
        baseFreq: 560,
        freqStep: 170,
        chirpRatio: 1.9,
        popDuration: 0.036,
        spacing: 0.028,
        gainPeak: 0.09,
        delay: 0.02,
      });
    } else {
      this.playFormantSweep(ctx, {
        freqStart: 185,
        freqEnd: 510,
        filterStart: 420,
        filterMid: 260,
        filterEnd: 1580,
        midRatio: 0.25,
        filterType: 'lowpass',
        q: 10,
        oscType: 'sawtooth',
        duration: 0.14,
        gainPeak: 0.13,
        wobbleRate: 24,
        wobbleDepth: 26,
      });
      this.playWobbleBubble(ctx, {
        freqStart: 230,
        freqEnd: 590,
        duration: 0.13,
        lfoRate: 26,
        lfoRateEnd: 16,
        lfoDepth: 36,
        oscType: 'sine',
        gainPeak: 0.14,
      });
      this.playWetNoise(ctx, {
        filterStart: 520,
        filterEnd: 1750,
        q: 9,
        duration: 0.08,
        gainPeak: 0.1,
        attack: 0.004,
      });
    }
  }

  playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playWetNoise(ctx, {
      filterStart: 2400,
      filterMid: 520,
      filterEnd: 1200,
      midRatio: 0.45,
      filterType: 'bandpass',
      q: 7.5,
      duration: 0.16,
      gainPeak: 0.22,
      attack: 0.004,
    });
    this.playWetNoise(ctx, {
      filterStart: 1500,
      filterEnd: 380,
      filterType: 'bandpass',
      q: 11,
      duration: 0.14,
      gainPeak: 0.15,
      attack: 0.006,
      delay: 0.015,
    });
    this.playFormantSweep(ctx, {
      freqStart: 460,
      freqEnd: 115,
      filterStart: 1650,
      filterEnd: 290,
      filterType: 'lowpass',
      q: 10,
      oscType: 'sawtooth',
      duration: 0.15,
      gainPeak: 0.13,
      wobbleRate: 28,
      wobbleDepth: 30,
    });
    this.playBubbleCascade(ctx, {
      count: 2,
      baseFreq: 380,
      freqStep: 150,
      chirpRatio: 1.75,
      popDuration: 0.032,
      spacing: 0.038,
      gainPeak: 0.075,
      delay: 0.05,
    });
  }

  playSlash(comboStep: 1 | 2 | 3): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const variantCount = SLASH_SWISH_PROFILES.length;
    const step = Math.max(0, Math.min(variantCount - 2, Math.floor(Math.random() * (variantCount - 1))));
    this.lastSlashVariant = (this.lastSlashVariant + 1 + step) % variantCount;
    const profile = SLASH_SWISH_PROFILES[this.lastSlashVariant];
    this.slashStepCounter = (this.slashStepCounter + 1) >>> 0;

    const jitter = 0.94 + Math.random() * 0.12;
    const duration =
      0.095 + comboStep * 0.035 + profile.duration * 0.08 + (Math.random() - 0.5) * 0.004;
    const gain = profile.gain * (comboStep === 3 ? 1.12 : 1);

    // A short, descending filtered-noise sweep gives a familiar blade swish
    // without the pitched metallic ring that made repeated hits sound like a chime.
    this.playWetNoise(ctx, {
      filterStart: profile.start * jitter,
      filterMid: profile.mid * jitter,
      filterEnd: profile.end * jitter,
      midRatio: 0.34 + (this.slashStepCounter % 3) * 0.025,
      filterType: 'lowpass',
      q: profile.q,
      duration,
      gainPeak: gain,
      attack: 0.002,
    });

    // A softer low-body layer adds a little weight to later combo strikes.
    this.playWetNoise(ctx, {
      filterStart: 720 + (this.lastSlashVariant % 3) * 65,
      filterEnd: 280 + (this.lastSlashVariant % 2) * 55,
      filterType: 'bandpass',
      q: 0.65,
      duration: duration * 0.62,
      gainPeak: comboStep === 3 ? 0.075 : 0.045,
      attack: 0.003,
      delay: 0.006,
    });
  }

  playShoot(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playWetNoise(ctx, {
      filterStart: 850,
      filterMid: 2900,
      filterEnd: 1100,
      midRatio: 0.35,
      filterType: 'bandpass',
      q: 10,
      duration: 0.095,
      gainPeak: 0.18,
      attack: 0.003,
    });
    this.playFormantSweep(ctx, {
      freqStart: 220,
      freqEnd: 740,
      filterStart: 380,
      filterMid: 1950,
      filterEnd: 900,
      midRatio: 0.48,
      filterType: 'bandpass',
      q: 11,
      oscType: 'triangle',
      duration: 0.12,
      gainPeak: 0.16,
      attack: 0.004,
    });
    this.playWobbleBubble(ctx, {
      freqStart: 360,
      freqEnd: 880,
      duration: 0.095,
      lfoRate: 42,
      lfoRateEnd: 24,
      lfoDepth: 55,
      oscType: 'sine',
      gainPeak: 0.12,
      attack: 0.003,
    });
  }

  playEnemyHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playWetNoise(ctx, {
      filterStart: 1800,
      filterEnd: 420,
      filterType: 'bandpass',
      q: 8,
      duration: 0.09,
      gainPeak: 0.21,
      attack: 0.003,
    });
    this.playFormantSweep(ctx, {
      freqStart: 300,
      freqEnd: 95,
      filterStart: 1300,
      filterMid: 380,
      filterEnd: 620,
      midRatio: 0.55,
      filterType: 'lowpass',
      q: 11,
      oscType: 'sawtooth',
      duration: 0.11,
      gainPeak: 0.15,
      wobbleRate: 30,
      wobbleDepth: 28,
    });
    this.playBubbleCascade(ctx, {
      count: 2,
      baseFreq: 340,
      freqStep: 190,
      chirpRatio: 2.0,
      popDuration: 0.036,
      spacing: 0.025,
      gainPeak: 0.1,
      delay: 0.012,
    });
  }

  playEnemyDefeat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // 1. Wet resonant "glorp" formant sweep: downward pitch + downward-then-squishy bandpass bend
    this.playFormantSweep(ctx, {
      freqStart: 290,
      freqEnd: 78,
      filterStart: 1450,
      filterMid: 340,
      filterEnd: 920,
      midRatio: 0.42,
      filterType: 'bandpass',
      q: 11.5,
      oscType: 'sawtooth',
      duration: 0.26,
      gainPeak: 0.21,
      attack: 0.006,
      wobbleRate: 34,
      wobbleDepth: 44,
    });

    // 2. Wet viscous slime splat burst + secondary goop squelch tail
    this.playWetNoise(ctx, {
      filterStart: 2350,
      filterMid: 620,
      filterEnd: 1150,
      midRatio: 0.52,
      filterType: 'bandpass',
      q: 8.5,
      duration: 0.22,
      gainPeak: 0.26,
      attack: 0.004,
      delay: 0.005,
    });
    this.playWetNoise(ctx, {
      filterStart: 1750,
      filterEnd: 460,
      filterType: 'bandpass',
      q: 10,
      duration: 0.16,
      gainPeak: 0.16,
      attack: 0.004,
      delay: 0.08,
    });

    // 3. Gelatinous elastic wobble-pop with quick upward curve and strong LFO wobble
    this.playWobbleBubble(ctx, {
      freqStart: 195,
      freqEnd: 490,
      duration: 0.21,
      lfoRate: 46,
      lfoRateEnd: 31,
      lfoDepth: 72,
      oscType: 'sine',
      filterFreq: 1350,
      filterQ: 7.5,
      gainPeak: 0.18,
      attack: 0.005,
      delay: 0.02,
    });

    // 4. Lively rapid cascade of 5 juicy slime bubble pops with upward chirp and natural jitter
    this.playBubbleCascade(ctx, {
      count: 5,
      baseFreq: 310,
      freqStep: 135,
      chirpRatio: 2.15,
      popDuration: 0.048,
      spacing: 0.062,
      spacingScale: 0.92,
      oscType: 'sine',
      gainPeak: 0.135,
      delay: 0.055,
      jitter: 0.12,
    });
  }

  playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playWetNoise(ctx, {
      filterStart: 1450,
      filterEnd: 240,
      filterType: 'bandpass',
      q: 6.5,
      duration: 0.22,
      gainPeak: 0.25,
      attack: 0.004,
    });
    this.playWetNoise(ctx, {
      filterStart: 620,
      filterEnd: 140,
      filterType: 'lowpass',
      q: 7,
      duration: 0.24,
      gainPeak: 0.2,
      attack: 0.006,
      delay: 0.015,
    });
    this.playWobbleBubble(ctx, {
      freqStart: 220,
      freqEnd: 62,
      duration: 0.28,
      lfoRate: 24,
      lfoRateEnd: 9,
      lfoDepth: 36,
      oscType: 'sawtooth',
      filterFreq: 720,
      filterQ: 9,
      gainPeak: 0.16,
      attack: 0.006,
    });
    this.playFormantSweep(ctx, {
      freqStart: 150,
      freqEnd: 52,
      filterStart: 540,
      filterEnd: 170,
      filterType: 'lowpass',
      q: 9.5,
      oscType: 'triangle',
      duration: 0.25,
      gainPeak: 0.16,
      delay: 0.035,
    });
    this.playBubbleCascade(ctx, {
      count: 2,
      baseFreq: 210,
      freqStep: 95,
      chirpRatio: 1.65,
      popDuration: 0.045,
      spacing: 0.055,
      gainPeak: 0.09,
      delay: 0.06,
    });
  }

  playPickup(kind: 'orb' | 'heart' | 'energy'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (kind === 'heart') {
      this.playWobbleBubble(ctx, {
        freqStart: 523.25,
        freqEnd: 659.25,
        duration: 0.15,
        lfoRate: 18,
        lfoDepth: 16,
        oscType: 'sine',
        gainPeak: 0.14,
      });
      this.playWobbleBubble(ctx, {
        freqStart: 783.99,
        freqEnd: 1046.5,
        duration: 0.19,
        lfoRate: 16,
        lfoDepth: 20,
        oscType: 'sine',
        gainPeak: 0.14,
        delay: 0.085,
      });
      this.playFormantSweep(ctx, {
        freqStart: 523.25,
        freqEnd: 1046.5,
        filterStart: 780,
        filterMid: 2100,
        filterEnd: 1450,
        midRatio: 0.55,
        filterType: 'bandpass',
        q: 8.5,
        oscType: 'triangle',
        duration: 0.22,
        gainPeak: 0.11,
        delay: 0.02,
      });
      this.playBubbleCascade(ctx, {
        count: 4,
        baseFreq: 680,
        freqStep: 155,
        chirpRatio: 1.75,
        popDuration: 0.038,
        spacing: 0.036,
        gainPeak: 0.08,
        delay: 0.04,
      });
    } else if (kind === 'energy') {
      this.playFormantSweep(ctx, {
        freqStart: 330,
        freqEnd: 660,
        filterStart: 540,
        filterMid: 2450,
        filterEnd: 1650,
        midRatio: 0.6,
        filterType: 'bandpass',
        q: 10,
        oscType: 'sawtooth',
        duration: 0.18,
        gainPeak: 0.12,
        wobbleRate: 28,
        wobbleDepth: 24,
      });
      this.playWobbleBubble(ctx, {
        freqStart: 440,
        freqEnd: 880,
        duration: 0.16,
        lfoRate: 26,
        lfoRateEnd: 18,
        lfoDepth: 26,
        oscType: 'sine',
        gainPeak: 0.13,
      });
      this.playBubbleCascade(ctx, {
        count: 4,
        baseFreq: 540,
        freqStep: 190,
        chirpRatio: 1.95,
        popDuration: 0.03,
        spacing: 0.024,
        spacingScale: 0.88,
        gainPeak: 0.085,
        delay: 0.015,
      });
    } else {
      this.playWobbleBubble(ctx, {
        freqStart: 640,
        freqEnd: 960,
        duration: 0.12,
        lfoRate: 24,
        lfoDepth: 24,
        oscType: 'sine',
        gainPeak: 0.12,
      });
      this.playBubbleCascade(ctx, {
        count: 3,
        baseFreq: 720,
        freqStep: 185,
        chirpRatio: 1.8,
        popDuration: 0.032,
        spacing: 0.026,
        gainPeak: 0.085,
        delay: 0.012,
      });
    }
  }

  playBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playWobbleBubble(ctx, {
      freqStart: 145,
      freqEnd: 640,
      duration: 0.28,
      lfoRate: 30,
      lfoRateEnd: 16,
      lfoDepth: 75,
      oscType: 'sine',
      gainPeak: 0.17,
    });
    this.playFormantSweep(ctx, {
      freqStart: 120,
      freqEnd: 420,
      filterStart: 240,
      filterMid: 1650,
      filterEnd: 680,
      midRatio: 0.45,
      filterType: 'lowpass',
      q: 11,
      oscType: 'sawtooth',
      duration: 0.24,
      gainPeak: 0.13,
      wobbleRate: 22,
      wobbleDepth: 32,
    });
    this.playWetNoise(ctx, {
      filterStart: 420,
      filterEnd: 1950,
      filterType: 'bandpass',
      q: 9.5,
      duration: 0.12,
      gainPeak: 0.13,
      attack: 0.005,
    });
    this.playBubbleCascade(ctx, {
      count: 3,
      baseFreq: 380,
      freqStep: 165,
      chirpRatio: 1.9,
      popDuration: 0.038,
      spacing: 0.036,
      gainPeak: 0.085,
      delay: 0.03,
    });
  }

  playCheckpoint(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const delay = idx * 0.075;
      this.playWobbleBubble(ctx, {
        freqStart: freq,
        freqEnd: freq * 1.03,
        duration: 0.22 + (idx === notes.length - 1 ? 0.12 : 0),
        lfoRate: 14 + idx * 2,
        lfoDepth: 12 + idx * 3,
        oscType: 'sine',
        gainPeak: 0.12,
        delay,
      });
      this.playFormantSweep(ctx, {
        freqStart: freq * 0.5,
        freqEnd: freq,
        filterStart: freq * 1.1,
        filterMid: freq * 2.5,
        filterEnd: freq * 1.8,
        midRatio: 0.5,
        filterType: 'bandpass',
        q: 9,
        oscType: 'triangle',
        duration: 0.18,
        gainPeak: 0.085,
        delay,
      });
    });

    this.playWetNoise(ctx, {
      filterStart: 700,
      filterEnd: 3100,
      filterType: 'bandpass',
      q: 11,
      duration: 0.34,
      gainPeak: 0.09,
      attack: 0.02,
    });
    this.playBubbleCascade(ctx, {
      count: 6,
      baseFreq: 520,
      freqStep: 135,
      chirpRatio: 1.85,
      popDuration: 0.038,
      spacing: 0.044,
      spacingScale: 0.94,
      gainPeak: 0.075,
      delay: 0.03,
    });
  }

  playLevelClear(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const isFinal = idx === notes.length - 1;
      const delay = idx * 0.095;
      this.playWobbleBubble(ctx, {
        freqStart: freq,
        freqEnd: freq * 1.02,
        duration: isFinal ? 0.42 : 0.2,
        lfoRate: isFinal ? 12 : 16,
        lfoDepth: isFinal ? 18 : 14,
        oscType: 'sine',
        gainPeak: isFinal ? 0.15 : 0.13,
        delay,
      });
      this.playFormantSweep(ctx, {
        freqStart: freq * 0.5,
        freqEnd: freq * 0.51,
        filterStart: freq * 0.9,
        filterMid: freq * 2.2,
        filterEnd: freq * 1.6,
        midRatio: 0.45,
        filterType: 'bandpass',
        q: 8.5,
        oscType: 'triangle',
        duration: isFinal ? 0.38 : 0.18,
        gainPeak: 0.095,
        delay,
      });
    });

    this.playWobbleBubble(ctx, {
      freqStart: 1318.51,
      freqEnd: 1330,
      duration: 0.36,
      lfoRate: 14,
      lfoDepth: 20,
      oscType: 'sine',
      gainPeak: 0.085,
      delay: 0.31,
    });
    this.playWobbleBubble(ctx, {
      freqStart: 1567.98,
      freqEnd: 1585,
      duration: 0.38,
      lfoRate: 15,
      lfoDepth: 22,
      oscType: 'sine',
      gainPeak: 0.08,
      delay: 0.36,
    });

    this.playWetNoise(ctx, {
      filterStart: 600,
      filterMid: 2800,
      filterEnd: 1900,
      midRatio: 0.65,
      filterType: 'bandpass',
      q: 10.5,
      duration: 0.44,
      gainPeak: 0.095,
      attack: 0.025,
      delay: 0.02,
    });
    this.playBubbleCascade(ctx, {
      count: 8,
      baseFreq: 520,
      freqStep: 140,
      chirpRatio: 1.9,
      popDuration: 0.04,
      spacing: 0.048,
      spacingScale: 0.92,
      gainPeak: 0.08,
      delay: 0.05,
    });
  }

  public playChestOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Golden latch click transient
    this.playToneBurst(ctx, {
      freqStart: 2200,
      freqEnd: 980,
      duration: 0.028,
      oscType: 'triangle',
      gainPeak: 0.2,
      attack: 0.0015,
    });
    this.playWetNoise(ctx, {
      filterStart: 3200,
      filterEnd: 6200,
      filterType: 'highpass',
      q: 1.4,
      duration: 0.042,
      gainPeak: 0.14,
      attack: 0.002,
    });

    // Ascending festive harmonic bell arpeggio: C5 / E5 / G5 / C6 / E6
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const isLast = idx === notes.length - 1;
      this.playMetallicRing(ctx, {
        baseFreq: freq,
        duration: isLast ? 0.42 : 0.24 + idx * 0.025,
        gainPeak: isLast ? 0.16 : 0.11 + idx * 0.01,
        attack: 0.003,
        delay: 0.045 + idx * 0.068,
        detuneHz: 3.5 + idx * 0.9,
        partials: [1.0, 2.0, 3.0],
        decayRatio: 0.72,
      });
    });

    // Airy sparkle shimmer tail
    this.playWetNoise(ctx, {
      filterStart: 2400,
      filterMid: 6800,
      filterEnd: 4200,
      midRatio: 0.55,
      filterType: 'bandpass',
      q: 3.8,
      duration: 0.36,
      gainPeak: 0.085,
      attack: 0.025,
      delay: 0.08,
    });
  }

  public playBossSummon(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Deep ominous summoning rumble
    this.playToneBurst(ctx, {
      freqStart: 110,
      freqEnd: 48,
      duration: 0.58,
      oscType: 'sine',
      gainPeak: 0.34,
      attack: 0.04,
    });
    this.playToneBurst(ctx, {
      freqStart: 165,
      freqEnd: 72,
      duration: 0.48,
      oscType: 'triangle',
      gainPeak: 0.16,
      attack: 0.045,
      delay: 0.02,
    });

    // Eerie dissonant bell chord: A3 / C4 / Eb4 / A4
    const chord = [220, 261.6, 311.1, 440];
    chord.forEach((freq, idx) => {
      const isLast = idx === chord.length - 1;
      this.playMetallicRing(ctx, {
        baseFreq: freq,
        duration: isLast ? 0.68 : 0.52 - idx * 0.025,
        gainPeak: isLast ? 0.13 : 0.1 + idx * 0.008,
        attack: 0.008,
        delay: 0.06 + idx * 0.085,
        detuneHz: 4.5 + idx * 1.1,
        partials: [1.0, 2.0, 2.98],
        decayRatio: 0.78,
      });
    });

    // Dark energy noise sweep
    this.playWetNoise(ctx, {
      filterStart: 180,
      filterMid: 1350,
      filterEnd: 260,
      midRatio: 0.45,
      filterType: 'bandpass',
      q: 3.2,
      duration: 0.65,
      gainPeak: 0.22,
      attack: 0.055,
      delay: 0.02,
    });
    this.playWetNoise(ctx, {
      filterStart: 1600,
      filterEnd: 4200,
      filterType: 'highpass',
      q: 1.5,
      duration: 0.32,
      gainPeak: 0.09,
      attack: 0.06,
      delay: 0.14,
    });
  }

  public playShieldBlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Snappy deflection pulse
    this.playToneBurst(ctx, {
      freqStart: 620,
      freqEnd: 180,
      duration: 0.075,
      oscType: 'triangle',
      gainPeak: 0.24,
      attack: 0.0015,
    });
    this.playWetNoise(ctx, {
      filterStart: 2200,
      filterEnd: 5200,
      filterType: 'highpass',
      q: 1.8,
      duration: 0.065,
      gainPeak: 0.12,
      attack: 0.002,
    });

    // Radiant barrier harmonic crystal chime
    this.playMetallicRing(ctx, {
      baseFreq: 880,
      duration: 0.28,
      gainPeak: 0.15,
      attack: 0.002,
      detuneHz: 4.0,
      partials: [1.0, 2.0, 3.0],
      decayRatio: 0.68,
    });
    this.playMetallicRing(ctx, {
      baseFreq: 1320,
      duration: 0.24,
      gainPeak: 0.11,
      attack: 0.002,
      delay: 0.018,
      detuneHz: 5.5,
      partials: [1.0, 1.5, 2.0],
      decayRatio: 0.64,
    });
  }

  public playShadowClone(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Airy ninja smoke-poof burst
    this.playWetNoise(ctx, {
      filterStart: 1900,
      filterEnd: 420,
      filterType: 'bandpass',
      q: 2.8,
      duration: 0.22,
      gainPeak: 0.26,
      attack: 0.004,
    });
    // Short ninja vanish whoosh
    this.playWetNoise(ctx, {
      filterStart: 3200,
      filterMid: 1350,
      filterEnd: 580,
      midRatio: 0.42,
      filterType: 'bandpass',
      q: 4.0,
      duration: 0.16,
      gainPeak: 0.16,
      attack: 0.003,
      delay: 0.018,
    });

    // Ghostly twin harmonic chimes (660 / 990 Hz staggered)
    this.playMetallicRing(ctx, {
      baseFreq: 660,
      duration: 0.28,
      gainPeak: 0.12,
      attack: 0.003,
      delay: 0.02,
      detuneHz: 4.5,
      partials: [1.0, 2.0, 3.0],
      decayRatio: 0.68,
    });
    this.playMetallicRing(ctx, {
      baseFreq: 990,
      duration: 0.3,
      gainPeak: 0.1,
      attack: 0.003,
      delay: 0.055,
      detuneHz: 6.0,
      partials: [1.0, 1.5, 2.0],
      decayRatio: 0.66,
    });
  }

  public playBlackHole(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Deep plunging gravity sub sweep
    this.playToneBurst(ctx, {
      freqStart: 220,
      freqEnd: 42,
      duration: 0.52,
      oscType: 'sine',
      gainPeak: 0.34,
      attack: 0.025,
    });

    // Resonant bandpass vortex swirl
    this.playWetNoise(ctx, {
      filterStart: 900,
      filterMid: 180,
      filterEnd: 620,
      midRatio: 0.55,
      filterType: 'bandpass',
      q: 5.2,
      duration: 0.56,
      gainPeak: 0.26,
      attack: 0.03,
    });
    this.playWetNoise(ctx, {
      filterStart: 1800,
      filterEnd: 280,
      filterType: 'bandpass',
      q: 3.4,
      duration: 0.44,
      gainPeak: 0.14,
      attack: 0.02,
      delay: 0.04,
    });

    // Eerie high crystalline hum
    this.playMetallicRing(ctx, {
      baseFreq: 740,
      duration: 0.52,
      gainPeak: 0.095,
      attack: 0.05,
      delay: 0.05,
      detuneHz: 7.5,
      partials: [1.0, 1.498, 2.0],
      decayRatio: 0.8,
    });
    this.playToneBurst(ctx, {
      freqStart: 1110,
      freqEnd: 740,
      duration: 0.46,
      oscType: 'sine',
      gainPeak: 0.075,
      attack: 0.06,
      delay: 0.08,
    });
  }

  public playOrcRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Thick low berserker roar
    this.playToneBurst(ctx, {
      freqStart: 165,
      freqEnd: 78,
      duration: 0.46,
      oscType: 'sawtooth',
      gainPeak: 0.26,
      attack: 0.018,
    });
    this.playToneBurst(ctx, {
      freqStart: 132,
      freqEnd: 64,
      duration: 0.44,
      oscType: 'triangle',
      gainPeak: 0.22,
      attack: 0.02,
      delay: 0.01,
    });

    // Layered mid growl formant sweep
    this.playFormantSweep(ctx, {
      freqStart: 290,
      freqEnd: 110,
      filterStart: 920,
      filterMid: 1450,
      filterEnd: 460,
      midRatio: 0.35,
      filterType: 'bandpass',
      q: 4.5,
      oscType: 'sawtooth',
      duration: 0.42,
      gainPeak: 0.2,
      attack: 0.02,
      delay: 0.015,
    });

    // Powerful shockwave air blast
    this.playWetNoise(ctx, {
      filterStart: 1600,
      filterEnd: 260,
      filterType: 'bandpass',
      q: 2.2,
      duration: 0.4,
      gainPeak: 0.32,
      attack: 0.008,
      delay: 0.01,
    });
    this.playWetNoise(ctx, {
      filterStart: 2600,
      filterEnd: 780,
      filterType: 'highpass',
      q: 1.4,
      duration: 0.26,
      gainPeak: 0.14,
      attack: 0.012,
      delay: 0.03,
    });
  }

  public playTurretDeploy(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Metallic drop thud
    this.playToneBurst(ctx, {
      freqStart: 280,
      freqEnd: 95,
      duration: 0.14,
      oscType: 'triangle',
      gainPeak: 0.3,
      attack: 0.002,
    });

    // Double crisp mechanical latch click/ratchet
    this.playToneBurst(ctx, {
      freqStart: 1850,
      freqEnd: 720,
      duration: 0.026,
      oscType: 'square',
      gainPeak: 0.14,
      attack: 0.0015,
      delay: 0.045,
    });
    this.playWetNoise(ctx, {
      filterStart: 2800,
      filterEnd: 5400,
      filterType: 'highpass',
      q: 1.6,
      duration: 0.03,
      gainPeak: 0.16,
      attack: 0.0015,
      delay: 0.045,
    });
    this.playToneBurst(ctx, {
      freqStart: 2250,
      freqEnd: 880,
      duration: 0.024,
      oscType: 'square',
      gainPeak: 0.14,
      attack: 0.0015,
      delay: 0.095,
    });
    this.playWetNoise(ctx, {
      filterStart: 3200,
      filterEnd: 6200,
      filterType: 'highpass',
      q: 1.6,
      duration: 0.028,
      gainPeak: 0.15,
      attack: 0.0015,
      delay: 0.095,
    });

    // Ascending lock-on beep pair (680 -> 1020 Hz)
    this.playToneBurst(ctx, {
      freqStart: 680,
      freqEnd: 686,
      duration: 0.06,
      oscType: 'sine',
      gainPeak: 0.18,
      attack: 0.003,
      delay: 0.145,
    });
    this.playToneBurst(ctx, {
      freqStart: 1020,
      freqEnd: 1030,
      duration: 0.095,
      oscType: 'sine',
      gainPeak: 0.2,
      attack: 0.003,
      delay: 0.22,
    });
  }

  playWhip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Stage 1 — "WA-" (0.000s–0.095s): fast rising whip-arc acceleration sweep
    this.playFormantSweep(ctx, {
      freqStart: 190,
      freqEnd: 880,
      filterStart: 380,
      filterMid: 1500,
      filterEnd: 2700,
      midRatio: 0.52,
      filterType: 'bandpass',
      q: 4,
      oscType: 'sawtooth',
      duration: 0.095,
      gainPeak: 0.18,
      attack: 0.008,
    });
    this.playWetNoise(ctx, {
      filterStart: 450,
      filterEnd: 2800,
      filterType: 'bandpass',
      q: 2.8,
      duration: 0.095,
      gainPeak: 0.24,
      attack: 0.008,
    });

    // Stage 2 — "-PU-" (delay: 0.082s): explosive supersonic whip crack/snap
    this.playToneBurst(ctx, {
      freqStart: 520,
      freqEnd: 95,
      duration: 0.05,
      oscType: 'triangle',
      gainPeak: 0.3,
      attack: 0.0015,
      delay: 0.082,
    });
    this.playWetNoise(ctx, {
      filterStart: 5800,
      filterEnd: 2100,
      filterType: 'bandpass',
      q: 1.8,
      duration: 0.042,
      gainPeak: 0.42,
      attack: 0.0015,
      delay: 0.082,
    });
    this.playWetNoise(ctx, {
      filterStart: 3200,
      filterEnd: 1800,
      filterType: 'highpass',
      q: 1.2,
      duration: 0.035,
      gainPeak: 0.32,
      attack: 0.0015,
      delay: 0.082,
    });

    // Stage 3 — "-SHH!!" (delay: 0.095s): energetic pressurized air-wash hiss tail
    this.playWetNoise(ctx, {
      filterStart: 4800,
      filterMid: 3100,
      filterEnd: 1350,
      midRatio: 0.45,
      filterType: 'bandpass',
      q: 1.6,
      duration: 0.185,
      gainPeak: 0.28,
      attack: 0.004,
      delay: 0.095,
    });
    this.playWetNoise(ctx, {
      filterStart: 4200,
      filterEnd: 2200,
      filterType: 'highpass',
      q: 1.1,
      duration: 0.15,
      gainPeak: 0.18,
      attack: 0.004,
      delay: 0.095,
    });
  }

  playWeaponSwitch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playFormantSweep(ctx, {
      freqStart: 220,
      freqEnd: 490,
      filterStart: 420,
      filterMid: 1750,
      filterEnd: 780,
      midRatio: 0.48,
      filterType: 'bandpass',
      q: 11,
      oscType: 'triangle',
      duration: 0.105,
      gainPeak: 0.15,
      attack: 0.005,
      wobbleRate: 34,
      wobbleDepth: 36,
    });
    this.playWetNoise(ctx, {
      filterStart: 650,
      filterMid: 2100,
      filterEnd: 900,
      midRatio: 0.45,
      filterType: 'bandpass',
      q: 10,
      duration: 0.095,
      gainPeak: 0.15,
      attack: 0.004,
    });
    this.playBubbleCascade(ctx, {
      count: 2,
      baseFreq: 460,
      freqStep: 210,
      chirpRatio: 1.9,
      popDuration: 0.034,
      spacing: 0.028,
      gainPeak: 0.1,
      delay: 0.015,
    });
  }

  public playMagicAcid(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playWetNoise(ctx, {
      filterStart: 1900,
      filterEnd: 480,
      filterType: 'bandpass',
      q: 6.5,
      duration: 0.16,
      gainPeak: 0.24,
      attack: 0.004,
    });
    this.playWetNoise(ctx, {
      filterStart: 2800,
      filterEnd: 5400,
      filterType: 'highpass',
      q: 2.2,
      duration: 0.26,
      gainPeak: 0.16,
      attack: 0.008,
      delay: 0.03,
    });
    this.playWobbleBubble(ctx, {
      freqStart: 310,
      freqEnd: 140,
      duration: 0.2,
      lfoRate: 44,
      lfoRateEnd: 32,
      lfoDepth: 58,
      oscType: 'sawtooth',
      filterFreq: 1100,
      filterQ: 8,
      gainPeak: 0.15,
      attack: 0.005,
    });
    this.playBubbleCascade(ctx, {
      count: 5,
      baseFreq: 420,
      freqStep: 135,
      chirpRatio: 2.1,
      popDuration: 0.038,
      spacing: 0.032,
      spacingScale: 0.9,
      oscType: 'sine',
      gainPeak: 0.11,
      delay: 0.025,
    });
  }

  public playMagicMagma(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playWetNoise(ctx, {
      filterStart: 180,
      filterMid: 920,
      filterEnd: 260,
      midRatio: 0.38,
      filterType: 'bandpass',
      q: 2.4,
      duration: 0.32,
      gainPeak: 0.28,
      attack: 0.012,
    });
    this.playFormantSweep(ctx, {
      freqStart: 135,
      freqEnd: 58,
      filterStart: 620,
      filterMid: 1100,
      filterEnd: 220,
      midRatio: 0.3,
      filterType: 'lowpass',
      q: 5.5,
      oscType: 'sawtooth',
      duration: 0.28,
      gainPeak: 0.2,
      attack: 0.008,
      wobbleRate: 32,
      wobbleDepth: 16,
    });
    this.playToneBurst(ctx, {
      freqStart: 220,
      freqEnd: 65,
      duration: 0.09,
      oscType: 'triangle',
      gainPeak: 0.22,
      attack: 0.003,
    });
    this.playWetNoise(ctx, {
      filterStart: 2400,
      filterEnd: 4600,
      filterType: 'highpass',
      q: 1.8,
      duration: 0.07,
      gainPeak: 0.18,
      attack: 0.002,
      delay: 0.045,
    });
    this.playWetNoise(ctx, {
      filterStart: 3200,
      filterEnd: 1700,
      filterType: 'bandpass',
      q: 2.6,
      duration: 0.085,
      gainPeak: 0.15,
      attack: 0.003,
      delay: 0.12,
    });
  }

  public playMagicCryo(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playMetallicRing(ctx, {
      baseFreq: 1975.5,
      duration: 0.36,
      gainPeak: 0.17,
      attack: 0.003,
      detuneHz: 6.5,
      partials: [1.0, 1.5, 2.0, 2.99, 4.02],
      decayRatio: 0.8,
    });
    this.playMetallicRing(ctx, {
      baseFreq: 2960,
      duration: 0.28,
      gainPeak: 0.11,
      attack: 0.004,
      delay: 0.035,
      detuneHz: 9,
      partials: [1.0, 1.5, 2.5],
      decayRatio: 0.76,
    });
    this.playWetNoise(ctx, {
      filterStart: 4800,
      filterMid: 1850,
      filterEnd: 6200,
      midRatio: 0.45,
      filterType: 'bandpass',
      q: 5.5,
      duration: 0.26,
      gainPeak: 0.15,
      attack: 0.008,
    });
    this.playToneBurst(ctx, {
      freqStart: 3520,
      freqEnd: 2637,
      duration: 0.06,
      oscType: 'sine',
      gainPeak: 0.15,
      attack: 0.002,
    });
  }

  public playMagicVoltaic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playToneBurst(ctx, {
      freqStart: 2600,
      freqEnd: 220,
      duration: 0.065,
      oscType: 'sawtooth',
      gainPeak: 0.24,
      attack: 0.0015,
    });
    this.playFormantSweep(ctx, {
      freqStart: 1450,
      freqEnd: 340,
      filterStart: 4200,
      filterMid: 1200,
      filterEnd: 3400,
      midRatio: 0.45,
      filterType: 'bandpass',
      q: 6.5,
      oscType: 'square',
      duration: 0.14,
      gainPeak: 0.16,
      attack: 0.002,
      delay: 0.02,
      wobbleRate: 52,
      wobbleDepth: 110,
    });
    this.playWetNoise(ctx, {
      filterStart: 3400,
      filterEnd: 6800,
      filterType: 'highpass',
      q: 1.5,
      duration: 0.055,
      gainPeak: 0.26,
      attack: 0.0015,
    });
    this.playWetNoise(ctx, {
      filterStart: 5600,
      filterEnd: 2200,
      filterType: 'bandpass',
      q: 3.2,
      duration: 0.075,
      gainPeak: 0.22,
      attack: 0.002,
      delay: 0.06,
    });
    this.playToneBurst(ctx, {
      freqStart: 3800,
      freqEnd: 920,
      duration: 0.035,
      oscType: 'square',
      gainPeak: 0.16,
      attack: 0.0015,
      delay: 0.095,
    });
  }

  public playHammerHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Heavy low-mid thud body
    this.playToneBurst(ctx, {
      freqStart: 195,
      freqEnd: 46,
      duration: 0.14,
      oscType: 'triangle',
      gainPeak: 0.34,
      attack: 0.002,
    });
    this.playFormantSweep(ctx, {
      freqStart: 165,
      freqEnd: 52,
      filterStart: 580,
      filterMid: 260,
      filterEnd: 110,
      midRatio: 0.4,
      filterType: 'lowpass',
      q: 4.5,
      oscType: 'sawtooth',
      duration: 0.16,
      gainPeak: 0.22,
      attack: 0.003,
    });

    // Impact punch crunch
    this.playWetNoise(ctx, {
      filterStart: 1600,
      filterEnd: 280,
      filterType: 'bandpass',
      q: 2.6,
      duration: 0.095,
      gainPeak: 0.28,
      attack: 0.0015,
    });

    // Metallic iron impact clank
    this.playMetallicRing(ctx, {
      baseFreq: 520,
      duration: 0.22,
      gainPeak: 0.18,
      attack: 0.002,
      delay: 0.004,
      detuneHz: 14,
      partials: [1.0, 1.56, 2.34, 3.21],
      decayRatio: 0.72,
    });
  }

  public playHammerSlam(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Deep seismic bass boom
    this.playToneBurst(ctx, {
      freqStart: 145,
      freqEnd: 34,
      duration: 0.36,
      oscType: 'sine',
      gainPeak: 0.4,
      attack: 0.003,
    });
    this.playFormantSweep(ctx, {
      freqStart: 120,
      freqEnd: 36,
      filterStart: 420,
      filterMid: 680,
      filterEnd: 95,
      midRatio: 0.22,
      filterType: 'lowpass',
      q: 5.0,
      oscType: 'sawtooth',
      duration: 0.34,
      gainPeak: 0.26,
      attack: 0.004,
      wobbleRate: 30,
      wobbleDepth: 12,
    });

    // Ground-shatter crunch and debris tail
    this.playWetNoise(ctx, {
      filterStart: 2200,
      filterMid: 720,
      filterEnd: 180,
      midRatio: 0.35,
      filterType: 'bandpass',
      q: 2.0,
      duration: 0.24,
      gainPeak: 0.36,
      attack: 0.002,
    });
    this.playWetNoise(ctx, {
      filterStart: 3600,
      filterEnd: 1100,
      filterType: 'highpass',
      q: 1.5,
      duration: 0.13,
      gainPeak: 0.22,
      attack: 0.002,
      delay: 0.025,
    });
    this.playWetNoise(ctx, {
      filterStart: 1400,
      filterEnd: 260,
      filterType: 'bandpass',
      q: 3.0,
      duration: 0.18,
      gainPeak: 0.2,
      attack: 0.004,
      delay: 0.07,
    });

    // Heavy anvil metallic resonance
    this.playMetallicRing(ctx, {
      baseFreq: 392,
      duration: 0.42,
      gainPeak: 0.2,
      attack: 0.003,
      delay: 0.006,
      detuneHz: 11,
      partials: [1.0, 1.48, 2.27, 3.12, 4.18],
      decayRatio: 0.78,
    });
  }

  public playBoomerangThrow(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Spinning aerodynamic whoosh-whir sweep
    this.playWetNoise(ctx, {
      filterStart: 620,
      filterMid: 2450,
      filterEnd: 780,
      midRatio: 0.42,
      filterType: 'bandpass',
      q: 4.2,
      duration: 0.22,
      gainPeak: 0.24,
      attack: 0.008,
    });
    this.playWetNoise(ctx, {
      filterStart: 1200,
      filterMid: 3200,
      filterEnd: 1400,
      midRatio: 0.5,
      filterType: 'bandpass',
      q: 5.5,
      duration: 0.16,
      gainPeak: 0.16,
      attack: 0.006,
      delay: 0.055,
    });
    this.playFormantSweep(ctx, {
      freqStart: 280,
      freqEnd: 640,
      filterStart: 520,
      filterMid: 2100,
      filterEnd: 920,
      midRatio: 0.48,
      filterType: 'bandpass',
      q: 6.5,
      oscType: 'triangle',
      duration: 0.21,
      gainPeak: 0.17,
      attack: 0.006,
      wobbleRate: 32,
      wobbleDepth: 48,
    });
    this.playWobbleBubble(ctx, {
      freqStart: 420,
      freqEnd: 760,
      duration: 0.19,
      lfoRate: 30,
      lfoRateEnd: 38,
      lfoDepth: 52,
      oscType: 'sine',
      filterFreq: 1850,
      filterQ: 5,
      gainPeak: 0.13,
      attack: 0.008,
      delay: 0.02,
    });
  }

  public playUltimateReady(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Bright golden charge-up ping
    this.playToneBurst(ctx, {
      freqStart: 1046.5,
      freqEnd: 1567.98,
      duration: 0.09,
      oscType: 'triangle',
      gainPeak: 0.15,
      attack: 0.004,
    });

    // Triumphant ascending crystalline-gold fanfare: C5 -> G5 -> C6 -> E6
    const notes = [523.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const isLast = idx === notes.length - 1;
      this.playMetallicRing(ctx, {
        baseFreq: freq,
        duration: isLast ? 0.52 : 0.28 + idx * 0.04,
        gainPeak: isLast ? 0.16 : 0.12 + idx * 0.01,
        attack: 0.003,
        delay: 0.03 + idx * 0.075,
        detuneHz: 3.5 + idx * 0.8,
        partials: [1.0, 2.0, 3.0],
        decayRatio: 0.74,
      });
    });

    // Airy golden sparkle shimmer
    this.playWetNoise(ctx, {
      filterStart: 2800,
      filterMid: 6800,
      filterEnd: 4200,
      midRatio: 0.55,
      filterType: 'bandpass',
      q: 3.6,
      duration: 0.42,
      gainPeak: 0.09,
      attack: 0.025,
      delay: 0.06,
    });
  }

  public playUltimateCast(characterId: 'ninja' | 'mage' | 'orc' | 'engineer'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (characterId) {
      case 'ninja': {
        // Rapid twin blade whooshes
        this.playWetNoise(ctx, {
          filterStart: 3200,
          filterMid: 1200,
          filterEnd: 340,
          midRatio: 0.35,
          filterType: 'bandpass',
          q: 2.2,
          duration: 0.18,
          gainPeak: 0.32,
          attack: 0.002,
        });
        this.playWetNoise(ctx, {
          filterStart: 4200,
          filterMid: 1550,
          filterEnd: 380,
          midRatio: 0.32,
          filterType: 'bandpass',
          q: 2.6,
          duration: 0.19,
          gainPeak: 0.34,
          attack: 0.002,
          delay: 0.085,
        });
        this.playWetNoise(ctx, {
          filterStart: 4800,
          filterEnd: 1800,
          filterType: 'highpass',
          q: 1.4,
          duration: 0.14,
          gainPeak: 0.2,
          attack: 0.002,
          delay: 0.04,
        });

        // Shadow sub snap
        this.playToneBurst(ctx, {
          freqStart: 240,
          freqEnd: 48,
          duration: 0.22,
          oscType: 'triangle',
          gainPeak: 0.26,
          attack: 0.003,
        });

        // Dramatic shadow chord shimmer (D4 / A4 / D5)
        const shadowChord = [293.66, 440, 587.33];
        shadowChord.forEach((freq, idx) => {
          this.playMetallicRing(ctx, {
            baseFreq: freq,
            duration: 0.48 - idx * 0.03,
            gainPeak: 0.11 + idx * 0.01,
            attack: 0.004,
            delay: 0.06 + idx * 0.035,
            detuneHz: 5.5 + idx * 1.2,
            partials: [1.0, 2.0, 2.98],
            decayRatio: 0.72,
          });
        });
        break;
      }

      case 'mage': {
        // Deep cosmic supernova boom
        this.playToneBurst(ctx, {
          freqStart: 240,
          freqEnd: 38,
          duration: 0.62,
          oscType: 'sine',
          gainPeak: 0.38,
          attack: 0.02,
        });
        this.playFormantSweep(ctx, {
          freqStart: 180,
          freqEnd: 46,
          filterStart: 320,
          filterMid: 1450,
          filterEnd: 140,
          midRatio: 0.28,
          filterType: 'lowpass',
          q: 4.5,
          oscType: 'sawtooth',
          duration: 0.56,
          gainPeak: 0.22,
          attack: 0.018,
          wobbleRate: 30,
          wobbleDepth: 16,
        });
        this.playWetNoise(ctx, {
          filterStart: 260,
          filterMid: 1950,
          filterEnd: 280,
          midRatio: 0.36,
          filterType: 'bandpass',
          q: 2.2,
          duration: 0.58,
          gainPeak: 0.3,
          attack: 0.015,
        });

        // Shimmering astral ring cascade
        const astralNotes = [587.33, 880, 1174.66];
        astralNotes.forEach((freq, idx) => {
          this.playMetallicRing(ctx, {
            baseFreq: freq,
            duration: 0.56,
            gainPeak: 0.12,
            attack: 0.008,
            delay: 0.04 + idx * 0.06,
            detuneHz: 6.5 + idx * 1.1,
            partials: [1.0, 1.5, 2.0, 3.0],
            decayRatio: 0.78,
          });
        });
        this.playWetNoise(ctx, {
          filterStart: 3400,
          filterEnd: 7200,
          filterType: 'highpass',
          q: 1.5,
          duration: 0.38,
          gainPeak: 0.12,
          attack: 0.03,
          delay: 0.08,
        });
        break;
      }

      case 'orc': {
        // Massive sub-bass seismic roar
        this.playToneBurst(ctx, {
          freqStart: 150,
          freqEnd: 34,
          duration: 0.58,
          oscType: 'sawtooth',
          gainPeak: 0.32,
          attack: 0.012,
        });
        this.playFormantSweep(ctx, {
          freqStart: 260,
          freqEnd: 88,
          filterStart: 880,
          filterMid: 1500,
          filterEnd: 280,
          midRatio: 0.32,
          filterType: 'bandpass',
          q: 3.8,
          oscType: 'sawtooth',
          duration: 0.5,
          gainPeak: 0.24,
          attack: 0.015,
        });

        // Triple seismic shock pulse
        const pulseDelays = [0, 0.13, 0.26];
        pulseDelays.forEach((delay, idx) => {
          this.playToneBurst(ctx, {
            freqStart: 128 - idx * 8,
            freqEnd: 36,
            duration: 0.24,
            oscType: 'sine',
            gainPeak: 0.38 - idx * 0.04,
            attack: 0.003,
            delay,
          });
          this.playWetNoise(ctx, {
            filterStart: 1850 - idx * 200,
            filterEnd: 220,
            filterType: 'bandpass',
            q: 2.0,
            duration: 0.2,
            gainPeak: 0.3 - idx * 0.03,
            attack: 0.003,
            delay,
          });
        });
        break;
      }

      case 'engineer': {
        // Hydraulic lock clacks & pressurized hiss
        this.playToneBurst(ctx, {
          freqStart: 2100,
          freqEnd: 840,
          duration: 0.032,
          oscType: 'square',
          gainPeak: 0.18,
          attack: 0.0015,
        });
        this.playToneBurst(ctx, {
          freqStart: 2550,
          freqEnd: 960,
          duration: 0.03,
          oscType: 'square',
          gainPeak: 0.18,
          attack: 0.0015,
          delay: 0.055,
        });
        this.playWetNoise(ctx, {
          filterStart: 2800,
          filterEnd: 5800,
          filterType: 'highpass',
          q: 1.5,
          duration: 0.095,
          gainPeak: 0.18,
          attack: 0.002,
          delay: 0.02,
        });

        // Sky-to-ground EMP laser zap
        this.playToneBurst(ctx, {
          freqStart: 3200,
          freqEnd: 110,
          duration: 0.28,
          oscType: 'sawtooth',
          gainPeak: 0.28,
          attack: 0.002,
          delay: 0.095,
        });
        this.playFormantSweep(ctx, {
          freqStart: 1800,
          freqEnd: 220,
          filterStart: 5200,
          filterMid: 1800,
          filterEnd: 380,
          midRatio: 0.38,
          filterType: 'bandpass',
          q: 5.5,
          oscType: 'square',
          duration: 0.3,
          gainPeak: 0.18,
          attack: 0.003,
          delay: 0.095,
          wobbleRate: 56,
          wobbleDepth: 120,
        });
        this.playWetNoise(ctx, {
          filterStart: 6200,
          filterEnd: 1100,
          filterType: 'bandpass',
          q: 2.8,
          duration: 0.26,
          gainPeak: 0.26,
          attack: 0.002,
          delay: 0.1,
        });
        // Ground-impact EMP sub thud
        this.playToneBurst(ctx, {
          freqStart: 165,
          freqEnd: 40,
          duration: 0.26,
          oscType: 'sine',
          gainPeak: 0.34,
          attack: 0.003,
          delay: 0.14,
        });
        break;
      }
    }
  }
}
