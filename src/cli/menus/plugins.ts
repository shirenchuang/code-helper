/**
 * 插件市场菜单
 */
import { execSync } from 'child_process';
import fs from 'fs';
import inquirer from 'inquirer';
import ora from 'ora';
import os from 'os';
import path from 'path';
import { MarketplaceService } from '../services/marketplace';
import type { Market } from '../types/marketplace';
import {
  createBoxTitle,
  showHeader,
  showInfo,
  showWarning,
  theme,
} from '../ui';

/**
 * 执行 Claude 命令
 */
function execClaude(command: string): string {
  try {
    return execSync(`claude ${command}`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (error: any) {
    throw new Error(`执行命令失败: ${error.message}\n${error.stderr || ''}`);
  }
}

/**
 * 市场插件信息接口
 */
interface MarketplacePlugin {
  id: string;
  name: string;
  description: string;
  marketplace: string;
  category?: string;
  recommended?: boolean;
  version?: string;
  installedVersion?: string;
  hasUpdate?: boolean;
}

/**
 * 已安装插件信息
 */
interface InstalledPlugin {
  name: string; // 格式：pluginId@marketplace
  version: string;
  enabled: boolean;
}

/**
 * 插件状态
 */
type PluginStatus = 'not_installed' | 'enabled' | 'disabled';

// 市场服务实例
const marketplaceService = new MarketplaceService();

/**
 * 获取已安装的插件列表
 */
function getInstalledPlugins(): InstalledPlugin[] {
  try {
    const output = execClaude('plugin list');
    const plugins: InstalledPlugin[] = [];
    const lines = output.split('\n');
    let currentPlugin: Partial<InstalledPlugin> = {};

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('❯ ')) {
        if (currentPlugin.name) {
          plugins.push(currentPlugin as InstalledPlugin);
        }
        currentPlugin = { name: trimmed.substring(2).trim() };
      } else if (trimmed.startsWith('Version:')) {
        currentPlugin.version = trimmed.substring(8).trim();
      } else if (trimmed.startsWith('Status:')) {
        currentPlugin.enabled = trimmed.includes('enabled');
      }
    }

    if (currentPlugin.name) {
      plugins.push(currentPlugin as InstalledPlugin);
    }

    return plugins;
  } catch (error) {
    return [];
  }
}

/**
 * 获取插件状态
 */
function getPluginStatus(
  pluginFullName: string,
  installedPlugins: InstalledPlugin[],
): PluginStatus {
  const installed = installedPlugins.find((p) => p.name === pluginFullName);
  if (!installed) return 'not_installed';
  return installed.enabled ? 'enabled' : 'disabled';
}

/**
 * 获取状态显示文本
 */
function getStatusText(status: PluginStatus): string {
  switch (status) {
    case 'not_installed':
      return theme.dim('[未安装]');
    case 'enabled':
      return theme.success('[已启用]');
    case 'disabled':
      return theme.warning('[已禁用]');
  }
}

/**
 * 确保默认市场已添加
 */
async function ensureDefaultMarkets(markets: Market[]): Promise<void> {
  for (const market of markets) {
    if (market.default) {
      const isInstalled = await marketplaceService.isMarketInstalled(
        market.source,
        market.name,
      );
      if (!isInstalled) {
        try {
          await marketplaceService.addMarket(market);
        } catch (error) {
          // 静默忽略错误
        }
      }
    }
  }
}

/**
 * 显示插件市场主菜单 - 市场选择
 */
