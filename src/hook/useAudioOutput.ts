import { useEffect, useState } from 'react';

import { type AudioOutputInfo, loopbackAudio } from '../services/loopbackAudio';
import { appLog } from '../util/logger';

const INITIAL_OUTPUT: AudioOutputInfo = { btActive: false, speakerName: null };

export const useAudioOutput = () => {
  // State
  const [output, setOutput] = useState<AudioOutputInfo>(INITIAL_OUTPUT);

  // Effect
  useEffect(() => {
    loopbackAudio
      .getAudioOutputInfo()
      .then(info => setOutput(info))
      .catch(e => appLog.error('Audio output info failed', e));
    return loopbackAudio.onAudioOutputChanged(info => setOutput(info));
  }, []);

  return output;
};
