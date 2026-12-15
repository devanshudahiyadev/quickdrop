module.exports = {
  preset: '@react-native/jest-preset',
  // Helpers in __tests__/support are not test suites
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)'],
};
