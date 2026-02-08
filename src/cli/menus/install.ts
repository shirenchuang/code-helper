/**
 * 安装 Claude Code 菜单
 */
import { execSync } from 'child_process';
import inquirer from 'inquirer';
import net from 'net';
import ora from 'ora';
import {
  createBoxTitle,
  showError,
  showHeader,
  showInfo,
  showSuccess,
  showWarning,
  theme,
} from '../ui';
import { commandExists, executeCommand } from '../utils/exec';
import { detectPlatform, PlatformInfo } from '../utils/platform';

// 常见代理端口
const COMMON_PROXY_PORTS = [
  { port: 7890, name: 'Clash' },
  { port: 7891, name: 'Clash (SOCKS)' },
  { port: 1087, name: 'V2RayU' },
  { port: 1086, name: 'V2RayU (SOCKS)' },
  { port: 8118, name: 'Privoxy' },
  { port: 1080, name: 'SOCKS5' },
  { port: 8080, name: 'HTTP Proxy' },
  { port: 9090, name: 'Clash Dashboard' },
];

/**
 * 安装方式
 */
interface InstallMethod {
  name: string;
  command: string;
  description: string;
  platforms: string[];
  recommended?: boolean;
}

/**
 * 可用的安装方式
 */
const INSTALL_METHODS: InstallMethod[] = [
  {
    name: '官方脚本安装',
    command: 'temp=$(mktemp) && trap "rm -f $temp" EXIT && curl -fsSL https://claude.ai/install.sh -o "$temp" && bash "$temp"',
    description: '需要代理或外网访问',
    platforms: ['darwin', 'linux'],
    recommended: true,
  },
  {
    name: 'npm 安装',
    command: 'npm install -g @anthropic-ai/claude-code',
    description: '无需翻墙',
    platforms: ['darwin', 'linux', 'win32'],
  },
  {
    name: '官方脚本安装 (Windows)',
    command: 'irm https://claude.ai/install.ps1 | iex',
    description: '需要代理或外网访问',
    platforms: ['win32'],
    recommended: true,
  },
  {
    name: 'WinGet 安装',
    command: 'winget install Anthropic.ClaudeCode',
    description: '适用于 Windows',
    platforms: ['win32'],
  },
];

/**
 * 获取当前平台可用的安装方式
 */
function getAvailableMethods(platform: PlatformInfo): InstallMethod[] {
  return INSTALL_METHODS.filter((method) =>
    method.platforms.includes(platform.os),
  );
}

/**
 * 检测端口是否开放
 */
function checkPort(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(500);

    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });

    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });

    socket.connect(port, host);
  });
}

/**
 * 检测系统代理设置
 */
function getSystemProxy(): { host: string; port: number } | null {
  // 先检查环境变量
  const httpProxy = process.env.http_proxy || process.env.HTTP_PROXY;
  const httpsProxy = process.env.https_proxy || process.env.HTTPS_PROXY;
  const proxy = httpsProxy || httpProxy;

  if (proxy) {
    try {
      const url = new URL(proxy);
      return { host: url.hostname, port: parseInt(url.port) || 80 };
    } catch {
      // 忽略解析错误
    }
  }

  // macOS: 尝试获取系统代理设置
  if (process.platform === 'darwin') {
    try {
      const output = execSync('networksetup -getwebproxy "Wi-Fi"', {
        encoding: 'utf-8',
        timeout: 3000,
      });
      const enabledMatch = output.match(/Enabled:\s*(Yes|No)/i);
      const serverMatch = output.match(/Server:\s*(\S+)/);
      const portMatch = output.match(/Port:\s*(\d+)/);

      if (
        enabledMatch?.[1].toLowerCase() === 'yes' &&
        serverMatch &&
        portMatch
      ) {
        return { host: serverMatch[1], port: parseInt(portMatch[1]) };
      }
    } catch {
      // 忽略错误
    }
  }

  return null;
}

/**
 * 检测本机可用的代理端口
 */
async function detectProxyPorts(): Promise<{ port: number; name: string }[]> {
  const availablePorts: { port: number; name: string }[] = [];

  // 并行检测所有常见端口
  const results = await Promise.all(
    COMMON_PROXY_PORTS.map(async ({ port, name }) => {
      const isOpen = await checkPort(port);
      return { port, name, isOpen };
    }),
  );

  for (const result of results) {
    if (result.isOpen) {
      availablePorts.push({ port: result.port, name: result.name });
    }
  }

  return availablePorts;
}

