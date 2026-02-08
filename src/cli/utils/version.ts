/**
 * 版本检查和自动更新工具
 */
import chalk from 'chalk';
import ora from 'ora';
import { executeCommand, executeCommandQuiet } from './exec';

// 缓存文件路径（避免频繁检查）
const os = require('os');
const path = require('path');
const fs = require('fs');

const CACHE_DIR = path.join(os.homedir(), '.code-helper');
const CACHE_FILE = path.join(CACHE_DIR, 'version-check.json');
const CHECK_INTERVAL = 24 * 60 * 60 * 1000; // 24小时检查一次

interface VersionCache {
  lastCheck: number;
  latestVersion: string;
}

/**
 * 获取本地版本号
 */
function getLocalVersion(): string {
  const pkg = require('../../../package.json');
  return pkg.version;
}

/**
 * 获取远程最新版本号
 */
async function getRemoteVersion(): Promise<string | null> {
  try {
    const result = await executeCommandQuiet(
      'npm view code-helper version',
    );
    return result.trim();
  } catch (error) {
    console.error(chalk.yellow('⚠️  无法检查版本更新'));
    return null;
  }
}

/**
 * 读取版本检查缓存
 */
function readCache(): VersionCache | null {
  try {
    if (!fs.existsSync(CACHE_FILE)) {
      return null;
    }
    const content = fs.readFileSync(CACHE_FILE, 'utf-8');
    return JSON.parse(content);
  } catch {
    return null;
  }
}

/**
 * 写入版本检查缓存
 */
function writeCache(data: VersionCache): void {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2));
  } catch (error) {
    // 缓存写入失败不影响主流程
  }
}

/**
 * 比较版本号
 */
function compareVersions(v1: string, v2: string): number {
  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const part1 = parts1[i] || 0;
    const part2 = parts2[i] || 0;

    if (part1 > part2) return 1;
    if (part1 < part2) return -1;
  }

  return 0;
}

/**
 * 自动更新到最新版本
 */
async function updateToLatest(): Promise<boolean> {
  const spinner = ora('正在更新到最新版本...').start();

  try {
    await executeCommand('npm install -g code-helper@latest');
    spinner.succeed(chalk.green('✅ 更新成功！'));
    return true;
  } catch (error) {
    spinner.fail(chalk.red('❌ 更新失败'));
    console.error(chalk.red(`错误: ${error}`));
    return false;
  }
}

/**
 * 检查版本更新并自动更新
 */
export async function checkAndUpdate(
  forceCheck: boolean = false,
): Promise<void> {
  const localVersion = getLocalVersion();

  // 检查缓存，避免频繁检查
  const cache = readCache();
  const now = Date.now();

  if (!forceCheck && cache && now - cache.lastCheck < CHECK_INTERVAL) {
    // 距离上次检查不到24小时，使用缓存
    if (compareVersions(cache.latestVersion, localVersion) > 0) {
      console.log(
        chalk.yellow(
          `\n💡 提示: 有新版本 ${cache.latestVersion} 可用 (当前版本: ${localVersion})`,
        ),
      );
      console.log(chalk.gray('   下次启动时将自动更新...\n'));
    }
    return;
  }

  // 检查远程版本
  const spinner = ora('正在检查版本更新...').start();
  const remoteVersion = await getRemoteVersion();

  if (!remoteVersion) {
    spinner.stop();
    return;
  }

  // 更新缓存
  writeCache({
    lastCheck: now,
    latestVersion: remoteVersion,
  });

  // 比较版本
  if (compareVersions(remoteVersion, localVersion) > 0) {
    spinner.succeed(
      chalk.cyan(`发现新版本: ${remoteVersion} (当前版本: ${localVersion})`),
    );
    console.log(chalk.gray('正在自动更新...\n'));

    const success = await updateToLatest();

    if (success) {
      console.log(
        chalk.green('\n✨ 更新完成！请重新运行命令以使用最新版本。\n'),
      );
      process.exit(0);
    } else {
      console.log(
        chalk.yellow(
          '\n⚠️  自动更新失败，你可以手动运行: npm install -g code-helper@latest\n',
        ),
      );
    }
  } else {
    spinner.succeed(chalk.green(`当前已是最新版本 v${localVersion}`));
  }
}

/**
 * 测试更新功能（模拟有新版本）
 */
export async function testUpdate(): Promise<void> {
  const localVersion = getLocalVersion();
  console.log(chalk.cyan('\n🧪 测试模式: 模拟版本更新流程\n'));
  console.log(chalk.gray(`当前版本: ${localVersion}`));
  console.log(chalk.gray('正在检查远程版本...\n'));

  const remoteVersion = await getRemoteVersion();

  if (!remoteVersion) {
    console.log(chalk.red('❌ 无法获取远程版本'));
    return;
  }

  console.log(chalk.gray(`远程版本: ${remoteVersion}\n`));

  if (compareVersions(remoteVersion, localVersion) > 0) {
    console.log(chalk.green('✅ 远程版本更新，会触发自动更新'));
  } else if (compareVersions(remoteVersion, localVersion) === 0) {
    console.log(chalk.yellow('⚠️  远程版本与本地版本相同'));
    console.log(chalk.gray('   真实使用时不会触发更新'));
  } else {
    console.log(chalk.yellow('⚠️  本地版本高于远程版本'));
    console.log(chalk.gray('   这通常发生在本地开发时'));
  }

  console.log(
    chalk.cyan('\n💡 提示: 发布新版本后，用户首次启动时会自动更新\n'),
  );
}
