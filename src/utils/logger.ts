import chalk from 'chalk';

type LogLevel = 'error' | 'warn' | 'info' | 'debug';

class Logger {
  private logLevel: string;
  private levels: Record<LogLevel, number>;

  constructor(logLevel = process.env.LOG_LEVEL || 'info') {
    this.logLevel = logLevel;
    this.levels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3,
    };
  }

  log(level: LogLevel, message: string, data: any = null) {
    if (this.levels[level] > this.levels[this.logLevel as LogLevel]) return;

    const timestamp = new Date().toISOString();
    const formattedMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;

    switch (level) {
      case 'error':
        console.error(chalk.red(formattedMessage), data || '');
        break;
      case 'warn':
        console.warn(chalk.yellow(formattedMessage), data || '');
        break;
      case 'info':
        console.info(chalk.blue(formattedMessage), data || '');
        break;
      case 'debug':
        console.debug(chalk.gray(formattedMessage), data || '');
        break;
    }
  }

  error(message: string, data?: any) { this.log('error', message, data); }
  warn(message: string, data?: any)  { this.log('warn',  message, data); }
  info(message: string, data?: any)  { this.log('info',  message, data); }
  debug(message: string, data?: any) { this.log('debug', message, data); }
}

export default new Logger();
