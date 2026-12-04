/**
 * Config for the HTTP-level suite in backend/test (issue #47).
 *
 * test-stellar.js keeps running as-is from `npm test`; this config only scopes
 * jest to the *.test.js files so the two runners never pick each other up.
 */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.test.js'],
  testTimeout: 20000,
  clearMocks: true,
};
