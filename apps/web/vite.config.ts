import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const ENV_DIR = '../..';

export default defineConfig(({ mode }) => {
  const apiPort = loadEnv(mode, ENV_DIR, '').API_PORT || '3000';
  return {
    envDir: ENV_DIR,
    plugins: [react()],
    server: {
      proxy: {
        '/api': `http://localhost:${apiPort}`,
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/tests/setup.ts',
    },
  };
});
