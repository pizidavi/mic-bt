import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => {
  const slots = new Map<number, unknown>();
  const state = {
    slots,
    cursor: 0,
    effect: null as (() => (() => void) | null) | null,
    cleanup: null as (() => void) | null,
  };
  const reset = () => {
    slots.clear();
    state.cursor = 0;
    state.effect = null;
    state.cleanup = null;
  };
  const runEffect = () => {
    state.cleanup?.();
    const { effect } = state;
    state.effect = null;
    state.cleanup = effect?.() ?? null;
  };
  return { state, reset, runEffect };
});

vi.mock('react', () => ({
  useCallback: <T>(fn: T): T => fn,
  useEffect: (effect: () => (() => void) | null) => {
    harness.state.effect = effect;
  },
  useState: <S>(initial: S | (() => S)): [S, (update: S | ((prev: S) => S)) => void] => {
    const { slots } = harness.state;
    const slot = harness.state.cursor;
    harness.state.cursor += 1;
    if (!slots.has(slot)) {
      slots.set(slot, typeof initial === 'function' ? (initial as () => S)() : initial);
    }
    const setState = (update: S | ((prev: S) => S)) => {
      const prev = slots.get(slot) as S;
      slots.set(slot, typeof update === 'function' ? (update as (prev: S) => S)(prev) : update);
    };
    return [slots.get(slot) as S, setState];
  },
}));

const serviceMock = vi.hoisted(() => ({
  setGain: vi.fn<(db: number) => Promise<number>>(),
  setMuted: vi.fn<(muted: boolean) => Promise<boolean>>(),
  onLevel: vi.fn<(listener: (levelDb: number) => void) => () => void>(),
}));
const loggerMock = vi.hoisted(() => ({
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('../services/loopbackAudio', () => ({ loopbackAudio: serviceMock }));
vi.mock('../util/logger', () => ({ appLog: loggerMock }));

import { useAudioControls } from './useAudioControls';

const useAudioControlsState = (running: boolean) => {
  // eslint-disable-next-line react/immutability
  harness.state.cursor = 0;
  return useAudioControls(running);
};

const resetMocks = () => {
  serviceMock.setGain.mockReset().mockImplementation(db => Promise.resolve(db));
  serviceMock.setMuted.mockReset().mockResolvedValue(true);
  serviceMock.onLevel.mockReset().mockReturnValue(vi.fn());
  Object.values(loggerMock).forEach(mock => mock.mockReset());
  harness.reset();
};

const forwardLevelListener = () => {
  const forwarded = vi.fn<(levelDb: number) => void>();
  const unsubscribe = vi.fn();
  serviceMock.onLevel.mockImplementationOnce(listener => {
    forwarded.mockImplementation(listener);
    return unsubscribe;
  });
  return { forwarded, unsubscribe };
};

describe('useAudioControls gain and mute', () => {
  beforeEach(resetMocks);

  it('clamps the gain above and below the supported range', async () => {
    await useAudioControlsState(false).setGain(100);
    expect(serviceMock.setGain).toHaveBeenCalledWith(24);
    expect(useAudioControlsState(false).gain).toBe(24);
    await useAudioControlsState(false).setGain(-100);
    expect(serviceMock.setGain).toHaveBeenCalledWith(-6);
    expect(useAudioControlsState(false).gain).toBe(-6);
  });

  it('applies an in-range gain unchanged', async () => {
    await useAudioControlsState(false).setGain(8);
    expect(serviceMock.setGain).toHaveBeenCalledWith(8);
    expect(useAudioControlsState(false).gain).toBe(8);
  });

  it('keeps the requested gain without waiting for the native round trip', async () => {
    serviceMock.setGain.mockResolvedValue(3);
    useAudioControlsState(false).setGain(10);
    await Promise.resolve();
    expect(useAudioControlsState(false).gain).toBe(10);
  });

  it('logs and keeps the clamped gain when setGain rejects', async () => {
    serviceMock.setGain.mockRejectedValue(new Error('boom'));
    await useAudioControlsState(false).setGain(100);
    expect(useAudioControlsState(false).gain).toBe(24);
    expect(loggerMock.error).toHaveBeenCalledTimes(1);
  });

  it('toggles mute and applies it natively', async () => {
    useAudioControlsState(false).toggleMute();
    await Promise.resolve();
    expect(serviceMock.setMuted).toHaveBeenCalledWith(true);
    expect(useAudioControlsState(false).muted).toBe(true);
    useAudioControlsState(false).toggleMute();
    await Promise.resolve();
    expect(serviceMock.setMuted).toHaveBeenCalledWith(false);
    expect(useAudioControlsState(false).muted).toBe(false);
  });

  it('logs and keeps the muted state when setMuted rejects', async () => {
    serviceMock.setMuted.mockRejectedValue(new Error('boom'));
    useAudioControlsState(false).toggleMute();
    await Promise.resolve();
    expect(useAudioControlsState(false).muted).toBe(true);
    expect(loggerMock.error).toHaveBeenCalledTimes(1);
  });

  it('logs gain and mute changes only when the value changes', async () => {
    await useAudioControlsState(false).setGain(8);
    await useAudioControlsState(false).setGain(8);
    useAudioControlsState(false).toggleMute();
    await Promise.resolve();
    expect(serviceMock.setGain).toHaveBeenCalledTimes(1);
    expect(loggerMock.debug).toHaveBeenCalledTimes(1);
    expect(loggerMock.debug).toHaveBeenCalledWith('Loopback gain: 8 dB');
    expect(loggerMock.info).toHaveBeenCalledWith('Loopback muted: true');
  });
});

describe('useAudioControls level meter', () => {
  beforeEach(resetMocks);

  it('subscribes to level events while running and maps them to a percent', () => {
    const { forwarded } = forwardLevelListener();
    useAudioControlsState(true);
    harness.runEffect();
    forwarded(-30);
    expect(useAudioControlsState(true).level).toBe(50);
    forwarded(10);
    expect(useAudioControlsState(true).level).toBe(100);
  });

  it('falls the level gradually between events', () => {
    const { forwarded } = forwardLevelListener();
    useAudioControlsState(true);
    harness.runEffect();
    forwarded(-30);
    forwarded(-120);
    expect(useAudioControlsState(true).level).toBe(40);
    forwarded(-120);
    expect(useAudioControlsState(true).level).toBe(30);
  });

  it('does not subscribe to level events while not running', () => {
    useAudioControlsState(false);
    harness.runEffect();
    expect(serviceMock.onLevel).not.toHaveBeenCalled();
    expect(useAudioControlsState(false).level).toBe(0);
  });

  it('unsubscribes from level events and resets the level on stop', () => {
    const { unsubscribe } = forwardLevelListener();
    useAudioControlsState(true);
    harness.runEffect();
    useAudioControlsState(false);
    harness.runEffect();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(useAudioControlsState(false).level).toBe(0);
  });
});
