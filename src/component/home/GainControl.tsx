import { useMemo } from 'react';
import { View } from 'react-native';

import { GAIN_MAX_DB, GAIN_MIN_DB, GAIN_STEP_DB } from '../../util/audio';
import { testId } from '../../util/test';
import LocaleText from '../common/LocaleText';
import Slider from '../common/Slider';

type GainControlProps = {
  /** Current gain in dB */
  gain: number;
  /** Whether the loopback is running */
  running: boolean;
  /** Called on every change */
  onGainChange: (value: number) => void;
};

/**
 * Gain control with the current value and the adjustment slider
 * @param props
 */
function GainControl(props: GainControlProps) {
  const { gain, running, onGainChange } = props;

  // Memo
  const gainValue = useMemo(() => `${gain > 0 ? '+' : ''}${Math.round(gain)} dB`, [gain]);

  // Render
  return (
    <View className='gap-sm'>
      <View className='flex-row items-center justify-between'>
        <LocaleText
          testId={testId('home-gain-label')}
          text='home:gain'
          className='text-muted-foreground'
        />
        <LocaleText testId={testId('home-gain-value')} avoidTranslation text={gainValue} />
      </View>
      <Slider
        testId={testId('home-gain-slider')}
        value={gain}
        minimumValue={GAIN_MIN_DB}
        maximumValue={GAIN_MAX_DB}
        step={GAIN_STEP_DB}
        onValueChange={onGainChange}
        disabled={!running}
      />
    </View>
  );
}

export default GainControl;
