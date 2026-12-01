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
  const listeners = new Set<(status: unknown) => void>();
  const remove = vi.fn();
  return {
    start: vi.fn<() => Promise<boolean>>(),
    stop: vi.fn<() => Promise<boolean>>(),
    onStateChanged: vi.fn((listener: (status: unknown) => void) => {
      listeners.add(listener);
      return {
        remove: () => {
          listeners.delete(listener);
          remove();
        },
      };
    }),
    emit: (status: unknown) => listeners.forEach(listener => listener(status)),
    remove,
    reset: () => {
      listeners.clear();
      remove.mockReset();
    },
  };
});

const foregroundServiceMock = vi.hoisted(() => ({
  start: vi.fn<() => Promise<void>>(),
  stop: vi.fn<() => Promise<void>>(),
}));

const storeMock = vi.hoisted(() => {
  type StoreStatus = { state: string; reason: string | null };
  const state: StoreStatus & { setStatus: (status: StoreStatus) => void } = {
    state: 'idle',
    reason: null,
    setStatus: status => Object.assign(state, status),
  };
  return {
    state,
    set: (status: StoreStatus) => Object.assign(state, status),
    useLoopbackStore: (selector: (s: typeof state) => unknown) => selector(state),
  };
});
const gateMock = vi.hoisted(() => ({
  ensurePermitted: vi.fn<() => Promise<PermissionsStatus>>(),
}));
const loggerMock = vi.hoisted(() => ({
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('../services/loopbackAudio', () => ({ loopbackAudio: serviceMock }));
vi.mock('../services/foregroundService', () => ({ foregroundService: foregroundServiceMock }));
vi.mock('../store/store', () => ({ useLoopbackStore: storeMock.useLoopbackStore }));
vi.mock('../util/logger', () => ({ appLog: loggerMock }));

import { type PermissionsStatus } from '../services/permissions';
import { LOOPBACK_STATE, LOOPBACK_STOP_REASON, PERMISSION_STATE } from '../type/enum';
import { useLoopbackAudio } from './useLoopbackAudio';

const flushTicks = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

const useLoopbackAudioState = () => {
  // eslint-disable-next-line react/immutability
  harness.state.cursor = 0;
  return useLoopbackAudio(gateMock.ensurePermitted);
};

const resetMocks = () => {
  harness.reset();
  serviceMock.reset();
  serviceMock.start.mockReset().mockResolvedValue(true);
  serviceMock.stop.mockReset().mockResolvedValue(true);
  foregroundServiceMock.start.mockReset().mockImplementation(() => Promise.resolve());
  foregroundServiceMock.stop.mockReset().mockImplementation(() => Promise.resolve());
  gateMock.ensurePermitted.mockReset().mockResolvedValue({
    mic: PERMISSION_STATE.GRANTED,
    notifications: PERMISSION_STATE.GRANTED,
  });
  Object.values(loggerMock).forEach(mock => mock.mockReset());
  storeMock.set({ state: LOOPBACK_STATE.IDLE, reason: null });
};

describe('useLoopbackAudio', () => {
  beforeEach(resetMocks);

  describe('status pipeline', () => {
    it('subscribes to native state changes and updates the store', () => {
      useLoopbackAudioState();

      expect(serviceMock.onStateChanged).toHaveBeenCalledTimes(1);

      serviceMock.emit({ state: LOOPBACK_STATE.RUNNING, reason: null });
      expect(storeMock.state.state).toBe(LOOPBACK_STATE.RUNNING);
    });

    it('stops the foreground service when the loopback auto-stops', () => {
      useLoopbackAudioState();

      serviceMock.emit({ state: LOOPBACK_STATE.IDLE, reason: null });
      expect(foregroundServiceMock.stop).not.toHaveBeenCalled();

      serviceMock.emit({ state: LOOPBACK_STATE.STOPPED, reason: LOOPBACK_STOP_REASON.FOCUS_LOSS });
      expect(foregroundServiceMock.stop).toHaveBeenCalledTimes(1);
    });

    it.each([[LOOPBACK_STOP_REASON.FOCUS_LOSS], [LOOPBACK_STOP_REASON.SPEAKER_DISCONNECTED]])(
      'maps a %s stop to the store reason',
      reason => {
        useLoopbackAudioState();

        serviceMock.emit({ state: LOOPBACK_STATE.STOPPED, reason });

        expect(storeMock.state.state).toBe(LOOPBACK_STATE.STOPPED);
        expect(storeMock.state.reason).toBe(reason);
      },
    );

    it('exposes the running flag from the store state', () => {
      const initial = useLoopbackAudioState();
      expect(initial.running).toBe(false);
      expect(initial.stopped).toBe(false);

      storeMock.set({ state: LOOPBACK_STATE.RUNNING, reason: null });

      const running = useLoopbackAudioState();
      expect(running.running).toBe(true);
      expect(running.stopped).toBe(false);
    });

    it('exposes the stopped flag and the reason from the store state', () => {
      storeMock.set({ state: LOOPBACK_STATE.STOPPED, reason: LOOPBACK_STOP_REASON.FOCUS_LOSS });

      const stopped = useLoopbackAudioState();
      expect(stopped.running).toBe(false);
      expect(stopped.stopped).toBe(true);
      expect(stopped.reason).toBe(LOOPBACK_STOP_REASON.FOCUS_LOSS);
    });

    it('unsubscribes from native state changes on unmount', () => {
      useLoopbackAudioState();

      harness.reset();

      expect(serviceMock.remove).toHaveBeenCalledTimes(1);
      serviceMock.emit({ state: LOOPBACK_STATE.RUNNING, reason: null });
      expect(storeMock.state.state).toBe(LOOPBACK_STATE.IDLE);
    });
  });

  describe('start and stop', () => {
    it('starts the loopback, the foreground service and turns the state running', async () => {
      await useLoopbackAudioState().start();

      const started = useLoopbackAudioState();
      expect(serviceMock.start).toHaveBeenCalledTimes(1);
      expect(foregroundServiceMock.start).toHaveBeenCalledTimes(1);
      expect(started.running).toBe(true);
      expect(started.busy).toBe(false);
    });

    it('keeps the current state when the native start fails', async () => {
      storeMock.set({ state: LOOPBACK_STATE.STOPPED, reason: LOOPBACK_STOP_REASON.FOCUS_LOSS });
      serviceMock.start.mockResolvedValue(false);

      await useLoopbackAudioState().start();

      const result = useLoopbackAudioState();
      expect(result.stopped).toBe(true);
      expect(result.reason).toBe(LOOPBACK_STOP_REASON.FOCUS_LOSS);
      expect(result.busy).toBe(false);
      expect(foregroundServiceMock.start).not.toHaveBeenCalled();
    });

    it('ignores start while busy', async () => {
      let resolveStart: (value: boolean) => void = value => value;
      serviceMock.start.mockReturnValue(
        new Promise<boolean>(resolve => {
          resolveStart = resolve;
        }),
      );

      const first = useLoopbackAudioState().start();
      await useLoopbackAudioState().start();
      await flushTicks();

      expect(serviceMock.start).toHaveBeenCalledTimes(1);

      resolveStart(true);
      await first;

      expect(useLoopbackAudioState().running).toBe(true);
      expect(useLoopbackAudioState().busy).toBe(false);
    });

    it('ignores stop while busy', async () => {
      let resolveStop: (value: boolean) => void = value => value;
      serviceMock.stop.mockReturnValue(
        new Promise<boolean>(resolve => {
          resolveStop = resolve;
        }),
      );

      await useLoopbackAudioState().start();

      const stopping = useLoopbackAudioState().stop();
      await useLoopbackAudioState().stop();

      expect(serviceMock.stop).toHaveBeenCalledTimes(1);

      resolveStop(true);
      await stopping;

      expect(useLoopbackAudioState().running).toBe(false);
    });

    it('stops the loopback and the foreground service after a start', async () => {
      await useLoopbackAudioState().start();
      await useLoopbackAudioState().stop();

      const result = useLoopbackAudioState();
      expect(serviceMock.stop).toHaveBeenCalledTimes(1);
      expect(foregroundServiceMock.stop).toHaveBeenCalledTimes(1);
      expect(result.running).toBe(false);
      expect(storeMock.state.state).toBe(LOOPBACK_STATE.IDLE);
      expect(storeMock.state.reason).toBeNull();
    });

    it('toggles between start and stop based on the state', async () => {
      await useLoopbackAudioState().toggle();

      expect(serviceMock.start).toHaveBeenCalledTimes(1);
      expect(serviceMock.stop).not.toHaveBeenCalled();

      await useLoopbackAudioState().toggle();

      expect(serviceMock.stop).toHaveBeenCalledTimes(1);
      expect(useLoopbackAudioState().running).toBe(false);
    });

    it.each([[LOOPBACK_STOP_REASON.FOCUS_LOSS], [LOOPBACK_STOP_REASON.SPEAKER_DISCONNECTED]])(
      'restarts after a %s stop with one tap',
      async reason => {
        await useLoopbackAudioState().start();

        serviceMock.emit({ state: LOOPBACK_STATE.STOPPED, reason });

        const stopped = useLoopbackAudioState();
        expect(stopped.stopped).toBe(true);
        expect(stopped.reason).toBe(reason);

        await stopped.start();

        expect(serviceMock.start).toHaveBeenCalledTimes(2);
        expect(storeMock.state.state).toBe(LOOPBACK_STATE.RUNNING);
        expect(storeMock.state.reason).toBeNull();
      },
    );
  });

  describe('permission gating', () => {
    it('re-asks the permissions before every start', async () => {
      await useLoopbackAudioState().start();
      await useLoopbackAudioState().start();

      expect(gateMock.ensurePermitted).toHaveBeenCalledTimes(2);
    });

    it('refuses the start when the mic permission is denied', async () => {
      gateMock.ensurePermitted.mockResolvedValue({
        mic: PERMISSION_STATE.DENIED,
        notifications: PERMISSION_STATE.GRANTED,
      });

      await expect(useLoopbackAudioState().start()).resolves.toBe(false);

      const result = useLoopbackAudioState();
      expect(serviceMock.start).not.toHaveBeenCalled();
      expect(foregroundServiceMock.start).not.toHaveBeenCalled();
      expect(result.running).toBe(false);
      expect(result.busy).toBe(false);
      expect(loggerMock.warn).toHaveBeenCalledTimes(1);
    });

    it('refuses the start when the mic permission is blocked', async () => {
      gateMock.ensurePermitted.mockResolvedValue({
        mic: PERMISSION_STATE.BLOCKED,
        notifications: PERMISSION_STATE.DENIED,
      });

      await expect(useLoopbackAudioState().start()).resolves.toBe(false);

      expect(serviceMock.start).not.toHaveBeenCalled();
      expect(useLoopbackAudioState().running).toBe(false);
    });

    it('starts even when only the notification permission is denied', async () => {
      gateMock.ensurePermitted.mockResolvedValue({
        mic: PERMISSION_STATE.GRANTED,
        notifications: PERMISSION_STATE.DENIED,
      });

      await useLoopbackAudioState().start();

      expect(serviceMock.start).toHaveBeenCalledTimes(1);
      expect(foregroundServiceMock.start).toHaveBeenCalledTimes(1);
      expect(useLoopbackAudioState().running).toBe(true);
    });

    it('refuses the start when the permission request fails', async () => {
      gateMock.ensurePermitted.mockRejectedValue(new Error('boom'));

      await expect(useLoopbackAudioState().start()).resolves.toBe(false);

      const result = useLoopbackAudioState();
      expect(serviceMock.start).not.toHaveBeenCalled();
      expect(result.busy).toBe(false);
      expect(loggerMock.error).toHaveBeenCalledTimes(1);
    });

    it('ignores start while the permissions are being re-asked', async () => {
      let resolveGate: (status: PermissionsStatus) => void = status => status;
      gateMock.ensurePermitted.mockReturnValue(
        new Promise<PermissionsStatus>(resolve => {
          resolveGate = resolve;
        }),
      );

      const first = useLoopbackAudioState().start();
      await useLoopbackAudioState().start();

      expect(gateMock.ensurePermitted).toHaveBeenCalledTimes(1);

      resolveGate({ mic: PERMISSION_STATE.GRANTED, notifications: PERMISSION_STATE.GRANTED });
      await first;

      expect(serviceMock.start).toHaveBeenCalledTimes(1);
      expect(useLoopbackAudioState().busy).toBe(false);
    });
  });

  describe('error handling', () => {
    it('logs and keeps running when stop rejects', async () => {
      await useLoopbackAudioState().start();

      serviceMock.stop.mockRejectedValue(new Error('boom'));
      await useLoopbackAudioState().stop();

      const result = useLoopbackAudioState();
      expect(result.running).toBe(true);
      expect(foregroundServiceMock.stop).not.toHaveBeenCalled();
      expect(loggerMock.error).toHaveBeenCalledTimes(1);
    });

    it('logs and keeps the state off when start rejects', async () => {
      serviceMock.start.mockRejectedValue(new Error('boom'));

      await useLoopbackAudioState().start();

      const result = useLoopbackAudioState();
      expect(result.running).toBe(false);
      expect(result.busy).toBe(false);
      expect(foregroundServiceMock.start).not.toHaveBeenCalled();
      expect(loggerMock.error).toHaveBeenCalledTimes(1);
    });

    it('logs and keeps streaming when the foreground service start fails', async () => {
      foregroundServiceMock.start.mockRejectedValue(new Error('boom'));

      await useLoopbackAudioState().start();

      const result = useLoopbackAudioState();
      expect(result.running).toBe(true);
      expect(result.busy).toBe(false);
      expect(loggerMock.error).toHaveBeenCalledTimes(1);
    });
  });
});
