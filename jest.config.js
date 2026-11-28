const { createDefaultPreset } = require("ts-jest");

const tsJestTransformCfg = createDefaultPreset().transform;

/** @type {import("jest").Config} **/
module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.ts", "<rootDir>/tests/**/*.test.tsx"],
  transform: {
    ...tsJestTransformCfg,
  },
  // The native driver is replaced by a node:sqlite-backed stand-in.
  moduleNameMapper: {
    "^expo-sqlite$": "<rootDir>/tests/helpers/expo-sqlite.ts",
  },
};
