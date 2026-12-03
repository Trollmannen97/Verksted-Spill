import { defineConfig } from 'vite';

export default defineConfig({
  // Relative stier, så bygget virker både på GitHub Pages (/Verksted-Spill/) og lokalt.
  base: './',
  server: { port: 5173 },
});
