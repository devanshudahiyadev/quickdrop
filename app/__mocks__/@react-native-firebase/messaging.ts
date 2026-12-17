// Firebase messaging needs its native module; tests use this stand-in unless a test mocks it itself
export const AuthorizationStatus = { NOT_DETERMINED: -1, DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 };
export const getMessaging = jest.fn(() => ({}));
export const getToken = jest.fn().mockResolvedValue('test-token');
export const deleteToken = jest.fn().mockResolvedValue(undefined);
export const onMessage = jest.fn(() => jest.fn());
export const onNotificationOpenedApp = jest.fn(() => jest.fn());
export const onTokenRefresh = jest.fn(() => jest.fn());
export const getInitialNotification = jest.fn().mockResolvedValue(null);
export const setBackgroundMessageHandler = jest.fn();
export const requestPermission = jest.fn().mockResolvedValue(1);
export const hasPermission = jest.fn().mockResolvedValue(1);
