import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProceduralMusicEngine, type MusicTheme } from '../music';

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
  public createBufferCalls = 0;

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
    this.createBufferCalls += 1;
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

function assertMusicSafetyInvariants(ctx: MockAudioContext): void {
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

function advanceClockAndTimers(ctx: MockAudioContext, totalMs: number, stepMs = 80): void {
  const steps = Math.ceil(totalMs / stepMs);
  for (let i = 0; i < steps; i++) {
    ctx.currentTime += stepMs / 1000;
    vi.advanceTimersByTime(stepMs);
  }
}

describe('ProceduralMusicEngine', () => {
  const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');

  beforeEach(() => {
    vi.useFakeTimers();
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
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  });

  it('creates zero AudioContexts when setTheme is called before unlock', () => {
    const music = new ProceduralMusicEngine();
    expect(music.getTheme()).toBe('menu');
    expect(music.isRunning()).toBe(false);

    music.setTheme('combat');
    expect(music.getTheme()).toBe('combat');
    expect(music.isRunning()).toBe(false);

    vi.advanceTimersByTime(1000);
    expect(MockAudioContext.instances).toHaveLength(0);
  });

  it('starts scheduler on unlock and emits safe, disconnecting notes across all 5 themes', () => {
    const music = new ProceduralMusicEngine();
    music.unlock();

    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    expect(music.isRunning()).toBe(true);

    const themes: MusicTheme[] = ['menu', 'shop', 'combat', 'boss', 'gameover'];
    for (const theme of themes) {
      ctx.resetRecordedNodes();
      music.setTheme(theme);
      expect(music.getTheme()).toBe(theme);

      advanceClockAndTimers(ctx, 1200);

      expect(ctx.oscillators.length).toBeGreaterThan(0);
      expect(ctx.bufferSources.length).toBeGreaterThan(0);
      assertMusicSafetyInvariants(ctx);

      for (const osc of ctx.oscillators) osc.triggerEnded();
      for (const src of ctx.bufferSources) src.triggerEnded();
      for (const osc of ctx.oscillators) expect(osc.disconnectCount).toBeGreaterThanOrEqual(1);
      for (const src of ctx.bufferSources) expect(src.disconnectCount).toBeGreaterThanOrEqual(1);
    }

    // gameover plays once and stops looping beat cleanly
    expect(music.isRunning()).toBe(false);
    // Noise buffer is cached once per AudioContext
    expect(ctx.createBufferCalls).toBe(1);

    music.stop();
  });

  it('switches themes cleanly and schedules denser/faster events for boss than menu or shop', () => {
    const countEventsForTheme = (theme: MusicTheme): number => {
      MockAudioContext.instances = [];
      const music = new ProceduralMusicEngine();
      music.setTheme(theme);
      music.unlock();
      const ctx = MockAudioContext.instances[0];
      expect(ctx).toBeDefined();

      advanceClockAndTimers(ctx, 2000);
      const total = ctx.oscillators.length + ctx.bufferSources.length;
      music.stop();
      return total;
    };

    const menuEvents = countEventsForTheme('menu');
    const shopEvents = countEventsForTheme('shop');
    const bossEvents = countEventsForTheme('boss');

    expect(menuEvents).toBeGreaterThan(0);
    expect(shopEvents).toBeGreaterThan(0);
    expect(bossEvents).toBeGreaterThan(menuEvents);
    expect(bossEvents).toBeGreaterThan(shopEvents);
  });

  it('stops scheduling and emits zero nodes when muted, and resumes when unmuted', () => {
    const music = new ProceduralMusicEngine();
    music.unlock();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    const musicBusGain = ctx.gains[0];
    expect(musicBusGain).toBeDefined();

    advanceClockAndTimers(ctx, 240);
    expect(ctx.oscillators.length).toBeGreaterThan(0);

    ctx.resetRecordedNodes();
    music.setMuted(true);
    expect(music.isMuted()).toBe(true);
    expect(music.isRunning()).toBe(false);
    expect(musicBusGain.gain.value).toBe(0);

    advanceClockAndTimers(ctx, 1000);
    expect(ctx.oscillators).toHaveLength(0);
    expect(ctx.bufferSources).toHaveLength(0);
    expect(ctx.filters).toHaveLength(0);
    expect(ctx.gains).toHaveLength(0);

    music.setMuted(false);
    expect(music.isMuted()).toBe(false);
    expect(music.isRunning()).toBe(true);
    expect(musicBusGain.gain.value).toBeCloseTo(0.3, 6);

    advanceClockAndTimers(ctx, 400);
    expect(ctx.oscillators.length).toBeGreaterThan(0);
    assertMusicSafetyInvariants(ctx);

    music.stop();
  });

  it('updates music bus gain with setVolume, ignores non-finite values, and stops cleanly', () => {
    const music = new ProceduralMusicEngine();
    music.unlock();
    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    const musicBusGain = ctx.gains[0];
    expect(musicBusGain).toBeDefined();
    expect(musicBusGain.gain.value).toBeCloseTo(0.3, 6);

    music.setVolume(0.4);
    expect(music.getVolume()).toBe(0.4);
    expect(musicBusGain.gain.value).toBeCloseTo(0.3 * 0.4, 6);

    music.setVolume(Number.NaN);
    music.setVolume(Number.POSITIVE_INFINITY);
    expect(music.getVolume()).toBe(0.4);
    expect(musicBusGain.gain.value).toBeCloseTo(0.3 * 0.4, 6);

    music.setVolume(1.8);
    expect(music.getVolume()).toBe(1);
    expect(musicBusGain.gain.value).toBeCloseTo(0.3, 6);

    music.stop();
    expect(music.isRunning()).toBe(false);

    // Calling stop again is safe even when context is closed
    ctx.state = 'closed';
    expect(() => music.stop()).not.toThrow();
    expect(music.isRunning()).toBe(false);
  });
});
