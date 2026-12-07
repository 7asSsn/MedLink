import { defineConfig } from 'vite';
import tailwind from '@tailwindcss/vite';

const proxy = { '/api/assessment': 'http://127.0.0.1:5187' };
export default defineConfig({ plugins: [tailwind()], server: { host: '127.0.0.1', proxy }, preview: { host: '127.0.0.1', proxy } });
