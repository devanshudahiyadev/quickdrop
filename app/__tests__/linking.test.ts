import { getStateFromPath } from '@react-navigation/native';
import { linking } from '@/navigation/linking';

const parse = (path: string) => getStateFromPath(path, linking.config);

describe('deep links', () => {
  it('uses the quickdrop:// scheme', () => {
    expect(linking.prefixes).toEqual(['quickdrop://']);
  });

  it('opens an order only inside the customer tree', () => {
    const state = parse('order/abc-123');
    expect(state?.routes[0].name).toBe('CustomerApp');
    expect(state?.routes[0].state?.routes[0]).toMatchObject({
      name: 'OrderDetail',
      params: { id: 'abc-123' },
    });
  });

  it('opens a delivery only inside the driver tree', () => {
    const state = parse('delivery/xyz-9');
    expect(state?.routes[0].name).toBe('DriverApp');
    expect(state?.routes[0].state?.routes[0]).toMatchObject({
      name: 'DeliveryDetail',
      params: { id: 'xyz-9' },
    });
  });

  it('knows no other paths', () => {
    expect(parse('shop')).toBeUndefined();
    expect(parse('account')).toBeUndefined();
    expect(parse('order')).toBeUndefined();
    expect(parse('')).toBeUndefined();
  });
});
