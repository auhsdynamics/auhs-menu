import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const p = (f) => fileURLToPath(new URL(f, import.meta.url));

// VITE_BACKEND=firebase  -> real Firebase (needs keys in .env)
// anything else (default) -> local demo mode, data saved in the browser, no Firebase needed
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const useFirebase = env.VITE_BACKEND === 'firebase';

  return {
    plugins: [react()],
    resolve: {
      alias: useFirebase
        ? {}
        : {
            'firebase/app': p('./src/mock/app.js'),
            'firebase/auth': p('./src/mock/auth.js'),
            'firebase/firestore': p('./src/mock/firestore.js'),
          },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            ...(useFirebase ? { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'] } : {}),
            vendor: ['react', 'react-dom', 'react-router-dom', 'framer-motion'],
          },
        },
      },
    },
  };
});
