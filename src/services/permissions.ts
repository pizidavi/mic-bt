import { Platform } from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  check,
  checkNotifications,
  openSettings,
  request,
  requestNotifications,
  type Permission,
  type PermissionStatus,
} from 'react-native-permissions';

import { PERMISSION_STATE } from '../type/enum';

export type PermissionsStatus = {
  mic: PERMISSION_STATE;
  notifications: PERMISSION_STATE;
};

const MIC_PERMISSION = PERMISSIONS.ANDROID.RECORD_AUDIO;

const toState = (status: PermissionStatus): PERMISSION_STATE => {
  if (status === RESULTS.GRANTED) return PERMISSION_STATE.GRANTED;
  if (status === RESULTS.BLOCKED) return PERMISSION_STATE.BLOCKED;
  return PERMISSION_STATE.DENIED;
};

// Shortcut: mic treated as granted off-Android, no native loopback there
const micStatus = async (requester: (permission: Permission) => Promise<PermissionStatus>) =>
  Platform.OS === 'android' ? toState(await requester(MIC_PERMISSION)) : PERMISSION_STATE.GRANTED;

export const permissions = {
  async checkAll(): Promise<PermissionsStatus> {
    return {
      mic: await micStatus(check),
      notifications: toState((await checkNotifications()).status),
    };
  },
  async requestAll(): Promise<PermissionsStatus> {
    const mic = await micStatus(request);
    const notifications = toState((await requestNotifications()).status);
    return { mic, notifications };
  },
  openSettings: () => openSettings(),
};
