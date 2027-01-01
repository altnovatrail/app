// The build of ios/test/scenes.html into ios/scenes/, by `just ios-scenes`: screens of app with
// synthetic data, which ios/test.sh lays beside the page of the app. No part of what ships.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: "ios/test",
  base: "./",
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: "../scenes",
    emptyOutDir: true,
    cssMinify: "esbuild",
    rolldownOptions: { input: "ios/test/scenes.html" },
  },
});
