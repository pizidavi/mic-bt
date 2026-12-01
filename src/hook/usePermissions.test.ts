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

const appStateMock = vi.hoisted(() => {
  const listeners = new Set<(appState: string) => void>();
  return {
    AppState: {
      addEventListener: vi.fn((_event: string, listener: (appState: string) => void) => {
        listeners.add(listener);
        return { remove: () => listeners.delete(listener) };
      }),
    },
    emit: (appState: string) => listeners.forEach(listener => listener(appState)),
    reset: () => listeners.clear(),
  };
});

const serviceMock = vi.hoisted(() => ({
  checkAll: vi.fn<() => Promise<{ mic: string; notifications: string }>>(),
  requestAll: vi.fn<() => Promise<{ mic: string; notifications: string }>>(),
  openSettings: vi.fn<() => Promise<void>>(),
}));
const loggerMock = vi.hoisted(() => ({
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('react-native', () => appStateMock);
vi.mock('../services/permissions', () => ({ permissions: serviceMock }));
vi.mock('../util/logger', () => ({ appLog: loggerMock }));

import { PERMISSION_STATE } from '../type/enum';
import { usePermissions } from './usePermissions';

const GRANTED = { mic: PERMISSION_STATE.GRANTED, notifications: PERMISSION_STATE.GRANTED };
const MIC_DENIED = { mic: PERMISSION_STATE.DENIED, notifications: PERMISSION_STATE.GRANTED };
const MIC_BLOCKED = { mic: PERMISSION_STATE.BLOCKED, notifications: PERMISSION_STATE.DENIED };

const usePermissionsState = () => {
  // eslint-disable-next-line react/immutability
  harness.state.cursor = 0;
  return usePermissions();
};

const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

const resetMocks = () => {
  harness.reset();
  appStateMock.reset();
  appStateMock.AppState.addEventListener.mockClear();
  serviceMock.checkAll.mockReset().mockResolvedValue(GRANTED);
  serviceMock.requestAll.mockReset().mockResolvedValue(GRANTED);
  serviceMock.openSettings.mockReset().mockImplementation(() => Promise.resolve());
  Object.values(loggerMock).forEach(mock => mock.mockReset());
};

describe('usePermissions', () => {
  beforeEach(resetMocks);

  describe('app open', () => {
    it('checks the statuses silently on open without asking or showing the modal', async () => {
      usePermissionsState();
      await flush();

      expect(serviceMock.requestAll).not.toHaveBeenCalled();
      expect(serviceMock.checkAll).toHaveBeenCalledTimes(1);
      const state = usePermissionsState();
      expect(state.status).toEqual(GRANTED);
      expect(state.modalVisible).toBe(false);
    });

    it('keeps the app fully usable when the open check is denied', async () => {
      serviceMock.checkAll.mockResolvedValue(MIC_DENIED);

      usePermissionsState();
      await flush();

      const state = usePermissionsState();
      expect(state.status).toEqual(MIC_DENIED);
      expect(state.modalVisible).toBe(false);
    });

    it('logs and keeps the initial status when the open check fails', async () => {
      serviceMock.checkAll.mockRejectedValue(new Error('boom'));

      usePermissionsState();
      await flush();

      expect(loggerMock.error).toHaveBeenCalledTimes(1);
      expect(usePermissionsState().status).toEqual({
        mic: PERMISSION_STATE.DENIED,
        notifications: PERMISSION_STATE.DENIED,
      });
    });
  });

  describe('app resume', () => {
    it('re-checks the statuses on every active transition', async () => {
      usePermissionsState();
      await flush();

      appStateMock.emit('background');
      appStateMock.emit('active');
      appStateMock.emit('background');
      appStateMock.emit('active');
      await flush();

      expect(serviceMock.checkAll).toHaveBeenCalledTimes(3);
    });

    it('refreshes the statuses after returning from the settings', async () => {
      usePermissionsState();
      await flush();

      serviceMock.checkAll.mockResolvedValue(MIC_DENIED);
      appStateMock.emit('active');
      await flush();

      expect(usePermissionsState().status).toEqual(MIC_DENIED);

      serviceMock.checkAll.mockResolvedValue(GRANTED);
      appStateMock.emit('active');
      await flush();

      expect(usePermissionsState().status).toEqual(GRANTED);
    });

    it('does not auto-show the modal after a resume re-check', async () => {
      usePermissionsState();

      serviceMock.checkAll.mockResolvedValue(MIC_BLOCKED);
      appStateMock.emit('active');
      await flush();

      expect(usePermissionsState().modalVisible).toBe(false);
    });

    it('logs and keeps the status when the resume check fails', async () => {
      usePermissionsState();
      await flush();

      serviceMock.checkAll.mockRejectedValue(new Error('boom'));
      appStateMock.emit('active');
      await flush();

      expect(loggerMock.error).toHaveBeenCalledTimes(1);
      expect(usePermissionsState().status).toEqual(GRANTED);
    });

    it('unsubscribes from app state changes on unmount', async () => {
      usePermissionsState();
      await flush();

      harness.reset();

      appStateMock.emit('active');
      expect(serviceMock.checkAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('ensurePermitted', () => {
    it('re-asks every permission and returns the fresh status', async () => {
      serviceMock.requestAll.mockResolvedValue(MIC_DENIED);

      const status = await usePermissionsState().ensurePermitted();

      expect(serviceMock.requestAll).toHaveBeenCalledTimes(1);
      expect(status).toEqual(MIC_DENIED);
      expect(usePermissionsState().status).toEqual(MIC_DENIED);
    });

    it('keeps the modal hidden when the mic is granted', async () => {
      serviceMock.requestAll.mockResolvedValue(GRANTED);

      await usePermissionsState().ensurePermitted();

      expect(usePermissionsState().modalVisible).toBe(false);
    });

    it.each([
      ['denied', MIC_DENIED],
      ['blocked', MIC_BLOCKED],
    ])('shows the modal when the mic is %s after a start attempt', async (_name, status) => {
      serviceMock.requestAll.mockResolvedValue(status);

      await usePermissionsState().ensurePermitted();

      expect(usePermissionsState().modalVisible).toBe(true);
    });

    it('shows the modal again when the mic is still denied on a later attempt', async () => {
      await usePermissionsState().ensurePermitted();
      await usePermissionsState().dismissModal();

      serviceMock.requestAll.mockResolvedValue(MIC_BLOCKED);
      await usePermissionsState().ensurePermitted();

      expect(usePermissionsState().modalVisible).toBe(true);
    });
  });

  describe('modal actions', () => {
    it('dismisses the modal keeping the app usable', async () => {
      serviceMock.requestAll.mockResolvedValue(MIC_DENIED);
      await usePermissionsState().ensurePermitted();

      usePermissionsState().dismissModal();

      const state = usePermissionsState();
      expect(state.modalVisible).toBe(false);
      expect(state.status).toEqual(MIC_DENIED);
    });

    it('opens the system settings and hides the modal', async () => {
      serviceMock.requestAll.mockResolvedValue(MIC_BLOCKED);
      await usePermissionsState().ensurePermitted();

      usePermissionsState().openMicSettings();

      expect(serviceMock.openSettings).toHaveBeenCalledTimes(1);
      expect(usePermissionsState().modalVisible).toBe(false);
    });

    it('logs when opening the settings fails', async () => {
      serviceMock.openSettings.mockRejectedValue(new Error('boom'));

      usePermissionsState().openMicSettings();

      await flush();

      expect(loggerMock.error).toHaveBeenCalledTimes(1);
    });
  });
});
