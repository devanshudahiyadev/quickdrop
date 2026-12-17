import { getDriverLocation, getDriverName, getDropoff } from '@/api/tracking.api';

const mockMaybeSingle = jest.fn();
const mockEq = jest.fn((..._a: unknown[]) => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = jest.fn((..._a: unknown[]) => ({ eq: mockEq, maybeSingle: mockMaybeSingle }));
const mockFrom = jest.fn((..._a: unknown[]) => ({ select: mockSelect }));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: (...a: unknown[]) => mockRpc(...a) },
}));

beforeEach(() => jest.clearAllMocks());

describe('getDriverLocation', () => {
  it("reads one driver's last position", async () => {
    mockMaybeSingle.mockResolvedValue({ data: { lat: 43.65, lng: -79.38, recorded_at: '2026-12-16T18:00:00Z' }, error: null });
    expect(await getDriverLocation('drv-1')).toEqual({ lat: 43.65, lng: -79.38, recordedAt: '2026-12-16T18:00:00Z' });
    expect(mockFrom).toHaveBeenCalledWith('driver_locations');
    expect(mockEq).toHaveBeenCalledWith('driver_id', 'drv-1');
  });
  it('is null when none was sent or RLS hides it', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await getDriverLocation('drv-1')).toBeNull();
  });
  it('throws on a server error', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(getDriverLocation('drv-1')).rejects.toThrow('boom');
  });
});

describe('getDriverName', () => {
  it('asks the server function for the order, and returns the name', async () => {
    mockRpc.mockResolvedValue({ data: 'Sam T.', error: null });
    expect(await getDriverName('o-1')).toBe('Sam T.');
    expect(mockRpc).toHaveBeenCalledWith('order_driver_name', { p_order: 'o-1' });
  });
  it('is null without a driver, and throws on an error', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    expect(await getDriverName('o-1')).toBeNull();
    mockRpc.mockResolvedValue({ data: null, error: { message: 'not allowed' } });
    await expect(getDriverName('o-1')).rejects.toThrow('not allowed');
  });
});

describe('getDropoff', () => {
  it("reads the customer's own saved position", async () => {
    mockMaybeSingle.mockResolvedValue({ data: { lat: 43.6525, lng: -79.3832 }, error: null });
    expect(await getDropoff()).toEqual({ lat: 43.6525, lng: -79.3832 });
    expect(mockFrom).toHaveBeenCalledWith('profiles');
    expect(mockSelect).toHaveBeenCalledWith('lat, lng');
  });
  it('is null when the profile has no position, and throws on an error', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { lat: null, lng: null }, error: null });
    expect(await getDropoff()).toBeNull();
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await getDropoff()).toBeNull();
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(getDropoff()).rejects.toThrow('boom');
  });
});
