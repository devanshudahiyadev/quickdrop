// Geolocation needs its native module; tests use this stand-in unless a test mocks it itself
const Geolocation = {
  setRNConfiguration: jest.fn(),
  requestAuthorization: jest.fn((success?: () => void) => success?.()),
  getCurrentPosition: jest.fn(),
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
  stopObserving: jest.fn(),
};

export default Geolocation;
