// Server state: one QueryClient for the app
import { QueryClient, focusManager } from '@tanstack/react-query';
import { AppState } from 'react-native';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

// Refetch stale data when the app comes back to the foreground
focusManager.setEventListener(handleFocus => {
  const subscription = AppState.addEventListener('change', state =>
    handleFocus(state === 'active'),
  );
  return () => subscription.remove();
});
