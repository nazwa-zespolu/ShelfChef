const { createDefaultPreset } = require("ts-jest");

const tsJestTransformCfg = createDefaultPreset().transform;

/** @type {import("jest").Config} **/
module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.ts", "<rootDir>/tests/**/*.test.tsx"],
  moduleNameMapper: {
    "^expo-file-system(?:/legacy)?$": "<rootDir>/tests/helpers/expoFileSystem.ts",
  },
  transform: {
    ...tsJestTransformCfg,
  },
};
