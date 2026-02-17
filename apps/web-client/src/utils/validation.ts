/**
 * 输入验证工具
 * 用于验证模拟配置和用户输入
 */

import type { SimulationParams } from '../types/config';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * 验证模拟配置
 * @param config 模拟配置对象
 * @returns 验证结果
 */
export function validateConfig(config: Partial<SimulationParams>): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 验证电梯数量
  if (config.elevatorCount !== undefined) {
    if (config.elevatorCount < 1) {
      errors.push('电梯数量必须至少为 1');
    } else if (config.elevatorCount > 8) {
      errors.push('电梯数量不能超过 8');
    } else if (config.elevatorCount > 6) {
      warnings.push('电梯数量较多，可能影响性能');
    }
  }

  // 验证楼层数
  if (config.floorCount !== undefined) {
    if (config.floorCount < 2) {
      errors.push('楼层数必须至少为 2');
    } else if (config.floorCount > 100) {
      errors.push('楼层数不能超过 100');
    } else if (config.floorCount > 50) {
      warnings.push('楼层数较多，可能影响性能');
    }
  }

  // 验证电梯容量
  if (config.elevatorCapacity !== undefined) {
    if (config.elevatorCapacity < 1) {
      errors.push('电梯容量必须至少为 1');
    } else if (config.elevatorCapacity > 50) {
      errors.push('电梯容量不能超过 50');
    }
  }

  // 验证电梯速度
  if (config.elevatorSpeed !== undefined) {
    if (config.elevatorSpeed <= 0) {
      errors.push('电梯速度必须大于 0');
    } else if (config.elevatorSpeed > 10) {
      errors.push('电梯速度不能超过 10 层/秒');
    }
  }

  // 验证开门时间
  if (config.doorOpenTime !== undefined) {
    if (config.doorOpenTime < 0.5) {
      errors.push('开门时间不能少于 0.5 秒');
    } else if (config.doorOpenTime > 30) {
      errors.push('开门时间不能超过 30 秒');
    }
  }

  // 验证最大步数（0 表示自动计算）
  if (config.maxSteps !== undefined && config.maxSteps !== 0) {
    if (config.maxSteps < 100) {
      errors.push('最大步数不能少于 100');
    } else if (config.maxSteps > 500000) {
      errors.push('最大步数不能超过 500000');
    }
  }

  // 验证种子（如果提供）
  if (config.seed !== undefined && config.seed !== '') {
    if (!/^[a-zA-Z0-9_-]+$/.test(config.seed)) {
      errors.push('种子只能包含字母、数字、下划线和横线');
    }
    if (config.seed.length > 50) {
      errors.push('种子长度不能超过 50 个字符');
    }
  }

  // 验证乘客生成级别
  if (config.passengerSpawnLevel !== undefined) {
    const validLevels = ['low', 'medium', 'high'];
    if (!validLevels.includes(config.passengerSpawnLevel)) {
      errors.push('乘客生成级别必须是 low、medium 或 high');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * 验证玩家名称（XSS 防护）
 * @param name 玩家名称
 * @returns 验证结果
 */
export function validatePlayerName(name: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!name || name.trim().length === 0) {
    errors.push('用户名不能为空');
  } else {
    const trimmedName = name.trim();

    if (trimmedName.length > 20) {
      errors.push('用户名不能超过 20 个字符');
    }

    if (trimmedName.length < 2) {
      errors.push('用户名至少需要 2 个字符');
    }

    // XSS 防护：检查危险字符
    const dangerousChars = /[<>"'&]/;
    if (dangerousChars.test(trimmedName)) {
      errors.push('用户名包含非法字符');
    }

    // 检查脚本注入模式
    const scriptPattern = /<script|javascript:|on\w+\s*=|data:/i;
    if (scriptPattern.test(trimmedName)) {
      errors.push('用户名包含非法内容');
    }

    // 检查控制字符
    const controlChars = /[\x00-\x1F\x7F-\x9F]/;
    if (controlChars.test(trimmedName)) {
      errors.push('用户名包含非法字符');
    }

    // 检查是否为纯空格
    if (/^\s+$/.test(trimmedName)) {
      errors.push('用户名不能仅包含空格');
    }

    // 警告：特殊字符
    const specialChars = /[!@#$%^*()+=\[\]{};\\|,.<>?]/;
    if (specialChars.test(trimmedName)) {
      warnings.push('用户名包含特殊字符');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * 验证楼层号
 * @param floor 楼层号
 * @param minFloor 最小楼层
 * @param maxFloor 最大楼层
 * @returns 验证结果
 */
export function validateFloor(floor: number, minFloor: number = 1, maxFloor: number = 100): ValidationResult {
  const errors: string[] = [];

  if (!Number.isInteger(floor)) {
    errors.push('楼层号必须是整数');
  } else {
    if (floor < minFloor) {
      errors.push(`楼层号不能小于 ${minFloor}`);
    }
    if (floor > maxFloor) {
      errors.push(`楼层号不能大于 ${maxFloor}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings: [],
  };
}

/**
 * 验证种子字符串
 * @param seed 种子字符串
 * @returns 验证结果
 */
export function validateSeed(seed: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (seed.length === 0) {
    return {
      isValid: true,
      errors: [],
      warnings: [],
    };
  }

  if (seed.length > 50) {
    errors.push('种子长度不能超过 50 个字符');
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(seed)) {
    errors.push('种子只能包含字母、数字、下划线和横线');
  }

  // 警告：种子可能不够随机
  if (seed.length < 8) {
    warnings.push('种子较短，随机性可能不足');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * 清理用户输入（防止 XSS）
 * @param input 用户输入
 * @returns 清理后的字符串
 */
export function sanitizeInput(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, '') // 移除 < 和 >
    .replace(/["']/g, '') // 移除引号
    .replace(/&/g, '&amp;') // 转义 &
    .replace(/</g, '&lt;') // 转义 <
    .replace(/>/g, '&gt;') // 转义 >
    .replace(/"/g, '&quot;') // 转义 "
    .replace(/'/g, '&#x27;') // 转义 '
    .replace(/\//g, '&#x2F;'); // 转义 /
}

/**
 * 验证数值范围
 * @param value 数值
 * @param min 最小值
 * @param max 最大值
 * @param name 字段名称
 * @returns 验证结果
 */
export function validateRange(
  value: number,
  min: number,
  max: number,
  name: string
): ValidationResult {
  const errors: string[] = [];

  if (typeof value !== 'number' || isNaN(value)) {
    errors.push(`${name}必须是有效的数字`);
  } else {
    if (value < min) {
      errors.push(`${name}不能小于 ${min}`);
    }
    if (value > max) {
      errors.push(`${name}不能大于 ${max}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings: [],
  };
}

/**
 * 验证算法代码（自定义策略）
 * @param code 算法代码
 * @returns 验证结果
 */
export function validateAlgorithmCode(code: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!code || code.trim().length === 0) {
    errors.push('算法代码不能为空');
    return { isValid: false, errors, warnings };
  }

  // 检查危险代码模式
  const dangerousPatterns = [
    { pattern: /eval\s*\(/, message: '代码中不能使用 eval' },
    { pattern: /Function\s*\(/, message: '代码中不能使用 Function 构造函数' },
    { pattern: /document\.write/, message: '代码中不能使用 document.write' },
    { pattern: /window\.location/, message: '代码中不能修改页面地址' },
    { pattern: /XMLHttpRequest|fetch\s*\(/, message: '代码中不能进行网络请求' },
    { pattern: /localStorage|sessionStorage/, message: '代码中不能使用存储 API' },
    { pattern: /import\s+/, message: '代码中不能使用 import 语句' },
    { pattern: /require\s*\(/, message: '代码中不能使用 require' },
  ];

  for (const { pattern, message } of dangerousPatterns) {
    if (pattern.test(code)) {
      errors.push(message);
    }
  }

  // 检查是否包含必要的函数
  if (!/function\s+\w+\s*\(|const\s+\w+\s*=\s*\(|let\s+\w+\s*=\s*\(/.test(code)) {
    warnings.push('代码中似乎缺少函数定义');
  }

  // 代码长度检查
  if (code.length > 10000) {
    errors.push('代码长度不能超过 10000 字符');
  }

  if (code.length < 50) {
    warnings.push('代码较短，可能不完整');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

export default {
  validateConfig,
  validatePlayerName,
  validateFloor,
  validateSeed,
  sanitizeInput,
  validateRange,
  validateAlgorithmCode,
};
