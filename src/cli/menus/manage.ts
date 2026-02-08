/**
 * Claude Code 管理菜单（安装/卸载）
 */
import inquirer from 'inquirer';
import ora from 'ora';
import { createBoxTitle, showHeader, showInfo, theme } from '../ui';
import {
  clearClaudeCache,
  detectClaudeInstallation,
  formatInstallMethod,
  getCachedClaudeInfo,
} from '../utils/claude';
import { showInstallMenu } from './install';
import { showUninstallMenu } from './uninstall';

/**
 * 管理菜单选项
 */
enum ManageMenuChoice {
  INSTALL = 'install',
  UNINSTALL = 'uninstall',
  REFRESH = 'refresh',
  BACK = 'back',
  EXIT = 'exit',
}

/**
 * 显示 Claude Code 管理菜单
 */
export async function showManageMenu(): Promise<void> {
  // 第一次进入时快速检测一次
  let claudeInfo = getCachedClaudeInfo();
  if (!claudeInfo) {
    const spinner = ora('正在检测 Claude Code...').start();
    claudeInfo = detectClaudeInstallation();
    spinner.stop();
  }

  while (true) {
    showHeader();

    console.log(createBoxTitle('Claude Code 管理'));
    console.log();

    // 显示安装状态
    console.log(theme.primary('当前状态：'));
    console.log();
    if (claudeInfo.installed) {
      showInfo(`✓ 已安装`);
      if (claudeInfo.version) {
        console.log(`  版本：${theme.success(claudeInfo.version)}`);
      }
      if (claudeInfo.installMethod) {
        console.log(
          `  安装方式：${theme.info(
            formatInstallMethod(claudeInfo.installMethod),
          )}`,
        );
      }
      if (claudeInfo.binaryPath) {
        console.log(`  路径：${theme.dim(claudeInfo.binaryPath)}`);
      }
    } else {
      showInfo(`✗ 未安装`);
    }
    console.log();

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: '请选择操作：',
        choices: [
          {
            name: `${theme.primary('>')} 安装 Claude Code`,
            value: ManageMenuChoice.INSTALL,
          },
          {
            name: `${theme.error('*')} 卸载 Claude Code`,
            value: ManageMenuChoice.UNINSTALL,
            disabled: !claudeInfo.installed ? '未安装' : false,
          },
          {
            name: `${theme.info('↻')} 刷新状态`,
            value: ManageMenuChoice.REFRESH,
          },
          new inquirer.Separator(),
          {
            name: `${theme.dim('<-')} 返回`,
            value: ManageMenuChoice.BACK,
          },
          {
            name: `${theme.dim('X')}  退出`,
            value: ManageMenuChoice.EXIT,
          },
        ],
      },
    ]);

    switch (choice) {
      case ManageMenuChoice.INSTALL:
        await showInstallMenu();
        // 安装后清除缓存并刷新
        clearClaudeCache();
        claudeInfo = detectClaudeInstallation();
        break;
      case ManageMenuChoice.UNINSTALL:
        await showUninstallMenu();
        // 卸载后清除缓存并刷新
        clearClaudeCache();
        claudeInfo = detectClaudeInstallation();
        break;
      case ManageMenuChoice.REFRESH: {
        // 手动刷新
        const spinner = ora('正在刷新状态...').start();
        clearClaudeCache();
        claudeInfo = detectClaudeInstallation();
        spinner.succeed('状态已刷新');
        await new Promise((resolve) => {
          setTimeout(resolve, 500);
        });
        break;
      }
      case ManageMenuChoice.BACK:
        return;
      case ManageMenuChoice.EXIT:
        process.exit(0);
    }
  }
}
