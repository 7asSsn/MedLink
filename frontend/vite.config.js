import { defineConfig } from 'vite';
import tailwind from '@tailwindcss/vite';
import darkTheme from './vite-plugin-dark-theme.js';
import csp from './vite-plugin-csp.js';

// MEDLINK_AI_PORT lets an isolated test stack run its own Flask service next to another one.
const proxy = { '/api/assessment': `http://127.0.0.1:${process.env.MEDLINK_AI_PORT || 5187}` };
export default defineConfig(({ mode }) => ({
  plugins: [darkTheme(), tailwind(), csp()],
  cacheDir: `node_modules/.vite-${mode}`,
  // MEDLINK_CSP=strict tests the production CSP on the dev server; HMR is off because that policy has no ws: source.
  server: { host: '127.0.0.1', proxy, ...(process.env.MEDLINK_CSP === 'strict' ? { hmr: false } : {}) },
  preview: { host: '127.0.0.1', proxy },
}));
