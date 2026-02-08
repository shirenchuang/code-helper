/**
 * Claude Code 配置菜单
 */
import fs from 'fs';
import inquirer from 'inquirer';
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
import { readClaudeSettings, writeClaudeSettings } from '../utils/config';
import {
  PermissionLevel,
  PERMISSION_DESCRIPTIONS,
  getCurrentPermissionLevel,
  applyPermissionLevel,
  getPermissionLevelName,
  getPermissionLevelDescription,
} from '../utils/permissions';

// 配置文件路径
const SETTINGS_FILE = path.join(os.homedir(), '.claude', 'settings.json');

/**
 * 配置菜单选项
 */
enum SettingsChoice {
  BASIC = 'basic',
  PERMISSIONS = 'permissions',
  VIEW_CONFIG = 'view_config',
  BACK = 'back',
  EXIT = 'exit',
}

/**
 * 基础设置选项
 */
enum BasicSettingChoice {
  LANGUAGE = 'language',
  CLEANUP_DAYS = 'cleanupPeriodDays',
  PLANS_DIR = 'plansDirectory',
  SHOW_DURATION = 'showTurnDuration',
  SPINNER_TIPS = 'spinnerTipsEnabled',
  BACK = 'back',
  EXIT = 'exit',
}

/**
 * 语言选项
 */
const LANGUAGE_OPTIONS = [
  { name: '中文 (chinese)', value: 'chinese' },
  { name: 'English', value: 'english' },
  { name: '日本語 (japanese)', value: 'japanese' },
  { name: '한국어 (korean)', value: 'korean' },
  { name: 'Español (spanish)', value: 'spanish' },
  { name: 'Français (french)', value: 'french' },
  { name: 'Deutsch (german)', value: 'german' },
  { name: '其他（手动输入）', value: '__custom__' },
];

/**
 * 显示配置菜单
 */
export async function showSettingsMenu(): Promise<void> {
  while (true) {
    showHeader();

    console.log(createBoxTitle('Claude Code 配置'));
    console.log();

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: '请选择配置类别：',
        choices: [
          {
            name: `基础设置`,
            value: SettingsChoice.BASIC,
          },
          {
            name: `权限配置`,
            value: SettingsChoice.PERMISSIONS,
          },
          {
            name: `查看配置文件`,
            value: SettingsChoice.VIEW_CONFIG,
          },
          new inquirer.Separator(),
          {
            name: `${theme.dim('<-')} 返回`,
            value: SettingsChoice.BACK,
          },
          {
            name: `${theme.dim('X')}  退出`,
            value: SettingsChoice.EXIT,
          },
        ],
      },
    ]);

    switch (choice) {
      case SettingsChoice.BASIC:
        await showBasicSettings();
        break;
      case SettingsChoice.PERMISSIONS:
        await showPermissionsSettings();
        break;
      case SettingsChoice.VIEW_CONFIG:
        await handleViewConfig();
        break;
      case SettingsChoice.BACK:
        return;
      case SettingsChoice.EXIT:
        process.exit(0);
    }
  }
}

/**
 * 显示基础设置
 */
