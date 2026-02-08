/**
 * Claude Code 权限配置工具
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

// Claude 配置文件路径
const SETTINGS_FILE = path.join(os.homedir(), '.claude', 'settings.json');

/**
 * 权限级别枚举
 */
export enum PermissionLevel {
  DEFAULT = 'default', // 不修改配置（Claude Code 原始行为）
  MODERATE = 'moderate', // 中等权限
  MAXIMUM = 'maximum', // 最大权限
}

/**
 * 权限规则定义
 */
export const PERMISSION_RULES = {
  // 中等权限配置
  moderate: {
    allow: [
      // 文件操作
      'ReadFile(*)',
      'WriteFile(*)',
      'EditFile(*)',
      'Glob(*)',
      'Grep(*)',

      // Git 常规操作
      'Bash(git:status*)',
      'Bash(git:add*)',
      'Bash(git:commit*)',
      'Bash(git:pull*)',
      'Bash(git:branch*)',
      'Bash(git:checkout*)',
      'Bash(git:diff*)',
      'Bash(git:log*)',
      'Bash(git:clone*)',
      'Bash(git:stash*)',
      'Bash(git:show*)',
      'Bash(git:fetch*)',

      // Node/NPM
      'Bash(node:*)',
      'Bash(npm:run*)',
      'Bash(npm:test*)',
      'Bash(npm:install*)',
      'Bash(npx:*)',

      // Python
      'Bash(python:*)',
      'Bash(python3:*)',
      'Bash(pip:install*)',
      'Bash(pip3:install*)',

      // 常用工具
      'Bash(cat:*)',
      'Bash(ls:*)',
      'Bash(grep:*)',
      'Bash(find:*)',
      'Bash(curl:*)',
      'Bash(wget:*)',
      'Bash(echo:*)',
      'Bash(mkdir:*)',
      'Bash(cp:*)',
      'Bash(mv:*)',
      'Bash(touch:*)',
      'Bash(pwd:*)',
      'Bash(cd:*)',
    ],
    deny: [
      // 高危操作
      'Bash(rm:-rf*)',
      'Bash(rm:*-rf*)',
      'Bash(rm:*-r*-f*)',
      'Bash(sudo:*)',
      'Bash(git:push*--force*)',
      'Bash(git:push*-f*)',
      'Bash(chmod:*)',
      'Bash(chown:*)',

      // 反黑客操作
      'Bash(nc:*-e*)', // 反向 shell
      'Bash(bash:*-i*)', // 交互式 bash
      'Bash(*>&*)', // 重定向到网络
      'Bash(*base64*-d*)', // 可疑的 base64 解码
      'Bash(wget:*&&*)', // 下载并执行
      'Bash(curl:*|*sh*)', // 管道执行
      'Bash(curl:*|*bash*)',
    ],
  },

  // 最大权限配置
  maximum: {
    allow: [
      // 继承中等权限的所有规则
      'ReadFile(*)',
      'WriteFile(*)',
      'EditFile(*)',
      'Glob(*)',
      'Grep(*)',

      // Git 所有操作（除了强制推送）
      'Bash(git:*)',

      // Node/NPM
      'Bash(node:*)',
      'Bash(npm:*)',
      'Bash(npx:*)',

      // Python
      'Bash(python:*)',
      'Bash(python3:*)',
      'Bash(pip:*)',
      'Bash(pip3:*)',

      // 常用工具
      'Bash(cat:*)',
      'Bash(ls:*)',
      'Bash(grep:*)',
      'Bash(find:*)',
      'Bash(curl:*)',
      'Bash(wget:*)',
      'Bash(echo:*)',
      'Bash(mkdir:*)',
      'Bash(cp:*)',
      'Bash(mv:*)',
      'Bash(touch:*)',
      'Bash(pwd:*)',
      'Bash(cd:*)',

      // 额外允许的操作
      'Bash(rm:*)', // 允许删除，但不包括 rm -rf
    ],
    deny: [
      // 高危操作（需要确认）
      'Bash(rm:-rf*)',
      'Bash(rm:*-rf*)',
      'Bash(rm:*-r*-f*)',
      'Bash(sudo:*)',
      'Bash(git:push*--force*)',
      'Bash(git:push*-f*)',
      'Bash(dd:*)',
      'Bash(mkfs:*)',

      // 反黑客操作
      'Bash(nc:*-e*)', // 反向 shell
      'Bash(bash:*-i*)', // 交互式 bash
      'Bash(*>&*)', // 重定向到网络
      'Bash(*base64*-d*)', // 可疑的 base64 解码
      'Bash(wget:*&&*)', // 下载并执行
      'Bash(curl:*|*sh*)', // 管道执行
      'Bash(curl:*|*bash*)',
    ],
  },
};

