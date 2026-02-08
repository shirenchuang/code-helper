/**
 * Code Helper CLI Main Program
 */
import { showMainMenu } from './menus/main';
import { showHeader } from './ui';
import { checkAndUpdate } from './utils/version';

// 读取版本号
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pkg = require('../../package.json');

async function main() {
  try {
    // 处理命令行参数
    const args = process.argv.slice(2);

    // 显示版本
    if (args.includes('--version') || args.includes('-v')) {
      console.log(`v${pkg.version}`);
      process.exit(0);
    }

    // 测试更新功能
    if (args.includes('--test-update')) {
      const { testUpdate } = require('./utils/version');
      await testUpdate();
      process.exit(0);
    }

    // 启动 Web UI
    if (args.includes('ui')) {
      const { launchWebUI } = require('./utils/webui');
      await launchWebUI();
      process.exit(0);
    }

    // 显示帮助
    if (args.includes('--help') || args.includes('-h')) {
      console.log(`
Code Helper v${pkg.version}
A unified tool to manage your Claude Code

Usage:
  code-helper             Launch interactive menu
  code-helper ui          Launch Web UI interface
  code-helper --version   Show version number
  code-helper --help      Show help information
  code-helper --test-update  Test version update functionality

  You can also use these command aliases:
  - ch
  - maco

Options:
  -v, --version           Show version number
  -h, --help              Show help information
  --test-update           Test version update functionality
  ui                      Launch Web UI interface

Installation:
  Recommended global installation for better experience:
    npm install -g code-helper

  Global installation will automatically check for updates

Web UI Launch:
  1. code-helper ui       Launch via code-helper command
  2. npx @siteboon/claude-code-ui   Launch UI directly
`);
      process.exit(0);
    }

    // 检查版本更新并自动更新
    await checkAndUpdate();

    // 显示头部
    showHeader();

    // 显示主菜单
    await showMainMenu();
  } catch (error) {
    if ((error as any)?.message === 'User force closed the prompt') {
      // 用户按 Ctrl+C 退出
      console.log('\n再见！');
      process.exit(0);
    }
    console.error('发生错误:', error);
    process.exit(1);
  }
}

main();