/**
 * 判断是否为网络错误
 */
function isNetworkError(errorMessage: string): boolean {
  const networkErrorPatterns = [
    'syntax error',
    '<!DOCTYPE',
    '<html',
    'Could not resolve host',
    'Connection refused',
    'Network is unreachable',
    'Operation timed out',
    'SSL',
    'SSL_connect',
    'SSL_ERROR',
    'LibreSSL',
    'certificate',
    'ENOTFOUND',
    'ECONNREFUSED',
    'ETIMEDOUT',
    'ECONNRESET',
  ];

  return networkErrorPatterns.some((pattern) =>
    errorMessage.toLowerCase().includes(pattern.toLowerCase()),
  );
}

/**
 * 格式化友好的错误信息
 */
function formatErrorMessage(error: Error): string {
  const errorMsg = error.message;

  // 检测是网络错误
  if (isNetworkError(errorMsg)) {
    return '网络连接失败，该安装方式需要能够访问外网';
  }

  // 其他错误只显示前两行
  const lines = errorMsg.split('\n').filter((line) => line.trim());
  if (lines.length > 2) {
    return (
      lines.slice(0, 2).join('\n') +
      `\n${theme.dim(`... 省略 ${lines.length - 2} 行`)}`
    );
  }

  return errorMsg;
}

/**
 * 需要外网访问的命令
 */
function needsExternalNetwork(command: string): boolean {
  return command.includes('claude.ai');
}

/**
 * 显示安装菜单
 */
