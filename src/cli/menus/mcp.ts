/**
 * MCP 服务管理菜单
 */
import inquirer from 'inquirer';
import ora from 'ora';
import type { McpServer } from '../config/constants';
import { McpService } from '../services/mcp';
import {
  createBoxTitle,
  showHeader,
  showInfo,
  showWarning,
  theme,
} from '../ui';

// MCP 服务实例（暂时未使用，待功能启用后使用）
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const mcpService = new McpService();

/**
 * 显示 MCP 管理主菜单
 */
export async function showMcpMenu(): Promise<void> {
  showHeader();
  console.log(createBoxTitle('MCP 服务管理'));
  console.log();
  console.log();
  console.log(theme.info('         🚀  敬请期待  🚀'));
  console.log();
  console.log(theme.dim('    MCP 服务管理功能即将上线'));
  console.log(theme.dim('    支持本地+云端 MCP 服务管理'));
  console.log(theme.dim('    敬请期待...'));
  console.log();
  console.log();

  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键返回...' },
  ]);
  return;

  // ==================== 以下代码暂时禁用 ====================
  /*
  // 加载 MCP 列表
  const spinner = ora('正在加载 MCP 服务列表...').start();
  let mcpServers = await mcpService.fetchMcpServers();
  spinner.stop();

  while (true) {
    showHeader();
    console.log(createBoxTitle('MCP 服务管理'));
    console.log();

    const installedServers = mcpService.getInstalledServers();
    const recommendedServers = mcpServers.filter((s) => s.recommended);
    const allInstalled =
      recommendedServers.length > 0 &&
      recommendedServers.every((s) => installedServers.includes(s.id));

    console.log(
      theme.dim(
        `已安装: ${installedServers.length}/${mcpServers.length} 个服务 | 推荐: ${recommendedServers.length} 个`,
      ),
    );
    console.log();

    const choices: any[] = [];

    if (allInstalled && recommendedServers.length > 0) {
      choices.push({
        name: `一键卸载所有推荐 MCP (${recommendedServers.length} 个)`,
        value: McpChoice.UNINSTALL_ALL,
      });
    } else if (recommendedServers.length > 0) {
      choices.push({
        name: `一键安装所有推荐 MCP (${recommendedServers.length} 个)`,
        value: McpChoice.INSTALL_ALL,
      });
    }

    choices.push(new inquirer.Separator());

    // 按来源和推荐程度排序
    const sortedServers = [...mcpServers].sort((a, b) => {
      // 推荐的排在前面
      if (a.recommended !== b.recommended) {
        return a.recommended ? -1 : 1;
      }
      // 本地的排在前面
      if (a.source !== b.source) {
        return a.source === 'local' ? -1 : 1;
      }
      // 按名称排序
      return a.name.localeCompare(b.name);
    });

    for (const server of sortedServers) {
      const isInstalled = installedServers.includes(server.id);
      const statusIcon = isInstalled ? theme.success('[+]') : theme.dim('[ ]');
      const sourceLabel =
        server.source === 'marketplace'
          ? theme.info('云端')
          : theme.dim('本地');
      const recommendedLabel = server.recommended ? theme.warning(' ⭐') : '';

      choices.push({
        name: `${statusIcon} ${server.name} [${sourceLabel}]${recommendedLabel} - ${theme.dim(server.description)}`,
        value: server.id,
      });
    }

    choices.push(new inquirer.Separator());
    choices.push({
      name: `${theme.info('🔄')} 刷新服务列表`,
      value: McpChoice.REFRESH,
    });
    choices.push(new inquirer.Separator());
    choices.push({ name: `${theme.dim('<-')} 返回`, value: McpChoice.BACK });
    choices.push({ name: `${theme.dim('x')}   退出`, value: McpChoice.EXIT });

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: '请选择MCP服务：',
        pageSize: 15,
        choices,
      },
    ]);

    if (choice === McpChoice.INSTALL_ALL) {
      await handleInstallAll(recommendedServers);
    } else if (choice === McpChoice.UNINSTALL_ALL) {
      await handleUninstallAll(recommendedServers);
    } else if (choice === McpChoice.REFRESH) {
      const refreshSpinner = ora('正在刷新 MCP 服务列表...').start();
      mcpServers = await mcpService.refreshMcpServers();
      refreshSpinner.succeed('MCP 服务列表已刷新');
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 800);
      });
      continue;
    } else if (choice === McpChoice.BACK) {
      return;
    } else if (choice === McpChoice.EXIT) {
      process.exit(0);
    } else {
      const server = mcpServers.find((s) => s.id === choice);
      if (server) {
        await showMcpDetailMenu(server);
      }
    }
  }
  */
}

