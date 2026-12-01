import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Modal: (props: unknown) => props,
  View: (props: unknown) => props,
}));
vi.mock('lucide-react-native', () => ({ MicOff: (props: unknown) => props }));
vi.mock('../common/Button', () => ({ default: (props: unknown) => props }));
vi.mock('../common/Icon', () => ({ default: (props: unknown) => props }));
vi.mock('../common/LocaleText', () => ({ default: (props: unknown) => props }));

import { MicOff } from 'lucide-react-native';
import { Modal, View } from 'react-native';

import MicPermissionModal from './MicPermissionModal';

type Element = { type: unknown; props: Record<string, unknown> };

const isElement = (node: unknown): node is Element =>
  !!node && typeof node === 'object' && 'type' in (node as object) && 'props' in (node as object);

const flatten = (node: unknown): Element[] => {
  if (Array.isArray(node)) return node.flatMap(flatten);
  if (!isElement(node)) return [];
  const rendered = typeof node.type === 'function' ? flatten(node.type(node.props)) : [];
  return [node, ...flatten(node.props.children), ...rendered];
};

const render = (props: { visible: boolean; onOpenSettings: () => void; onDismiss: () => void }) =>
  // eslint-disable-next-line new-cap
  flatten(MicPermissionModal(props) as Element);

const findElement = (tree: Element[], id: string) =>
  tree.find(
    element => element.props.testID === id || (element.props.testId as string | undefined) === id,
  );

describe('MicPermissionModal', () => {
  const onOpenSettings = vi.fn();
  const onDismiss = vi.fn();
  const props = { visible: true, onOpenSettings, onDismiss };

  it('renders the modal with the mic-off icon and the title', () => {
    const tree = render(props);

    const [modal] = tree;
    expect(modal.type).toBe(Modal);
    expect(modal.props.visible).toBe(true);
    expect(findElement(tree, 'home-mic-permission-modal')?.type).toBe(View);
    expect(tree.some(element => element.props.icon === MicOff)).toBe(true);
    expect(findElement(tree, 'home-mic-permission-title')?.props.text).toBe(
      'home:mic-permission-title',
    );
  });

  it('hides the modal content when not visible', () => {
    const tree = render({ ...props, visible: false });

    const [modal] = tree;
    expect(modal.props.visible).toBe(false);
  });

  it('wires the open settings button and dismisses on request close', () => {
    const tree = render(props);

    const [modal] = tree;
    expect(modal.props.onRequestClose).toBe(onDismiss);
    expect(findElement(tree, 'home-open-settings-button')?.props.onPress).toBe(onOpenSettings);
  });

  it('wires the not now button as the outline action', () => {
    const tree = render(props);

    const notNow = findElement(tree, 'home-mic-permission-not-now-button');
    expect(notNow?.props.onPress).toBe(onDismiss);
    expect(notNow?.props.theme).toBe('outline');
  });
});
