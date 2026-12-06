import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/{unit,integration}/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/{app,task,task-store}.js'],
      reporter: ['text', 'json-summary'],
      reportOnFailure: true,
      reportsDirectory: resolve(process.env.TEST_REPORT_DIR ?? '.', 'coverage'),
    },
  },
});