export async function showPluginsMenu(): Promise<void> {
  // 加载市场列表
  const spinner = ora('正在加载插件市场...').start();
  const markets = await marketplaceService.fetchMarkets();

  // 确保默认市场已添加
  await ensureDefaultMarkets(markets);

  // 获取已安装的市场
  const installedMarkets = await marketplaceService.getInstalledMarkets();

  spinner.stop();

  while (true) {
    showHeader();
    console.log(createBoxTitle('插件市场'));
    console.log();
    console.log(theme.primary('📦 可用市场：'));
    console.log();
    console.log(theme.dim('↑↓ 选择 | Enter 确认'));
    console.log();

    // 构建市场选项列表
    const marketChoices = markets.map((market) => {
      // 通过源地址或名称匹配已安装的市场
      const isInstalled = installedMarkets.some((m) => {
        // 源地址匹配
        if (m.source) {
          const normalizedSource = market.source.replace(/\.git$/, '');
          const normalizedInstalled = m.source.replace(/\.git$/, '');
          if (normalizedInstalled === normalizedSource) {
            return true;
          }
          if (normalizedInstalled.includes(market.name)) {
            return true;
          }
        }
        // 名称匹配（处理 -dev 后缀）
        const baseMarketName = market.name.replace(/-dev$/, '');
        const baseInstalledName = m.name.replace(/-dev$/, '');
        return baseMarketName === baseInstalledName;
      });
      const statusIcon = isInstalled ? theme.success('✓') : theme.dim('•');
      const categoryLabel = getCategoryLabel(market.category);

      return {
        name: `  ${statusIcon} [${categoryLabel}] ${market.name} - ${theme.dim(
          market.description,
        )}`,
        value: { type: 'market', market },
      };
    });

    const choices = [
      ...marketChoices,
      new inquirer.Separator(),
      {
        name: `  ${theme.info('🔄')} 刷新市场列表`,
        value: { type: 'refresh' },
      },
      {
        name: `  ${theme.info('⬆️')}  更新所有市场`,
        value: { type: 'update_all_markets' },
      },
      new inquirer.Separator(),
      {
        name: `  ${theme.dim('<-')} 返回`,
        value: { type: 'back' },
      },
      {
        name: `  ${theme.dim('X')}  退出`,
        value: { type: 'exit' },
      },
    ];

    const { selection } = await inquirer.prompt([
      {
        type: 'list',
        name: 'selection',
        message: '请选择市场：',
        pageSize: 15,
        choices,
      },
    ]);

    if (selection.type === 'back') {
      return;
    }

    if (selection.type === 'exit') {
      process.exit(0);
    }

    if (selection.type === 'refresh') {
      const refreshSpinner = ora('正在刷新市场列表...').start();
      const newMarkets = await marketplaceService.refreshMarkets();
      markets.length = 0;
      markets.push(...newMarkets);
      refreshSpinner.succeed('市场列表已刷新');
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 800);
      });
      continue;
    }

    if (selection.type === 'update_all_markets') {
      const updateSpinner = ora('正在更新所有市场...').start();
      try {
        await marketplaceService.updateAllMarkets();
        updateSpinner.succeed('所有市场已更新');
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 1000);
        });
      } catch (error: any) {
        updateSpinner.fail(`更新失败: ${error.message}`);
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 1500);
        });
      }
      continue;
    }

    if (selection.type === 'market') {
      await showMarketPlugins(selection.market);
    }
  }
}

/**
 * 获取分类标签
 */
function getCategoryLabel(category: string): string {
  switch (category) {
    case 'official':
      return theme.success('官方');
    case 'team':
      return theme.info('团队');
    case 'experimental':
      return theme.warning('实验');
    default:
      return theme.dim('其他');
  }
}

/**
 * 显示市场的插件列表
 */
