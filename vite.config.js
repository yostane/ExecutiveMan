import { defineConfig } from "vite";
import executiveman from "./build/executiveman-plugin.mjs";
import basicSsl from "@vitejs/plugin-basic-ssl";

export default defineConfig({
  // Relative base so dist/ works from any sub-path (e.g. GitHub Pages).
  base: "./",
  plugins: [executiveman(), basicSsl()],
  // The game has no ES module imports; skip dependency discovery.
  optimizeDeps: {
    noDiscovery: true,
    include: [],
  },
  build: {
    outDir: "dist",
    // Bundle the 8-bit font instead of inlining it as base64.
    assetsInlineLimit: 0,
  },
});
