/**
 * Config Panel E2E Tests
 * 配置面板端到端测试
 */

import { test, expect } from '@playwright/test';

test.describe('配置面板', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-testid="config-panel"]')).toBeVisible();
  });

  test('应该显示所有配置标签页', async ({ page }) => {
    await expect(page.locator('[data-testid="tab-simulation"]')).toBeVisible();
    await expect(page.locator('[data-testid="tab-visual"]')).toBeVisible();
    await expect(page.locator('[data-testid="tab-algorithm"]')).toBeVisible();
  });

  test('应该能切换标签页', async ({ page }) => {
    // 点击 visual 标签
    await page.locator('[data-testid="tab-visual"]').click();
    await expect(page.locator('text=Floor Height')).toBeVisible();

    // 点击 algorithm 标签
    await page.locator('[data-testid="tab-algorithm"]').click();
    await expect(page.locator('text=Scheduling Algorithm')).toBeVisible();

    // 点击 simulation 标签
    await page.locator('[data-testid="tab-simulation"]').click();
    await expect(page.locator('text=Floor Count')).toBeVisible();
  });

  test('应该能调整楼层数量', async ({ page }) => {
    await page.locator('[data-testid="floor-slider"]').fill('20');

    // 验证显示更新
    await expect(page.locator('text=Floor Count: 20')).toBeVisible();
  });

  test('应该能调整电梯数量', async ({ page }) => {
    await page.locator('[data-testid="elevator-slider"]').fill('6');

    // 验证显示更新
    await expect(page.locator('text=Elevator Count: 6')).toBeVisible();
  });

  test('应该能选择乘客生成率', async ({ page }) => {
    await page.locator('[data-testid="passenger-rate-select"]').selectOption('high');

    // 验证选择
    await expect(page.locator('[data-testid="passenger-rate-select"]')).toHaveValue('high');
  });

  test('应该能生成随机种子', async ({ page }) => {
    const seedInput = page.locator('[data-testid="seed-input"]');

    // 初始为空
    const initialValue = await seedInput.inputValue();

    // 点击生成按钮
    await page.locator('[data-testid="generate-seed"]').click();

    // 验证种子已生成
    const newValue = await seedInput.inputValue();
    expect(newValue).not.toBe(initialValue);
    expect(newValue.length).toBeGreaterThan(0);
  });

  test('应该能手动输入种子', async ({ page }) => {
    const seedInput = page.locator('[data-testid="seed-input"]');

    // 输入自定义种子
    await seedInput.fill('my-custom-seed-123');

    // 验证输入
    await expect(seedInput).toHaveValue('my-custom-seed-123');
  });

  test('应该能选择算法', async ({ page }) => {
    // 切换到 algorithm 标签
    await page.locator('[data-testid="tab-algorithm"]').click();

    // 选择 SCAN 算法
    await page.locator('[data-testid="strategy-select"]').selectOption('scan');

    // 验证选择
    await expect(page.locator('[data-testid="strategy-select"]')).toHaveValue('scan');

    // 验证描述显示
    await expect(page.locator('[data-testid="algorithm-description"]')).toBeVisible();
  });

  test('应该显示算法描述', async ({ page }) => {
    await page.locator('[data-testid="tab-algorithm"]').click();

    // 验证描述区域存在
    await expect(page.locator('[data-testid="algorithm-description"]')).toBeVisible();
  });

  test('应该能重置配置', async ({ page }) => {
    // 修改一些配置
    await page.locator('[data-testid="floor-slider"]').fill('25');

    // 点击重置按钮
    await page.locator('[data-testid="reset-config"]').click();

    // 验证配置已重置（楼层数量回到默认值）
    // 注意：具体验证取决于默认值的定义
  });

  test('运行中应该禁用配置修改', async ({ page }) => {
    // 开始模拟
    await page.locator('[data-testid="run-button"]').click();

    // 等待模拟开始
    await expect(page.locator('[data-testid="running-warning"]')).toBeVisible({ timeout: 5000 });

    // 验证滑块被禁用
    await expect(page.locator('[data-testid="floor-slider"]')).toBeDisabled();
    await expect(page.locator('[data-testid="elevator-slider"]')).toBeDisabled();

    // 验证选择框被禁用
    await expect(page.locator('[data-testid="passenger-rate-select"]')).toBeDisabled();
  });

  test('应该能调整可视化参数', async ({ page }) => {
    // 切换到 visual 标签
    await page.locator('[data-testid="tab-visual"]').click();

    // 调整楼层高度
    await page.locator('[data-testid="floor-height-slider"]').fill('100');

    // 验证显示更新
    await expect(page.locator('text=Floor Height: 100')).toBeVisible();
  });

  test('应该能更改颜色设置', async ({ page }) => {
    // 切换到 visual 标签
    await page.locator('[data-testid="tab-visual"]').click();

    // 找到颜色选择器
    const colorInputs = page.locator('input[type="color"]');

    // 更改电梯颜色
    await colorInputs.first().fill('#00ff00');

    // 验证颜色已更改
    await expect(colorInputs.first()).toHaveValue('#00ff00');
  });
});
