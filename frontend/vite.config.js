import { defineConfig } from 'vite';
import tailwind from '@tailwindcss/vite';
import darkTheme from './vite-plugin-dark-theme.js';

const proxy = { '/api/assessment': 'http://127.0.0.1:5187' };
export default defineConfig(({ mode }) => ({
  plugins: [darkTheme(), tailwind()],
  cacheDir: `node_modules/.vite-${mode}`,
  server: { host: '127.0.0.1', proxy },
  preview: { host: '127.0.0.1', proxy },
}));
