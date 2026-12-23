import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface Pkg {
  name: string;
  version: string;
  releaseChannel?: string;
}

const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8')) as Pkg;
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_NAME__: JSON.stringify(pkg.name),
    __APP_RELEASE_CHANNEL__: JSON.stringify(
      process.env.CINEXA_RELEASE_CHANNEL || pkg.releaseChannel || 'stable',
    ),
    __APP_BUILD_TIMESTAMP__: JSON.stringify(new Date().toISOString()),
    __APP_BUILD_MODE__: JSON.stringify(process.env.NODE_ENV || 'development'),
  },
  server: {
    port: 1422,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1423 } : undefined,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
});
