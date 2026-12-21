import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  // Dependencies live outside the project root here, so asset imports from them (the map
  // worker "?url") need the file-system check relaxed for tests.
  server: { fs: { strict: false } },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
