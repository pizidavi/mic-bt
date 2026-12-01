import { useCallback, useEffect, useState } from 'react';

import { loopbackAudio } from '../services/loopbackAudio';
import { DEFAULT_GAIN_DB, clampGainDb, levelDbToPercent, nextLevelPercent } from '../util/audio';
import { appLog } from '../util/logger';

export const useAudioControls = (running: boolean) => {
  // State
  const [gainValue, setGainValue] = useState(DEFAULT_GAIN_DB);
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);

  // Callback
  const setGain = useCallback(
    (db: number) => {
      const clamped = clampGainDb(db);
      if (clamped === gainValue) return;
      setGainValue(clamped);
      appLog.debug(`Loopback gain: ${clamped} dB`);
      loopbackAudio.setGain(clamped).catch(e => appLog.error('Loopback setGain failed', e));
    },
    [gainValue],
  );

  const toggleMute = useCallback(() => {
    const next = !muted;
    appLog.info(`Loopback muted: ${next}`);
    setMuted(next);
    loopbackAudio.setMuted(next).catch(e => appLog.error('Loopback setMuted failed', e));
  }, [muted]);

  // Effect
  useEffect(() => {
    if (!running) return;
    return loopbackAudio.onLevel(levelDb =>
      setLevel(prev => nextLevelPercent(prev, levelDbToPercent(levelDb))),
    );
  }, [running]);

  return { gain: gainValue, muted, level: running ? level : 0, setGain, toggleMute };
};
