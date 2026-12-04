import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  server: {
    host: "0.0.0.0",
    port: 8080,
  },
  // BUG-046/048: scan every source file for deps at startup, so Vite does not discover a new
  // dep mid-session and re-optimise (full page reload / "Failed to fetch dynamically imported module").
  // A second dev server (e2e:backend) gets its own cache dir so two optimisers never race.
  optimizeDeps: { entries: ["src/**/*.{ts,tsx}"] },
  cacheDir: process.env.VITE_CACHE_DIR || "node_modules/.vite",
  plugins: [
    tanstackStart({
      spa: {
        enabled: true,
      },
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});