/**
 * 显示单个 MCP 服务的详情菜单
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function showMcpDetailMenu(server: McpServer): Promise<void> {
  const isInstalled = mcpService.isServerInstalled(server.id);

  while (true) {
    showHeader();
    console.log(createBoxTitle(server.name));
    console.log();

    console.log(theme.primary('ID:'), theme.dim(server.id));
    console.log(
      theme.primary('来源:'),
      server.source === 'marketplace'
        ? theme.info('云端市场')
        : theme.dim('本地内置'),
    );
    console.log(
      theme.primary('传输:'),
      theme.dim(server.transport.toUpperCase()),
    );
    console.log(
      theme.primary('类型:'),
      theme.dim(server.category || 'builtin'),
    );

    // 根据传输协议显示不同信息
    if (server.transport === 'http' || server.transport === 'sse') {
      console.log(theme.primary('地址:'), theme.dim(server.url || 'N/A'));
      if (server.requiredEnv && server.requiredEnv.length > 0) {
        console.log(
          theme.primary('需要:'),
          theme.warning(`API Key (${server.requiredEnv.join(', ')})`),
        );
        if (server.apiKeyUrl) {
          console.log(theme.primary('获取:'), theme.info(server.apiKeyUrl));
        }
      }
    } else {
      if (server.package) {
        console.log(theme.primary('包名:'), theme.dim(server.package));
      }
      if (server.command && server.args) {
        console.log(
          theme.primary('命令:'),
          theme.dim(`${server.command} ${server.args.join(' ')}`),
        );
      }
    }

    console.log(theme.primary('描述:'), theme.dim(server.description));
    if (server.usage) {
      console.log();
      console.log(theme.primary('使用说明:'));
      console.log(theme.dim(`  ${server.usage}`));
    }
    if (server.recommended) {
      console.log();
      console.log(theme.warning('⭐ 推荐安装'));
    }
    console.log();
    console.log(
      theme.primary('[+] 状态:'),
      isInstalled ? theme.success('已安装') : theme.warning('未安装'),
    );
    console.log();

    const choices: any[] = [];

    if (isInstalled) {
      choices.push({
        name: '* 卸载',
        value: 'uninstall',
      });
    } else {
      choices.push({
        name: '* 安装',
        value: 'install',
      });
    }

    choices.push(new inquirer.Separator());
    choices.push({ name: `${theme.dim('<-')} 返回`, value: 'back' });
    choices.push({ name: `${theme.dim('x')}   退出`, value: 'exit' });

    const { action } = await inquirer.prompt([
      { type: 'list', name: 'action', message: '请选择操作：', choices },
    ]);

    if (action === 'install') {
      await handleInstallOne(server);
      return;
    } else if (action === 'uninstall') {
      await handleUninstallOne(server);
      return;
    } else if (action === 'back') {
      return;
    } else if (action === 'exit') {
      process.exit(0);
    }
  }
}

/**
 * 一键安装所有推荐 MCP
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function handleInstallAll(servers: McpServer[]): Promise<void> {
  console.log();

  // 检查是否有需要 API Key 的服务
  const serversNeedingKeys = servers.filter(
    (s) => s.requiredEnv && s.requiredEnv.length > 0,
  );
  const serversNoKeys = servers.filter(
    (s) => !s.requiredEnv || s.requiredEnv.length === 0,
  );

  if (serversNeedingKeys.length > 0) {
    console.log(theme.warning('⚠️  以下服务需要 API Key，将跳过安装：'));
    for (const srv of serversNeedingKeys) {
      console.log(
        theme.dim(`  • ${srv.name} (需要 ${srv.requiredEnv!.join(', ')})`),
      );
    }
    console.log();
    console.log(theme.info('💡 请单独安装这些服务以配置 API Key'));
    console.log();
  }

  const installCount = serversNoKeys.length;
  if (installCount === 0) {
    showInfo('所有推荐服务都需要 API Key，请单独安装');
    console.log();
    await inquirer.prompt([
      { type: 'input', name: 'continue', message: '按回车键继续...' },
    ]);
    return;
  }

  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: `确定要安装 ${installCount} 个可直接安装的 MCP 服务吗？`,
      default: false,
    },
  ]);

  if (!confirm) return;

  const spinner = ora('正在安装 MCP 服务...').start();
  try {
    for (const server of serversNoKeys) {
      spinner.text = `正在安装 ${server.name}...`;
      mcpService.installServer(server);
    }
    spinner.succeed(`成功安装 ${installCount} 个 MCP 服务`);
  } catch (error) {
    spinner.fail(`安装失败: ${(error as Error).message}`);
  }
  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}

/**
 * 一键卸载所有推荐 MCP
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function handleUninstallAll(servers: McpServer[]): Promise<void> {
  console.log();
  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: `确定要卸载全部 ${servers.length} 个推荐 MCP 服务吗？`,
      default: false,
    },
  ]);

  if (!confirm) return;

  const spinner = ora('正在卸载 MCP 服务...').start();
  try {
    for (const server of servers) {
      spinner.text = `正在卸载 ${server.name}...`;
      mcpService.uninstallServer(server.id);
    }
    spinner.succeed(`成功卸载 ${servers.length} 个 MCP 服务`);
  } catch (error) {
    spinner.fail(`卸载失败: ${(error as Error).message}`);
  }
  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}

/**
 * 安装单个 MCP 服务
 */
