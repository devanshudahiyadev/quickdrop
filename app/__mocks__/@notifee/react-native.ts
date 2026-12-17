// Notifee needs its native module; tests use this stand-in unless a test mocks it itself
const notifee = {
  createChannel: jest.fn().mockResolvedValue('deliveries'),
  displayNotification: jest.fn().mockResolvedValue('id'),
  onForegroundEvent: jest.fn(() => jest.fn()),
  onBackgroundEvent: jest.fn(),
  getInitialNotification: jest.fn().mockResolvedValue(null),
  registerForegroundService: jest.fn(),
  stopForegroundService: jest.fn().mockResolvedValue(undefined),
};

export default notifee;
export const AndroidImportance = { LOW: 2, DEFAULT: 3, HIGH: 4 };
export const EventType = { UNKNOWN: -1, DISMISSED: 0, PRESS: 1 };
export const AndroidForegroundServiceType = { FOREGROUND_SERVICE_TYPE_LOCATION: 8 };
