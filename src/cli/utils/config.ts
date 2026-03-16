/**
 * 配置读写工具
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { theme } from '../ui';

// Claude 配置目录
const CLAUDE_DIR = path.join(os.homedir(), '.claude');
const SETTINGS_FILE = path.join(CLAUDE_DIR, 'settings.json');
const CODE_HELPER_CONFIG_FILE = path.join(CLAUDE_DIR, 'code-helper.json');

// Code Helper 配置目录（用于存储 profiles）
const CODE_HELPER_DIR = path.join(os.homedir(), '.code-helper');
const PROFILES_FILE = path.join(CODE_HELPER_DIR, 'profiles.json');

// 智谱 AI Base URL
export const GLM_BASE_URL = 'https://open.bigmodel.cn/api/anthropic';

// Kimi Base URL
export const KIMI_BASE_URL = 'https://api.kimi.com/coding';

// 默认 Anthropic Base URL
export const DEFAULT_BASE_URL = 'https://api.anthropic.com';

/**
 * Claude Code settings.json 结构
 */
interface ClaudeSettings {
  env?: {
    ANTHROPIC_AUTH_TOKEN?: string;
    ANTHROPIC_BASE_URL?: string;
    [key: string]: string | undefined;
  };
  language?: string;
  cleanupPeriodDays?: number;
  plansDirectory?: string;
  showTurnDuration?: boolean;
  spinnerTipsEnabled?: boolean;
  [key: string]: any;
}

/**
 * Code Helper 配置结构
 */
interface CodeHelperConfig {
  version: string;
  installedMcps: string[];
  installedPlugins: string[];
  preferences: {
    defaultBaseUrl: string;
  };
}

/**
 * 确保 Claude 配置目录存在
 */
function ensureClaudeDir(): void {
  if (!fs.existsSync(CLAUDE_DIR)) {
    fs.mkdirSync(CLAUDE_DIR, { recursive: true });
  }
}

/**
 * 读取 Claude settings.json
 */
