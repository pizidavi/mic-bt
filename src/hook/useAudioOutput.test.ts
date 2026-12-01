import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => {
  const slots = new Map<number, unknown>();
  const effects = new Map<number, () => void>();
  const cleanups: Array<() => void> = [];
  const state = { slots, effects, cursor: 0 };
  const reset = () => {
    slots.clear();
    effects.clear();
    cleanups.splice(0).forEach(cleanup => cleanup());
    state.cursor = 0;
  };
  return { state, reset, cleanups };
});

vi.mock('react', () => ({
  useCallback: <T>(fn: T): T => fn,
  useEffect: (effect: () => void | (() => void)) => {
    const { effects } = harness.state;
    const slot = harness.state.cursor;
    harness.state.cursor += 1;
    if (effects.has(slot)) return;
    effects.set(slot, effect);
    const cleanup = effect();
    if (typeof cleanup === 'function') harness.cleanups.push(cleanup);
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

const serviceMock = vi.hoisted(() => {
  type OutputInfo = { btActive: boolean; speakerName: string | null };
  const listeners = new Set<(info: OutputInfo) => void>();
  const remove = vi.fn();
  return {
    listeners,
    getAudioOutputInfo: vi.fn<() => Promise<OutputInfo>>(),
    onAudioOutputChanged: vi.fn((listener: (info: OutputInfo) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        remove();
      };
    }),
    emit: (info: OutputInfo) => listeners.forEach(listener => listener(info)),
    remove,
    reset: () => {
      listeners.clear();
      remove.mockReset();
    },
  };
});
const loggerMock = vi.hoisted(() => ({
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('../services/loopbackAudio', () => ({ loopbackAudio: serviceMock }));
vi.mock('../util/logger', () => ({ appLog: loggerMock }));

import { useAudioOutput } from './useAudioOutput';

const useAudioOutputState = () => {
  // eslint-disable-next-line react/immutability
  harness.state.cursor = 0;
  return useAudioOutput();
};

const flushAsync = () =>
  new Promise<void>(resolve => {
    setTimeout(resolve, 0);
  });

const resetMocks = () => {
  harness.reset();
  serviceMock.reset();
  serviceMock.getAudioOutputInfo
    .mockReset()
    .mockResolvedValue({ btActive: false, speakerName: null });
  Object.values(loggerMock).forEach(mock => mock.mockReset());
};

describe('useAudioOutput', () => {
  beforeEach(resetMocks);

  it('starts from the inactive default output', () => {
    expect(useAudioOutputState()).toEqual({ btActive: false, speakerName: null });
    expect(serviceMock.onAudioOutputChanged).toHaveBeenCalledTimes(1);
  });

  it('loads the initial output info from the module', async () => {
    serviceMock.getAudioOutputInfo.mockResolvedValue({ btActive: true, speakerName: 'JBL Flip' });

    useAudioOutputState();
    await flushAsync();

    expect(useAudioOutputState()).toEqual({ btActive: true, speakerName: 'JBL Flip' });
  });

  it('maps output change events to the state', () => {
    useAudioOutputState();

    serviceMock.emit({ btActive: true, speakerName: 'JBL Flip' });
    expect(useAudioOutputState()).toEqual({ btActive: true, speakerName: 'JBL Flip' });

    serviceMock.emit({ btActive: false, speakerName: null });
    expect(useAudioOutputState()).toEqual({ btActive: false, speakerName: null });
  });

  it('keeps the default output when the info request fails', async () => {
    serviceMock.getAudioOutputInfo.mockRejectedValue(new Error('boom'));

    useAudioOutputState();
    await flushAsync();

    expect(useAudioOutputState()).toEqual({ btActive: false, speakerName: null });
    expect(loggerMock.error).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes from output changes on unmount', () => {
    useAudioOutputState();

    harness.reset();

    expect(serviceMock.remove).toHaveBeenCalledTimes(1);
    expect(serviceMock.listeners.size).toBe(0);
  });
});