export async function showInstallMenu(): Promise<void> {
  showHeader();

  const platform = detectPlatform();

  console.log(createBoxTitle('安装 Claude Code'));
  console.log();

  showInfo(`检测到您的系统：${platform.osName} ${platform.arch}`);
  console.log();

  const availableMethods = getAvailableMethods(platform);

  const choices = availableMethods.map((method) => ({
    name: `${method.name}${
      method.recommended ? theme.success(' (推荐)') : ''
    } - ${theme.dim(method.description)}`,
    value: method,
  }));

  choices.push(new inquirer.Separator() as any);
  choices.push({
    name: `${theme.dim('<-')} 返回`,
    value: null,
  } as any);
  choices.push({
    name: `${theme.dim('X')}  退出`,
    value: 'exit',
  } as any);

  const { method } = await inquirer.prompt([
    {
      type: 'list',
      name: 'method',
      message: '请选择安装方式：',
      choices,
    },
  ]);

  if (!method) {
    return;
  }

  if (method === 'exit') {
    process.exit(0);
  }

  let proxyUrl: string | null = null;
  let finalMethod = method;

  // 如果是需要外网访问的命令，先检测代理再询问是否使用
  if (needsExternalNetwork(method.command)) {
    console.log();

    // 先检测代理
    const spinner = ora('检测本机代理...').start();

    // 先检测系统代理
    const systemProxy = getSystemProxy();
    // 再检测常见代理端口
    const detectedPorts = await detectProxyPorts();

    spinner.stop();

    const proxyChoices: any[] = [];

    // 系统代理
    if (systemProxy) {
      proxyChoices.push({
        name: `${theme.success('✓')} 系统代理 ${theme.dim(
          `(${systemProxy.host}:${systemProxy.port})`,
        )}`,
        value: `http://${systemProxy.host}:${systemProxy.port}`,
      });
    }

    // 检测到的代理端口
    for (const { port, name } of detectedPorts) {
      // 避免与系统代理重复
      if (systemProxy && systemProxy.port === port) continue;
      proxyChoices.push({
        name: `${theme.success('✓')} ${name} ${theme.dim(
          `(127.0.0.1:${port})`,
        )}`,
        value: `http://127.0.0.1:${port}`,
      });
    }

    // 检测到代理才询问是否使用
    const hasDetectedProxy = proxyChoices.length > 0;

    if (hasDetectedProxy) {
      showInfo('检测到本机代理：');
      for (const choice of proxyChoices) {
        console.log(`  ${choice.name}`);
      }
      console.log();

      const { useProxy } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'useProxy',
          message: '是否使用代理？（建议开启）',
          default: true,
        },
      ]);

      if (useProxy) {
        // 如果只有一个代理，直接使用
        if (proxyChoices.length === 1) {
          proxyUrl = proxyChoices[0].value;
        } else {
          // 多个代理让用户选择
          proxyChoices.push(new inquirer.Separator());
          proxyChoices.push({
            name: `${theme.dim('✕')} 不使用代理`,
            value: null,
          });

          const { selectedProxy } = await inquirer.prompt([
            {
              type: 'list',
              name: 'selectedProxy',
              message: '请选择代理：',
              choices: proxyChoices,
            },
          ]);

          if (selectedProxy) {
            proxyUrl = selectedProxy;
          }
        }
      }
    } else {
      // 未检测到代理，自动切换到 npm 安装
      showWarning('未检测到本机代理');
      showInfo('自动切换到 npm 安装方式（无需翻墙）');
      console.log();

      // 找到 npm 安装方式
      const npmMethod = availableMethods.find((m) =>
        m.command.includes('npm install'),
      );
      if (npmMethod) {
        finalMethod = npmMethod;
      }
    }
  }

  // 构建最终命令
  let finalCommand = finalMethod.command;
  let envVars: Record<string, string> = {};

  if (proxyUrl) {
    // 如果是 curl 命令，直接在命令中添加代理参数
    if (finalCommand.includes('curl')) {
      // 在所有 curl 后面添加代理参数（支持多个 curl）
      finalCommand = finalCommand.replace(/curl\s+/g, `curl --proxy ${proxyUrl} `);
    } else {
      // 其他命令使用环境变量
      envVars = {
        http_proxy: proxyUrl,
        https_proxy: proxyUrl,
        HTTP_PROXY: proxyUrl,
        HTTPS_PROXY: proxyUrl,
      };
    }
    showInfo(`使用代理: ${proxyUrl}`);
  }

  // 确认安装
  console.log();
  showInfo(`将执行命令: ${theme.secondary(finalCommand)}`);
  console.log();

  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: '确认执行安装？',
      default: true,
    },
  ]);

  if (!confirm) {
    return;
  }

  // 执行安装
  const spinner = ora('正在安装 Claude Code...').start();

  try {
    await executeCommand(finalCommand, envVars);

    // 验证安装是否成功
    spinner.text = '验证安装...';
    const installed = await commandExists('claude');

    if (installed) {
      spinner.succeed('Claude Code 安装成功！');
      showSuccess('您现在可以在终端中运行 claude 命令');
      console.log();
      showInfo('下一步：配置 API 密钥');
      console.log(
        theme.dim('  返回主菜单 -> 选择 "授权登录" -> 配置您的 API Key'),
      );
      console.log(theme.dim('  配置完成后即可开始使用 Claude Code'));
    } else {
      spinner.fail('安装失败');
      showError('安装命令执行完成，但未找到 claude 命令');
      console.log();
      showInfo('可能的原因：');
      console.log(theme.dim('  1. 安装过程中出现网络错误'));
      console.log(theme.dim('  2. 需要重新打开终端才能使用 claude 命令'));
      console.log(theme.dim('  3. 环境变量 PATH 未正确设置'));
      console.log();
      showInfo('建议：');
      if (proxyUrl) {
        console.log(
          theme.dim(
            '  1. 检查代理软件是否设置为【全局模式】（规则模式可能拦截 claude.ai）',
          ),
        );
        console.log(theme.dim('  2. 换用 "npm 安装" 方式（无需翻墙）'));
      } else {
        console.log(
          theme.dim('  1. 使用代理重试（选择"官方脚本安装"后开启代理选项）'),
        );
        console.log(theme.dim('  2. 换用 "npm 安装" 方式（无需翻墙）'));
      }
    }
  } catch (error) {
    spinner.fail('安装失败');
    const friendlyError = formatErrorMessage(error as Error);
    showError(friendlyError);

    // 如果是网络错误，给出额外建议
    if (isNetworkError((error as Error).message)) {
      console.log();
      showInfo('建议：');
      if (proxyUrl) {
        console.log(
          theme.dim(
            '  1. 检查代理软件是否设置为【全局模式】（规则模式可能拦截 claude.ai）',
          ),
        );
        console.log(theme.dim('  2. 尝试更换代理端口或代理软件'));
        console.log(theme.dim('  3. 换用 "npm 安装" 方式（无需翻墙）'));
      } else {
        console.log(
          theme.dim('  1. 使用代理重试（选择"官方脚本安装"后开启代理选项）'),
        );
        console.log(theme.dim('  2. 换用 "npm 安装" 方式（无需翻墙）'));
      }
    }
  }

  // 等待用户确认后返回
  await inquirer.prompt([
    {
      type: 'input',
      name: 'continue',
      message: '按回车键返回主菜单...',
    },
  ]);
}
