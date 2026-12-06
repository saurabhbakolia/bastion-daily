import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { localApi } from "./src/server/local";

export default defineConfig({
  plugins: [react(), localApi()],
  server: { port: 5173, host: "0.0.0.0" },
  build: { outDir: "dist/client", sourcemap: true }
});
