import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const staticPreview = process.env.VITE_STATIC_DEMO === "true";

export default defineConfig({
  base: staticPreview ? "./" : "/",
  publicDir: staticPreview ? "public" : false,
  plugins: [react()],
  server: { proxy: { "/api": "http://127.0.0.1:8080" } },
  build: { outDir: "dist", emptyOutDir: true },
});