async function showBasicSettings(): Promise<void> {
  while (true) {
    showHeader();

    console.log(createBoxTitle('基础设置'));
    console.log();

    const settings = readClaudeSettings();

    // 获取当前值
    const currentLanguage = settings.language || '未设置';
    const currentCleanupDays = settings.cleanupPeriodDays ?? 30;
    const currentPlansDir = settings.plansDirectory || './plans';
    const currentShowDuration = settings.showTurnDuration ?? false;
    const currentSpinnerTips = settings.spinnerTipsEnabled ?? true;

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: '请选择要修改的配置：',
        choices: [
          {
            name: `响应语言 ${theme.dim(`[当前: ${currentLanguage}]`)}`,
            value: BasicSettingChoice.LANGUAGE,
          },
          {
            name: `会话清理周期 ${theme.dim(
              `[当前: ${currentCleanupDays}天]`,
            )}`,
            value: BasicSettingChoice.CLEANUP_DAYS,
          },
          {
            name: `计划文件目录 ${theme.dim(`[当前: ${currentPlansDir}]`)}`,
            value: BasicSettingChoice.PLANS_DIR,
          },
          {
            name: `显示响应耗时 ${theme.dim(
              `[当前: ${currentShowDuration ? '开启' : '关闭'}]`,
            )}`,
            value: BasicSettingChoice.SHOW_DURATION,
          },
          {
            name: `显示加载提示 ${theme.dim(
              `[当前: ${currentSpinnerTips ? '开启' : '关闭'}]`,
            )}`,
            value: BasicSettingChoice.SPINNER_TIPS,
          },
          new inquirer.Separator(),
          {
            name: `${theme.dim('<-')} 返回`,
            value: BasicSettingChoice.BACK,
          },
          {
            name: `${theme.dim('X')}  退出`,
            value: BasicSettingChoice.EXIT,
          },
        ],
      },
    ]);

    switch (choice) {
      case BasicSettingChoice.LANGUAGE:
        await handleLanguageSetting();
        break;
      case BasicSettingChoice.CLEANUP_DAYS:
        await handleCleanupDaysSetting();
        break;
      case BasicSettingChoice.PLANS_DIR:
        await handlePlansDirSetting();
        break;
      case BasicSettingChoice.SHOW_DURATION:
        await handleBooleanSetting('showTurnDuration', '显示响应耗时');
        break;
      case BasicSettingChoice.SPINNER_TIPS:
        await handleBooleanSetting('spinnerTipsEnabled', '显示加载提示');
        break;
      case BasicSettingChoice.BACK:
        return;
      case BasicSettingChoice.EXIT:
        process.exit(0);
    }
  }
}

/**
 * 处理语言设置
 */
async function handleLanguageSetting(): Promise<void> {
  console.log();

  const { language } = await inquirer.prompt([
    {
      type: 'list',
      name: 'language',
      message: '请选择响应语言：',
      choices: LANGUAGE_OPTIONS,
    },
  ]);

  let finalLanguage = language;

  if (language === '__custom__') {
    const { customLanguage } = await inquirer.prompt([
      {
        type: 'input',
        name: 'customLanguage',
        message: '请输入语言名称（英文）：',
        validate: (input: string) => {
          if (!input || input.trim().length === 0) {
            return '语言名称不能为空';
          }
          return true;
        },
      },
    ]);
    finalLanguage = customLanguage;
  }

  try {
    const settings = readClaudeSettings();
    settings.language = finalLanguage;
    writeClaudeSettings(settings);
    showSuccess(`响应语言已设置为: ${finalLanguage}`);
  } catch (error) {
    showError(`保存失败: ${(error as Error).message}`);
  }
}

/**
 * 处理会话清理周期设置
 */
async function handleCleanupDaysSetting(): Promise<void> {
  console.log();
  showInfo('设置为 0 表示每次启动都清理所有历史会话');
  console.log();

  const { days } = await inquirer.prompt([
    {
      type: 'number',
      name: 'days',
      message: '请输入会话清理周期（天）：',
      default: 30,
      validate: (input: number) => {
        if (isNaN(input) || input < 0) {
          return '请输入有效的天数（>=0）';
        }
        return true;
      },
    },
  ]);

  try {
    const settings = readClaudeSettings();
    settings.cleanupPeriodDays = days;
    writeClaudeSettings(settings);
    showSuccess(`会话清理周期已设置为: ${days}天`);
  } catch (error) {
    showError(`保存失败: ${(error as Error).message}`);
  }
}

/**
 * 处理计划文件目录设置
 */
async function handlePlansDirSetting(): Promise<void> {
  console.log();
  showInfo('可使用相对路径（相对于项目根目录）或绝对路径');
  console.log();

  const { dir } = await inquirer.prompt([
    {
      type: 'input',
      name: 'dir',
      message: '请输入计划文件目录：',
      default: './plans',
    },
  ]);

  try {
    const settings = readClaudeSettings();
    settings.plansDirectory = dir;
    writeClaudeSettings(settings);
    showSuccess(`计划文件目录已设置为: ${dir}`);
  } catch (error) {
    showError(`保存失败: ${(error as Error).message}`);
  }
}

/**
 * 处理布尔值设置
 */
