import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true
  },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three-core';
          }
          if (id.includes('node_modules/@react-three/drei') || id.includes('node_modules/@react-three/fiber')) {
            return 'r3f-drei';
          }
          if (id.includes('node_modules/@dimforge/rapier3d-compat') || id.includes('node_modules/@react-three/rapier')) {
            return 'rapier-physics';
          }
        }
      }
    }
  }
});
