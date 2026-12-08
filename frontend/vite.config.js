import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// On GitHub Pages the site lives at https://<user>.github.io/bible-app/,
// so the production build needs that folder as its base path.
// Override with BASE_PATH if you rename the repo (e.g. BASE_PATH=/abide/).
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? process.env.BASE_PATH || "/bible-app/" : "/",
  server: { port: 5173 },
}));
