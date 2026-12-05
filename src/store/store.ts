import { create } from 'zustand';

import type { LoopbackStatus } from '../services/loopbackAudio';
import { LOOPBACK_STATE } from '../type/enum';

export type LoopbackStore = {
  state: LOOPBACK_STATE;
  reason: LoopbackStatus['reason'];
  setStatus: (status: LoopbackStatus) => void;
};

export const useLoopbackStore = create<LoopbackStore>(set => ({
  state: LOOPBACK_STATE.IDLE,
  reason: null,
  setStatus: status => set(status),
}));
