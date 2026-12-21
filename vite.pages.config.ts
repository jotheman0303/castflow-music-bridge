// Static build for GitHub Pages: `npm run build:pages` writes dist-pages/.
// Separate from vite.config.ts, which Lovable uses for its own (Cloudflare) hosting.
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("./pages", import.meta.url));

export default defineConfig({
  root,
  // Relative asset paths, so the site works under /<repository-name>/ on GitHub Pages.
  base: "./",
  publicDir: fileURLToPath(new URL("./public", import.meta.url)),
  envDir: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    outDir: fileURLToPath(new URL("./dist-pages", import.meta.url)),
    emptyOutDir: true,
  },
});
