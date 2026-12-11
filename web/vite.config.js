import { defineConfig } from "vite";

// Blender'ın ürettiği varlıklar (assets/) doğrudan sunulur: /chopper.glb, /city.glb, /track.json
export default defineConfig({
  publicDir: "../assets",
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 900 },
});