async function handleBooleanSetting(key: string, label: string): Promise<void> {
  console.log();

  const settings = readClaudeSettings();
  const currentValue = (settings as any)[key] ?? key === 'spinnerTipsEnabled';

  const { value } = await inquirer.prompt([
    {
      type: 'list',
      name: 'value',
      message: `${label}：`,
      choices: [
        { name: '开启', value: true },
        { name: '关闭', value: false },
      ],
      default: currentValue,
    },
  ]);

  try {
    (settings as any)[key] = value;
    writeClaudeSettings(settings);
    showSuccess(`${label}已${value ? '开启' : '关闭'}`);
  } catch (error) {
    showError(`保存失败: ${(error as Error).message}`);
  }
}

/**
 * 查看配置文件
 */
async function handleViewConfig(): Promise<void> {
  console.log();
  console.log(theme.primary(`配置文件路径: ${SETTINGS_FILE}`));
  console.log();

  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const content = fs.readFileSync(SETTINGS_FILE, 'utf-8');
      console.log(theme.dim('─'.repeat(50)));
      console.log(content);
      console.log(theme.dim('─'.repeat(50)));
    } else {
      showWarning('配置文件不存在');
    }
  } catch (error) {
    showError(`读取失败: ${(error as Error).message}`);
  }

  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}

/**
 * 显示权限配置菜单
 */
async function showPermissionsSettings(): Promise<void> {
  while (true) {
    showHeader();

    const currentLevel = getCurrentPermissionLevel();
    const currentLevelName = getPermissionLevelName(currentLevel);

    console.log(createBoxTitle(`权限配置 [当前: ${currentLevelName}]`));
    console.log();

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: '请选择权限级别：',
        choices: [
          {
            name: `默认（每次都确认）${currentLevel === PermissionLevel.DEFAULT ? theme.success(' ✓') : ''}`,
            value: PermissionLevel.DEFAULT,
          },
          {
            name: `中等权限（只确认删除和危险命令）${currentLevel === PermissionLevel.MODERATE ? theme.success(' ✓') : ''}`,
            value: PermissionLevel.MODERATE,
          },
          {
            name: `最大权限（只确认高危操作）${currentLevel === PermissionLevel.MAXIMUM ? theme.success(' ✓') : ''}`,
            value: PermissionLevel.MAXIMUM,
          },
          new inquirer.Separator(),
          {
            name: `${theme.dim('<-')} 返回`,
            value: '__back__',
          },
          {
            name: `${theme.dim('X')}  退出`,
            value: '__exit__',
          },
        ],
      },
    ]);

    if (choice === '__back__') {
      return;
    }

    if (choice === '__exit__') {
      process.exit(0);
    }

    // 处理权限级别切换
    await handlePermissionLevelChange(choice as PermissionLevel);
  }
}

/**
 * 处理权限级别切换
 */
async function handlePermissionLevelChange(
  level: PermissionLevel,
): Promise<void> {
  const currentLevel = getCurrentPermissionLevel();

  // 如果选择的是当前级别，不需要切换
  if (level === currentLevel) {
    showInfo('已经是当前权限级别');
    console.log();
    await inquirer.prompt([
      { type: 'input', name: 'continue', message: '按回车键继续...' },
    ]);
    return;
  }

  // 如果不是默认级别，显示详细说明并确认
  if (level !== PermissionLevel.DEFAULT) {
    const confirmed = await showPermissionConfirmation(level);
    if (!confirmed) {
      return;
    }
  }

  try {
    // 应用权限配置
    applyPermissionLevel(level);

    const levelName = getPermissionLevelName(level);
    showSuccess(`权限配置已更新为：${levelName}`);
    showInfo(`配置文件：${SETTINGS_FILE}`);
  } catch (error) {
    showError(`保存失败: ${(error as Error).message}`);
  }

  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}

/**
 * 显示权限切换确认
 */
async function showPermissionConfirmation(
  level: PermissionLevel,
): Promise<boolean> {
  console.log();

  const desc = getPermissionLevelDescription(level);

  console.log(theme.warning(`你即将切换到「${desc.name}」模式`));
  console.log();

  // 显示自动允许的操作
  console.log(theme.success('将自动允许的操作：'));
  desc.autoAllow.forEach((item) => {
    console.log(theme.success(`  ✓ ${item}`));
  });
  console.log();

  // 显示仍需确认的操作
  console.log(theme.warning('仍需确认的操作：'));
  desc.needConfirm.forEach((item) => {
    console.log(theme.warning(`  ⚠ ${item}`));
  });
  console.log();

  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: '确定切换吗？',
      default: false,
    },
  ]);

  return confirm;
}

