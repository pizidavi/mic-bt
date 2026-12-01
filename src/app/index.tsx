import { Volume2, VolumeX } from 'lucide-react-native';
import { useMemo } from 'react';

import Button from '@/component/common/Button';
import LocaleText from '@/component/common/LocaleText';
import Slider from '@/component/common/Slider';
import VuMeter from '@/component/common/VuMeter';
import BtIndicator from '@/component/home/BtIndicator';
import MicPermissionModal from '@/component/home/MicPermissionModal';
import StopReasonBanner from '@/component/home/StopReasonBanner';
import BaseScreen from '@/component/navigation/BaseScreen';
import { useAudioOutput } from '@/hook/useAudioOutput';
import { useLoopbackAudio } from '@/hook/useLoopbackAudio';
import { usePermissions } from '@/hook/usePermissions';
import type { Dictionary } from '@/locale';
import { LOOPBACK_STATE } from '@/type/enum';
import { GAIN_MAX_DB, GAIN_MIN_DB, GAIN_STEP_DB } from '@/util/audio';
import { testId } from '@/util/test';

const STATUS_TEXT: Record<LOOPBACK_STATE, Dictionary> = {
  [LOOPBACK_STATE.IDLE]: 'home:status-idle',
  [LOOPBACK_STATE.RUNNING]: 'home:status-running',
  [LOOPBACK_STATE.STOPPED]: 'home:status-stopped',
};

function App() {
  // Hook
  const { btActive, speakerName } = useAudioOutput();
  const { modalVisible, ensurePermitted, dismissModal, openMicSettings } = usePermissions();
  const {
    state,
    running,
    stopped,
    reason,
    busy,
    toggle,
    start,
    gain,
    setGain,
    muted,
    toggleMute,
    level,
  } = useLoopbackAudio(ensurePermitted);

  // Memo
  const statusText = STATUS_TEXT[state];
  const gainValue = useMemo(() => `${gain > 0 ? '+' : ''}${Math.round(gain)} dB`, [gain]);

  // Render
  return (
    <BaseScreen as='scroll' className='gap-base' testId={testId('home-screen')}>
      <BtIndicator btActive={btActive} speakerName={speakerName} />
      <LocaleText testId={testId('home-status')} text={statusText} />
      <Button
        testId={running ? testId('home-stop-button') : testId('home-start-button')}
        text={running ? 'home:stop' : 'home:start'}
        onPress={toggle}
        loading={busy}
      />
      {stopped && reason !== null && <StopReasonBanner reason={reason} onRestart={start} />}
      <VuMeter testId={testId('home-vu-meter')} level={level} />
      <LocaleText testId={testId('home-gain-label')} text='home:gain' />
      <Slider
        testId={testId('home-gain-slider')}
        value={gain}
        minimumValue={GAIN_MIN_DB}
        maximumValue={GAIN_MAX_DB}
        step={GAIN_STEP_DB}
        onValueChange={setGain}
        disabled={!running}
      />
      <LocaleText testId={testId('home-gain-value')} avoidTranslation text={gainValue} />
      <Button
        testId={muted ? testId('home-unmute-button') : testId('home-mute-button')}
        text={muted ? 'home:unmute' : 'home:mute'}
        icon={muted ? Volume2 : VolumeX}
        theme='outline'
        onPress={toggleMute}
        disabled={!running}
      />
      <MicPermissionModal
        visible={modalVisible}
        onOpenSettings={openMicSettings}
        onDismiss={dismissModal}
      />
    </BaseScreen>
  );
}

export default App;
