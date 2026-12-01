import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { permissions, type PermissionsStatus } from '../services/permissions';
import { PERMISSION_STATE } from '../type/enum';
import { appLog } from '../util/logger';

const INITIAL_STATUS: PermissionsStatus = {
  mic: PERMISSION_STATE.DENIED,
  notifications: PERMISSION_STATE.DENIED,
};

export const usePermissions = () => {
  // State
  const [status, setStatus] = useState<PermissionsStatus>(INITIAL_STATUS);
  const [modalVisible, setModalVisible] = useState(false);

  // Callback
  const ensurePermitted = useCallback(async () => {
    const next = await permissions.requestAll();
    setStatus(next);
    setModalVisible(next.mic !== PERMISSION_STATE.GRANTED);
    return next;
  }, []);

  const dismissModal = useCallback(() => setModalVisible(false), []);

  const openMicSettings = useCallback(() => {
    setModalVisible(false);
    permissions.openSettings().catch(e => appLog.error('Open settings failed', e));
  }, []);

  // Effect
  useEffect(() => {
    permissions
      .requestAll()
      .then(setStatus)
      .catch(e => appLog.error('Permission request failed', e));
    const subscription = AppState.addEventListener('change', appState => {
      if (appState !== 'active') return;
      permissions
        .checkAll()
        .then(setStatus)
        .catch(e => appLog.error('Permission check failed', e));
    });
    return () => subscription.remove();
  }, []);

  return { status, modalVisible, ensurePermitted, dismissModal, openMicSettings };
};
