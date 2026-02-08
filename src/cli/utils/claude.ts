/**
 * Claude Code 检测工具
 */
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Claude 安装信息
 */
export interface ClaudeInstallInfo {
  installed: boolean;
  version?: string;
  installMethod?: 'npm' | 'official' | 'homebrew' | 'unknown';
  binaryPath?: string;
}

/**
 * 缓存的安装信息
 */
let cachedInfo: ClaudeInstallInfo | null = null;
let lastCheckTime: number = 0;
const CACHE_DURATION = 5000; // 缓存 5 秒

/**
 * 执行带超时的命令
 */
function execSyncWithTimeout(
  command: string,
  timeoutMs: number = 2000,
): string {
  try {
    return execSync(command, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'ignore'],
      timeout: timeoutMs,
    }).trim();
  } catch {
    return '';
  }
}

/**
 * 检测 Claude Code 安装状态（同步版本，用于快速获取）
 */
function detectClaudeInstallationSync(): ClaudeInstallInfo {
  try {
    // 1. 快速检查命令是否存在（缩短超时时间）
    const whichResult = execSyncWithTimeout('which claude', 1000);

    if (!whichResult) {
      return { installed: false };
    }

    // 2. 先检测安装方式（通过文件路径快速判断，不需要执行命令）
    let installMethod: 'npm' | 'official' | 'homebrew' | 'unknown' = 'unknown';

    // 检查是否通过官方脚本安装（最快，只需要检查文件）
    const officialPaths = [
      path.join(os.homedir(), '.local/bin/claude'),
      path.join(os.homedir(), '.claude/bin/claude'),
    ];

    for (const officialPath of officialPaths) {
      if (whichResult === officialPath || fs.existsSync(officialPath)) {
        installMethod = 'official';
        break;
      }
    }

    // 检查是否通过 npm 安装（可能较慢，放在后面）
    if (installMethod === 'unknown' && whichResult.includes('node_modules')) {
      installMethod = 'npm';
    }

    // 检查是否通过 Homebrew 安装（macOS）
    if (
      installMethod === 'unknown' &&
      process.platform === 'darwin' &&
      whichResult.includes('homebrew')
    ) {
      installMethod = 'homebrew';
    }

    // 3. 获取版本（可能较慢，但需要显示，使用较短超时）
    let version: string | undefined;
    try {
      const versionOutput = execSyncWithTimeout('claude --version', 1500);
      if (versionOutput) {
        // 提取版本号，可能格式: "claude version 1.2.3" 或 "1.2.3"
        const versionMatch = versionOutput.match(/(\d+\.\d+\.\d+)/);
        version = versionMatch ? versionMatch[1] : versionOutput;
      }
    } catch {
      version = undefined;
    }

    return {
      installed: true,
      version,
      installMethod,
      binaryPath: whichResult,
    };
  } catch {
    return { installed: false };
  }
}

/**
 * 格式化安装方式显示文本
 */
export function formatInstallMethod(
  method?: 'npm' | 'official' | 'homebrew' | 'unknown',
): string {
  switch (method) {
    case 'npm':
      return 'npm 全局安装';
    case 'official':
      return '官方脚本安装';
    case 'homebrew':
      return 'Homebrew 安装';
    case 'unknown':
    default:
      return '未知方式';
  }
}

/**
 * 检测 Claude Code 安装状态（带缓存）
 */
export function detectClaudeInstallation(): ClaudeInstallInfo {
  const now = Date.now();

  // 如果缓存有效，直接返回缓存
  if (cachedInfo && now - lastCheckTime < CACHE_DURATION) {
    return cachedInfo;
  }

  // 执行检测
  cachedInfo = detectClaudeInstallationSync();
  lastCheckTime = now;

  return cachedInfo;
}

/**
 * 获取缓存的安装信息（如果有），不会触发新的检测
 */
export function getCachedClaudeInfo(): ClaudeInstallInfo | null {
  return cachedInfo;
}

/**
 * 强制刷新缓存
 */
export function refreshClaudeInstallation(): ClaudeInstallInfo {
  cachedInfo = detectClaudeInstallationSync();
  lastCheckTime = Date.now();
  return cachedInfo;
}

/**
 * 清除缓存（在安装/卸载后调用）
 */
export function clearClaudeCache(): void {
  cachedInfo = null;
  lastCheckTime = 0;
}

/**
 * 格式化安装信息显示文本
 */
export function formatClaudeStatus(info: ClaudeInstallInfo): string {
  if (!info.installed) {
    return '未安装';
  }

  const parts: string[] = ['已安装'];

  if (info.version) {
    parts.push(`v${info.version}`);
  }

  if (info.installMethod) {
    parts.push(`(${formatInstallMethod(info.installMethod)})`);
  }

  return parts.join(' ');
}
