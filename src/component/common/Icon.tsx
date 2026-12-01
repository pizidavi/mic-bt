import type { LucideIcon } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import type { TestId } from '../../util/test';

type IconColor =
  | 'primary'
  | 'primary-foreground'
  | 'foreground'
  | 'muted-foreground'
  | 'destructive'
  | 'destructive-foreground';

type IconBaseProps = {
  icon: LucideIcon;
  size?: number;
  color?: IconColor;
  fill?: boolean;
  className?: string;
  disabled?: boolean;
};

type IconProps = IconBaseProps &
  ({ onPress: () => void; testId: TestId } | { onPress?: undefined; testId?: TestId });

/**
 * Icon component
 * @param props
 */
function Icon(props: IconProps) {
  const {
    icon: IconComponent,
    size = 24,
    color = 'foreground',
    fill = false,
    className,
    onPress,
    testId,
    disabled = false,
  } = props;

  // Hook
  const [
    colorPrimary,
    colorPrimaryForeground,
    colorForeground,
    colorMutedForeground,
    colorDestructive,
    colorDestructiveForeground,
  ] = useCSSVariable([
    '--primary',
    '--primary-foreground',
    '--foreground',
    '--muted-foreground',
    '--destructive',
    '--destructive-foreground',
  ] satisfies `--${typeof color}`[]);

  // Memo
  const ContainerComponent = useMemo(() => (onPress ? Pressable : View), [onPress]);

  const iconColor = useMemo(() => {
    switch (color) {
      case 'primary':
        return colorPrimary?.toString() ?? '#fff';
      case 'primary-foreground':
        return colorPrimaryForeground?.toString() ?? '#000';
      case 'foreground':
        return colorForeground?.toString() ?? '#000';
      case 'muted-foreground':
        return colorMutedForeground?.toString() ?? '#888888';
      case 'destructive':
        return colorDestructive?.toString() ?? '#dc2626';
      case 'destructive-foreground':
        return colorDestructiveForeground?.toString() ?? '#fff';
      default:
        color satisfies never;
    }
  }, [
    color,
    colorPrimary,
    colorPrimaryForeground,
    colorForeground,
    colorMutedForeground,
    colorDestructive,
    colorDestructiveForeground,
  ]);

  // Render
  return (
    <ContainerComponent
      onPress={onPress}
      testID={testId}
      className={className}
      style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
      disabled={disabled}
    >
      <IconComponent size={size} color={iconColor} fill={fill ? iconColor : 'none'} />
    </ContainerComponent>
  );
}

export default Icon;
