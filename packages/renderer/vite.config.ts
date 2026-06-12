import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { TanStackRouterVite } from '@tanstack/router-plugin/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    TanStackRouterVite({
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
      },
    },
  },
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, './src') },
      { find: /^@workspace\/shared\/(.*)$/, replacement: path.resolve(__dirname, '../shared/src/$1') },
      { find: /^@workspace\/shared$/, replacement: path.resolve(__dirname, '../shared/src/index.ts') },
      { find: /^@workspace\/ui\/(.*)$/, replacement: path.resolve(__dirname, '../ui/src/$1') },
      { find: /^@workspace\/ui$/, replacement: path.resolve(__dirname, '../ui/src/index.ts') },
      { find: /^@workspace\/git-core\/(.*)$/, replacement: path.resolve(__dirname, '../git-core/src/$1') },
      { find: /^@workspace\/git-core$/, replacement: path.resolve(__dirname, '../git-core/src/index.ts') },
    ],
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
  },
});
