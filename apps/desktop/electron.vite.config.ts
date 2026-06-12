import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

const pkg = (name: string) => resolve(__dirname, '../../packages', name, 'src');

const sharedAlias = [
  { find: /^@workspace\/shared\/(.*)$/, replacement: `${pkg('shared')}/$1` },
  { find: /^@workspace\/shared$/, replacement: `${pkg('shared')}/index.ts` },
  { find: /^@workspace\/ui\/(.*)$/, replacement: `${pkg('ui')}/$1` },
  { find: /^@workspace\/ui$/, replacement: `${pkg('ui')}/index.ts` },
  { find: /^@workspace\/git-core\/(.*)$/, replacement: `${pkg('git-core')}/$1` },
  { find: /^@workspace\/git-core$/, replacement: `${pkg('git-core')}/index.ts` },
  { find: /^@gm-editor\/renderer\/(.*)$/, replacement: `${pkg('renderer')}/$1` },
  { find: /^@gm-editor\/renderer$/, replacement: `${pkg('renderer')}/index.ts` },
];

export default defineConfig({
  main: {
    plugins: [],
    resolve: { alias: sharedAlias },
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/main/index.ts') },
      },
    },
  },
  preload: {
    plugins: [],
    resolve: { alias: sharedAlias },
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/preload/index.ts') },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, '../../packages/renderer'),
    plugins: [react()],
    resolve: { alias: sharedAlias },
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, '../../packages/renderer/index.html') },
      },
    },
    server: {
      port: 5173,
    },
  },
});
