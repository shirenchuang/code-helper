/**
 * MCP 服务管理
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  BUILTIN_DEFAULT_MCPS,
  MCP_SERVERS_CONFIG_FILE,
  type McpRegistry,
  type McpServer,
} from '../config/constants';
import { showWarning } from '../ui';
import { CacheManager } from '../utils/cache';

// MCP 配置文件路径
const CLAUDE_JSON_FILE = path.join(os.homedir(), '.claude.json');

export class McpService {
  private cacheManager: CacheManager;

  constructor() {
    this.cacheManager = new CacheManager('mcp-servers');
  }

  /**
   * 获取所有 MCP 推荐列表（从本地配置文件读取）
   */
  async fetchMcpServers(): Promise<McpServer[]> {
    try {
      // 读取本地配置文件
      if (fs.existsSync(MCP_SERVERS_CONFIG_FILE)) {
        const content = fs.readFileSync(MCP_SERVERS_CONFIG_FILE, 'utf-8');
        const data: McpRegistry = JSON.parse(content);
        
        if (data.mcpServers && Array.isArray(data.mcpServers)) {
          const mcpServers = this.normalizeServers(data.mcpServers);
          // 合并本地内置和配置文件中的服务器
          return this.mergeServers(BUILTIN_DEFAULT_MCPS, mcpServers);
        }
      }
      
      // 配置文件不存在，使用内置默认配置
      showWarning('使用内置默认 MCP 配置');
      return BUILTIN_DEFAULT_MCPS;
    } catch (error) {
      // 读取失败，使用内置默认配置
      showWarning('读取 MCP 配置文件失败，使用内置默认配置');
      return BUILTIN_DEFAULT_MCPS;
    }
  }

  /**
   * 刷新 MCP 列表（清除缓存并重新获取）
   */
  async refreshMcpServers(): Promise<McpServer[]> {
    this.cacheManager.clear();
    return this.fetchMcpServers();
  }

  /**
   * 标准化 MCP 服务器数据
   */
  private normalizeServers(rawServers: any[]): McpServer[] {
    return rawServers.map((server) => ({
      id: server.id,
      name: server.name,
      description: server.description,
      usage: server.usage,
      transport: server.transport || 'stdio', // 默认 stdio 传输
      package: server.package,
      command: server.command,
      args: server.args || [],
      url: server.url,
      headers: server.headers,
      env: server.env,
      requiredEnv: server.requiredEnv,
      apiKeyUrl: server.apiKeyUrl,
      category: server.category || 'remote',
      recommended: server.recommended || false,
      source: server.source || 'marketplace',
    }));
  }

  /**
   * 合并本地和远程 MCP 列表（去重）
   */
  private mergeServers(
    localServers: McpServer[],
    remoteServers: McpServer[],
  ): McpServer[] {
    const serverMap = new Map<string, McpServer>();

    // 先添加本地服务器（优先级高）
    for (const server of localServers) {
      serverMap.set(server.id, server);
    }

    // 再添加远程服务器（不覆盖本地）
    for (const server of remoteServers) {
      if (!serverMap.has(server.id)) {
        serverMap.set(server.id, server);
      }
    }

    return Array.from(serverMap.values());
  }

  /**
   * 降级处理
   */
  private handleFallback(
    cached: { data: McpRegistry; timestamp: number } | null,
  ): McpServer[] {
    if (cached) {
      showWarning('使用缓存的 MCP 列表（API 暂时不可用）');
      return this.mergeServers(BUILTIN_DEFAULT_MCPS, cached.data.mcpServers);
    }

    showWarning('使用内置默认 MCP 配置');
    return BUILTIN_DEFAULT_MCPS;
  }

  /**
   * 读取 MCP 配置
   */
  readMcpConfig(): any {
    try {
      if (fs.existsSync(CLAUDE_JSON_FILE)) {
        const content = fs.readFileSync(CLAUDE_JSON_FILE, 'utf-8');
        return JSON.parse(content);
      }
    } catch {
      // 文件不存在或解析失败
    }
    return { mcpServers: {} };
  }

  /**
   * 写入 MCP 配置
   */
  writeMcpConfig(config: any): void {
    fs.writeFileSync(
      CLAUDE_JSON_FILE,
      JSON.stringify(config, null, 2),
      'utf-8',
    );
  }

  /**
   * 获取已安装的 MCP 服务列表
   */
  getInstalledServers(): string[] {
    const config = this.readMcpConfig();
    return Object.keys(config.mcpServers || {});
  }

  /**
   * 检查 MCP 服务器是否已安装
   */
  isServerInstalled(serverId: string): boolean {
    return this.getInstalledServers().includes(serverId);
  }

  /**
   * 安装单个 MCP 服务器
   * @param server MCP 服务器配置
   * @param userEnv 用户提供的环境变量（如 API Key）
   */
  installServer(server: McpServer, userEnv?: Record<string, string>): void {
    const config = this.readMcpConfig();
    if (!config.mcpServers) {
      config.mcpServers = {};
    }

    // 根据传输协议构建配置
    if (server.transport === 'http' || server.transport === 'sse') {
      // HTTP/SSE 传输
      const headers: Record<string, string> = {};

      // 替换 headers 中的环境变量模板
      if (server.headers) {
        for (const [key, value] of Object.entries(server.headers)) {
          // 检查是否为模板变量 ${VAR_NAME}
          const match = value.match(/^\$\{(.+)\}$/);
          if (match && userEnv) {
            const varName = match[1];
            headers[key] = userEnv[varName] || value;
          } else {
            headers[key] = value;
          }
        }
      }

      config.mcpServers[server.id] = {
        transport: server.transport,
        url: server.url!,
        ...(Object.keys(headers).length > 0 ? { headers } : {}),
      };
    } else {
      // stdio 传输（默认）
      config.mcpServers[server.id] = {
        command: server.command!,
        args: server.args!,
        ...(server.env || userEnv
          ? { env: { ...server.env, ...userEnv } }
          : {}),
      };
    }

    this.writeMcpConfig(config);
  }

  /**
   * 卸载单个 MCP 服务器
   */
  uninstallServer(serverId: string): void {
    const config = this.readMcpConfig();
    delete config.mcpServers[serverId];
    this.writeMcpConfig(config);
  }

  /**
   * 批量安装 MCP 服务器（不提示输入 API Key）
   */
  installServers(servers: McpServer[]): void {
    const config = this.readMcpConfig();
    if (!config.mcpServers) {
      config.mcpServers = {};
    }

    for (const server of servers) {
      // 根据传输协议构建配置
      if (server.transport === 'http' || server.transport === 'sse') {
        config.mcpServers[server.id] = {
          transport: server.transport,
          url: server.url!,
          ...(server.headers ? { headers: server.headers } : {}),
        };
      } else {
        config.mcpServers[server.id] = {
          command: server.command!,
          args: server.args!,
          ...(server.env ? { env: server.env } : {}),
        };
      }
    }

    this.writeMcpConfig(config);
  }

  /**
   * 批量卸载 MCP 服务器
   */
  uninstallServers(serverIds: string[]): void {
    const config = this.readMcpConfig();

    for (const serverId of serverIds) {
      delete config.mcpServers[serverId];
    }

    this.writeMcpConfig(config);
  }
}
