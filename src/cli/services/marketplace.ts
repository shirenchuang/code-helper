/**
 * 市场服务
 */
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  BUILTIN_DEFAULT_MARKETS,
  MARKETS_CONFIG_FILE,
} from '../config/constants';
import type {
  InstalledMarket,
  Market,
  MarketRegistry,
  MarketplacePlugin,
} from '../types/marketplace';
import { showWarning } from '../ui';
import { CacheManager } from '../utils/cache';

export class MarketplaceService {
  private cacheManager: CacheManager;

  constructor() {
    this.cacheManager = new CacheManager('markets');
  }

  /**
   * 获取市场列表（从本地配置文件读取）
   */
  async fetchMarkets(): Promise<Market[]> {
    try {
      // 读取本地配置文件
      if (fs.existsSync(MARKETS_CONFIG_FILE)) {
        const content = fs.readFileSync(MARKETS_CONFIG_FILE, 'utf-8');
        const data: MarketRegistry = JSON.parse(content);
        
        if (data.markets && Array.isArray(data.markets)) {
          return this.normalizeMarkets(data.markets);
        }
      }
      
      // 配置文件不存在，使用内置默认配置
      showWarning('使用内置默认市场配置');
      return BUILTIN_DEFAULT_MARKETS;
    } catch (error) {
      // 读取失败，使用内置默认配置
      showWarning('读取配置文件失败，使用内置默认市场配置');
      return BUILTIN_DEFAULT_MARKETS;
    }
  }

  /**
   * 标准化市场数据（移除内部字段）
   */
  private normalizeMarkets(rawMarkets: any[]): Market[] {
    return rawMarkets.map((market) => ({
      name: market.name,
      source: market.source,
      description: market.description,
      category: market.category,
      recommended: market.recommended || false,
      default: market.default || false,
    }));
  }

  /**
   * 获取已安装的市场列表
   */
  async getInstalledMarkets(): Promise<InstalledMarket[]> {
    try {
      const output = this.execClaude('plugin marketplace list');
      return this.parseMarketplaceList(output);
    } catch (error) {
      return [];
    }
  }

  /**
   * 检查市场是否已安装（通过源地址或名称匹配）
   */
  async isMarketInstalled(
    marketSource: string,
    marketName?: string,
  ): Promise<boolean> {
    const installed = await this.getInstalledMarkets();
    const normalizedSource = marketSource.replace(/\.git$/, '');

    return installed.some((m) => {
      // 1. 尝试源地址匹配
      if (m.source) {
        const normalizedInstalled = m.source.replace(/\.git$/, '');
        if (normalizedInstalled === normalizedSource) {
          return true;
        }
        // 如果源地址包含市场名称，也认为匹配
        if (marketName && normalizedInstalled.includes(marketName)) {
          return true;
        }
      }

      // 2. 尝试名称匹配
      if (marketName) {
        const baseMarketName = marketName.replace(/-dev$/, '');
        const baseInstalledName = m.name.replace(/-dev$/, '');
        if (baseMarketName === baseInstalledName) {
          return true;
        }
      }

      return false;
    });
  }

  /**
   * 根据源地址或名称获取已安装市场的名称
   */
  async getInstalledMarketName(
    marketSource: string,
    marketName?: string,
  ): Promise<string | null> {
    const installed = await this.getInstalledMarkets();
    const normalizedSource = marketSource.replace(/\.git$/, '');

    const found = installed.find((m) => {
      // 1. 尝试源地址匹配
      if (m.source) {
        const normalizedInstalled = m.source.replace(/\.git$/, '');
        if (normalizedInstalled === normalizedSource) {
          return true;
        }
        if (marketName && normalizedInstalled.includes(marketName)) {
          return true;
        }
      }

      // 2. 尝试名称匹配
      if (marketName) {
        const baseMarketName = marketName.replace(/-dev$/, '');
        const baseInstalledName = m.name.replace(/-dev$/, '');
        if (baseMarketName === baseInstalledName) {
          return true;
        }
      }

      return false;
    });
    return found ? found.name : null;
  }

  /**
   * 添加市场
   */
  async addMarket(market: Market): Promise<boolean> {
    try {
      this.execClaude(`plugin marketplace add "${market.source}"`);
      return true;
    } catch (error: any) {
      // 检测 HTTPS 认证失败
      if (
        error.message.includes('HTTPS authentication failed') ||
        error.message.includes('terminal prompts disabled') ||
        error.message.includes('could not read Username')
      ) {
        throw new Error(`❌ 添加市场失败：Git HTTPS 认证失败

📋 问题原因：
   仓库需要 HTTPS 认证，但终端提示已被禁用

💡 解决方案（请选择其中一种）：

方案 1：配置 Git 凭证助手（推荐）
   $ git config --global credential.helper store
   然后手动克隆一次该仓库，系统会保存凭证：
   $ git clone ${market.source}

方案 2：使用 SSH URL 格式
   将 HTTPS URL:
   ${market.source}

   改为 SSH 格式，例如：
   git@github.com:org/repo.git

方案 3：使用 GitHub CLI（适用于 GitHub）
   $ gh auth login

方案 4：配置 Git 认证文件
   在 ~/.netrc 文件中添加认证信息：
   machine github.com (或其他域名)
   login your-username
   password your-token

提示：配置完成后，请重新运行安装命令`);
      }

      // 市场已存在
      if (
        error.message.includes('already exists') ||
        error.message.includes('already configured') ||
        error.message.includes('already installed')
      ) {
        return true; // 已存在，视为成功
      }

      throw error;
    }
  }

