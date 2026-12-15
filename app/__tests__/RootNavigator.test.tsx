import { act, create } from 'react-test-renderer';
import { Text } from 'react-native';
import { RootNavigator } from '@/navigation/RootNavigator';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

let mockSession: { status: string; profile: { role: string } | null } = {
  status: 'loading',
  profile: null,
};
jest.mock('@/hooks/useSession', () => ({ useSession: () => mockSession }));

// The real trees are covered by their own screens; here only the choice of tree matters
jest.mock('@/navigation/AuthStack', () => {
  const { Text: T } = require('react-native');
  return { AuthStack: () => <T>AUTH TREE</T> };
});
jest.mock('@/navigation/CustomerTabs', () => {
  const { Text: T } = require('react-native');
  return { CustomerTabs: () => <T>CUSTOMER TREE</T> };
});
jest.mock('@/navigation/DriverTabs', () => {
  const { Text: T } = require('react-native');
  return { DriverTabs: () => <T>DRIVER TREE</T> };
});
jest.mock('@/navigation/SessionError/SessionErrorScreen', () => {
  const { Text: T } = require('react-native');
  return { SessionErrorScreen: () => <T>ERROR TREE</T> };
});
jest.mock('@/navigation/SplashScreen', () => {
  const { Text: T } = require('react-native');
  return { SplashScreen: () => <T>SPLASH</T> };
});

const mounted: ReturnType<typeof create>[] = [];

// Unmount every container: each one with deep linking enabled starts a timer that fires after Jest shuts down
afterEach(async () => {
  await act(async () => {
    mounted.splice(0).forEach(renderer => renderer.unmount());
  });
});

async function treeFor(status: string, role: string | null) {
  mockSession = { status, profile: role ? { role } : null };
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<RootNavigator />);
  });
  mounted.push(renderer);
  return renderer.root
    .findAllByType(Text)
    .map(node => [node.props.children].flat().join(''))
    .filter(text => /TREE|SPLASH/.test(text));
}

describe('RootNavigator', () => {
  it('shows a splash while the session is loading', async () => {
    expect(await treeFor('loading', null)).toEqual(['SPLASH']);
  });

  it.each([
    ['signedOut', null],
    ['partial', null],
  ])('shows only the auth tree when %s', async (status, role) => {
    expect(await treeFor(status, role)).toEqual(['AUTH TREE']);
  });

  it('shows only the customer tree for a customer', async () => {
    expect(await treeFor('ready', 'customer')).toEqual(['CUSTOMER TREE']);
  });

  it('shows only the driver tree for a driver', async () => {
    expect(await treeFor('ready', 'driver')).toEqual(['DRIVER TREE']);
  });

  it.each([
    ['ready', 'admin'],
    ['ready', null],
    ['error', null],
  ])('shows the error tree, never a guessed role, for %s with role %s', async (status, role) => {
    expect(await treeFor(status, role)).toEqual(['ERROR TREE']);
  });

  it('never shows a role tree to a session that is not fully signed in, whatever the profile says', async () => {
    expect(await treeFor('partial', 'driver')).toEqual(['AUTH TREE']);
    expect(await treeFor('signedOut', 'customer')).toEqual(['AUTH TREE']);
  });
});
