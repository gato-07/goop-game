import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SoundEngine } from '../audio';

interface ParamEvent {
  method: 'setValueAtTime' | 'linearRampToValueAtTime' | 'exponentialRampToValueAtTime';
  value: number;
  time: number;
}

class MockAudioParam {
  public value = 0;
  public readonly events: ParamEvent[] = [];

  setValueAtTime(value: number, startTime: number): this {
    this.value = value;
    this.events.push({ method: 'setValueAtTime', value, time: startTime });
    return this;
  }

  linearRampToValueAtTime(value: number, endTime: number): this {
    this.value = value;
    this.events.push({ method: 'linearRampToValueAtTime', value, time: endTime });
    return this;
  }

  exponentialRampToValueAtTime(value: number, endTime: number): this {
    this.value = value;
    this.events.push({ method: 'exponentialRampToValueAtTime', value, time: endTime });
    return this;
  }
}

class MockAudioNode {
  public connectedTo: unknown[] = [];
  public disconnectCount = 0;

  connect(destination: unknown): unknown {
    this.connectedTo.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnectCount += 1;
  }
}

class MockGainNode extends MockAudioNode {
  public readonly gain = new MockAudioParam();
}

class MockBiquadFilterNode extends MockAudioNode {
  public type: BiquadFilterType = 'lowpass';
  public readonly frequency = new MockAudioParam();
  public readonly Q = new MockAudioParam();
}

class MockOscillatorNode extends MockAudioNode {
  public type: OscillatorType = 'sine';
  public readonly frequency = new MockAudioParam();
  public startTime: number | null = null;
  public stopTime: number | null = null;
  public onended: (() => void) | null = null;

  start(when = 0): void {
    this.startTime = when;
  }

  stop(when = 0): void {
    this.stopTime = when;
  }

  triggerEnded(): void {
    this.onended?.();
  }
}

class MockAudioBuffer {
  private readonly channels: Float32Array[];

  constructor(
    public readonly numberOfChannels: number,
    public readonly length: number,
    public readonly sampleRate: number,
  ) {
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }

  get duration(): number {
    return this.length / this.sampleRate;
  }

  getChannelData(channel: number): Float32Array {
    return this.channels[channel] ?? new Float32Array(this.length);
  }
}

class MockAudioBufferSourceNode extends MockAudioNode {
  public buffer: MockAudioBuffer | null = null;
  public loop = false;
  public startTime: number | null = null;
  public startOffset: number | null = null;
  public stopTime: number | null = null;
  public onended: (() => void) | null = null;

  start(when = 0, offset = 0): void {
    this.startTime = when;
    this.startOffset = offset;
  }

  stop(when = 0): void {
    this.stopTime = when;
  }

  triggerEnded(): void {
    this.onended?.();
  }
}

class MockDynamicsCompressorNode extends MockAudioNode {
  public readonly threshold = new MockAudioParam();
  public readonly knee = new MockAudioParam();
  public readonly ratio = new MockAudioParam();
  public readonly attack = new MockAudioParam();
  public readonly release = new MockAudioParam();
}

class MockAudioContext {
  public static instances: MockAudioContext[] = [];

  public readonly sampleRate = 44100;
  public state: AudioContextState = 'running';
  public currentTime = 1.0;
  public readonly destination = new MockAudioNode();

  public readonly oscillators: MockOscillatorNode[] = [];
  public readonly filters: MockBiquadFilterNode[] = [];
  public readonly bufferSources: MockAudioBufferSourceNode[] = [];
  public readonly gains: MockGainNode[] = [];
  public readonly compressors: MockDynamicsCompressorNode[] = [];

  constructor() {
    MockAudioContext.instances.push(this);
  }

  createGain(): MockGainNode {
    const node = new MockGainNode();
    this.gains.push(node);
    return node;
  }

  createDynamicsCompressor(): MockDynamicsCompressorNode {
    const node = new MockDynamicsCompressorNode();
    this.compressors.push(node);
    return node;
  }

  createOscillator(): MockOscillatorNode {
    const node = new MockOscillatorNode();
    this.oscillators.push(node);
    return node;
  }

  createBiquadFilter(): MockBiquadFilterNode {
    const node = new MockBiquadFilterNode();
    this.filters.push(node);
    return node;
  }

  createBuffer(numberOfChannels: number, length: number, sampleRate: number): MockAudioBuffer {
    return new MockAudioBuffer(numberOfChannels, length, sampleRate);
  }

