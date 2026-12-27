import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
export default defineConfig({
  plugins: [react()],
  envPrefix: ["VITE_", "CONVEX_URL"], // the public address only
  test: { include: ["tests/unit/**/*.test.ts"] },
});
