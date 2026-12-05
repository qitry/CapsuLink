import { defineConfig } from 'vite-plus'

export default defineConfig({
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc', 'vue', 'vitest'],
    options: {
      // tsrs currently cannot start in this Android-kernel container.
      // Type checking runs separately via tsc/tsrs in package scripts.
      typeAware: false,
      typeCheck: false,
    },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
    overrides: [
      {
        files: ['apps/api/**'],
        env: { node: true },
        rules: {
          'no-console': 'off',
        },
      },
      {
        files: ['**/*.test.ts'],
        plugins: ['vitest'],
        rules: {
          'vitest/no-disabled-tests': 'error',
        },
      },
    ],
  },
  fmt: {
    singleQuote: true,
    semi: false,
    printWidth: 100,
  },
  run: {
    cache: {
      scripts: false,
    },
  },
})
