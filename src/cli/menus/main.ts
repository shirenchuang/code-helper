/**
 * 主菜单
 */
import inquirer from 'inquirer';
import { createBoxTitle, showHeader, theme } from '../ui';
import { detectClaudeInstallation, formatClaudeStatus } from '../utils/claude';
import {
  getApiKeyStatus,
  getBaseUrlStatus,
  getCurrentProfileStatus,
} from '../utils/config';
import { showAuthMenu } from './auth';
import { showManageMenu } from './manage';
import { showMcpMenu } from './mcp';
import { showPluginsMenu } from './plugins';
import { showSettingsMenu } from './settings';

/**
 * 主菜单选项
 */
enum MainMenuChoice {
  MANAGE = 'manage',
  AUTH = 'auth',
  SETTINGS = 'settings',
  MCP = 'mcp',
  PLUGINS = 'plugins',
  WEBUI = 'webui',
  EXIT = 'exit',
}

/**
 * 显示主菜单
 */
export async function showMainMenu(): Promise<void> {
  // 首次进入时检测一次
  let claudeInfo = detectClaudeInstallation();

  while (true) {
    showHeader();

    // 使用缓存的状态，避免每次都检测
    const claudeStatus = formatClaudeStatus(claudeInfo);

    // 显示当前配置状态
    console.log(
      `Claude Code: ${
        claudeInfo.installed
          ? theme.success(claudeStatus)
          : theme.dim(claudeStatus)
      }`,
    );

    const profileStatus = getCurrentProfileStatus();
    const apiKeyStatus = getApiKeyStatus();
    const baseUrlStatus = getBaseUrlStatus();
    console.log(`当前配置:    ${profileStatus}`);
    console.log(`Base URL:    ${baseUrlStatus}`);
    console.log(`API Key:     ${apiKeyStatus}\n`);

    console.log(createBoxTitle('主菜单'));
    console.log();

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: '请选择操作：',
        pageSize: 10,
        choices: [
          {
            name: `${theme.primary('1.')} Claude Code 管理 ${theme.dim(
              '(安装/卸载)',
            )}`,
            value: MainMenuChoice.MANAGE,
          },
          {
            name: `${theme.primary('2.')} 授权登录`,
            value: MainMenuChoice.AUTH,
          },
          {
            name: `${theme.primary('3.')} Claude Code 配置`,
            value: MainMenuChoice.SETTINGS,
          },
          {
            name: `${theme.primary('4.')} MCP 服务管理`,
            value: MainMenuChoice.MCP,
          },
          {
            name: `${theme.primary('5.')} 插件市场`,
            value: MainMenuChoice.PLUGINS,
          },
          {
            name: `${theme.primary('6.')} 启动 Web UI ${theme.dim(
              '(图形化界面)',
            )}`,
            value: MainMenuChoice.WEBUI,
          },
          new inquirer.Separator(),
          {
            name: `${theme.dim('0.')} 退出`,
            value: MainMenuChoice.EXIT,
          },
        ],
      },
    ]);

    switch (choice) {
      case MainMenuChoice.MANAGE:
        await showManageMenu();
        // 从管理菜单返回后刷新状态
        claudeInfo = detectClaudeInstallation();
        break;
      case MainMenuChoice.AUTH:
        await showAuthMenu();
        break;
      case MainMenuChoice.SETTINGS:
        await showSettingsMenu();
        break;
      case MainMenuChoice.MCP:
        await showMcpMenu();
        break;
      case MainMenuChoice.PLUGINS:
        await showPluginsMenu();
        break;
      case MainMenuChoice.WEBUI: {
        const { launchWebUI } = await import('../utils/webui');
        await launchWebUI();
        break;
      }
      case MainMenuChoice.EXIT:
        console.log('\n再见！');
        process.exit(0);
    }
  }
}
