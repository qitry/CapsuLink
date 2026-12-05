import { defineConfig } from 'vite-plus'

export default defineConfig({
  pack: {
    entry: ['src/index.ts'],
    format: ['esm'],
    platform: 'node',
    dts: false,
    sourcemap: true,
    deps: {
      neverBundle: ['@libsql/client', 'libsql'],
      alwaysBundle: ['@capsulink/shared'],
    },
  },
})
