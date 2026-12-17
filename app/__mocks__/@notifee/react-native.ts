// Notifee needs its native module; tests use this stand-in unless a test mocks it itself
const notifee = {
  createChannel: jest.fn().mockResolvedValue('deliveries'),
  displayNotification: jest.fn().mockResolvedValue('id'),
  onForegroundEvent: jest.fn(() => jest.fn()),
  onBackgroundEvent: jest.fn(),
  getInitialNotification: jest.fn().mockResolvedValue(null),
};

export default notifee;
export const AndroidImportance = { DEFAULT: 3, HIGH: 4 };
export const EventType = { UNKNOWN: -1, DISMISSED: 0, PRESS: 1 };
