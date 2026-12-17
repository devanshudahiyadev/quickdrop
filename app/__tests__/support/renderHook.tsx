// Minimal hook test helper built on react-test-renderer (no extra test library)
import { act, create } from 'react-test-renderer';
import type { ReactElement, ReactNode } from 'react';

export async function renderHook<T>(
  hook: () => T,
  wrapper?: (props: { children: ReactNode }) => ReactElement,
) {
  const result: { current: T } = { current: undefined as T };
  function Probe() {
    result.current = hook();
    return null;
  }
  const tree = () => (wrapper ? wrapper({ children: <Probe /> }) : <Probe />);
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(tree());
  });
  return {
    result,
    unmount: () => act(async () => renderer.unmount()),
    // Renders again, e.g. after a mocked input changed
    update: () => act(async () => renderer.update(tree())),
  };
}
