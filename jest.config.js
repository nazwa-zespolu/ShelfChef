const { createDefaultPreset } = require("ts-jest");

const tsJestTransformCfg = createDefaultPreset().transform;

/** @type {import("jest").Config} **/
module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.ts", "<rootDir>/tests/**/*.test.tsx"],
  // Test doubles for the native photo storage and SQLite modules.
  moduleNameMapper: {
    "^expo-file-system(?:/legacy)?$": "<rootDir>/tests/helpers/expoFileSystem.ts",
    "^expo-sqlite$": "<rootDir>/tests/helpers/expo-sqlite.ts",
  },
  transform: {
    ...tsJestTransformCfg,
  },
};
