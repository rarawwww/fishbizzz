import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' membuat build bisa dibuka dari sub-path GitHub Pages
// (https://username.github.io/nama-repo/) tanpa konfigurasi tambahan.
// Routing memakai HashRouter sehingga refresh halaman tidak menghasilkan 404.
export default defineConfig({
  base: './',
  plugins: [react()],
});
