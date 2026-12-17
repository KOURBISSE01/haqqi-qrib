import { defineConfig } from 'vite';

const API_ROUTES = ['/services', '/cases', '/mediators', '/shares', '/participants', '/proposals', '/actions', '/voice', '/models', '/mvp'];
const proxy = Object.fromEntries(API_ROUTES.map(route => [route, 'http://127.0.0.1:8000']));

export default defineConfig({
  appType: 'spa',
  server: {
    port: 5173,
    strictPort: true,
    proxy,
  },
  preview: {
    port: 4173,
    strictPort: true,
    proxy,
  },
});
