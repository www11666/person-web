import type { Config } from "jest";

/** 仅覆盖 lib 层纯函数单测（node 环境），不涉及组件渲染 */
const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/*.test.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
};

export default config;
