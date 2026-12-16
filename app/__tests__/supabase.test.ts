const mockStart = jest.fn();
const mockStop = jest.fn();
const mockCreateClient = jest.fn(() => ({
  auth: { startAutoRefresh: mockStart, stopAutoRefresh: mockStop },
}));

jest.mock('@supabase/supabase-js', () => ({ createClient: mockCreateClient }));
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));

const config: Record<string, string | undefined> = {};
jest.mock('react-native-config', () => ({ __esModule: true, default: config }));

// Loads the client and the location flag from the same isolated module registry
function load() {
  let mod!: typeof import('@/lib/supabase');
  let location!: typeof import('@/lib/trackingState');
  jest.isolateModules(() => {
    mod = require('@/lib/supabase');
    location = require('@/lib/trackingState');
  });
  return { ...mod, location };
}

describe('supabase client', () => {
  beforeEach(() => {
    mockCreateClient.mockClear();
    mockStart.mockClear();
    mockStop.mockClear();
    config.SUPABASE_URL = 'https://example.supabase.co';
    config.SUPABASE_ANON_KEY = 'anon';
  });

  it('creates the client with a persisted, auto-refreshing session', () => {
    load();
    expect(mockCreateClient).toHaveBeenCalledWith(
      'https://example.supabase.co',
      'anon',
      expect.objectContaining({
        auth: expect.objectContaining({
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        }),
      }),
    );
  });

  it('names the missing variable without printing any value', () => {
    config.SUPABASE_URL = undefined;
    expect(() => load()).toThrow('Missing SUPABASE_URL');
    config.SUPABASE_URL = 'https://example.supabase.co';
    config.SUPABASE_ANON_KEY = '';
    expect(() => load()).toThrow('Missing SUPABASE_ANON_KEY');
  });

  it('refreshes in the foreground and stops in the background', () => {
    const { handleAppStateChange } = load();
    mockStart.mockClear();
    mockStop.mockClear();
    handleAppStateChange('active');
    expect(mockStart).toHaveBeenCalledTimes(1);
    handleAppStateChange('background');
    expect(mockStop).toHaveBeenCalledTimes(1);
  });

  it('keeps refreshing in the background while location tracking is on', () => {
    const { handleAppStateChange, location } = load();
    location.setLocationTracking(true);
    mockStop.mockClear();
    handleAppStateChange('background');
    expect(mockStop).not.toHaveBeenCalled();
    location.setLocationTracking(false);
    handleAppStateChange('background');
    expect(mockStop).toHaveBeenCalledTimes(1);
  });
});
