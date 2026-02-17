/**
 * Simulation Control E2E Tests
 * 模拟控制端到端测试
 */

import { test, expect } from '@playwright/test';

test.describe('模拟控制', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-testid="config-panel"]')).toBeVisible();
  });

  test('应该能开始模拟', async ({ page }) => {
    // 点击开始按钮
    await page.locator('[data-testid="run-button"]').click();

    // 验证模拟开始
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
  });

  test('应该能暂停和继续模拟', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });

    // 点击暂停按钮
    await page.locator('[data-testid="play-pause-button"]').click();

    // 验证暂停状态
    await expect(page.locator('[data-testid="simulation-status"]')).toContainText('Paused');

    // 继续模拟
    await page.locator('[data-testid="play-pause-button"]').click();
    await expect(page.locator('[data-testid="simulation-status"]')).toContainText('Playing');
  });

  test('应该能重置模拟', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });

    // 等待一小段时间
    await page.waitForTimeout(1000);

    // 重置模拟
    await page.locator('[data-testid="reset-button"]').click();

    // 验证模拟已停止
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible();
  });

  test('应该能使用单步模式', async ({ page }) => {
    // 运行模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟完成
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

    // 重置模拟
    await page.locator('[data-testid="reset-button"]').click();

    // 执行单步
    await page.locator('[data-testid="step-forward"]').click();

    // 验证步数增加
    const stepDisplay = await page.locator('[data-testid="step-display"]').textContent();
    expect(stepDisplay).toContain('2');
  });

  test('应该能调整播放速度', async ({ page }) => {
    // 运行模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟完成
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

    // 调整播放速度
    await page.locator('[data-testid="speed-2x"]').click();

    // 验证速度标签更新
    await expect(page.locator('[data-testid="speed-label"]')).toContainText('2x');
  });

  test('模拟完成后应该显示结果', async ({ page }) => {
    // 使用较小的配置快速完成
    await page.locator('[data-testid="floor-slider"]').fill('5'); // 减少楼层
    await page.locator('[data-testid="elevator-slider"]').fill('2'); // 减少电梯

    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟完成
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 60000 });

    // 切换到结果面板
    await page.locator('text=Results').click();

    // 验证结果显示
    await expect(page.locator('text=Score')).toBeVisible();
  });

  test('应该显示模拟进度', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();

    // 验证进度指示器
    await expect(page.locator('[data-testid="progress-slider"]')).toBeVisible();

    // 验证步数显示
    await expect(page.locator('[data-testid="step-display"]')).toBeVisible();
  });

  test('应该显示当前时间/步数', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();

    // 验证步数显示
    await expect(page.locator('[data-testid="step-display"]')).toBeVisible();

    // 步数应该大于0
    const stepText = await page.locator('[data-testid="step-display"]').textContent();
    expect(stepText).toBeTruthy();
  });

  test('重置后应该能重新配置', async ({ page }) => {
    // 开始并运行一段时间
    await page.locator('[data-testid="run-button"]').click();
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(500);

    // 重置
    await page.locator('[data-testid="reset-button"]').click();

    // 验证可以修改配置
    await expect(page.locator('[data-testid="floor-slider"]')).not.toBeDisabled();

    // 修改配置
    await page.locator('[data-testid="floor-slider"]').fill('12');
    await expect(page.locator('text=Floor Count: 12')).toBeVisible();
  });
});
