import { Play, Square } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { LOOPBACK_STATE } from '../../type/enum';
import { testId } from '../../util/test';
import { clx } from '../../util/util';
import Icon from '../common/Icon';
import LocaleText from '../common/LocaleText';

type ToggleButtonProps = {
  /** Loopback state driving the button appearance */
  state: LOOPBACK_STATE;
  /** Toggle the loopback on press */
  onPress: () => void;
  /** Press in flight */
  busy: boolean;
};

/**
 * Large start/stop button, the visual anchor of the home screen
 * @param props
 */
function ToggleButton(props: ToggleButtonProps) {
  const { state, onPress, busy } = props;

  // Hook
  const [colorPrimaryForeground, colorDestructiveForeground] = useCSSVariable([
    '--primary-foreground',
    '--destructive-foreground',
  ]);

  // Memo
  const running = state === LOOPBACK_STATE.RUNNING;
  const mainClassName = useMemo(
    () =>
      clx(
        'h-32 w-32 items-center justify-center gap-sm self-center rounded-full',
        running ? 'bg-destructive' : 'bg-primary',
        busy ? 'opacity-80' : '',
      ),
    [running, busy],
  );
  const spinnerColor = useMemo(
    () =>
      running
        ? (colorDestructiveForeground?.toString() ?? '#fff')
        : (colorPrimaryForeground?.toString() ?? '#000'),
    [running, colorPrimaryForeground, colorDestructiveForeground],
  );

  // Method
  const renderContent = () => {
    if (busy) return <ActivityIndicator size='large' color={spinnerColor} />;
    if (running) return <Icon icon={Square} size={36} color='destructive-foreground' fill />;
    return <Icon icon={Play} size={44} color='primary-foreground' fill />;
  };

  // Render
  return (
    <Pressable
      testID={running ? testId('home-stop-button') : testId('home-start-button')}
      onPress={onPress}
      disabled={busy}
      accessibilityRole='button'
      className={mainClassName}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      {renderContent()}
      <LocaleText
        text={running ? 'home:stop' : 'home:start'}
        className={running ? 'text-destructive-foreground' : 'text-primary-foreground'}
      />
    </Pressable>
  );
}

export default ToggleButton;
