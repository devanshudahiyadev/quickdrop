import { act } from 'react-test-renderer';
import { useAccount } from '@/features/account/Account/hooks/useAccount';
import { renderHook } from './support/renderHook';

const mockSignOut = jest.fn();
let mockState: { profile: unknown; session: unknown };

jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({ ...mockState, signOut: mockSignOut }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSignOut.mockResolvedValue(undefined);
  mockState = {
    profile: { id: 'u', role: 'driver', fullName: 'Sam T.' },
    session: { user: { email: 'driver1@quickdrop.test' } },
  };
});

describe('useAccount', () => {
  it('exposes the name, email and a readable role', async () => {
    const { result } = await renderHook(() => useAccount());
    expect(result.current).toMatchObject({
      name: 'Sam T.',
      email: 'driver1@quickdrop.test',
      roleLabel: 'Driver',
      busy: false,
    });
  });

  it('is empty rather than crashing when no profile is loaded', async () => {
    mockState = { profile: null, session: null };
    const { result } = await renderHook(() => useAccount());
    expect(result.current).toMatchObject({ name: '', email: '', roleLabel: '' });
  });

  it('signs out, shows busy meanwhile, and ignores a second tap', async () => {
    let release!: () => void;
    mockSignOut.mockImplementation(() => new Promise<void>(r => (release = r)));
    const { result } = await renderHook(() => useAccount());
    let first!: Promise<void>;
    await act(async () => {
      first = result.current.onSignOut();
      await result.current.onSignOut();
    });
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(result.current.busy).toBe(true);
    await act(async () => {
      release();
      await first;
    });
    expect(result.current.busy).toBe(false);
  });
});
