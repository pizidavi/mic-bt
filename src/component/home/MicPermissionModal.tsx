import { Modal, View } from 'react-native';

import { testId } from '../../util/test';
import MicPermissionModalCard from './MicPermissionModalCard';

type MicPermissionModalProps = {
  /** Modal visibility */
  visible: boolean;
  /** Open the system settings */
  onOpenSettings: () => void;
  /** Dismiss the modal */
  onDismiss: () => void;
};

/**
 * Modal shown when the microphone permission is missing, with a shortcut to the system settings
 * @param props
 */
function MicPermissionModal(props: MicPermissionModalProps) {
  const { visible, onOpenSettings, onDismiss } = props;

  // Render
  return (
    <Modal
      visible={visible}
      transparent
      animationType='fade'
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View
        testID={testId('home-mic-permission-modal')}
        className='bg-background/60 p-base flex-1 items-center justify-center'
      >
        <MicPermissionModalCard onOpenSettings={onOpenSettings} onDismiss={onDismiss} />
      </View>
    </Modal>
  );
}

export default MicPermissionModal;
