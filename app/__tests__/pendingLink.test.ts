import { consumePendingLink, setPendingLink, subscribePendingLink } from '@/navigation/pendingLink';

describe('pendingLink', () => {
  beforeEach(() => consumePendingLink());

  it('is empty until a link is set', () => {
    expect(consumePendingLink()).toBeNull();
  });

  it('returns the waiting link once, then nothing', () => {
    setPendingLink({ type: 'delivery', id: 'd-1' });
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-1' });
    expect(consumePendingLink()).toBeNull();
  });

  it('keeps only the latest link', () => {
    setPendingLink({ type: 'order', id: 'o-1' });
    setPendingLink({ type: 'delivery', id: 'd-2' });
    expect(consumePendingLink()).toEqual({ type: 'delivery', id: 'd-2' });
  });

  it('stores a copy so later changes to the caller object do not leak in', () => {
    const link = { type: 'order' as const, id: 'o-3' };
    setPendingLink(link);
    link.id = 'changed';
    expect(consumePendingLink()).toEqual({ type: 'order', id: 'o-3' });
  });
});

describe('subscribePendingLink', () => {
  beforeEach(() => consumePendingLink());

  it('tells listeners when a link is set, until they unsubscribe', () => {
    const listener = jest.fn();
    const unsubscribe = subscribePendingLink(listener);
    setPendingLink({ type: 'delivery', id: 'd-1' });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    setPendingLink({ type: 'delivery', id: 'd-2' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
