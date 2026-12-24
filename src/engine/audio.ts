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

export class SoundEngine {
  private static readonly MIN_FREQ = 30;
  private static readonly EPSILON_GAIN = 0.0001;
  private static readonly NOISE_DURATION_SEC = 0.5;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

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
      master.gain.value = 0.85;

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
    const atk = Math.min(Math.max(0.002, attack), dur * 0.45);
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

  toggleMute(): boolean {
    this.muted = !this.muted;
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

    if (comboStep === 3) {
      this.playFormantSweep(ctx, {
        freqStart: 540,
        freqEnd: 110,
        filterStart: 2150,
        filterMid: 680,
        filterEnd: 260,
        midRatio: 0.38,
        filterType: 'lowpass',
        q: 10.5,
        oscType: 'sawtooth',
        duration: 0.21,
        gainPeak: 0.17,
        wobbleRate: 24,
        wobbleDepth: 38,
      });
      this.playWobbleBubble(ctx, {
        freqStart: 165,
        freqEnd: 58,
        duration: 0.24,
        lfoRate: 22,
        lfoRateEnd: 11,
        lfoDepth: 28,
        oscType: 'triangle',
        filterFreq: 520,
        filterQ: 9,
        gainPeak: 0.22,
        delay: 0.015,
      });
      this.playWetNoise(ctx, {
        filterStart: 1100,
        filterEnd: 260,
        filterType: 'bandpass',
        q: 6.5,
        duration: 0.2,
        gainPeak: 0.25,
        attack: 0.004,
        delay: 0.01,
      });
      this.playWetNoise(ctx, {
        filterStart: 2900,
        filterMid: 1300,
        filterEnd: 620,
        midRatio: 0.4,
        filterType: 'bandpass',
        q: 10,
        duration: 0.15,
        gainPeak: 0.16,
        attack: 0.003,
        delay: 0.02,
      });
      this.playBubbleCascade(ctx, {
        count: 4,
        baseFreq: 260,
        freqStep: 135,
        chirpRatio: 2.0,
        popDuration: 0.042,
        spacing: 0.032,
        oscType: 'sine',
        gainPeak: 0.11,
        delay: 0.035,
      });
    } else if (comboStep === 2) {
      this.playWetNoise(ctx, {
        filterStart: 2600,
        filterMid: 920,
        filterEnd: 1550,
        midRatio: 0.5,
        filterType: 'bandpass',
        q: 9,
        duration: 0.125,
        gainPeak: 0.19,
        attack: 0.004,
      });
      this.playFormantSweep(ctx, {
        freqStart: 480,
        freqEnd: 175,
        filterStart: 1850,
        filterEnd: 460,
        filterType: 'lowpass',
        q: 10.5,
        oscType: 'sawtooth',
        duration: 0.135,
        gainPeak: 0.14,
        wobbleRate: 30,
        wobbleDepth: 32,
      });
      this.playBubbleCascade(ctx, {
        count: 3,
        baseFreq: 420,
        freqStep: 145,
        chirpRatio: 1.85,
        popDuration: 0.034,
        spacing: 0.028,
        gainPeak: 0.085,
        delay: 0.02,
      });
    } else {
      this.playWetNoise(ctx, {
        filterStart: 2050,
        filterEnd: 680,
        filterType: 'bandpass',
        q: 8.5,
        duration: 0.11,
        gainPeak: 0.17,
        attack: 0.004,
      });
      this.playFormantSweep(ctx, {
        freqStart: 390,
        freqEnd: 155,
        filterStart: 1480,
        filterEnd: 420,
        filterType: 'bandpass',
        q: 9.5,
        oscType: 'sawtooth',
        duration: 0.12,
        gainPeak: 0.14,
        wobbleRate: 26,
        wobbleDepth: 22,
      });
      this.playBubbleCascade(ctx, {
        count: 2,
        baseFreq: 360,
        freqStep: 130,
        chirpRatio: 1.8,
        popDuration: 0.032,
        spacing: 0.03,
        gainPeak: 0.075,
        delay: 0.018,
      });
    }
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

    this.playFormantSweep(ctx, {
      freqStart: 260,
      freqEnd: 72,
      filterStart: 1600,
      filterMid: 520,
      filterEnd: 240,
      midRatio: 0.45,
      filterType: 'lowpass',
      q: 10,
      oscType: 'sawtooth',
      duration: 0.22,
      gainPeak: 0.17,
      wobbleRate: 24,
      wobbleDepth: 34,
    });
    this.playWetNoise(ctx, {
      filterStart: 2200,
      filterEnd: 340,
      filterType: 'bandpass',
      q: 7,
      duration: 0.15,
      gainPeak: 0.22,
      attack: 0.004,
    });
    this.playWetNoise(ctx, {
      filterStart: 1550,
      filterEnd: 460,
      filterType: 'bandpass',
      q: 9.5,
      duration: 0.13,
      gainPeak: 0.18,
      attack: 0.004,
      delay: 0.055,
    });
    this.playWetNoise(ctx, {
      filterStart: 2700,
      filterEnd: 680,
      filterType: 'bandpass',
      q: 11,
      duration: 0.11,
      gainPeak: 0.14,
      attack: 0.003,
      delay: 0.11,
    });
    this.playBubbleCascade(ctx, {
      count: 6,
      baseFreq: 280,
      freqStep: 120,
      chirpRatio: 2.05,
      popDuration: 0.044,
      spacing: 0.03,
      spacingScale: 0.9,
      oscType: 'sine',
      gainPeak: 0.115,
      delay: 0.02,
    });
    this.playBubbleCascade(ctx, {
      count: 3,
      baseFreq: 165,
      freqStep: 85,
      chirpRatio: 1.75,
      popDuration: 0.055,
      spacing: 0.052,
      oscType: 'triangle',
      gainPeak: 0.105,
      delay: 0.035,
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

  playWhip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // 1. Elastic slime-tendril stretch ("schwip")
    this.playFormantSweep(ctx, {
      freqStart: 170,
      freqEnd: 620,
      filterStart: 380,
      filterMid: 1200,
      filterEnd: 2150,
      midRatio: 0.5,
      filterType: 'lowpass',
      q: 10,
      oscType: 'sawtooth',
      duration: 0.115,
      gainPeak: 0.14,
      wobbleRate: 26,
      wobbleDepth: 30,
    });
    this.playWetNoise(ctx, {
      filterStart: 500,
      filterEnd: 2600,
      filterType: 'bandpass',
      q: 9.5,
      duration: 0.115,
      gainPeak: 0.16,
      attack: 0.008,
    });

    // 2. Sharp wet crack/snap ("THWACK")
    this.playWetNoise(ctx, {
      filterStart: 4200,
      filterEnd: 1400,
      filterType: 'bandpass',
      q: 12,
      duration: 0.048,
      gainPeak: 0.28,
      attack: 0.002,
      delay: 0.105,
    });
    this.playFormantSweep(ctx, {
      freqStart: 1100,
      freqEnd: 160,
      filterStart: 3200,
      filterEnd: 520,
      filterType: 'bandpass',
      q: 8.5,
      oscType: 'triangle',
      duration: 0.06,
      gainPeak: 0.18,
      attack: 0.002,
      delay: 0.105,
    });

    // 3. Wet retract suction ("schlorp") + droplets
    this.playFormantSweep(ctx, {
      freqStart: 440,
      freqEnd: 140,
      filterStart: 1700,
      filterMid: 380,
      filterEnd: 920,
      midRatio: 0.55,
      filterType: 'lowpass',
      q: 12,
      oscType: 'sawtooth',
      duration: 0.15,
      gainPeak: 0.14,
      wobbleRate: 28,
      wobbleDepth: 34,
      delay: 0.125,
    });
    this.playWetNoise(ctx, {
      filterStart: 1600,
      filterEnd: 460,
      filterType: 'bandpass',
      q: 11,
      duration: 0.12,
      gainPeak: 0.15,
      attack: 0.004,
      delay: 0.125,
    });
    this.playBubbleCascade(ctx, {
      count: 3,
      baseFreq: 420,
      freqStep: 190,
      chirpRatio: 1.95,
      popDuration: 0.034,
      spacing: 0.03,
      gainPeak: 0.09,
      delay: 0.13,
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
}