  createBufferSource(): MockAudioBufferSourceNode {
    const node = new MockAudioBufferSourceNode();
    this.bufferSources.push(node);
    return node;
  }

  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }

  resetRecordedNodes(): void {
    this.oscillators.length = 0;
    this.filters.length = 0;
    this.bufferSources.length = 0;
    this.gains.length = 0;
    this.compressors.length = 0;
  }
}

function assertAudioSafetyInvariants(ctx: MockAudioContext): void {
  const allParams: MockAudioParam[] = [
    ...ctx.oscillators.map((o) => o.frequency),
    ...ctx.filters.flatMap((f) => [f.frequency, f.Q]),
    ...ctx.gains.map((g) => g.gain),
  ];

  for (const param of allParams) {
    for (const event of param.events) {
      if (event.method === 'exponentialRampToValueAtTime') {
        expect(event.value).toBeGreaterThan(0);
      }
      expect(Number.isFinite(event.value)).toBe(true);
      expect(Number.isFinite(event.time)).toBe(true);
    }
  }

  const freqParams = [
    ...ctx.oscillators.map((o) => o.frequency),
    ...ctx.filters.map((f) => f.frequency),
  ];
  for (const freq of freqParams) {
    for (const event of freq.events) {
      expect(Number.isFinite(event.value)).toBe(true);
      expect(event.value).toBeGreaterThanOrEqual(30);
    }
  }

  for (const osc of ctx.oscillators) {
    expect(osc.startTime).not.toBeNull();
    expect(osc.stopTime).not.toBeNull();
    expect(osc.stopTime as number).toBeGreaterThan(osc.startTime as number);
  }

  for (const src of ctx.bufferSources) {
    expect(src.startTime).not.toBeNull();
    expect(src.stopTime).not.toBeNull();
    expect(src.stopTime as number).toBeGreaterThan(src.startTime as number);
  }
}

