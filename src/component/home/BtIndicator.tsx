import { Bluetooth } from 'lucide-react-native';
import { View } from 'react-native';

import { testId } from '../../util/test';
import Icon from '../common/Icon';
import LocaleText from '../common/LocaleText';

type BtIndicatorProps = {
  /** Whether a Bluetooth A2DP device is the active media output */
  btActive: boolean;
  /** Name of the Bluetooth speaker, when active */
  speakerName: string | null;
};

/**
 * Indicator for the active Bluetooth media output
 * @param props
 */
function BtIndicator(props: BtIndicatorProps) {
  const { btActive, speakerName } = props;

  // Render
  return (
    <View
      testID={testId('home-bt-indicator')}
      className='bg-surface gap-sm px-base py-sm flex-row items-center self-start rounded-full'
    >
      <Icon icon={Bluetooth} color={btActive ? 'primary' : 'muted-foreground'} />
      <LocaleText
        testId={testId('home-bt-status')}
        avoidTranslation={btActive}
        text={btActive ? (speakerName ?? '') : 'home:bt-inactive'}
      />
    </View>
  );
}

export default BtIndicator;
