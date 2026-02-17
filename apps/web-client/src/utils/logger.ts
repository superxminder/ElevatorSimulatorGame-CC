/**
 * 日志系统
 * 提供分级日志记录，支持发送到错误追踪服务
 */

export const LogLevel = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  FATAL: 4,
} as const;

export type LogLevelType = typeof LogLevel[keyof typeof LogLevel];

export interface LogEntry {
  timestamp: number;
  level: LogLevelType;
  levelName: string;
  message: string;
  args: unknown[];
  error?: Error;
  metadata?: Record<string, unknown>;
}

export interface LoggerConfig {
  level: LogLevelType;
  enableConsole: boolean;
  enableRemote: boolean;
  remoteEndpoint?: string;
  enableBuffer: boolean;
  bufferSize: number;
  includeTimestamp: boolean;
  includeLevel: boolean;
}

export type LogHandler = (entry: LogEntry) => void;

/**
 * Logger 类
 * 提供分级日志记录功能
 */
export class Logger {
  private level: LogLevelType = LogLevel.INFO;
  private handlers: LogHandler[] = [];
  private buffer: LogEntry[] = [];
  private config: LoggerConfig;

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = {
      level: LogLevel.INFO,
      enableConsole: true,
      enableRemote: false,
      enableBuffer: true,
      bufferSize: 100,
      includeTimestamp: true,
      includeLevel: true,
      ...config,
    };

    this.level = this.config.level;

    // 默认添加控制台处理器
    if (this.config.enableConsole) {
      this.addHandler(this.consoleHandler);
    }

