import { defineConfig } from 'vitest/config';

// Unit tests cover the pure collection logic only (no React Native runtime needed).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
