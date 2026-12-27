import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
// The public address, used in the link preview. Change it here if the site moves.
const SITE = "https://charming-caterpillar-479.convex.site";
// The one place for the support address, shown on the privacy and terms pages.
const SUPPORT = "support address coming soon";
export default defineConfig({
  plugins: [react(), { name: "site-address", transformIndexHtml: (html) => html.replaceAll("%SITE%", SITE).replaceAll("%SUPPORT%", SUPPORT).replace(/\s*<!-- LAWYER:[\s\S]*?-->/g, "") }],
  build: { rollupOptions: { input: ["index.html", "privacy.html", "terms.html"] } },
  envPrefix: ["VITE_", "CONVEX_URL"], // the public address only
  test: { include: ["tests/unit/**/*.test.ts"] },
});
