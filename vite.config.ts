import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'TURNAROUND_');
  // The release workflow sets TURNAROUND_VERSION to the release tag. The launcher passes
  // the same tag to the local server, so the page can detect when a newer server is live.
  const appVersion = (env.TURNAROUND_VERSION || `v${pkg.version}`).trim();
  return {
    plugins: [react()],
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 1500,
    },
  };
});
