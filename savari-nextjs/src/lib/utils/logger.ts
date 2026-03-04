// Production-ready logging system

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  userId?: string;
  operatorId?: string;
  operation?: string;
  metadata?: Record<string, unknown>;
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: LogContext;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';
  private isProduction = process.env.NODE_ENV === 'production';

  private formatLogEntry(level: LogLevel, message: string, context?: LogContext, error?: Error): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (context) {
      entry.context = context;
    }

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: this.isDevelopment ? error.stack : undefined,
      };
    }

    return entry;
  }

  private writeLog(entry: LogEntry): void {
    if (this.isProduction) {
      // In production, use structured JSON logging
      console.log(JSON.stringify(entry));
    } else {
      // In development, use readable console output
      const emoji = {
        debug: '🐛',
        info: 'ℹ️',
        warn: '⚠️',
        error: '❌',
      }[entry.level];

      const contextStr = entry.context ? ` | ${JSON.stringify(entry.context)}` : '';
      const errorStr = entry.error ? ` | Error: ${entry.error.message}` : '';

      console.log(`${emoji} [${entry.level.toUpperCase()}] ${entry.message}${contextStr}${errorStr}`);

      if (entry.error?.stack && entry.level === 'error') {
        console.error(entry.error.stack);
      }
    }
  }

  debug(message: string, context?: LogContext): void {
    if (!this.isProduction) {
      this.writeLog(this.formatLogEntry('debug', message, context));
    }
  }

  info(message: string, context?: LogContext): void {
    this.writeLog(this.formatLogEntry('info', message, context));
  }

  warn(message: string, context?: LogContext, error?: Error): void {
    this.writeLog(this.formatLogEntry('warn', message, context, error));
  }

  error(message: string, error?: Error, context?: LogContext): void {
    this.writeLog(this.formatLogEntry('error', message, context, error));
  }

  // Specialized methods for common use cases
  dbOperation(operation: string, duration: number, context?: LogContext): void {
    this.info(`Database operation: ${operation}`, {
      ...context,
      operation,
      metadata: { ...context?.metadata, duration },
    });
  }

  authEvent(event: string, context?: LogContext): void {
    this.info(`Auth event: ${event}`, {
      ...context,
      operation: event,
    });
  }

  businessEvent(event: string, context?: LogContext): void {
    this.info(`Business event: ${event}`, {
      ...context,
      operation: event,
    });
  }
}

// Export singleton instance
export const logger = new Logger();

// Export types for external use
export type { LogContext, LogLevel };

