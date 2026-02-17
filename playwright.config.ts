/**
 * Playwright Configuration
 * E2E 测试配置
 */

import { defineConfig, devices } from '@playwright/test';

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests/e2e',

  /* 每个测试的超时时间 */
  timeout: 60 * 1000,

  /* 期望的超时时间 */
  expect: {
    timeout: 5000,
  },

  /* 完全并行运行测试 */
  fullyParallel: true,

  /* 在CI中禁止失败时重试 */
  forbidOnly: !!process.env.CI,

  /* 仅在CI中重试 */
  retries: process.env.CI ? 2 : 0,

  /* 在CI中限制并行工作者 */
  workers: process.env.CI ? 1 : undefined,

  /* 报告器配置 */
  reporter: [
    ['html', { open: 'never' }],
    ['list'],
    ['junit', { outputFile: 'test-results/e2e-junit.xml' }],
  ],

  /* 共享配置 */
  use: {
    /* 基础URL */
    baseURL: process.env.BASE_URL || 'http://localhost:5173',

    /* 收集跟踪 */
    trace: 'on-first-retry',

    /* 截图 */
    screenshot: 'only-on-failure',

    /* 视频 */
    video: 'on-first-retry',

    /* 视口大小 */
    viewport: { width: 1280, height: 720 },

    /* 动作超时 */
    actionTimeout: 10000,

    /* 导航超时 */
    navigationTimeout: 10000,
  },

  /* 项目配置 */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    /* 移动端测试 */
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },
  ],

  /* 本地开发服务器配置 */
  webServer: [
    /* 前端开发服务器 */
    {
      command: 'npm run dev -w apps/web-client',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
    },
    /* 排行榜服务 */
    {
      command: 'npm run dev -w services/leaderboard-service',
      url: 'http://localhost:3001/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
    },
  ],
});
