import { beforeEach, describe, expect, it, vi } from 'vitest';

const nativeMock = vi.hoisted(() => ({
  start: vi.fn<() => Promise<boolean>>(),
  stop: vi.fn<() => Promise<boolean>>(),
  setGain: vi.fn<(value: number) => Promise<number>>(),
  setMuted: vi.fn<(muted: boolean) => Promise<boolean>>(),
  getAudioOutputInfo: vi.fn<() => Promise<{ btActive: boolean; speakerName: string | null }>>(),
  addListener: vi.fn(),
}));
const permissionsMock = vi.hoisted(() => ({ check: vi.fn() }));
const platformMock = vi.hoisted(() => ({ Platform: { OS: 'android' } }));

vi.mock('../../modules/loopback-audio/src/LoopbackAudioModule', () => ({ default: nativeMock }));
vi.mock('react-native-permissions', () => ({
  PERMISSIONS: { ANDROID: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } },
  RESULTS: { GRANTED: 'granted' },
  check: permissionsMock.check,
}));
vi.mock('react-native', () => platformMock);

import { LOOPBACK_STATE, LOOPBACK_STOP_REASON } from '../type/enum';
import { loopbackAudio } from './loopbackAudio';

describe('loopbackAudio', () => {
  beforeEach(() => {
    nativeMock.start.mockReset().mockResolvedValue(true);
    nativeMock.stop.mockReset().mockResolvedValue(true);
    nativeMock.setGain.mockReset().mockImplementation((value: number) => Promise.resolve(value));
    nativeMock.setMuted.mockReset().mockResolvedValue(true);
    nativeMock.getAudioOutputInfo
      .mockReset()
      .mockResolvedValue({ btActive: false, speakerName: null });
    nativeMock.addListener.mockReset().mockReturnValue({ remove: vi.fn() });
    permissionsMock.check.mockReset().mockResolvedValue('granted');
    platformMock.Platform.OS = 'android';
  });

  describe('start and stop', () => {
    it('checks the mic permission and starts the native loopback', async () => {
      await expect(loopbackAudio.start()).resolves.toBe(true);
      expect(permissionsMock.check).toHaveBeenCalledWith('android.permission.RECORD_AUDIO');
      expect(nativeMock.start).toHaveBeenCalledTimes(1);
    });

    it('does not start the native loopback when the permission is denied', async () => {
      permissionsMock.check.mockResolvedValue('denied');
      await expect(loopbackAudio.start()).resolves.toBe(false);
      expect(nativeMock.start).not.toHaveBeenCalled();
    });

    it('does not start the native loopback when the permission is blocked', async () => {
      permissionsMock.check.mockResolvedValue('blocked');
      await expect(loopbackAudio.start()).resolves.toBe(false);
      expect(nativeMock.start).not.toHaveBeenCalled();
    });

    it('does not start the native loopback outside android', async () => {
      platformMock.Platform.OS = 'ios';
      await expect(loopbackAudio.start()).resolves.toBe(false);
      expect(permissionsMock.check).not.toHaveBeenCalled();
      expect(nativeMock.start).not.toHaveBeenCalled();
    });

    it('stops the native loopback', async () => {
      nativeMock.stop.mockResolvedValue(true);
      await expect(loopbackAudio.stop()).resolves.toBe(true);
      expect(nativeMock.stop).toHaveBeenCalledTimes(1);
    });
  });

  describe('state events', () => {
    it('parses native state events and forwards them to the listener', () => {
      const listener = vi.fn();
      const emitters: Array<(event: { state: string }) => void> = [];
      nativeMock.addListener.mockImplementation((_name, emit) => {
        emitters.push(emit);
        return { remove: vi.fn() };
      });

      loopbackAudio.onStateChanged(listener);

      expect(nativeMock.addListener).toHaveBeenCalledTimes(1);
      const [emit] = emitters;

      emit({ state: 'idle' });
      expect(listener).toHaveBeenLastCalledWith({ state: LOOPBACK_STATE.IDLE, reason: null });
    });

    it('maps a focus loss stop event to the stop reason', () => {
      const listener = vi.fn();
      const emitters: Array<(event: { state: string }) => void> = [];
      nativeMock.addListener.mockImplementation((_name, emit) => {
        emitters.push(emit);
        return { remove: vi.fn() };
      });

      loopbackAudio.onStateChanged(listener);
      const [emit] = emitters;

      emit({ state: 'stopped:focus-loss' });

      expect(listener).toHaveBeenLastCalledWith({
        state: LOOPBACK_STATE.STOPPED,
        reason: LOOPBACK_STOP_REASON.FOCUS_LOSS,
      });
    });

    it('maps a speaker disconnected stop event to the stop reason', () => {
      const listener = vi.fn();
      const emitters: Array<(event: { state: string }) => void> = [];
      nativeMock.addListener.mockImplementation((_name, emit) => {
        emitters.push(emit);
        return { remove: vi.fn() };
      });

      loopbackAudio.onStateChanged(listener);
      const [emit] = emitters;

      emit({ state: 'stopped:speaker-disconnected' });

      expect(listener).toHaveBeenLastCalledWith({
        state: LOOPBACK_STATE.STOPPED,
        reason: LOOPBACK_STOP_REASON.SPEAKER_DISCONNECTED,
      });
    });

    it('maps an engine error stop event to the stop reason', () => {
      const listener = vi.fn();
      const emitters: Array<(event: { state: string }) => void> = [];
      nativeMock.addListener.mockImplementation((_name, emit) => {
        emitters.push(emit);
        return { remove: vi.fn() };
      });

      loopbackAudio.onStateChanged(listener);
      const [emit] = emitters;

      emit({ state: 'stopped:error' });

      expect(listener).toHaveBeenLastCalledWith({
        state: LOOPBACK_STATE.STOPPED,
        reason: LOOPBACK_STOP_REASON.ERROR,
      });
    });

    it('maps an unknown stop reason to the error reason', () => {
      const listener = vi.fn();
      const emitters: Array<(event: { state: string }) => void> = [];
      nativeMock.addListener.mockImplementation((_name, emit) => {
        emitters.push(emit);
        return { remove: vi.fn() };
      });

      loopbackAudio.onStateChanged(listener);
      const [emit] = emitters;

      emit({ state: 'stopped:something-new' });

      expect(listener).toHaveBeenLastCalledWith({
        state: LOOPBACK_STATE.STOPPED,
        reason: LOOPBACK_STOP_REASON.ERROR,
      });
    });

    it('falls back to idle on unknown native state events', () => {
      const listener = vi.fn();
      const emitters: Array<(event: { state: string }) => void> = [];
      nativeMock.addListener.mockImplementation((_name, emit) => {
        emitters.push(emit);
        return { remove: vi.fn() };
      });

      loopbackAudio.onStateChanged(listener);
      const [emit] = emitters;

      emit({ state: 'unknown' });

      expect(listener).toHaveBeenLastCalledWith({ state: LOOPBACK_STATE.IDLE, reason: null });
    });

    it('unsubscribes through the native subscription', () => {
      const remove = vi.fn();
      nativeMock.addListener.mockReturnValue({ remove });

      const subscription = loopbackAudio.onStateChanged(vi.fn());

      subscription.remove();

      expect(remove).toHaveBeenCalledTimes(1);
    });
  });

  describe('audio output info', () => {
    it('returns the audio output info from the native module', async () => {
      nativeMock.getAudioOutputInfo.mockResolvedValue({ btActive: true, speakerName: 'JBL Flip' });

      await expect(loopbackAudio.getAudioOutputInfo()).resolves.toEqual({
        btActive: true,
        speakerName: 'JBL Flip',
      });
      expect(nativeMock.getAudioOutputInfo).toHaveBeenCalledTimes(1);
    });

    it('forwards output change events to the listener', () => {
      const nativeHandler =
        vi.fn<(event: { btActive: boolean; speakerName: string | null }) => void>();
      nativeMock.addListener.mockImplementationOnce(
        (
          _event: string,
          handler: (event: { btActive: boolean; speakerName: string | null }) => void,
        ) => {
          nativeHandler.mockImplementation(handler);
          return { remove: vi.fn() };
        },
      );
      const listener = vi.fn();

      loopbackAudio.onAudioOutputChanged(listener);

      nativeHandler({ btActive: true, speakerName: 'JBL Flip' });
      expect(listener).toHaveBeenLastCalledWith({ btActive: true, speakerName: 'JBL Flip' });

      nativeHandler({ btActive: false, speakerName: null });
      expect(listener).toHaveBeenLastCalledWith({ btActive: false, speakerName: null });
    });

    it('unsubscribes from output change events through the native subscription', () => {
      const remove = vi.fn();
      nativeMock.addListener.mockReturnValue({ remove });

      const unsubscribe = loopbackAudio.onAudioOutputChanged(vi.fn());

      unsubscribe();

      expect(remove).toHaveBeenCalledTimes(1);
    });
  });

  describe('gain mute and level', () => {
    it('clamps the gain before applying it natively', async () => {
      await expect(loopbackAudio.setGain(100)).resolves.toBe(24);
      expect(nativeMock.setGain).toHaveBeenCalledWith(24);

      await expect(loopbackAudio.setGain(-50)).resolves.toBe(-6);
      expect(nativeMock.setGain).toHaveBeenCalledWith(-6);

      await expect(loopbackAudio.setGain(10)).resolves.toBe(10);
      expect(nativeMock.setGain).toHaveBeenCalledWith(10);
    });

    it('applies the mute flag natively', async () => {
      await expect(loopbackAudio.setMuted(true)).resolves.toBe(true);
      expect(nativeMock.setMuted).toHaveBeenCalledWith(true);

      await expect(loopbackAudio.setMuted(false)).resolves.toBe(true);
      expect(nativeMock.setMuted).toHaveBeenCalledWith(false);
    });

    it('forwards level events to the listener and unsubscribes', () => {
      const remove = vi.fn();
      const nativeHandler = vi.fn<(event: { levelDb: number }) => void>();
      nativeMock.addListener.mockImplementationOnce(
        (_event: string, handler: (event: { levelDb: number }) => void) => {
          nativeHandler.mockImplementation(handler);
          return { remove };
        },
      );
      const listener = vi.fn();

      const unsubscribe = loopbackAudio.onLevel(listener);
      expect(nativeMock.addListener).toHaveBeenCalledWith('onLevel', expect.any(Function));

      nativeHandler({ levelDb: -20 });
      expect(listener).toHaveBeenCalledWith(-20);

      unsubscribe();
      expect(remove).toHaveBeenCalledTimes(1);
    });
  });
});