  /**
   * 从市场获取插件列表（带版本和更新检测）
   */
  async getMarketPlugins(marketName: string): Promise<MarketplacePlugin[]> {
    try {
      const marketplacePath = this.getMarketplacePath(marketName);
      const manifestPath = path.join(
        marketplacePath,
        '.claude-plugin',
        'marketplace.json',
      );

      if (!fs.existsSync(manifestPath)) {
        return [];
      }

      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

      if (!manifest.plugins || !Array.isArray(manifest.plugins)) {
        return [];
      }

      // 获取已安装插件的版本信息
      const installedVersions = await this.getInstalledPluginVersions();

      return manifest.plugins.map((plugin: any) => {
        const pluginFullId = `${plugin.name}@${marketName}`;
        const installedVersion = installedVersions.get(pluginFullId);
        const marketVersion = plugin.version || '1.0.0';

        return {
          id: plugin.name,
          name: plugin.name.charAt(0).toUpperCase() + plugin.name.slice(1),
          description: plugin.description,
          marketplace: marketName,
          category: plugin.category || 'development',
          recommended: true,
          version: marketVersion,
          installedVersion,
          hasUpdate: installedVersion
            ? this.compareVersions(marketVersion, installedVersion) > 0
            : false,
        };
      });
    } catch (error) {
      console.error('读取市场插件列表失败:', error);
      return [];
    }
  }

  /**
   * 获取已安装插件的版本信息
   */
  private async getInstalledPluginVersions(): Promise<Map<string, string>> {
    const versions = new Map<string, string>();
    try {
      const output = this.execClaude('plugin list --json');
      const data = JSON.parse(output);

      if (data.installed && Array.isArray(data.installed)) {
        for (const plugin of data.installed) {
          versions.set(plugin.id, plugin.version);
        }
      }
    } catch (error) {
      // 静默忽略错误
    }
    return versions;
  }

  /**
   * 比较版本号
   * @returns >0 如果 v1 > v2, =0 如果相等, <0 如果 v1 < v2
   */
  private compareVersions(v1: string, v2: string): number {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);

    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const num1 = parts1[i] || 0;
      const num2 = parts2[i] || 0;
      if (num1 > num2) return 1;
      if (num1 < num2) return -1;
    }
    return 0;
  }

  /**
   * 刷新市场列表（清除缓存并重新获取）
   */
  async refreshMarkets(): Promise<Market[]> {
    this.cacheManager.clear();
    return this.fetchMarkets();
  }

  /**
   * 更新单个市场
   */
  async updateMarket(marketName: string): Promise<boolean> {
    try {
      this.execClaude(`plugin marketplace update "${marketName}"`);
      return true;
    } catch (error: any) {
      throw new Error(`更新市场失败: ${error.message}`);
    }
  }

  /**
   * 更新所有市场
   */
  async updateAllMarkets(): Promise<boolean> {
    try {
      this.execClaude('plugin marketplace update');
      return true;
    } catch (error: any) {
      throw new Error(`更新所有市场失败: ${error.message}`);
    }
  }

  /**
   * 更新单个插件
   */
  async updatePlugin(pluginName: string): Promise<boolean> {
    try {
      this.execClaude(`plugin update "${pluginName}"`);
      return true;
    } catch (error: any) {
      throw new Error(`更新插件失败: ${error.message}`);
    }
  }

  /**
   * 降级处理
   */
  private handleFallback(
    cached: { data: MarketRegistry; timestamp: number } | null,
  ): Market[] {
    if (cached) {
      showWarning('使用缓存的市场列表（API 暂时不可用）');
      return cached.data.markets;
    }

    showWarning('使用内置默认市场配置');
    return BUILTIN_DEFAULT_MARKETS;
  }

  /**
   * 解析 marketplace list 输出
   */
  private parseMarketplaceList(output: string): InstalledMarket[] {
    const markets: InstalledMarket[] = [];
    const lines = output.split('\n');

    let currentMarket: InstalledMarket | null = null;
    for (const line of lines) {
      const trimmed = line.trim();

      // 匹配市场名称行（以 ❯ 开头）
      if (trimmed.startsWith('❯ ')) {
        if (currentMarket) {
          markets.push(currentMarket);
        }
        const name = trimmed.substring(2).trim();
        currentMarket = { name };
      }
      // 匹配源地址行
      else if (currentMarket && trimmed.startsWith('Source:')) {
        // 提取源地址，支持多种格式：
        // - Git (https://...)
        // - GitHub (org/repo)
        // - Directory (path)
        const match = trimmed.match(/Source:\s+\w+\s+\((.+)\)/);
        if (match) {
          currentMarket.source = match[1];
        }
      }
    }

    // 添加最后一个市场
    if (currentMarket) {
      markets.push(currentMarket);
    }

    return markets;
  }

  /**
   * 获取市场仓库路径
   */
  private getMarketplacePath(marketName: string): string {
    // Claude CLI 将市场克隆到 ~/.claude/plugins/marketplaces/
    return path.join(
      os.homedir(),
      '.claude',
      'plugins',
      'marketplaces',
      marketName,
    );
  }

  /**
   * 执行 Claude 命令
   */
  private execClaude(command: string): string {
    try {
      return execSync(`claude ${command}`, {
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (error: any) {
      throw new Error(`执行命令失败: ${error.message}\n${error.stderr || ''}`);
    }
  }
}
