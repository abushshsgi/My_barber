/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  testMatch: ["**/__tests__/**/*.test.ts", "**/__tests__/**/*.test.tsx"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|@mybarber/.*)",
  ],
  moduleNameMapper: {
    "^@mybarber/shared/morf-tryon-job$":
      "<rootDir>/../../packages/shared/src/morf-tryon-job.ts",
    "^@mybarber/shared/semver$": "<rootDir>/../../packages/shared/src/semver.ts",
    "^@mybarber/scanner$": "<rootDir>/../../packages/scanner/src/index.ts",
  },
  testPathIgnorePatterns: ["/node_modules/", "/android/", "/ios/"],
};