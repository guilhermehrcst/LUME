import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { e2Samples } from './plugins/e2-samples.ts';
export default defineConfig({
  plugins: [e2Samples()],
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  build: {
    sourcemap: false,
    rollupOptions: {
      input: {
        home: fileURLToPath(new URL('./index.html', import.meta.url)),
        console: fileURLToPath(new URL('./console/index.html', import.meta.url)),
      },
    },
  },
});
