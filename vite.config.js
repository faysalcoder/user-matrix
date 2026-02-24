// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // proxy /api to backend
      "/api": {
        target: "https://matrix.swish.global/",
        // target: "http://localhost:8000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
