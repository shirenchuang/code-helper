/**
 * UI 模块 - ASCII 艺术字、颜色主题、边框装饰
 */
import boxen from 'boxen';
import chalk from 'chalk';
import figlet from 'figlet';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pkg = require('../../package.json');
const VERSION = pkg.version;

// 橙色主题色
export const theme = {
  primary: chalk.hex('#FF8C00'), // 深橙色
  secondary: chalk.hex('#FFA500'), // 橙色
  success: chalk.green,
  error: chalk.red,
  warning: chalk.yellow,
  info: chalk.cyan,
  dim: chalk.gray,
};

/**
 * 生成 ASCII 艺术字标题
 */
export function generateTitle(): string {
  try {
    const title = figlet.textSync('CODE HELPER', {
      font: 'Standard',
      horizontalLayout: 'default',
    });
    return theme.primary(title);
  } catch {
    return theme.primary('CODE HELPER');
  }
}

/**
 * 显示头部信息
 */
export function showHeader(): void {
  console.clear();

  const title = generateTitle();
  const subtitle = `Code Helper v${VERSION}\nA unified tool to manage your Claude Code`;

  const header = boxen(
    `${title}\n\n${theme.secondary(subtitle)}`,
    {
      padding: 1,
      margin: 1,
      borderStyle: 'round',
      borderColor: 'yellow',
      textAlignment: 'center',
    },
  );

  console.log(header);
}

/**
 * 显示分隔线
 */
export function showDivider(): void {
  console.log(theme.dim('─'.repeat(50)));
}

/**
 * 显示成功消息
 */
export function showSuccess(message: string): void {
  console.log(theme.success(`✓ ${message}`));
}

/**
 * 显示错误消息
 */
export function showError(message: string): void {
  console.log(theme.error(`✗ ${message}`));
}

/**
 * 显示警告消息
 */
export function showWarning(message: string): void {
  console.log(theme.warning(`⚠ ${message}`));
}

/**
 * 显示信息消息
 */
export function showInfo(message: string): void {
  console.log(theme.info(`ℹ ${message}`));
}

/**
 * 创建带边框的标题
 */
export function createBoxTitle(title: string): string {
  return boxen(theme.primary(title), {
    padding: { left: 2, right: 2, top: 0, bottom: 0 },
    borderStyle: 'round',
    borderColor: 'yellow',
    textAlignment: 'center',
  });
}
