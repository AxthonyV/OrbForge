import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  build: {
    target: "chrome110",
    minify: "esbuild",
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // Recharts is the only heavy dependency; keep it out of the entry chunk.
        manualChunks: (id) => (id.includes("recharts") || id.includes("d3-") ? "charts" : undefined),
      },
    },
  },
});