describe('SoundEngine sword & whip synthesis', () => {
  const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');

  beforeEach(() => {
    MockAudioContext.instances = [];
    vi.spyOn(Math, 'random').mockReturnValue(0.25);
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: {
        AudioContext: MockAudioContext,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  });

  it('plays a short filtered-noise sword swish with combo 3 carrying the longest tail', () => {
    const engine = new SoundEngine();

    engine.playSlash(1);
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    expect(ctx.oscillators).toHaveLength(0);
    expect(ctx.bufferSources).toHaveLength(2);
    expect(ctx.filters.map((filter) => filter.type)).toEqual(['lowpass', 'bandpass']);
    const combo1MaxStop = Math.max(...ctx.bufferSources.map((source) => source.stopTime ?? 0));
    assertAudioSafetyInvariants(ctx);

    // Ensure onended disconnects every node for combo 1.
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    ctx.resetRecordedNodes();
    ctx.currentTime = 2.0;
    engine.playSlash(2);

    expect(ctx.oscillators).toHaveLength(0);
    expect(ctx.bufferSources).toHaveLength(2);
    expect(ctx.filters.map((filter) => filter.type)).toEqual(['lowpass', 'bandpass']);
    const combo2MaxStop = Math.max(...ctx.bufferSources.map((source) => source.stopTime ?? 0));
    expect(combo2MaxStop - 2.0).toBeGreaterThan(combo1MaxStop - 1.0);
    assertAudioSafetyInvariants(ctx);

    ctx.resetRecordedNodes();
    ctx.currentTime = 3.0;
    engine.playSlash(3);

    expect(ctx.oscillators).toHaveLength(0);
    expect(ctx.bufferSources).toHaveLength(2);
    expect(ctx.filters.map((filter) => filter.type)).toEqual(['lowpass', 'bandpass']);
    const combo3MaxStop = Math.max(...ctx.bufferSources.map((source) => source.stopTime ?? 0));
    expect(combo3MaxStop - 3.0).toBeGreaterThan(combo1MaxStop - 1.0);
    expect(combo3MaxStop - 3.0).toBeGreaterThan(combo2MaxStop - 2.0);
    assertAudioSafetyInvariants(ctx);
  });

  it('plays multi-stage WAPUSH!! whip with rising sweep and delayed crack/tail bursts', () => {
    const engine = new SoundEngine();

    engine.playWhip();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // Stage 1 rising sweep oscillator (190 -> 880 Hz)
    const risingSweepOsc = ctx.oscillators.find((osc) => {
      const first = osc.frequency.events[0];
      const last = osc.frequency.events[osc.frequency.events.length - 1];
      return first !== undefined && last !== undefined && last.value > first.value;
    });
    expect(risingSweepOsc).toBeDefined();
    expect(risingSweepOsc?.frequency.events[0]?.value).toBeLessThan(300);
    expect(risingSweepOsc?.frequency.events[risingSweepOsc.frequency.events.length - 1]?.value).toBeGreaterThan(700);

    // Stage 2 punch pop oscillator starts after ctx.currentTime (delay: 0.082s)
    const delayedOscs = ctx.oscillators.filter((osc) => (osc.startTime ?? 0) > ctx.currentTime);
    expect(delayedOscs.length).toBeGreaterThanOrEqual(1);

    // Stage 1 noise + Stage 2 delayed crack/snap noises + Stage 3 delayed air-wash/sizzle noises
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(5);
    const delayedNoises = ctx.bufferSources.filter((src) => (src.startTime ?? 0) > ctx.currentTime);
    expect(delayedNoises.length).toBeGreaterThanOrEqual(4);

    // Verify crack stage (~0.082s) and tail stage (~0.095s) are distinctly staggered.
    const crackNoises = delayedNoises.filter(
      (src) => Math.abs((src.startTime ?? 0) - (ctx.currentTime + 0.082)) < 0.005,
    );
    const tailNoises = delayedNoises.filter(
      (src) => Math.abs((src.startTime ?? 0) - (ctx.currentTime + 0.095)) < 0.005,
    );
    expect(crackNoises.length).toBeGreaterThanOrEqual(2);
    expect(tailNoises.length).toBeGreaterThanOrEqual(2);

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);
  });

  it('creates zero audio nodes when muted for playSlash and playWhip', () => {
    const engine = new SoundEngine();
    expect(engine.toggleMute()).toBe(true);

    engine.playSlash(1);
    engine.playSlash(2);
    engine.playSlash(3);
    engine.playWhip();

    expect(MockAudioContext.instances.length).toBe(0);

    // Also ensure muting an already-initialized engine creates zero additional nodes.
    expect(engine.toggleMute()).toBe(false);
    engine.playSlash(1);
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    ctx.resetRecordedNodes();

    expect(engine.toggleMute()).toBe(true);
    engine.playSlash(2);
    engine.playSlash(3);
    engine.playWhip();

    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('scales masterGain with setVolume, ignores non-finite values, and restores volume on unmute', () => {
    const engine = new SoundEngine();

    expect(engine.volume).toBe(1);
    expect(engine.getVolume()).toBe(1);

    // Pre-init setVolume scales initial masterGain created in ensureContext()
    engine.setVolume(0.5);
    expect(engine.volume).toBe(0.5);
    expect(engine.getVolume()).toBe(0.5);
    expect(engine.muted).toBe(false);

    engine.playSlash(1);
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    const masterGain = ctx.gains[0];
    expect(masterGain).toBeDefined();
    expect(masterGain.gain.value).toBeCloseTo(0.85 * 0.5, 6);

    // Live updates scale masterGain and clamp to [0, 1]
    engine.setVolume(1.5);
    expect(engine.volume).toBe(1);
    expect(engine.getVolume()).toBe(1);
    expect(masterGain.gain.value).toBeCloseTo(0.85, 6);

    engine.setVolume(0.4);
    expect(engine.volume).toBe(0.4);
    expect(masterGain.gain.value).toBeCloseTo(0.85 * 0.4, 6);

    // Non-finite inputs are ignored
    engine.setVolume(Number.NaN);
    engine.setVolume(Number.POSITIVE_INFINITY);
    engine.setVolume(Number.NEGATIVE_INFINITY);
    expect(engine.volume).toBe(0.4);
    expect(engine.getVolume()).toBe(0.4);
    expect(masterGain.gain.value).toBeCloseTo(0.85 * 0.4, 6);

    // Setting volume to <= 0 mutes and zeros masterGain
    engine.setVolume(0);
    expect(engine.muted).toBe(true);
    expect(engine.volume).toBe(0);
    expect(engine.getVolume()).toBe(0);
    expect(masterGain.gain.value).toBe(0);

    // Unmuting restores lastNonZeroVolume (0.4) and masterGain
    expect(engine.toggleMute()).toBe(false);
    expect(engine.volume).toBe(0.4);
    expect(engine.getVolume()).toBe(0.4);
    expect(masterGain.gain.value).toBeCloseTo(0.85 * 0.4, 6);

    // Muting via toggleMute zeros masterGain, unmuting restores it
    expect(engine.toggleMute()).toBe(true);
    expect(engine.getVolume()).toBe(0);
    expect(masterGain.gain.value).toBe(0);

    expect(engine.toggleMute()).toBe(false);
    expect(engine.volume).toBe(0.4);
    expect(engine.getVolume()).toBe(0.4);
    expect(masterGain.gain.value).toBeCloseTo(0.85 * 0.4, 6);

    // Setting a positive volume while muted automatically unmutes
    expect(engine.toggleMute()).toBe(true);
    engine.setVolume(0.75);
    expect(engine.muted).toBe(false);
    expect(engine.getVolume()).toBe(0.75);
    expect(masterGain.gain.value).toBeCloseTo(0.85 * 0.75, 6);
  });

  it('plays all 4 elemental magic SFX safely, disconnects nodes on end, and respects mute', () => {
    const engine = new SoundEngine();

    const methods: Array<() => void> = [
      () => engine.playMagicAcid(),
      () => engine.playMagicMagma(),
      () => engine.playMagicCryo(),
      () => engine.playMagicVoltaic(),
    ];

    methods.forEach((invoke, index) => {
      expect(() => invoke()).not.toThrow();
      const ctx = MockAudioContext.instances[0];
      expect(ctx).toBeDefined();
      expect(ctx.oscillators.length).toBeGreaterThanOrEqual(2);
      expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(1);
      assertAudioSafetyInvariants(ctx);

      for (const osc of ctx.oscillators) osc.triggerEnded();
      for (const src of ctx.bufferSources) src.triggerEnded();
      for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
      for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

      ctx.resetRecordedNodes();
      ctx.currentTime = 2.0 + index;
    });

    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    expect(engine.toggleMute()).toBe(true);
    engine.playMagicAcid();
    engine.playMagicMagma();
    engine.playMagicCryo();
    engine.playMagicVoltaic();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays warhammer and boomerang weapon SFX safely, disconnects nodes on end, and respects mute', () => {
    const engine = new SoundEngine();

    const methods: Array<() => void> = [
      () => engine.playHammerHit(),
      () => engine.playHammerSlam(),
      () => engine.playBoomerangThrow(),
    ];

    methods.forEach((invoke, index) => {
      expect(() => invoke()).not.toThrow();
      const ctx = MockAudioContext.instances[0];
      expect(ctx).toBeDefined();
      expect(ctx.oscillators.length).toBeGreaterThanOrEqual(2);
      expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(1);
      assertAudioSafetyInvariants(ctx);

      for (const osc of ctx.oscillators) osc.triggerEnded();
      for (const src of ctx.bufferSources) src.triggerEnded();
      for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
      for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

      ctx.resetRecordedNodes();
      ctx.currentTime = 2.0 + index;
    });

    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    expect(engine.toggleMute()).toBe(true);
    engine.playHammerHit();
    engine.playHammerSlam();
    engine.playBoomerangThrow();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays glorpy layered slime enemy defeat SFX safely within punchy duration, disconnects nodes, and respects mute', () => {
    const engine = new SoundEngine();

    expect(() => engine.playEnemyDefeat()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // 4-layer synthesis: formant + LFO (2), wobbleBubble + LFO (2), 5 bubble pops (5) = 9 oscillators
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(9);
    // Wet viscous slime splat noise bursts
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);
    // Bandpass filters for resonant glorp formant + wet noise splats, plus wobbleBubble lowpass
    const bandpassFilters = ctx.filters.filter((f) => f.type === 'bandpass');
    expect(bandpassFilters.length).toBeGreaterThanOrEqual(3);
    expect(ctx.filters.length).toBeGreaterThanOrEqual(4);

    // 5 delayed upward-chirping slime bubble pops
    const bubblePops = ctx.oscillators.filter((osc) => {
      const first = osc.frequency.events[0];
      const last = osc.frequency.events[osc.frequency.events.length - 1];
      return (
        (osc.startTime ?? 0) >= ctx.currentTime + 0.05 &&
        first !== undefined &&
        last !== undefined &&
        last.value > first.value
      );
    });
    expect(bubblePops.length).toBeGreaterThanOrEqual(5);

    // Punchy total duration (~0.32–0.42s)
    const maxStop = Math.max(
      ...ctx.oscillators.map((o) => o.stopTime ?? 0),
      ...ctx.bufferSources.map((s) => s.stopTime ?? 0),
    );
    const totalDuration = maxStop - ctx.currentTime;
    expect(totalDuration).toBeGreaterThanOrEqual(0.32);
    expect(totalDuration).toBeLessThanOrEqual(0.42);

    assertAudioSafetyInvariants(ctx);

    // Clean disconnection on end
    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Mute respected: zero nodes created while muted
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playEnemyDefeat();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('varies sword slash filter signatures across five consecutive hits', () => {
    const engine = new SoundEngine();

    const signatures: number[] = [];
    for (let i = 0; i < 5; i++) {
      engine.playSlash(1);
      const ctx = MockAudioContext.instances[0];
      expect(ctx).toBeDefined();
      assertAudioSafetyInvariants(ctx);

      expect(ctx.filters).toHaveLength(2);
      const startFreq = ctx.filters[0].frequency.events[0]?.value ?? 0;
      const endFreq = ctx.filters[0].frequency.events.at(-1)?.value ?? 0;
      expect(startFreq).toBeGreaterThanOrEqual(1200);
      expect(startFreq).toBeLessThanOrEqual(2300);
      expect(endFreq).toBeGreaterThanOrEqual(200);
      expect(endFreq).toBeLessThanOrEqual(450);
      signatures.push(startFreq);

      for (const src of ctx.bufferSources) src.triggerEnded();
      for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

      ctx.resetRecordedNodes();
      ctx.currentTime += 1.0;
    }

    // The five consecutive hits use distinct swish profiles without repeats.
    expect(new Set(signatures).size).toBe(5);
  });

  it('keeps combo 3 > combo 2 > combo 1 slash duration across random extremes', () => {
    const randomMock = vi.spyOn(Math, 'random');

    for (const randVal of [0, 0.25, 0.999]) {
      randomMock.mockReturnValue(randVal);
      const engine = new SoundEngine();

      for (let round = 0; round < 5; round++) {
        const durations: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };

        for (const step of [1, 2, 3] as const) {
          engine.playSlash(step);
          const ctx = MockAudioContext.instances[MockAudioContext.instances.length - 1];
          expect(ctx).toBeDefined();
          assertAudioSafetyInvariants(ctx);

          expect(ctx.oscillators).toHaveLength(0);
          expect(ctx.filters).toHaveLength(2);
          const maxStop = Math.max(...ctx.bufferSources.map((source) => source.stopTime ?? 0));
          durations[step] = maxStop - ctx.currentTime;

          ctx.resetRecordedNodes();
          ctx.currentTime += 1.0;
        }

        expect(durations[2]).toBeGreaterThan(durations[1]);
        expect(durations[3]).toBeGreaterThan(durations[2]);
      }

      MockAudioContext.instances = [];
    }
  });

  it('plays festive playChestOpen SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playChestOpen();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playChestOpen()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // Latch click (1 osc) + 5 bell arpeggio rings (5 * 4 = 20 oscs)
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(21);
    // Latch highpass click + sparkle noise tail
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);

    // Ascending bell arpeggio start frequencies after latch click
    const bellFundamentals = [1, 5, 9, 13, 17].map(
      (idx) => ctx.oscillators[idx]?.frequency.events[0]?.value ?? 0,
    );
    for (let i = 1; i < bellFundamentals.length; i++) {
      expect(bellFundamentals[i]).toBeGreaterThan(bellFundamentals[i - 1]);
    }
    const bellStarts = [1, 5, 9, 13, 17].map((idx) => ctx.oscillators[idx]?.startTime ?? 0);
    for (let i = 1; i < bellStarts.length; i++) {
      expect(bellStarts[i]).toBeGreaterThan(bellStarts[i - 1]);
    }

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Also creates zero nodes when muted after initialization.
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playChestOpen();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays ominous playBossSummon SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playBossSummon();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playBossSummon()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // 2 low rumble sweeps + 4 bell rings (4 * 4 = 16 oscs)
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(18);
    // Dark energy bandpass sweep + highpass air swell
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);

    // Sub rumble sweep 110 -> 48 Hz
    const subOsc = ctx.oscillators[0];
    expect(subOsc?.frequency.events[0]?.value).toBeCloseTo(110, 1);
    expect(subOsc?.frequency.events[subOsc.frequency.events.length - 1]?.value).toBeCloseTo(48, 1);

    // Dissonant bell chord fundamentals: 220, 261.6, 311.1, 440 Hz
    const bellFundamentals = [2, 6, 10, 14].map(
      (idx) => ctx.oscillators[idx]?.frequency.events[0]?.value ?? 0,
    );
    expect(bellFundamentals[0]).toBeCloseTo(220, 1);
    expect(bellFundamentals[1]).toBeCloseTo(261.6, 1);
    expect(bellFundamentals[2]).toBeCloseTo(311.1, 1);
    expect(bellFundamentals[3]).toBeCloseTo(440, 1);

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Zero nodes created when muted after initialization.
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playBossSummon();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays radiant playShieldBlock SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playShieldBlock();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playShieldBlock()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // 1 deflection pulse + 2 harmonic bell rings (2 * 4 = 8 oscs)
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(9);
    // Crisp air burst noise
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(1);

    // Crystal bell fundamentals around 880 / 1320 Hz
    expect(ctx.oscillators[1]?.frequency.events[0]?.value).toBeCloseTo(880, 1);
    expect(ctx.oscillators[5]?.frequency.events[0]?.value).toBeCloseTo(1320, 1);

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Zero nodes created when muted after initialization.
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playShieldBlock();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays ninja playShadowClone SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playShadowClone();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playShadowClone()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // Two staggered harmonic twin chimes (2 * 4 = 8 oscs) + smoke-poof & vanish whoosh noises
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(8);
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);

    // Smoke-poof bandpass sweep 1900 -> 420 Hz
    expect(ctx.filters[0]?.type).toBe('bandpass');
    expect(ctx.filters[0]?.frequency.events[0]?.value).toBeCloseTo(1900, 1);
    expect(ctx.filters[0]?.frequency.events.at(-1)?.value).toBeCloseTo(420, 1);

    // Ghostly twin chime fundamentals around 660 / 990 Hz, staggered in time
    expect(ctx.oscillators[0]?.frequency.events[0]?.value).toBeCloseTo(660, 1);
    expect(ctx.oscillators[4]?.frequency.events[0]?.value).toBeCloseTo(990, 1);
    expect(ctx.oscillators[4]?.startTime ?? 0).toBeGreaterThan(ctx.oscillators[0]?.startTime ?? 0);

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Zero nodes created when muted after initialization.
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playShadowClone();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays mage playBlackHole SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playBlackHole();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playBlackHole()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // Deep sub sweep (1 osc) + crystalline hum ring (4 oscs) + upper warp drift (1 osc)
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(6);
    // Resonant bandpass swirl + secondary pull noise
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);

    // Deep plunging sub sweep 220 -> 42 Hz
    expect(ctx.oscillators[0]?.frequency.events[0]?.value).toBeCloseTo(220, 1);
    expect(ctx.oscillators[0]?.frequency.events.at(-1)?.value).toBeCloseTo(42, 1);

    // Resonant bandpass swirl 900 -> 180 -> 620 Hz
    expect(ctx.filters[0]?.type).toBe('bandpass');
    expect(ctx.filters[0]?.frequency.events[0]?.value).toBeCloseTo(900, 1);
    expect(ctx.filters[0]?.frequency.events[1]?.value).toBeCloseTo(180, 1);
    expect(ctx.filters[0]?.frequency.events[2]?.value).toBeCloseTo(620, 1);

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Zero nodes created when muted after initialization.
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playBlackHole();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays orc playOrcRoar SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playOrcRoar();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playOrcRoar()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // Low sawtooth roar + triangle body + mid growl formant sweep
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(3);
    // Shockwave air blast + breath edge noise bursts
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);

    // Low roar 165 -> 78 Hz and mid growl 290 -> 110 Hz
    expect(ctx.oscillators[0]?.frequency.events[0]?.value).toBeCloseTo(165, 1);
    expect(ctx.oscillators[0]?.frequency.events.at(-1)?.value).toBeCloseTo(78, 1);
    expect(ctx.oscillators[2]?.frequency.events[0]?.value).toBeCloseTo(290, 1);
    expect(ctx.oscillators[2]?.frequency.events.at(-1)?.value).toBeCloseTo(110, 1);

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Zero nodes created when muted after initialization.
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playOrcRoar();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays engineer playTurretDeploy SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playTurretDeploy();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playTurretDeploy()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // Metallic drop thud + 2 latch clicks + ascending lock-on beep pair
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(5);
    // Double mechanical ratchet noises
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);

    // Drop thud 280 -> 95 Hz
    expect(ctx.oscillators[0]?.frequency.events[0]?.value).toBeCloseTo(280, 1);
    expect(ctx.oscillators[0]?.frequency.events.at(-1)?.value).toBeCloseTo(95, 1);

    // Ascending lock-on beep pair 680 -> 1020 Hz, staggered in order
    expect(ctx.oscillators[3]?.frequency.events[0]?.value).toBeCloseTo(680, 1);
    expect(ctx.oscillators[4]?.frequency.events[0]?.value).toBeCloseTo(1020, 1);
    expect(ctx.oscillators[4]?.startTime ?? 0).toBeGreaterThan(ctx.oscillators[3]?.startTime ?? 0);

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    // Zero nodes created when muted after initialization.
    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playTurretDeploy();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays triumphant playUltimateReady SFX safely, disconnects nodes on end, and respects mute', () => {
    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    mutedEngine.playUltimateReady();
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    expect(() => engine.playUltimateReady()).not.toThrow();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();

    // Charge-up ping (1 osc) + 4 crystalline-gold bell rings (4 * 4 = 16 oscs)
    expect(ctx.oscillators.length).toBeGreaterThanOrEqual(17);
    expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(1);

    // Ascending C5 -> G5 -> C6 -> E6 fundamentals staggered in time
    const bellFundamentals = [1, 5, 9, 13].map(
      (idx) => ctx.oscillators[idx]?.frequency.events[0]?.value ?? 0,
    );
    expect(bellFundamentals[0]).toBeCloseTo(523.25, 1);
    expect(bellFundamentals[1]).toBeCloseTo(783.99, 1);
    expect(bellFundamentals[2]).toBeCloseTo(1046.5, 1);
    expect(bellFundamentals[3]).toBeCloseTo(1318.51, 1);
    const bellStarts = [1, 5, 9, 13].map((idx) => ctx.oscillators[idx]?.startTime ?? 0);
    for (let i = 1; i < bellStarts.length; i++) {
      expect(bellStarts[i]).toBeGreaterThan(bellStarts[i - 1]);
    }

    assertAudioSafetyInvariants(ctx);

    for (const osc of ctx.oscillators) osc.triggerEnded();
    for (const src of ctx.bufferSources) src.triggerEnded();
    for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
    for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

    ctx.resetRecordedNodes();
    expect(engine.toggleMute()).toBe(true);
    engine.playUltimateReady();
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });

  it('plays all 4 playUltimateCast variants safely, disconnects nodes on end, and respects mute', () => {
    const characters = ['ninja', 'mage', 'orc', 'engineer'] as const;

    const mutedEngine = new SoundEngine();
    expect(mutedEngine.toggleMute()).toBe(true);
    for (const characterId of characters) {
      mutedEngine.playUltimateCast(characterId);
    }
    expect(MockAudioContext.instances.length).toBe(0);

    const engine = new SoundEngine();
    for (let i = 0; i < characters.length; i++) {
      const characterId = characters[i];
      expect(() => engine.playUltimateCast(characterId)).not.toThrow();
      const ctx = MockAudioContext.instances[0];
      expect(ctx).toBeDefined();
      expect(ctx.oscillators.length).toBeGreaterThanOrEqual(3);
      expect(ctx.bufferSources.length).toBeGreaterThanOrEqual(2);
      assertAudioSafetyInvariants(ctx);

      for (const osc of ctx.oscillators) osc.triggerEnded();
      for (const src of ctx.bufferSources) src.triggerEnded();
      for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
      for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);

      ctx.resetRecordedNodes();
      ctx.currentTime = 2.0 + i;
    }

    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    expect(engine.toggleMute()).toBe(true);
    for (const characterId of characters) {
      engine.playUltimateCast(characterId);
    }
    expect(ctx.oscillators.length).toBe(0);
    expect(ctx.filters.length).toBe(0);
    expect(ctx.bufferSources.length).toBe(0);
    expect(ctx.gains.length).toBe(0);
  });
});
