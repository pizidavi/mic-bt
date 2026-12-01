import { beforeEach, describe, expect, it, vi } from 'vitest';

const notifeeMock = vi.hoisted(() => ({
  registerForegroundService: vi.fn(),
  onBackgroundEvent: vi.fn(),
  onForegroundEvent: vi.fn(),
  stopForegroundService: vi.fn<() => Promise<void>>(),
  requestPermission: vi.fn(),
  createChannel: vi.fn(),
  displayNotification: vi.fn(),
}));
const loopbackMock = vi.hoisted(() => ({
  start: vi.fn<() => Promise<boolean>>(),
  stop: vi.fn<() => Promise<boolean>>(),
  getAudioOutputInfo: vi.fn<() => Promise<{ btActive: boolean; speakerName: string | null }>>(),
}));
const i18nMock = vi.hoisted(() => ({
  t: vi.fn((key: string, values?: Record<string, unknown>) =>
    values?.speaker ? `${key}:${values.speaker}` : key,
  ),
}));
const platformMock = vi.hoisted(() => ({ Platform: { OS: 'android', Version: 35 } }));
const loggerMock = vi.hoisted(() => ({
  error: vi.fn(),
  warn: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
}));

vi.mock('react-native-notify-kit', () => ({
  default: notifeeMock,
  AndroidImportance: { LOW: 2 },
  EventType: { ACTION_PRESS: 2 },
  AndroidForegroundServiceType: { FOREGROUND_SERVICE_TYPE_MICROPHONE: 128 },
}));
vi.mock('react-native', () => platformMock);
vi.mock('i18next', () => ({ default: i18nMock }));
vi.mock('../util/logger', () => ({ appLog: loggerMock }));
vi.mock('./loopbackAudio', () => ({ loopbackAudio: loopbackMock }));

import { foregroundService, registerForegroundService } from './foregroundService';

const registerAndGetHandlers = () => {
  registerForegroundService();
  const runner = notifeeMock.registerForegroundService.mock.calls[0][0] as (
    n: unknown,
  ) => Promise<void>;
  const background = notifeeMock.onBackgroundEvent.mock.calls[0][0] as (
    e: unknown,
  ) => Promise<void>;
  const foreground = notifeeMock.onForegroundEvent.mock.calls[0][0] as (
    e: unknown,
  ) => Promise<void>;
  return { runner, background, foreground };
};

const notificationConfig = () => notifeeMock.displayNotification.mock.calls[0][0];

describe('foregroundService', () => {
  beforeEach(() => {
    Object.values(notifeeMock).forEach(mock => mock.mockReset());
    notifeeMock.requestPermission.mockImplementation(() => Promise.resolve());
    loopbackMock.start.mockReset().mockResolvedValue(true);
    loopbackMock.stop.mockReset().mockResolvedValue(true);
    loopbackMock.getAudioOutputInfo
      .mockReset()
      .mockResolvedValue({ btActive: true, speakerName: 'JBL Flip' });
    i18nMock.t.mockClear();
    platformMock.Platform.Version = 35;
    Object.values(loggerMock).forEach(mock => mock.mockReset());
  });

  describe('registration', () => {
    it('registers the runner and both notification event handlers', () => {
      registerAndGetHandlers();

      expect(notifeeMock.registerForegroundService).toHaveBeenCalledTimes(1);
      expect(notifeeMock.onBackgroundEvent).toHaveBeenCalledTimes(1);
      expect(notifeeMock.onForegroundEvent).toHaveBeenCalledTimes(1);
    });

    it('restarts the loopback from the service runner and never resolves', () => {
      const { runner } = registerAndGetHandlers();

      const task = runner({ id: 'mic-live' });

      expect(loopbackMock.start).toHaveBeenCalledTimes(1);
      expect(task).toBeInstanceOf(Promise);
    });

    it('shares the stop action handler between background and foreground events', async () => {
      const { background, foreground } = registerAndGetHandlers();
      const stopEvent = { type: 2, detail: { pressAction: { id: 'stop' } } };

      await background(stopEvent);
      await foreground(stopEvent);

      expect(loopbackMock.stop).toHaveBeenCalledTimes(2);
      expect(notifeeMock.stopForegroundService).toHaveBeenCalledTimes(2);
    });

    it('ignores events other than the stop action', async () => {
      const { background } = registerAndGetHandlers();

      await background({ type: 2, detail: { pressAction: { id: 'other' } } });
      await background({ type: 3, detail: { pressAction: { id: 'stop' } } });
      await background({ type: 2, detail: {} });

      expect(loopbackMock.stop).not.toHaveBeenCalled();
      expect(notifeeMock.stopForegroundService).not.toHaveBeenCalled();
    });
  });

  describe('start', () => {
    it('requests the notification permission and displays the ongoing foreground notification', async () => {
      await foregroundService.start();

      expect(notifeeMock.requestPermission).toHaveBeenCalledTimes(1);
      expect(notifeeMock.createChannel).toHaveBeenCalledWith({
        id: 'mic-live',
        name: 'notification:channel',
        importance: 2,
      });
      expect(notifeeMock.displayNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'mic-live',
          title: 'notification:mic-live',
          body: 'notification:streaming:JBL Flip',
          android: expect.objectContaining({
            channelId: 'mic-live',
            asForegroundService: true,
            ongoing: true,
            importance: 2,
            foregroundServiceTypes: [128],
            actions: [{ title: 'notification:stop', pressAction: { id: 'stop' } }],
          }),
        }),
      );
    });

    it('still displays the notification when the permission request fails', async () => {
      notifeeMock.requestPermission.mockRejectedValue(new Error('denied'));

      await expect(foregroundService.start()).resolves.toBeUndefined();
      expect(notifeeMock.displayNotification).toHaveBeenCalledTimes(1);
    });

    it('falls back to a speaker-less body without a bluetooth speaker', async () => {
      loopbackMock.getAudioOutputInfo.mockResolvedValue({ btActive: false, speakerName: null });

      await foregroundService.start();

      expect(notificationConfig().body).toBe('notification:streaming-no-speaker');
    });

    it('omits the foreground service type below API 34', async () => {
      platformMock.Platform.Version = 33;

      await foregroundService.start();

      expect(notificationConfig().android.foregroundServiceTypes).toBeUndefined();
    });
  });

  describe('stop', () => {
    it('stops the foreground service', async () => {
      await foregroundService.stop();

      expect(notifeeMock.stopForegroundService).toHaveBeenCalledTimes(1);
    });
  });
});