async function showMarketPlugins(market: Market): Promise<void> {
  // 确保市场已添加（通过源地址和名称双重匹配）
  const isInstalled = await marketplaceService.isMarketInstalled(
    market.source,
    market.name,
  );
  if (!isInstalled) {
    const addSpinner = ora('正在添加市场...').start();
    try {
      await marketplaceService.addMarket(market);
      addSpinner.succeed('市场添加成功');
    } catch (error: any) {
      addSpinner.fail(`市场添加失败: ${error.message}`);
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 2000);
      });
      return;
    }
    await new Promise<void>((resolve) => {
      setTimeout(() => resolve(), 800);
    });
  }

  // 获取市场在 Claude CLI 中的实际名称
  const installedMarketName = await marketplaceService.getInstalledMarketName(
    market.source,
    market.name,
  );
  if (!installedMarketName) {
    showWarning('无法找到已安装的市场');
    return;
  }

  // 加载插件列表（使用实际的市场名称）
  const loadingSpinner = ora('正在加载插件列表...').start();
  const marketplacePlugins = await marketplaceService.getMarketPlugins(
    installedMarketName,
  );
  let installedPlugins = getInstalledPlugins();
  loadingSpinner.stop();

  while (true) {
    showHeader();
    console.log(createBoxTitle(`${market.name} 插件市场`));
    console.log();
    console.log(`${theme.dim('描述:')} ${market.description}`);
    console.log(`${theme.dim('源地址:')} ${market.source}`);
    console.log();
    console.log(theme.primary('📦 可用插件：'));
    console.log();
    console.log(theme.dim('↑↓ 选择 | Enter 确认'));
    console.log();

    // 构建插件选项列表
    const pluginStatuses = new Map<string, PluginStatus>();
    for (const p of marketplacePlugins) {
      const pluginFullName = `${p.id}@${p.marketplace}`;
      pluginStatuses.set(
        pluginFullName,
        getPluginStatus(pluginFullName, installedPlugins),
      );
    }

    const pluginChoices = marketplacePlugins.map((p) => {
      const pluginFullName = `${p.id}@${p.marketplace}`;
      const status = pluginStatuses.get(pluginFullName)!;
      const statusText = getStatusText(status);
      const updateBadge = p.hasUpdate ? theme.warning(' (有更新)') : '';
      return {
        name: `  ${statusText} ${p.name}${updateBadge} - ${theme.dim(
          p.description,
        )}`,
        value: { type: 'plugin', plugin: p, status },
      };
    });

    // 检查是否有可更新的插件
    const hasUpdatablePlugins = marketplacePlugins.some(
      (p) =>
        p.hasUpdate &&
        pluginStatuses.get(`${p.id}@${p.marketplace}`) !== 'not_installed',
    );

    const choices = [
      ...pluginChoices,
      new inquirer.Separator(),
      {
        name: `  ${theme.success('⚡')} 一键安装全部`,
        value: { type: 'install_all' },
      },
      ...(hasUpdatablePlugins
        ? [
            {
              name: `  ${theme.info('⬆️')}  更新所有已安装插件`,
              value: { type: 'update_all_plugins' },
            },
          ]
        : []),
      {
        name: `  ${theme.info('🔄')} 更新此市场`,
        value: { type: 'update_market' },
      },
      new inquirer.Separator(),
      {
        name: `  ${theme.dim('<-')} 返回`,
        value: { type: 'back' },
      },
      {
        name: `  ${theme.dim('X')}  退出`,
        value: { type: 'exit' },
      },
    ];

    const { selection } = await inquirer.prompt([
      {
        type: 'list',
        name: 'selection',
        message: '请选择插件：',
        pageSize: 15,
        choices,
      },
    ]);

    if (selection.type === 'back') {
      return;
    }

    if (selection.type === 'exit') {
      process.exit(0);
    }

    if (selection.type === 'install_all') {
      await handleInstallAll(marketplacePlugins);
      // 刷新插件状态
      installedPlugins = getInstalledPlugins();
      continue;
    }

    if (selection.type === 'update_all_plugins') {
      const updateSpinner = ora('正在更新所有已安装的插件...').start();
      try {
        const pluginsToUpdate = marketplacePlugins.filter(
          (p) =>
            p.hasUpdate &&
            pluginStatuses.get(`${p.id}@${p.marketplace}`) !== 'not_installed',
        );
        for (const plugin of pluginsToUpdate) {
          const pluginFullName = `${plugin.id}@${plugin.marketplace}`;
          updateSpinner.text = `正在更新 ${plugin.name}...`;
          await marketplaceService.updatePlugin(pluginFullName);
        }
        updateSpinner.succeed('所有插件已更新');
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 1000);
        });
        // 刷新插件列表和状态
        installedPlugins = getInstalledPlugins();
      } catch (error: any) {
        updateSpinner.fail(`更新失败: ${error.message}`);
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 1500);
        });
      }
      continue;
    }

    if (selection.type === 'update_market') {
      const updateSpinner = ora(`正在更新市场 ${market.name}...`).start();
      try {
        await marketplaceService.updateMarket(installedMarketName);
        updateSpinner.succeed('市场已更新');
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 1000);
        });
        // 刷新插件列表
        const updatedPlugins = await marketplaceService.getMarketPlugins(
          installedMarketName,
        );
        marketplacePlugins.length = 0;
        marketplacePlugins.push(...updatedPlugins);
        installedPlugins = getInstalledPlugins();
      } catch (error: any) {
        updateSpinner.fail(`更新失败: ${error.message}`);
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), 1500);
        });
      }
      continue;
    }

    if (selection.type === 'plugin') {
      await showPluginDetail(selection.plugin, selection.status);
      // 操作后刷新插件状态
      installedPlugins = getInstalledPlugins();
    }
  }
}

/**
 * 显示插件详情页
 */
