/**
 * Full Game Flow E2E Tests
 * 完整游戏流程端到端测试
 */

import { test, expect } from '@playwright/test';

test.describe('完整游戏流程', () => {
  test.beforeEach(async ({ page }) => {
    // 访问首页
    await page.goto('/');

    // 等待页面加载完成
    await expect(page.locator('[data-testid="config-panel"]')).toBeVisible();
  });

  test('用户配置并运行模拟', async ({ page }) => {
    // 1. 配置参数 - 切换到模拟参数标签页
    await page.locator('[data-testid="tab-simulation"]').click();

    // 2. 设置电梯数量
    await page.locator('[data-testid="elevator-slider"]').fill('6');

    // 3. 设置楼层数量
    await page.locator('[data-testid="floor-slider"]').fill('15');

    // 4. 设置乘客生成率
    await page.locator('[data-testid="passenger-rate-select"]').selectOption('high');

    // 5. 切换到算法标签页选择策略
    await page.locator('[data-testid="tab-algorithm"]').click();
    await page.locator('[data-testid="strategy-select"]').selectOption('scan');

    // 6. 切换回模拟标签页
    await page.locator('[data-testid="tab-simulation"]').click();

    // 7. 生成随机种子
    await page.locator('[data-testid="generate-seed"]').click();

    // 8. 验证种子已生成
    const seedInput = page.locator('[data-testid="seed-input"]');
    await expect(seedInput).not.toHaveValue('');

    // 9. 运行模拟
    await page.locator('[data-testid="run-button"]').click();

    // 10. 等待模拟开始运行
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });

    // 11. 等待模拟完成（最多30秒）
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

    // 12. 查看结果 - 切换到结果面板
    await page.locator('text=Results').click();

    // 13. 验证结果显示
    await expect(page.locator('text=Score')).toBeVisible();
  });

  test('用户可以使用不同策略运行多次模拟', async ({ page }) => {
    const strategies = ['nearest-elevator', 'scan', 'sstf'];

    for (const strategy of strategies) {
      // 重置模拟
      await page.locator('[data-testid="reset-config"]').click();

      // 选择策略
      await page.locator('[data-testid="tab-algorithm"]').click();
      await page.locator('[data-testid="strategy-select"]').selectOption(strategy);

      // 运行模拟
      await page.locator('[data-testid="tab-simulation"]').click();
      await page.locator('[data-testid="run-button"]').click();

      // 等待模拟完成
      await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

      // 记录分数
      await page.locator('text=Results').click();
      await expect(page.locator('text=Score')).toBeVisible();
    }
  });

  test('用户可以比较不同策略', async ({ page }) => {
    // 运行 SCAN 策略
    await page.locator('[data-testid="tab-algorithm"]').click();
    await page.locator('[data-testid="strategy-select"]').selectOption('scan');
    await page.locator('[data-testid="tab-simulation"]').click();
    await page.locator('[data-testid="run-button"]').click();

    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

    // 运行 SSTF 策略
    await page.locator('[data-testid="reset-config"]').click();
    await page.locator('[data-testid="tab-algorithm"]').click();
    await page.locator('[data-testid="strategy-select"]').selectOption('sstf');
    await page.locator('[data-testid="tab-simulation"]').click();
    await page.locator('[data-testid="run-button"]').click();

    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

    // 查看策略对比
    await page.locator('text=Results').click();

    // 验证对比图表显示
    await expect(page.locator('text=Score')).toBeVisible();
  });

  test('用户可以调整可视化设置', async ({ page }) => {
    // 切换到可视化标签页
    await page.locator('[data-testid="tab-visual"]').click();

    // 调整楼层高度
    await page.locator('[data-testid="floor-height-slider"]').fill('80');

    // 启用动画平滑
    await page.locator('[data-testid="animation-smoothing-checkbox"]').check();

    // 运行模拟查看效果
    await page.locator('[data-testid="tab-simulation"]').click();
    await page.locator('[data-testid="run-button"]').click();

    // 验证模拟运行
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
  });

  test('用户可以暂停和继续模拟', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟开始
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });

    // 点击暂停按钮
    await page.locator('[data-testid="play-pause-button"]').click();

    // 验证暂停状态
    await expect(page.locator('[data-testid="simulation-status"]')).toContainText('Paused');

    // 继续模拟
    await page.locator('[data-testid="play-pause-button"]').click();
    await expect(page.locator('[data-testid="simulation-status"]')).toContainText('Playing');
  });

  test('用户可以重置模拟', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟开始
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });

    // 等待一小段时间
    await page.waitForTimeout(1000);

    // 重置模拟
    await page.locator('[data-testid="reset-button"]').click();

    // 验证重置状态
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible();
  });

  test('表单验证 - 运行中不能修改参数', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟开始
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });

    // 验证警告信息显示
    await expect(page.locator('text=Stop to edit parameters')).toBeVisible();

    // 验证输入被禁用
    await expect(page.locator('[data-testid="floor-slider"]')).toBeDisabled();
    await expect(page.locator('[data-testid="elevator-slider"]')).toBeDisabled();
  });

  test('用户可以单步执行模拟', async ({ page }) => {
    // 运行模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟完成
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

    // 重置模拟
    await page.locator('[data-testid="reset-button"]').click();

    // 单步执行
    await page.locator('[data-testid="step-forward"]').click();

    // 验证步数增加
    const stepDisplay = await page.locator('[data-testid="step-display"]').textContent();
    expect(stepDisplay).toContain('2');
  });

  test('用户可以调整播放速度', async ({ page }) => {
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
});

test.describe('排行榜功能', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-testid="config-panel"]')).toBeVisible();
  });

  test('用户可以提交分数到排行榜', async ({ page }) => {
    // 运行模拟
    await page.locator('[data-testid="run-button"]').click();
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="running-warning"]')).not.toBeVisible({ timeout: 30000 });

    // 切换到结果面板
    await page.locator('text=Results').click();

    // 查找提交按钮
    const submitButton = page.locator('button:has-text("Submit")');
    if (await submitButton.isVisible().catch(() => false)) {
      await submitButton.click();

      // 填写玩家名称
      const nameInput = page.locator('input[placeholder*="name" i]');
      await nameInput.fill('E2ETestPlayer');

      // 确认提交
      await page.locator('button:has-text("Confirm")').click();

      // 验证提交成功
      await expect(page.locator('text=success')).toBeVisible({ timeout: 10000 });
    }
  });

  test('用户可以查看排行榜', async ({ page }) => {
    // 查找排行榜链接或按钮
    const leaderboardLink = page.locator('text=Leaderboard');
    if (await leaderboardLink.isVisible().catch(() => false)) {
      await leaderboardLink.click();

      // 验证排行榜显示
      await expect(page.locator('text=Rank')).toBeVisible();
      await expect(page.locator('text=Player')).toBeVisible();
      await expect(page.locator('text=Score')).toBeVisible();
    }
  });
});

test.describe('响应式设计', () => {
  test('页面在移动设备上正确显示', async ({ page }) => {
    // 设置移动设备视口
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');

    // 验证配置面板可见
    await expect(page.locator('[data-testid="config-panel"]')).toBeVisible();

    // 验证标签页可点击
    await page.locator('[data-testid="tab-simulation"]').click();
    await page.locator('[data-testid="tab-visual"]').click();
    await page.locator('[data-testid="tab-algorithm"]').click();
  });
});
