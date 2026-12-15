import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

// Skip Vitest's ancestor package.json lookup for preinstalled jsdom on sandboxed Windows drives.
if (!process.env.VITEST_SKIP_INSTALL_CHECKS) {
  process.env.VITEST_SKIP_INSTALL_CHECKS = '1'
}

export default defineConfig((env) =>
  mergeConfig(
    viteConfig({ ...env, isSsrBuild: false }),
    defineConfig({
      test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./src/test/setup.ts'],
        include: ['src/**/*.{test,spec}.{ts,tsx}'],
        css: true,
      },
    }),
  ),
)
