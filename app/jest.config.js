const preset = require('@react-native/jest-preset/jest-preset.js');

module.exports = {
  preset: '@react-native/jest-preset',
  // Helpers in __tests__/support are not test suites
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)'],
  // React Navigation ships ES modules, so Jest has to transform it like react-native itself
  transformIgnorePatterns: preset.transformIgnorePatterns.map(pattern =>
    pattern.replace('((jest-)?react-native|', '((jest-)?react-native|@react-navigation|'),
  ),
};