    // 如果启用远程日志，添加远程处理器
    if (this.config.enableRemote && this.config.remoteEndpoint) {
      this.addHandler(this.remoteHandler);
    }
  }

  /**
   * 设置日志级别
   */
  setLevel(level: LogLevelType): void {
    this.level = level;
    this.config.level = level;
  }

  /**
   * 获取当前日志级别
   */
  getLevel(): LogLevelType {
    return this.level;
  }

  /**
   * 添加日志处理器
   */
  addHandler(handler: LogHandler): void {
    this.handlers.push(handler);
  }

  /**
   * 移除日志处理器
   */
  removeHandler(handler: LogHandler): void {
    this.handlers = this.handlers.filter((h) => h !== handler);
  }

  /**
   * 清除所有处理器
   */
  clearHandlers(): void {
    this.handlers = [];
  }

  /**
   * 记录日志
   */
  private log(
    level: LogLevelType,
    message: string,
    args: unknown[],
    error?: Error,
    metadata?: Record<string, unknown>
  ): void {
    if (level < this.level) {
      return;
    }

    const entry: LogEntry = {
      timestamp: Date.now(),
      level,
      levelName: this.getLevelName(level),
      message,
      args,
      error,
      metadata,
    };

    // 添加到缓冲区
    if (this.config.enableBuffer) {
      this.buffer.push(entry);
      if (this.buffer.length > this.config.bufferSize) {
        this.buffer.shift();
      }
    }

    // 分发到所有处理器
    this.handlers.forEach((handler) => {
      try {
        handler(entry);
      } catch (e) {
        console.error('Log handler error:', e);
      }
    });
  }

  /**
   * 获取日志级别名称
   */
  private getLevelName(level: LogLevelType): string {
    switch (level) {
      case LogLevel.DEBUG:
        return 'DEBUG';
      case LogLevel.INFO:
        return 'INFO';
      case LogLevel.WARN:
        return 'WARN';
      case LogLevel.ERROR:
        return 'ERROR';
      case LogLevel.FATAL:
        return 'FATAL';
      default:
        return 'UNKNOWN';
    }
  }

  /**
   * 控制台日志处理器
   */
  private consoleHandler = (entry: LogEntry): void => {
    const timestamp = this.config.includeTimestamp
      ? new Date(entry.timestamp).toISOString()
      : '';
    const level = this.config.includeLevel ? `[${entry.levelName}]` : '';
    const prefix = `${timestamp} ${level}`.trim();

    const message = prefix ? `${prefix} ${entry.message}` : entry.message;

    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(message, ...entry.args);
        break;
      case LogLevel.INFO:
        console.info(message, ...entry.args);
        break;
      case LogLevel.WARN:
        console.warn(message, ...entry.args);
        break;
      case LogLevel.ERROR:
      case LogLevel.FATAL:
        console.error(message, ...entry.args);
        if (entry.error) {
          console.error(entry.error);
        }
        break;
    }
  };

  /**
   * 远程日志处理器
   * 可以发送到 Sentry、LogRocket 等服务
   */
  private remoteHandler = async (entry: LogEntry): Promise<void> => {
    if (!this.config.remoteEndpoint) return;

    try {
      // 这里可以集成 Sentry、LogRocket 等错误追踪服务
      // 示例：
      // Sentry.captureMessage(entry.message, entry.levelName.toLowerCase());

      // 或者发送到自己的日志服务器
      await fetch(this.config.remoteEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(entry),
        keepalive: true,
      });
    } catch (e) {
      // 远程日志失败不应影响应用运行
      console.error('Failed to send remote log:', e);
    }
  };

  /**
   * 调试日志
   */
  debug(msg: string, ...args: unknown[]): void {
    this.log(LogLevel.DEBUG, msg, args);
  }

  /**
   * 信息日志
   */
  info(msg: string, ...args: unknown[]): void {
    this.log(LogLevel.INFO, msg, args);
  }

  /**
   * 警告日志
   */
  warn(msg: string, ...args: unknown[]): void {
    this.log(LogLevel.WARN, msg, args);
  }

  /**
   * 错误日志
   */
  error(msg: string, error?: Error, ...args: unknown[]): void {
    this.log(LogLevel.ERROR, msg, args, error);
  }

  /**
   * 致命错误日志
   */
  fatal(msg: string, error?: Error, ...args: unknown[]): void {
    this.log(LogLevel.FATAL, msg, args, error);
  }

  /**
   * 记录模拟事件
   */
  logSimulation(event: string, data?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, `[Simulation] ${event}`, [], undefined, data);
  }

  /**
   * 记录性能指标
   */
  logPerformance(metric: string, value: number, unit?: string): void {
    this.log(LogLevel.DEBUG, `[Performance] ${metric}: ${value}${unit ? unit : ''}`, [], undefined, {
      metric,
      value,
      unit,
    });
  }

  /**
   * 记录用户操作
   */
  logUserAction(action: string, details?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, `[User] ${action}`, [], undefined, details);
  }

  /**
   * 获取缓冲区中的日志
   */
  getBuffer(): LogEntry[] {
    return [...this.buffer];
  }

  /**
   * 清空缓冲区
   */
  clearBuffer(): void {
    this.buffer = [];
  }

  /**
   * 导出日志为字符串
   */
  exportLogs(): string {
    return this.buffer
      .map(
        (entry) =>
          `${new Date(entry.timestamp).toISOString()} [${entry.levelName}] ${entry.message}`
      )
      .join('\n');
  }
}

/**
 * 默认日志实例
 */
export const logger = new Logger({
  level: LogLevel.INFO,
  enableConsole: true,
  enableBuffer: true,
  bufferSize: 200,
});

/**
 * 模拟专用日志实例
 */
export const simulationLogger = new Logger({
  level: LogLevel.INFO,
  enableConsole: true,
  enableBuffer: true,
  bufferSize: 500,
});

/**
 * 性能监控日志实例
 */
export const performanceLogger = new Logger({
  level: LogLevel.DEBUG,
  enableConsole: true,
  enableBuffer: true,
  bufferSize: 1000,
});

/**
 * 创建带上下文的日志记录器
 */
export function createContextLogger(context: string): Logger {
  const contextLogger = new Logger({
    level: logger.getLevel(),
    enableConsole: true,
    enableBuffer: false,
  });

  const originalLog = contextLogger['log'].bind(contextLogger);
  contextLogger['log'] = (
    level: LogLevelType,
    message: string,
    args: unknown[],
    error?: Error,
    metadata?: Record<string, unknown>
  ) => {
    originalLog(level, `[${context}] ${message}`, args, error, metadata);
  };

  return contextLogger;
}

export default logger;
