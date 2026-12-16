// Route param lists for each navigator
import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  SignIn: undefined;
  // phone is only passed to verifyOtp; the screen shows masked
  VerifyPhone: { phone: string; masked: string };
};

export type CustomerTabParamList = {
  Shop: undefined;
  Orders: undefined;
  Account: undefined;
};
export type CustomerStackParamList = {
  Tabs: NavigatorScreenParams<CustomerTabParamList> | undefined;
  OrderDetail: { id: string };
  TrackOrder: { id: string };
  Checkout: undefined;
};

export type DriverTabParamList = {
  // delivered: order number of the delivery just finished, shown as a success banner
  Deliveries: { delivered?: string } | undefined;
  Account: undefined;
};
export type DriverStackParamList = {
  Tabs: NavigatorScreenParams<DriverTabParamList> | undefined;
  DeliveryDetail: { id: string };
};

// The root renders exactly one of these, so a role's screens do not exist for the other role
export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  CustomerApp: NavigatorScreenParams<CustomerStackParamList> | undefined;
  DriverApp: NavigatorScreenParams<DriverStackParamList> | undefined;
  SessionError: undefined;
};
