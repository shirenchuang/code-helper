/**
 * 市场相关类型定义
 */

export interface Market {
  name: string;
  source: string;
  description: string;
  category: 'official' | 'team' | 'experimental';
  recommended: boolean;
  default: boolean;
}

export interface MarketRegistry {
  version: string;
  updated_at: string;
  markets: Market[];
}

export interface InstalledMarket {
  name: string;
  source?: string;
}

export interface MarketplacePlugin {
  id: string;
  name: string;
  description: string;
  marketplace: string;
  category?: string;
  recommended?: boolean;
  version?: string; // 插件版本
  installedVersion?: string; // 已安装的版本
  hasUpdate?: boolean; // 是否有更新
}