async function handleInstallOne(server: McpServer): Promise<void> {
  console.log();

  // eslint-disable-next-line prefer-const
  let userEnv: Record<string, string> = {};

  // 检查是否需要 API Key
  if (server.requiredEnv && server.requiredEnv.length > 0) {
    console.log(theme.warning('⚠️  此服务需要配置 API Key'));
    console.log();

    if (server.apiKeyUrl) {
      console.log(
        theme.info(`📌 获取 API Key: ${theme.dim(server.apiKeyUrl)}`),
      );
      console.log();
    }

    // 询问用户是否现在配置
    const { configureNow } = await inquirer.prompt([
      {
        type: 'list',
        name: 'configureNow',
        message: '请选择：',
        choices: [
          { name: '💡 现在输入 API Key', value: 'yes' },
          {
            name: '⏭️  暂时跳过（稍后手动配置 ~/.claude.json）',
            value: 'skip',
          },
          { name: '❌ 取消安装', value: 'cancel' },
        ],
      },
    ]);

    if (configureNow === 'cancel') {
      showInfo('已取消安装');
      console.log();
      await inquirer.prompt([
        { type: 'input', name: 'continue', message: '按回车键继续...' },
      ]);
      return;
    }

    if (configureNow === 'yes') {
      console.log();
      // 逐个输入必需的环境变量
      for (const envKey of server.requiredEnv) {
        const { value } = await inquirer.prompt([
          {
            type: 'password',
            name: 'value',
            message: `请输入 ${envKey}:`,
            mask: '*',
          },
        ]);
        userEnv[envKey] = value;
      }
    }
  }

  console.log();
  const spinner = ora(`正在安装 ${server.name}...`).start();

  try {
    mcpService.installServer(server, userEnv);
    spinner.succeed(`${server.name} 安装成功`);

    // 提示信息
    if (server.requiredEnv && server.requiredEnv.length > 0) {
      if (Object.keys(userEnv).length === 0) {
        console.log();
        showWarning(
          `请在 ~/.claude.json 中手动配置 ${server.requiredEnv.join(', ')}`,
        );
      } else {
        console.log();
        showInfo('API Key 已配置，重启 Claude Code 后生效');
      }
    }
  } catch (error) {
    spinner.fail(`安装失败: ${(error as Error).message}`);
  }

  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}

/**
 * 卸载单个 MCP 服务
 */
async function handleUninstallOne(server: McpServer): Promise<void> {
  console.log();
  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: `确定要卸载 ${server.name} 吗？`,
      default: false,
    },
  ]);

  if (!confirm) return;

  const spinner = ora(`正在卸载 ${server.name}...`).start();

  try {
    mcpService.uninstallServer(server.id);
    spinner.succeed(`${server.name} 卸载成功`);
  } catch (error) {
    spinner.fail(`卸载失败: ${(error as Error).message}`);
  }

  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}
