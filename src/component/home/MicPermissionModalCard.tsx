import { MicOff } from 'lucide-react-native';
import { View } from 'react-native';

import { testId } from '../../util/test';
import Button from '../common/Button';
import Icon from '../common/Icon';
import LocaleText from '../common/LocaleText';

type MicPermissionModalCardProps = {
  /** Open the system settings */
  onOpenSettings: () => void;
  /** Dismiss the modal */
  onDismiss: () => void;
};

/**
 * Card explaining the missing microphone permission, with the actions to resolve it
 * @param props
 */
function MicPermissionModalCard(props: MicPermissionModalCardProps) {
  const { onOpenSettings, onDismiss } = props;

  // Render
  return (
    <View className='bg-background gap-base p-base border-primary w-full rounded border'>
      <Icon icon={MicOff} size={48} color='primary' className='self-center' />
      <LocaleText
        testId={testId('home-mic-permission-title')}
        text='home:mic-permission-title'
        className='text-center'
      />
      <Button
        testId={testId('home-open-settings-button')}
        text='home:open-settings'
        onPress={onOpenSettings}
      />
      <Button
        testId={testId('home-mic-permission-not-now-button')}
        text='home:not-now'
        theme='outline'
        onPress={onDismiss}
      />
    </View>
  );
}

export default MicPermissionModalCard;
