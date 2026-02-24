/**
 * 卸载 Claude Code 菜单
 */
import fs from 'fs';
import inquirer from 'inquirer';
import ora from 'ora';
import os from 'os';
import path from 'path';
import {
  createBoxTitle,
  showError,
  showHeader,
  showInfo,
  showSuccess,
  showWarning,
  theme,
} from '../ui';
import { executeCommand } from '../utils/exec';
import { detectPlatform } from '../utils/platform';

/**
 * 卸载选项
 */
enum UninstallChoice {
  PROGRAM_ONLY = 'program_only',
  COMPLETE = 'complete',
  BACK = 'back',
  EXIT = 'exit',
}

/**
 * 显示卸载菜单
 */
export async function showUninstallMenu(): Promise<void> {
  showHeader();

  console.log(createBoxTitle('卸载 Claude Code'));
  console.log();

  const { choice } = await inquirer.prompt([
    {
      type: 'list',
      name: 'choice',
      message: '请选择卸载方式：',
      choices: [
        {
          name: `仅卸载程序 ${theme.dim('(保留配置、会话和插件)')}`,
          value: UninstallChoice.PROGRAM_ONLY,
        },
        {
          name: `${theme.error('完整卸载')} ${theme.dim(
            '(删除程序、配置、会话和插件)',
          )}`,
          value: UninstallChoice.COMPLETE,
        },
        new inquirer.Separator(),
        {
          name: `${theme.dim('<-')} 返回`,
          value: UninstallChoice.BACK,
        },
        {
          name: `${theme.dim('X')}  退出`,
          value: UninstallChoice.EXIT,
        },
      ],
    },
  ]);

  switch (choice) {
    case UninstallChoice.PROGRAM_ONLY:
      await handleProgramOnlyUninstall();
      break;
    case UninstallChoice.COMPLETE:
      await handleCompleteUninstall();
      break;
    case UninstallChoice.BACK:
      return;
    case UninstallChoice.EXIT:
      process.exit(0);
  }
}

/**
 * 仅卸载程序
 */
async function handleProgramOnlyUninstall(): Promise<void> {
  console.log();
  showInfo('将仅卸载 Claude Code 程序，保留以下内容：');
  console.log(theme.dim('  - ~/.claude/ 目录（配置和会话）'));
  console.log(theme.dim('  - ~/.claude.json（MCP 配置）'));
  console.log(theme.dim('  - 已安装的插件'));
  console.log();

  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: '确认卸载 Claude Code 程序？',
      default: false,
    },
  ]);

  if (!confirm) {
    return;
  }

  const spinner = ora('正在卸载 Claude Code...').start();

  try {
    const platform = detectPlatform();

    // 尝试多种卸载方式
    let uninstalled = false;

    // 1. 尝试 npm 卸载
    try {
      await executeCommand('npm uninstall -g @anthropic-ai/claude-code');
      uninstalled = true;
    } catch {
      // npm 卸载失败，尝试其他方式
    }

    // 2. macOS 尝试 Homebrew 卸载
    if (platform.isMac && !uninstalled) {
      try {
        await executeCommand('brew uninstall --cask claude 2>/dev/null');
        uninstalled = true;
      } catch {
        // Homebrew 卸载失败
      }
    }

    // 3. 尝试删除二进制文件
    const binaryPaths = [
      '/usr/local/bin/claude',
      path.join(os.homedir(), '.local/bin/claude'),
      path.join(os.homedir(), '.claude/bin/claude'),
    ];

    for (const binPath of binaryPaths) {
      if (fs.existsSync(binPath)) {
        try {
          fs.unlinkSync(binPath);
          uninstalled = true;
        } catch {
          // 删除失败
        }
      }
    }

    if (uninstalled) {
      spinner.succeed('Claude Code 程序已卸载');
      showSuccess('配置和会话已保留，重新安装后可继续使用');
    } else {
      spinner.warn('未找到已安装的 Claude Code');
      showInfo('可能已经卸载或使用了其他安装方式');
    }
  } catch (error) {
    spinner.fail('卸载失败');
    showError((error as Error).message);
  }

  console.log();
  await inquirer.prompt([
    {
      type: 'input',
      name: 'continue',
      message: '按回车键返回...',
    },
  ]);
}

/**
 * 完整卸载
 */
async function handleCompleteUninstall(): Promise<void> {
  console.log();
  showWarning('⚠️  完整卸载将删除以下所有内容：');
  console.log(theme.error('  - Claude Code 程序'));
  console.log(theme.error('  - ~/.claude/ 目录（配置和会话）'));
  console.log(theme.error('  - ~/.claude.json（MCP 配置）'));
  console.log(theme.error('  - 已安装的插件'));
  console.log();
  showWarning('此操作不可恢复！');
  console.log();

  const { confirmFirst } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirmFirst',
      message: '确认要完整卸载 Claude Code？',
      default: false,
    },
  ]);

  if (!confirmFirst) {
    return;
  }

  const { confirmSecond } = await inquirer.prompt([
    {
      type: 'input',
      name: 'confirmSecond',
      message: '请输入 "DELETE" 确认删除：',
    },
  ]);

  if (confirmSecond !== 'DELETE') {
    showInfo('已取消卸载');
    return;
  }

  const spinner = ora('正在完整卸载 Claude Code...').start();

  try {
    const platform = detectPlatform();

    // 1. 卸载程序
    spinner.text = '卸载程序...';
    try {
      await executeCommand(
        'npm uninstall -g @anthropic-ai/claude-code 2>/dev/null || true',
      );
    } catch {
      // 忽略卸载错误，继续清理其他文件
    }

    if (platform.isMac) {
      try {
        await executeCommand(
          'brew uninstall --cask claude 2>/dev/null || true',
        );
      } catch {
        // 忽略 Homebrew 卸载错误
      }
    }

    // 删除二进制文件
    const binaryPaths = [
      '/usr/local/bin/claude',
      path.join(os.homedir(), '.local/bin/claude'),
      path.join(os.homedir(), '.claude/bin/claude'),
    ];

    for (const binPath of binaryPaths) {
      if (fs.existsSync(binPath)) {
        try {
          fs.unlinkSync(binPath);
        } catch {
          // 忽略文件删除错误（可能没有权限）
        }
      }
    }

    // 2. 删除配置目录
    spinner.text = '删除配置和会话...';
    const claudeDir = path.join(os.homedir(), '.claude');
    if (fs.existsSync(claudeDir)) {
      fs.rmSync(claudeDir, { recursive: true, force: true });
    }

    // 3. 删除 MCP 配置
    spinner.text = '删除 MCP 配置...';
    const claudeJson = path.join(os.homedir(), '.claude.json');
    if (fs.existsSync(claudeJson)) {
      fs.unlinkSync(claudeJson);
    }

    spinner.succeed('Claude Code 已完整卸载');
    showSuccess('所有程序、配置和数据已删除');
  } catch (error) {
    spinner.fail('卸载过程中出现错误');
    showError((error as Error).message);
  }

  console.log();
  await inquirer.prompt([
    {
      type: 'input',
      name: 'continue',
      message: '按回车键返回...',
    },
  ]);
}
