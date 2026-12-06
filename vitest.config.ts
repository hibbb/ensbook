import { defineConfig } from "vitest/config";

export default defineConfig({
  envDir: false,
  test: {
    include: ["tests/**/!(local*).test.ts"],
    unstubGlobals: true,
    clearMocks: true,
  },
});
