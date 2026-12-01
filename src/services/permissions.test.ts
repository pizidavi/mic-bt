import { beforeEach, describe, expect, it, vi } from 'vitest';

const permissionsApiMock = vi.hoisted(() => ({
  check: vi.fn<(permission: string) => Promise<string>>(),
  checkNotifications: vi.fn<() => Promise<{ status: string; settings: unknown }>>(),
  request: vi.fn<(permission: string) => Promise<string>>(),
  requestNotifications: vi.fn<() => Promise<{ status: string; settings: unknown }>>(),
  openSettings: vi.fn<() => Promise<void>>(),
}));
const platformMock = vi.hoisted(() => ({ Platform: { OS: 'android' } }));

vi.mock('react-native-permissions', () => ({
  PERMISSIONS: { ANDROID: { RECORD_AUDIO: 'android.permission.RECORD_AUDIO' } },
  RESULTS: { GRANTED: 'granted', DENIED: 'denied', BLOCKED: 'blocked' },
  check: permissionsApiMock.check,
  checkNotifications: permissionsApiMock.checkNotifications,
  request: permissionsApiMock.request,
  requestNotifications: permissionsApiMock.requestNotifications,
  openSettings: permissionsApiMock.openSettings,
}));
vi.mock('react-native', () => platformMock);

import { PERMISSION_STATE } from '../type/enum';
import { permissions } from './permissions';

const GRANTED_STATUS = { status: 'granted', settings: {} };

describe('permissions', () => {
  beforeEach(() => {
    Object.values(permissionsApiMock).forEach(mock => mock.mockReset());
    permissionsApiMock.check.mockResolvedValue('granted');
    permissionsApiMock.checkNotifications.mockResolvedValue(GRANTED_STATUS);
    permissionsApiMock.request.mockResolvedValue('granted');
    permissionsApiMock.requestNotifications.mockResolvedValue(GRANTED_STATUS);
    permissionsApiMock.openSettings.mockImplementation(() => Promise.resolve());
    platformMock.Platform.OS = 'android';
  });

  describe('checkAll', () => {
    it('checks the mic and the notification statuses', async () => {
      await expect(permissions.checkAll()).resolves.toEqual({
        mic: PERMISSION_STATE.GRANTED,
        notifications: PERMISSION_STATE.GRANTED,
      });
      expect(permissionsApiMock.check).toHaveBeenCalledWith('android.permission.RECORD_AUDIO');
      expect(permissionsApiMock.checkNotifications).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['denied', PERMISSION_STATE.DENIED],
      ['blocked', PERMISSION_STATE.BLOCKED],
      ['unavailable', PERMISSION_STATE.DENIED],
    ])('maps a %s mic status to %s', async (status, expected) => {
      permissionsApiMock.check.mockResolvedValue(status);

      await expect(permissions.checkAll()).resolves.toEqual(
        expect.objectContaining({ mic: expected }),
      );
    });

    it.each([
      ['denied', PERMISSION_STATE.DENIED],
      ['blocked', PERMISSION_STATE.BLOCKED],
    ])('maps a %s notification status to %s', async (status, expected) => {
      permissionsApiMock.checkNotifications.mockResolvedValue({ status, settings: {} });

      await expect(permissions.checkAll()).resolves.toEqual(
        expect.objectContaining({ notifications: expected }),
      );
    });

    it('treats the mic as granted outside android', async () => {
      platformMock.Platform.OS = 'ios';

      await expect(permissions.checkAll()).resolves.toEqual(
        expect.objectContaining({ mic: PERMISSION_STATE.GRANTED }),
      );
      expect(permissionsApiMock.check).not.toHaveBeenCalled();
    });
  });

  describe('requestAll', () => {
    it('requests the mic first and the notifications after', async () => {
      await expect(permissions.requestAll()).resolves.toEqual({
        mic: PERMISSION_STATE.GRANTED,
        notifications: PERMISSION_STATE.GRANTED,
      });
      expect(permissionsApiMock.request.mock.invocationCallOrder[0]).toBeLessThan(
        permissionsApiMock.requestNotifications.mock.invocationCallOrder[0],
      );
      expect(permissionsApiMock.check).not.toHaveBeenCalled();
    });

    it.each([
      ['denied', PERMISSION_STATE.DENIED],
      ['blocked', PERMISSION_STATE.BLOCKED],
    ])('maps a %s mic answer to %s', async (status, expected) => {
      permissionsApiMock.request.mockResolvedValue(status);

      await expect(permissions.requestAll()).resolves.toEqual(
        expect.objectContaining({ mic: expected }),
      );
    });

    it.each([
      ['denied', PERMISSION_STATE.DENIED],
      ['blocked', PERMISSION_STATE.BLOCKED],
    ])('maps a %s notification answer to %s', async (status, expected) => {
      permissionsApiMock.requestNotifications.mockResolvedValue({ status, settings: {} });

      await expect(permissions.requestAll()).resolves.toEqual(
        expect.objectContaining({ notifications: expected }),
      );
    });

    it('does not request the mic outside android', async () => {
      platformMock.Platform.OS = 'ios';

      await expect(permissions.requestAll()).resolves.toEqual(
        expect.objectContaining({ mic: PERMISSION_STATE.GRANTED }),
      );
      expect(permissionsApiMock.request).not.toHaveBeenCalled();
      expect(permissionsApiMock.requestNotifications).toHaveBeenCalledTimes(1);
    });
  });

  describe('openSettings', () => {
    it('opens the system settings', async () => {
      await permissions.openSettings();

      expect(permissionsApiMock.openSettings).toHaveBeenCalledTimes(1);
    });
  });
});
