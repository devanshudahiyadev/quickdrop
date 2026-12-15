// Deep links: quickdrop://order/:id (customers) and quickdrop://delivery/:id (drivers).
// Each path is mapped inside its own role's tree only. The root renders one tree per role,
// so the other role's link has no screen to open and is ignored.
import type { LinkingOptions } from '@react-navigation/native';
import type { RootStackParamList } from '@/navigation/types';

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['quickdrop://'],
  config: {
    screens: {
      CustomerApp: { screens: { OrderDetail: 'order/:id' } },
      DriverApp: { screens: { DeliveryDetail: 'delivery/:id' } },
    },
  },
};
