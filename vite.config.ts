import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
// The public address, used in the link preview. Change it here if the site moves.
const SITE = "https://charming-caterpillar-479.convex.site";
export default defineConfig({
  plugins: [react(), { name: "site-address", transformIndexHtml: (html) => html.replaceAll("%SITE%", SITE) }],
  envPrefix: ["VITE_", "CONVEX_URL"], // the public address only
  test: { include: ["tests/unit/**/*.test.ts"] },
});
