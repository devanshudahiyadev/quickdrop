// Backend client: one instance for the app, session kept in AsyncStorage
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import Config from 'react-native-config';
import { isLocationTracking } from '@/lib/trackingState';

function requireConfig(name: 'SUPABASE_URL' | 'SUPABASE_ANON_KEY'): string {
  const value = Config[name];
  if (!value) {
    throw new Error(`Missing ${name}: copy app/.env.example to app/.env and rebuild the app`);
  }
  return value;
}

export const supabase = createClient(
  requireConfig('SUPABASE_URL'),
  requireConfig('SUPABASE_ANON_KEY'),
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Token refresh runs only while the app is in the foreground, unless a driver is tracking location
export function handleAppStateChange(state: string | null | undefined): void {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else if (!isLocationTracking()) {
    supabase.auth.stopAutoRefresh();
  }
}

AppState.addEventListener('change', handleAppStateChange);
handleAppStateChange(AppState.currentState);