async function showPluginDetail(
  plugin: MarketplacePlugin,
  initialStatus: PluginStatus,
): Promise<void> {
  const pluginFullName = `${plugin.id}@${plugin.marketplace}`;
  let needRefresh = true; // 首次进入需要刷新状态
  let currentStatus = initialStatus;

  while (true) {
    showHeader();
    console.log(createBoxTitle(`插件详情：${plugin.id}`));
    console.log();

    // 显示插件信息
    console.log(`  ${theme.primary('名称：')} ${plugin.name}`);
    console.log(
      `  ${theme.primary('分类：')} ${theme.info(
        plugin.category || 'development',
      )}`,
    );
    console.log(`  ${theme.primary('描述：')} ${plugin.description}`);
    console.log();

    // 获取最新状态（只在需要时刷新）
    if (needRefresh) {
      const spinner = ora('正在获取插件状态...').start();
      const installedPlugins = getInstalledPlugins();
      currentStatus = getPluginStatus(pluginFullName, installedPlugins);
      spinner.stop();
      needRefresh = false;
    }
    const status = currentStatus;

    // 显示状态
    if (status === 'not_installed') {
      console.log(`  ${theme.primary('状态：')} ${theme.dim('[未安装]')}`);
    } else {
      console.log(`  ${theme.primary('状态：')} ${theme.success('[已安装]')}`);
      if (plugin.installedVersion) {
        console.log(
          `  ${theme.primary('当前版本：')} ${plugin.installedVersion}`,
        );
      }
      if (plugin.version) {
        console.log(`  ${theme.primary('市场版本：')} ${plugin.version}`);
      }
      if (plugin.hasUpdate) {
        console.log(`  ${theme.warning('⬆️  有新版本可用')}`);
      }
      console.log(
        `  ${theme.primary('启用状态：')} ${
          status === 'enabled'
            ? theme.success('[已启用]')
            : theme.warning('[已禁用]')
        }`,
      );
    }

    console.log();
    console.log(theme.dim('↑↓ 选择 | Enter 确认'));
    console.log();

    // 根据状态构建操作选项
    let actionChoices: any[] = [];

    if (status === 'not_installed') {
      actionChoices = [
        {
          name: `  ${theme.success('>')}   安装插件`,
          value: 'install',
        },
      ];
    } else if (status === 'enabled') {
      actionChoices = [
        ...(plugin.hasUpdate
          ? [
              {
                name: `  ${theme.info('⬆️')}   更新插件`,
                value: 'update',
              },
            ]
          : []),
        {
          name: `  ${theme.warning('>')}   禁用插件`,
          value: 'disable',
        },
        {
          name: `  ${theme.error('*')}   卸载插件`,
          value: 'uninstall',
        },
      ];
    } else if (status === 'disabled') {
      actionChoices = [
        ...(plugin.hasUpdate
          ? [
              {
                name: `  ${theme.info('⬆️')}   更新插件`,
                value: 'update',
              },
            ]
          : []),
        {
          name: `  ${theme.success('>')}   启用插件`,
          value: 'enable',
        },
        {
          name: `  ${theme.error('*')}   卸载插件`,
          value: 'uninstall',
        },
      ];
    }

    const choices = [
      ...actionChoices,
      new inquirer.Separator(),
      {
        name: `  ${theme.dim('<-')} 返回`,
        value: 'back',
      },
      {
        name: `  ${theme.dim('X')}  退出`,
        value: 'exit',
      },
    ];

    const { action } = await inquirer.prompt([
      {
        type: 'list',
        name: 'action',
        message: '请选择操作：',
        pageSize: 10,
        choices,
      },
    ]);

    if (action === 'back') {
      return;
    }

    if (action === 'exit') {
      process.exit(0);
    }

    // 执行操作
    await executePluginAction(action, plugin, pluginFullName);
    // 操作后需要刷新状态
    needRefresh = true;
  }
}

/**
 * 执行插件操作
 */
