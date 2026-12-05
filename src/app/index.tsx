import { Volume2, VolumeX } from 'lucide-react-native';
import { View } from 'react-native';

import Button from '@/component/common/Button';
import LocaleText from '@/component/common/LocaleText';
import VuMeter from '@/component/common/VuMeter';
import BtIndicator from '@/component/home/BtIndicator';
import GainControl from '@/component/home/GainControl';
import MicPermissionModal from '@/component/home/MicPermissionModal';
import StopReasonBanner from '@/component/home/StopReasonBanner';
import ToggleButton from '@/component/home/ToggleButton';
import BaseScreen from '@/component/navigation/BaseScreen';
import { useAudioOutput } from '@/hook/useAudioOutput';
import { useLoopbackAudio } from '@/hook/useLoopbackAudio';
import { usePermissions } from '@/hook/usePermissions';
import type { Dictionary } from '@/locale';
import { LOOPBACK_STATE } from '@/type/enum';
import { testId } from '@/util/test';
import { clx } from '@/util/util';

const STATUS_TEXT: Record<LOOPBACK_STATE, Dictionary> = {
  [LOOPBACK_STATE.IDLE]: 'home:status-idle',
  [LOOPBACK_STATE.RUNNING]: 'home:status-running',
  [LOOPBACK_STATE.STOPPED]: 'home:status-stopped',
};

const STATUS_CLASS: Record<LOOPBACK_STATE, string> = {
  [LOOPBACK_STATE.IDLE]: 'text-muted-foreground',
  [LOOPBACK_STATE.RUNNING]: 'text-primary',
  [LOOPBACK_STATE.STOPPED]: 'text-destructive',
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

  // Render
  return (
    <BaseScreen as='scroll' className='gap-base justify-between' testId={testId('home-screen')}>
      <BtIndicator btActive={btActive} speakerName={speakerName} />
      <View className='gap-base'>
        <ToggleButton state={state} busy={busy} onPress={toggle} />
        <LocaleText
          testId={testId('home-status')}
          text={statusText}
          className={clx('self-center text-h5 font-semibold', STATUS_CLASS[state])}
        />
      </View>
      {stopped && reason !== null && <StopReasonBanner reason={reason} onRestart={start} />}
      <View className='gap-base bg-surface p-base rounded'>
        <VuMeter testId={testId('home-vu-meter')} level={level} />
        <GainControl gain={gain} running={running} onGainChange={setGain} />
        <Button
          testId={muted ? testId('home-unmute-button') : testId('home-mute-button')}
          text={muted ? 'home:unmute' : 'home:mute'}
          icon={muted ? Volume2 : VolumeX}
          theme='outline'
          onPress={toggleMute}
          disabled={!running}
        />
      </View>
      <MicPermissionModal
        visible={modalVisible}
        onOpenSettings={openMicSettings}
        onDismiss={dismissModal}
      />
    </BaseScreen>
  );
}

export default App;
