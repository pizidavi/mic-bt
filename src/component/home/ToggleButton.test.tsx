import { describe, expect, it, vi } from 'vitest';

vi.mock('react', () => ({ useMemo: (fn: () => unknown) => fn() }));
vi.mock('react-native', () => ({
  ActivityIndicator: (props: unknown) => props,
  Pressable: (props: unknown) => props,
}));
vi.mock('lucide-react-native', () => ({
  Play: (props: unknown) => props,
  Square: (props: unknown) => props,
}));
vi.mock('uniwind', () => ({ useCSSVariable: () => [null, null] }));
vi.mock('../common/Icon', () => ({ default: (props: unknown) => props }));
vi.mock('../common/LocaleText', () => ({ default: (props: unknown) => props }));

import { Play, Square } from 'lucide-react-native';
import { ActivityIndicator, Pressable } from 'react-native';

import { LOOPBACK_STATE } from '../../type/enum';
import ToggleButton from './ToggleButton';

type Element = { type: unknown; props: Record<string, unknown> };

const isElement = (node: unknown): node is Element =>
  !!node && typeof node === 'object' && 'type' in (node as object) && 'props' in (node as object);

const flatten = (node: unknown): Element[] => {
  if (Array.isArray(node)) return node.flatMap(flatten);
  if (!isElement(node)) return [];
  const rendered = typeof node.type === 'function' ? flatten(node.type(node.props)) : [];
  return [node, ...flatten(node.props.children), ...rendered];
};

const render = (props: { state: LOOPBACK_STATE; onPress: () => void; busy: boolean }) =>
  // eslint-disable-next-line new-cap
  flatten(ToggleButton(props) as Element);

const findElement = (tree: Element[], id: string) =>
  tree.find(element => element.props.testID === id);

describe('ToggleButton', () => {
  const onPress = vi.fn();
  const props = { onPress, busy: false };

  it('renders the start button when idle', () => {
    const tree = render({ ...props, state: LOOPBACK_STATE.IDLE });

    const button = findElement(tree, 'home-start-button');
    expect(button?.type).toBe(Pressable);
    expect(button?.props.onPress).toBe(onPress);
    expect(button?.props.disabled).toBe(false);
    expect(button?.props.className).toContain('bg-primary');
    expect(
      tree.some(
        element =>
          element.props.icon === Play &&
          element.props.fill === true &&
          element.props.color === 'primary-foreground',
      ),
    ).toBe(true);
    expect(tree.some(element => element.props.text === 'home:start')).toBe(true);
  });

  it('renders the stop button when running', () => {
    const tree = render({ ...props, state: LOOPBACK_STATE.RUNNING });

    const button = findElement(tree, 'home-stop-button');
    expect(button?.props.className).toContain('bg-destructive');
    expect(
      tree.some(
        element =>
          element.props.icon === Square &&
          element.props.fill === true &&
          element.props.color === 'destructive-foreground',
      ),
    ).toBe(true);
    expect(tree.some(element => element.props.text === 'home:stop')).toBe(true);
  });

  it('shows a spinner and blocks presses while busy', () => {
    const tree = render({ ...props, state: LOOPBACK_STATE.IDLE, busy: true });

    const button = findElement(tree, 'home-start-button');
    expect(button?.props.disabled).toBe(true);
    expect(button?.props.className).toContain('opacity-80');
    expect(tree.some(element => element.type === ActivityIndicator)).toBe(true);
    expect(tree.some(element => element.props.icon === Play)).toBe(false);
  });
});