async function executePluginAction(
  action: string,
  plugin: MarketplacePlugin,
  pluginFullName: string,
): Promise<void> {
  const spinner = ora();

  try {
    switch (action) {
      case 'install':
        console.log();
        console.log(`$ claude plugin install ${pluginFullName}`);
        spinner.start(`${theme.success('+')} 正在安装插件...`);
        execClaude(`plugin install ${pluginFullName}`);
        spinner.succeed(`${theme.success('+')} 插件安装成功`);
        break;

      case 'enable':
        console.log();
        console.log(`$ claude plugin enable ${pluginFullName}`);
        spinner.start(`${theme.success('+')} 正在启用插件...`);
        execClaude(`plugin enable ${pluginFullName}`);
        spinner.succeed(`${theme.success('+')} 插件已启用`);
        break;

      case 'disable':
        console.log();
        console.log(`$ claude plugin disable ${pluginFullName}`);
        spinner.start(`${theme.warning('*')} 正在禁用插件...`);
        execClaude(`plugin disable ${pluginFullName}`);
        spinner.succeed(`${theme.warning('*')} 插件已禁用`);
        break;

      case 'update':
        console.log();
        console.log(`$ claude plugin update ${pluginFullName}`);
        spinner.start(`${theme.info('⬆️')}  正在更新插件...`);
        await marketplaceService.updatePlugin(pluginFullName);
        spinner.succeed(`${theme.success('⬆️')}  插件已更新`);
        break;

      case 'uninstall': {
        console.log();
        const { confirm } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'confirm',
            message: `确定要卸载插件 "${plugin.name}" 吗？`,
            default: false,
          },
        ]);
        if (confirm) {
          console.log(`$ claude plugin uninstall ${pluginFullName}`);
          spinner.start(`${theme.error('-')} 正在卸载插件...`);

          // 尝试不同的 scope
          let uninstalled = false;
          const scopes = ['user', 'project', 'local'];

          for (const scope of scopes) {
            try {
              execClaude(`plugin uninstall ${pluginFullName} --scope ${scope}`);
              uninstalled = true;
              break;
            } catch (e: any) {
              // 如果是 scope 不匹配的错误，继续尝试下一个
              if (!e.message.includes('scope')) {
                throw e;
              }
            }
          }

          if (uninstalled) {
            spinner.succeed(`${theme.error('-')} 插件已卸载`);
          } else {
            spinner.fail('CLI 卸载失败');
            console.log();
            showWarning('Claude CLI 无法卸载此插件（已知 bug）');

            // 提供手动清理选项
            const { manualClean } = await inquirer.prompt([
              {
                type: 'confirm',
                name: 'manualClean',
                message: '是否手动清理配置文件来完成卸载？',
                default: true,
              },
            ]);

            if (manualClean) {
              try {
                const settingsPath = path.join(
                  os.homedir(),
                  '.claude',
                  'settings.json',
                );
                const settings = JSON.parse(
                  fs.readFileSync(settingsPath, 'utf-8'),
                );

                // 移除 enabledPlugins 中的相关条目
                if (settings.enabledPlugins) {
                  const keysToRemove = Object.keys(
                    settings.enabledPlugins,
                  ).filter((key) => key.startsWith(`${plugin.id}@`));
                  for (const key of keysToRemove) {
                    delete settings.enabledPlugins[key];
                  }
                }

                fs.writeFileSync(
                  settingsPath,
                  JSON.stringify(settings, null, 2),
                );
                console.log(theme.success('✓ 已从配置中移除插件'));
                showInfo('重启 Claude Code 后生效');
              } catch (e) {
                showWarning('手动清理失败，请手动编辑 ~/.claude/settings.json');
              }
            } else {
              showInfo('建议：使用"禁用插件"来停用此插件');
            }
          }
        }
        break;
      }
    }
  } catch (error: any) {
    spinner.fail(`操作失败: ${error.message}`);
  }

  // 短暂停留让用户看到结果
  await new Promise<void>((resolve) => {
    setTimeout(() => resolve(), 800);
  });
}

/**
 * 一键安装全部推荐插件
 */
async function handleInstallAll(
  marketplacePlugins: MarketplacePlugin[],
): Promise<void> {
  console.log();

  const recommendedPlugins = marketplacePlugins.filter((p) => p.recommended);

  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: `确定要安装全部 ${recommendedPlugins.length} 个推荐插件吗？`,
      default: true,
    },
  ]);

  if (!confirm) return;

  const spinner = ora('正在安装插件...').start();

  try {
    for (const plugin of recommendedPlugins) {
      const pluginFullName = `${plugin.id}@${plugin.marketplace}`;
      spinner.text = `正在安装 ${plugin.name}...`;

      const installedPlugins = getInstalledPlugins();
      const installed = installedPlugins.find((p) => p.name === pluginFullName);

      if (installed) {
        if (!installed.enabled) {
          execClaude(`plugin enable ${pluginFullName}`);
        }
      } else {
        execClaude(`plugin install ${pluginFullName}`);
      }
    }

    spinner.succeed(`成功安装 ${recommendedPlugins.length} 个推荐插件`);
    console.log();
    showInfo('插件已生效，无需重启 Claude Code');
  } catch (error) {
    spinner.fail(`安装失败: ${(error as Error).message}`);
  }

  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}
