import { Platform } from 'react-native';
import { PERMISSIONS, RESULTS, check } from 'react-native-permissions';

import LoopbackAudioModule, {
  type AudioOutputInfo,
} from '../../modules/loopback-audio/src/LoopbackAudioModule';
import { LOOPBACK_STATE, LOOPBACK_STOP_REASON } from '../type/enum';
import { clampGainDb } from '../util/audio';

export type { AudioOutputInfo };

export type LoopbackStatus = {
  state: LOOPBACK_STATE;
  reason: LOOPBACK_STOP_REASON | null;
};

const STOPPED_PREFIX = `${LOOPBACK_STATE.STOPPED}:`;
const REASONS: string[] = Object.values(LOOPBACK_STOP_REASON);

const parseStopReason = (raw: string): LOOPBACK_STOP_REASON =>
  REASONS.includes(raw) ? (raw as LOOPBACK_STOP_REASON) : LOOPBACK_STOP_REASON.ERROR;

const parseState = (raw: string): LoopbackStatus => {
  if (raw.startsWith(STOPPED_PREFIX)) {
    return {
      state: LOOPBACK_STATE.STOPPED,
      reason: parseStopReason(raw.slice(STOPPED_PREFIX.length)),
    };
  }
  if (raw === LOOPBACK_STATE.RUNNING) return { state: LOOPBACK_STATE.RUNNING, reason: null };
  return { state: LOOPBACK_STATE.IDLE, reason: null };
};

const checkMicPermission = async () => {
  if (Platform.OS !== 'android') return false;
  return (await check(PERMISSIONS.ANDROID.RECORD_AUDIO)) === RESULTS.GRANTED;
};

export const loopbackAudio = {
  async start() {
    if (!(await checkMicPermission())) return false;
    return LoopbackAudioModule.start();
  },
  stop() {
    return LoopbackAudioModule.stop();
  },
  setGain(db: number) {
    return LoopbackAudioModule.setGain(clampGainDb(db));
  },
  setMuted(muted: boolean) {
    return LoopbackAudioModule.setMuted(muted);
  },
  getAudioOutputInfo() {
    return LoopbackAudioModule.getAudioOutputInfo();
  },
  onLevel(listener: (levelDb: number) => void) {
    const subscription = LoopbackAudioModule.addListener('onLevel', event =>
      listener(event.levelDb),
    );
    return () => subscription.remove();
  },
  onStateChanged(listener: (status: LoopbackStatus) => void) {
    return LoopbackAudioModule.addListener('onStateChanged', event =>
      listener(parseState(event.state)),
    );
  },
  onAudioOutputChanged(listener: (info: AudioOutputInfo) => void) {
    const subscription = LoopbackAudioModule.addListener('onAudioOutputChanged', event =>
      listener(event),
    );
    return () => subscription.remove();
  },
};
