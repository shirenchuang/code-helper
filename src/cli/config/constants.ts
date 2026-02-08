/**
 * 配置常量
 */

/**
 * 市场相关配置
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

/**
 * 本地配置文件路径
 */
import path from 'path';
export const CONFIG_DIR = path.resolve(__dirname, '../../../config');
export const MARKETS_CONFIG_FILE = path.join(CONFIG_DIR, 'markets.json');
export const MCP_SERVERS_CONFIG_FILE = path.join(CONFIG_DIR, 'mcpServers.json');

/**
 * 缓存过期时间（6小时）
 */
export const CACHE_TTL = 6 * 60 * 60 * 1000;

/**
 * 内置默认市场配置（降级使用）
 */
export const BUILTIN_DEFAULT_MARKETS: Market[] = [
  {
    name: 'macopowers',
    source: 'https://github.com/macopowers-dev/macopowers.git',
    description: 'MacoPowers Official Plugin Marketplace',
    category: 'official',
    recommended: true,
    default: true,
  },
];

/**
 * MCP 服务相关配置
 */

/**
 * MCP 传输协议类型
 */
export type McpTransport = 'stdio' | 'http' | 'sse';

/**
 * MCP 服务器配置接口
 */
export interface McpServer {
  id: string;
  name: string;
  description: string;
  usage?: string; // 使用说明
  transport: McpTransport; // 传输协议
  package?: string; // stdio: NPM包名
  command?: string; // stdio: 启动命令
  args?: string[]; // stdio: 命令参数
  url?: string; // http/sse: 服务地址
  headers?: Record<string, string>; // http/sse: 请求头（支持模板变量 ${VAR_NAME}）
  env?: Record<string, string>; // stdio: 环境变量
  requiredEnv?: string[]; // 必需的环境变量列表（用于提示用户输入）
  apiKeyUrl?: string; // 获取 API Key 的网页地址
  category?: 'builtin' | 'remote' | 'custom';
  recommended?: boolean;
  source?: 'local' | 'marketplace';
}

/**
 * MCP 注册中心响应格式
 */
export interface McpRegistry {
  version: string;
  updated_at: string;
  mcpServers: McpServer[];
}

/**
 * 内置默认 MCP 服务配置（降级使用）
 */
export const BUILTIN_DEFAULT_MCPS: McpServer[] = [
  {
    id: 'context7',
    name: 'Context7',
    description:
      'Get real-time documentation and code examples for popular libraries like React, Next.js, Node.js',
    usage:
      'Query the latest API docs, usage examples and best practices for any library in Claude. Example: "How to use Next.js 14 Server Actions?", "React useEffect latest usage".',
    transport: 'http',
    url: 'https://mcp.context7.com/mcp',
    headers: {
      CONTEXT7_API_KEY: '${CONTEXT7_API_KEY}',
    },
    requiredEnv: ['CONTEXT7_API_KEY'],
    apiKeyUrl: 'https://context7.com/dashboard',
    category: 'builtin',
    recommended: true,
    source: 'local',
  },
];