/**
 * 权限级别描述文本
 */
export const PERMISSION_DESCRIPTIONS = {
  [PermissionLevel.DEFAULT]: {
    name: '默认',
    description: '每次危险操作都需要确认（Claude Code 原始行为）',
    autoAllow: [],
    needConfirm: ['所有可能危险的操作'],
  },
  [PermissionLevel.MODERATE]: {
    name: '中等权限',
    description: '自动允许常规操作，只确认删除和危险命令',
    autoAllow: [
      '文件操作（读/写/编辑）',
      'Git 常规操作（status/add/commit/pull等）',
      'Node/NPM 操作',
      'Python/pip 操作',
      '常用工具（cat/ls/grep/curl等）',
    ],
    needConfirm: [
      'rm -rf（强制递归删除）',
      'sudo（系统权限）',
      'git push --force（强制推送）',
      'chmod/chown（权限修改）',
    ],
  },
  [PermissionLevel.MAXIMUM]: {
    name: '最大权限',
    description: '自动允许几乎所有操作，只确认极度危险的命令',
    autoAllow: [
      '所有中等权限的操作',
      'git push（普通推送）',
      'git rebase/merge',
      '文件删除（rm，非递归强制）',
    ],
    needConfirm: [
      'rm -rf（强制递归删除）',
      'sudo（系统权限）',
      'git push --force（强制推送）',
      'dd/mkfs（磁盘操作）',
      'curl | bash（管道执行）',
    ],
  },
};

/**
 * 获取当前权限级别
 */
export function getCurrentPermissionLevel(): PermissionLevel {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) {
      return PermissionLevel.DEFAULT;
    }

    const content = fs.readFileSync(SETTINGS_FILE, 'utf-8');
    const settings = JSON.parse(content);

    // 检查是否有权限配置
    if (!settings.permissions || !settings.permissionLevel) {
      return PermissionLevel.DEFAULT;
    }

    return settings.permissionLevel as PermissionLevel;
  } catch {
    return PermissionLevel.DEFAULT;
  }
}

/**
 * 应用权限配置到 settings.json
 */
export function applyPermissionLevel(level: PermissionLevel): void {
  // 读取现有配置
  let settings: any = {};
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const content = fs.readFileSync(SETTINGS_FILE, 'utf-8');
      settings = JSON.parse(content);
    }
  } catch {
    // 文件不存在或解析失败，使用空对象
  }

  // 如果是默认级别，删除权限配置
  if (level === PermissionLevel.DEFAULT) {
    delete settings.permissions;
    delete settings.permissionLevel;
  } else {
    // 应用对应级别的权限规则
    const rules = PERMISSION_RULES[level];
    settings.permissions = {
      allow: rules.allow,
      deny: rules.deny,
    };
    settings.permissionLevel = level;
  }

  // 确保配置目录存在
  const settingsDir = path.dirname(SETTINGS_FILE);
  if (!fs.existsSync(settingsDir)) {
    fs.mkdirSync(settingsDir, { recursive: true });
  }

  // 写入配置
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
}

/**
 * 获取权限级别显示名称
 */
export function getPermissionLevelName(level: PermissionLevel): string {
  return PERMISSION_DESCRIPTIONS[level].name;
}

/**
 * 获取权限级别描述
 */
export function getPermissionLevelDescription(level: PermissionLevel) {
  return PERMISSION_DESCRIPTIONS[level];
}