export function readClaudeSettings(): ClaudeSettings {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const content = fs.readFileSync(SETTINGS_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch {
    // 文件不存在或解析失败
  }
  return {};
}

/**
 * 写入 Claude settings.json
 */
export function writeClaudeSettings(settings: ClaudeSettings): void {
  ensureClaudeDir();
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
}

/**
 * 读取 Code Helper 配置
 */
export function readCodeHelperConfig(): CodeHelperConfig {
  try {
    if (fs.existsSync(CODE_HELPER_CONFIG_FILE)) {
      const content = fs.readFileSync(CODE_HELPER_CONFIG_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch {
    // 文件不存在或解析失败
  }
  return {
    version: '0.1.0',
    installedMcps: [],
    installedPlugins: [],
    preferences: {
      defaultBaseUrl: DEFAULT_BASE_URL,
    },
  };
}

/**
 * 写入 Code Helper 配置
 */
export function writeCodeHelperConfig(config: CodeHelperConfig): void {
  ensureClaudeDir();
  fs.writeFileSync(CODE_HELPER_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
}

// 保持向后兼容的别名
export const readMacoConfig = readCodeHelperConfig;
export const writeMacoConfig = writeCodeHelperConfig;

/**
 * 获取当前 API Key 状态
 */
export function getApiKeyStatus(): string {
  const settings = readClaudeSettings();
  const apiKey = settings.env?.ANTHROPIC_AUTH_TOKEN;

  if (apiKey && apiKey.length > 0) {
    // 显示脱敏的 API Key
    const masked = apiKey.substring(0, 4) + '****';
    return theme.success(`已设置 (${masked})`);
  }

  return theme.dim('未设置');
}

/**
 * 获取当前 Base URL 状态
 */
export function getBaseUrlStatus(): string {
  const settings = readClaudeSettings();
  const baseUrl = settings.env?.ANTHROPIC_BASE_URL;

  if (baseUrl && baseUrl.length > 0) {
    // 简化显示
    try {
      const url = new URL(baseUrl);
      return theme.success(url.host);
    } catch {
      return theme.success(baseUrl);
    }
  }

  return theme.dim('未设置');
}

/**
 * 扩展的配置选项
 */
export interface SaveApiConfigOptions {
  model?: string;
  smallFastModel?: string;
  haikuModel?: string;
  opusModel?: string;
  sonnetModel?: string;
  skipWebFetchPreflight?: boolean;
  timeout?: string; // API 超时时间（毫秒）
}

/**
 * 保存 API 配置
 */
export async function saveApiConfig(
  baseUrl: string,
  apiKey: string,
  options?: SaveApiConfigOptions,
): Promise<void> {
  const settings = readClaudeSettings();

  // 确保 env 对象存在
  if (!settings.env) {
    settings.env = {};
  }

  // 先清理掉所有服务特有的配置
  delete settings.env.ANTHROPIC_MODEL;
  delete settings.env.ANTHROPIC_SMALL_FAST_MODEL;
  delete settings.env.ANTHROPIC_DEFAULT_HAIKU_MODEL;
  delete settings.env.ANTHROPIC_DEFAULT_OPUS_MODEL;
  delete settings.env.ANTHROPIC_DEFAULT_SONNET_MODEL;
  delete settings.env.API_TIMEOUT_MS;
  delete settings.skipWebFetchPreflight;

  // 设置核心配置（所有服务都需要）
  settings.env.ANTHROPIC_AUTH_TOKEN = apiKey;
  settings.env.ANTHROPIC_BASE_URL = baseUrl;
  settings.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = '1';

  // 设置模型（如果提供）
  if (options?.model) {
    settings.env.ANTHROPIC_MODEL = options.model;
  }

  // 设置额外的模型配置（如果提供）
  if (options?.smallFastModel) {
    settings.env.ANTHROPIC_SMALL_FAST_MODEL = options.smallFastModel;
  }
  if (options?.haikuModel) {
    settings.env.ANTHROPIC_DEFAULT_HAIKU_MODEL = options.haikuModel;
  }
  if (options?.opusModel) {
    settings.env.ANTHROPIC_DEFAULT_OPUS_MODEL = options.opusModel;
  }
  if (options?.sonnetModel) {
    settings.env.ANTHROPIC_DEFAULT_SONNET_MODEL = options.sonnetModel;
  }

  // 设置 skipWebFetchPreflight（如果提供）
  if (options?.skipWebFetchPreflight) {
    settings.skipWebFetchPreflight = true;
  }

  // 设置超时时间（如果提供）
  if (options?.timeout) {
    settings.env.API_TIMEOUT_MS = options.timeout;
  }

  writeClaudeSettings(settings);

  // 同时更新 Code Helper 配置
  const helperConfig = readCodeHelperConfig();
  helperConfig.preferences.defaultBaseUrl = baseUrl;
  writeCodeHelperConfig(helperConfig);
}

// ============================================
// API 配置管理（Profiles）
// ============================================

/**
 * API 配置 Profile 接口
 */
export interface ApiProfile {
  id: string; // 唯一标识
  name: string; // 显示名称，如 "智谱-个人"
  baseUrl: string; // API Base URL
  apiKey: string; // API Key
  model?: string; // 默认模型（可选，仅矽塔需要）
  timeout?: string; // API 超时时间（可选，智谱需要）
  haikuModel?: string; // 自定义 Haiku 模型映射
  sonnetModel?: string; // 自定义 Sonnet 模型映射
  opusModel?: string; // 自定义 Opus 模型映射
  description?: string; // 描述（可选）
  createdAt: string; // 创建时间
  updatedAt: string; // 更新时间
}

/**
 * Profiles 配置文件结构
 */
interface ProfilesConfig {
  version: string;
  currentProfileId: string | null; // 当前激活的配置 ID
  profiles: ApiProfile[];
}

/**
 * 确保 Code Helper 配置目录存在
 */
function ensureCodeHelperDir(): void {
  if (!fs.existsSync(CODE_HELPER_DIR)) {
    fs.mkdirSync(CODE_HELPER_DIR, { recursive: true });
  }
}

/**
 * 读取 Profiles 配置
 */
export function readProfiles(): ProfilesConfig {
  try {
    if (fs.existsSync(PROFILES_FILE)) {
      const content = fs.readFileSync(PROFILES_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch {
    // 文件不存在或解析失败
  }
  return {
    version: '1.0.0',
    currentProfileId: null,
    profiles: [],
  };
}

/**
 * 写入 Profiles 配置
 */
export function writeProfiles(config: ProfilesConfig): void {
  ensureCodeHelperDir();
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(config, null, 2), 'utf-8');
}

/**
 * 获取所有配置列表
 */
export function getAllProfiles(): ApiProfile[] {
  return readProfiles().profiles;
}

/**
 * 获取当前激活的配置
 */
export function getCurrentProfile(): ApiProfile | null {
  const config = readProfiles();
  if (!config.currentProfileId) return null;
  return config.profiles.find((p) => p.id === config.currentProfileId) || null;
}

/**
 * 添加新配置
 */
export function addProfile(
  profile: Omit<ApiProfile, 'id' | 'createdAt' | 'updatedAt'>,
): ApiProfile {
  const config = readProfiles();
  const now = new Date().toISOString();

  const newProfile: ApiProfile = {
    ...profile,
    id: `profile_${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  };

  config.profiles.push(newProfile);
  writeProfiles(config);

  return newProfile;
}

/**
 * 更新配置
 */
export function updateProfile(
  id: string,
  updates: Partial<Omit<ApiProfile, 'id' | 'createdAt'>>,
): boolean {
  const config = readProfiles();
  const index = config.profiles.findIndex((p) => p.id === id);

  if (index === -1) return false;

  config.profiles[index] = {
    ...config.profiles[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  writeProfiles(config);
  return true;
}

/**
 * 删除配置
 */
export function deleteProfile(id: string): boolean {
  const config = readProfiles();
  const index = config.profiles.findIndex((p) => p.id === id);

  if (index === -1) return false;

  config.profiles.splice(index, 1);

  // 如果删除的是当前配置，清空 currentProfileId
  if (config.currentProfileId === id) {
    config.currentProfileId = null;
  }

  writeProfiles(config);
  return true;
}

/**
 * 切换到指定配置
 */
export function switchProfile(id: string): boolean {
  const config = readProfiles();
  const profile = config.profiles.find((p) => p.id === id);

  if (!profile) return false;

  // 更新 Claude settings.json
  const settings = readClaudeSettings();
  if (!settings.env) {
    settings.env = {};
  }

  // 先清理掉所有服务特有的配置
  delete settings.env.ANTHROPIC_MODEL;
  delete settings.env.ANTHROPIC_SMALL_FAST_MODEL;
  delete settings.env.ANTHROPIC_DEFAULT_HAIKU_MODEL;
  delete settings.env.ANTHROPIC_DEFAULT_OPUS_MODEL;
  delete settings.env.ANTHROPIC_DEFAULT_SONNET_MODEL;
  delete settings.env.API_TIMEOUT_MS;
  delete settings.skipWebFetchPreflight;

  // 设置核心配置（所有服务都需要）
  settings.env.ANTHROPIC_AUTH_TOKEN = profile.apiKey;
  settings.env.ANTHROPIC_BASE_URL = profile.baseUrl;
  settings.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = '1';

  // 如果配置了默认模型（仅矽塔需要）
  if (profile.model) {
    settings.env.ANTHROPIC_MODEL = profile.model;
  }

  // 如果配置了超时时间（智谱需要）
  if (profile.timeout) {
    settings.env.API_TIMEOUT_MS = profile.timeout;
  }

  // 如果配置了自定义模型映射（ZenMux 等第三方平台需要）
  if (profile.haikuModel) {
    settings.env.ANTHROPIC_DEFAULT_HAIKU_MODEL = profile.haikuModel;
  }
  if (profile.sonnetModel) {
    settings.env.ANTHROPIC_DEFAULT_SONNET_MODEL = profile.sonnetModel;
  }
  if (profile.opusModel) {
    settings.env.ANTHROPIC_DEFAULT_OPUS_MODEL = profile.opusModel;
  }

  writeClaudeSettings(settings);

  // 更新当前配置 ID
  config.currentProfileId = id;
  writeProfiles(config);

  return true;
}

/**
 * 获取当前配置的显示状态
 */
export function getCurrentProfileStatus(): string {
  const current = getCurrentProfile();
  if (current) {
    return theme.success(`${current.name}`);
  }
  return theme.dim('未选择配置');
}
