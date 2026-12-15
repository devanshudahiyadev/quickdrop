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
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    const element = <Probe />;
    renderer = create(wrapper ? wrapper({ children: element }) : element);
  });
  return {
    result,
    unmount: () => act(async () => renderer.unmount()),
    update: () => act(async () => {}),
  };
}
