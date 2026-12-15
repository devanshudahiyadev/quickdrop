import { AppState } from 'react-native';

describe('query client', () => {
  it('refetches on foreground: the app state drives the focus manager', () => {
    let onChange!: (state: string) => void;
    const remove = jest.fn();
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation(((_event: string, handler: (state: string) => void) => {
        onChange = handler;
        return { remove };
      }) as never);

    // The client and the focus manager must come from the same isolated module registry
    let focusManager!: typeof import('@tanstack/react-query').focusManager;
    jest.isolateModules(() => {
      focusManager = require('@tanstack/react-query').focusManager;
      require('@/lib/queryClient');
    });
    const unsubscribe = focusManager.subscribe(() => undefined);

    onChange('background');
    expect(focusManager.isFocused()).toBe(false);
    onChange('active');
    expect(focusManager.isFocused()).toBe(true);

    unsubscribe();
    expect(remove).toHaveBeenCalled();
  });

  it('retries a failed query once and treats data as fresh for 30 seconds', () => {
    let client!: typeof import('@/lib/queryClient').queryClient;
    jest.isolateModules(() => {
      client = require('@/lib/queryClient').queryClient;
    });
    expect(client.getDefaultOptions().queries).toMatchObject({ retry: 1, staleTime: 30_000 });
  });
});
