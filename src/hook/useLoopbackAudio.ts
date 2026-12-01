import { useCallback, useEffect, useState } from 'react';

import { foregroundService } from '../services/foregroundService';
import { loopbackAudio } from '../services/loopbackAudio';
import { type PermissionsStatus } from '../services/permissions';
import { useLoopbackStore } from '../store/store';
import { LOOPBACK_STATE, PERMISSION_STATE } from '../type/enum';
import { appLog } from '../util/logger';
import { useAudioControls } from './useAudioControls';

const useLoopbackStatus = () => {
  // Global state
  const state = useLoopbackStore(s => s.state);
  const reason = useLoopbackStore(s => s.reason);
  const setStatus = useLoopbackStore(s => s.setStatus);

  // Effect
  useEffect(() => {
    const subscription = loopbackAudio.onStateChanged(status => {
      setStatus(status);
      if (status.state === LOOPBACK_STATE.STOPPED) {
        foregroundService.stop().catch(e => appLog.error('Foreground service stop failed', e));
      }
    });
    return () => subscription.remove();
  }, [setStatus]);

  return { state, reason, setStatus };
};

const isMicPermitted = async (ensurePermitted: () => Promise<PermissionsStatus>) => {
  const permitted = await ensurePermitted().catch(e => {
    appLog.error('Permission request failed', e);
    return null;
  });
  return permitted?.mic === PERMISSION_STATE.GRANTED;
};

export const useLoopbackAudio = (ensurePermitted: () => Promise<PermissionsStatus>) => {
  // Hook
  const { state, reason, setStatus } = useLoopbackStatus();
  const controls = useAudioControls(state === LOOPBACK_STATE.RUNNING);

  // State
  const [busy, setBusy] = useState(false);

  // Callback
  const start = useCallback(async () => {
    if (busy) return false;
    appLog.info('Loopback start requested');
    setBusy(true);
    const started = (await isMicPermitted(ensurePermitted))
      ? await loopbackAudio.start().catch(e => {
          appLog.error('Loopback start failed', e);
          return false;
        })
      : false;
    if (started) {
      await foregroundService
        .start()
        .catch(e => appLog.error('Foreground service start failed', e));
      appLog.info('Loopback started');
      setStatus({ state: LOOPBACK_STATE.RUNNING, reason: null });
    } else appLog.warn('Loopback start refused');
    setBusy(false);
    return started;
  }, [busy, ensurePermitted, setStatus]);

  const stop = useCallback(async () => {
    if (busy) return false;
    appLog.info('Loopback stop requested');
    setBusy(true);
    const stopped = await loopbackAudio.stop().catch(e => {
      appLog.error('Loopback stop failed', e);
      return false;
    });
    if (stopped) {
      await foregroundService.stop().catch(e => appLog.error('Foreground service stop failed', e));
      appLog.info('Loopback stopped');
      setStatus({ state: LOOPBACK_STATE.IDLE, reason: null });
    } else appLog.warn('Loopback stop refused');
    setBusy(false);
    return stopped;
  }, [busy, setStatus]);

  const toggle = useCallback(
    () => (state === LOOPBACK_STATE.RUNNING ? stop() : start()),
    [state, start, stop],
  );

  return {
    state,
    reason,
    running: state === LOOPBACK_STATE.RUNNING,
    stopped: state === LOOPBACK_STATE.STOPPED,
    busy,
    start,
    stop,
    toggle,
    ...controls,
  };
};
