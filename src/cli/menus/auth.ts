/**
 * 授权登录菜单
 */
import inquirer from 'inquirer';
import ora from 'ora';
import {
  createBoxTitle,
  showError,
  showHeader,
  showInfo,
  showSuccess,
  showWarning,
  theme,
} from '../ui';
import { verifyApiKey } from '../utils/api';
import {
  addProfile,
  ApiProfile,
  DEFAULT_BASE_URL,
  deleteProfile,
  getAllProfiles,
  getCurrentProfile,
  GLM_BASE_URL,
  KIMI_BASE_URL,
  readClaudeSettings,
  saveApiConfig,
  switchProfile,
} from '../utils/config';

/**
 * 显示授权菜单
 */
export async function showAuthMenu(): Promise<void> {
  while (true) {
    showHeader();

    console.log(createBoxTitle('授权登录'));
    console.log();

    // 显示当前配置状态
    const currentProfile = getCurrentProfile();
    if (currentProfile) {
      console.log(
        `${theme.primary('当前配置：')} ${theme.success(currentProfile.name)}`,
      );
      console.log(`${theme.dim('  Base URL:')} ${currentProfile.baseUrl}`);
      console.log(
        `${theme.dim('  API Key:')} ${maskApiKey(currentProfile.apiKey)}`,
      );
      if (currentProfile.haikuModel) {
        console.log(`${theme.dim('  Haiku Model:')} ${currentProfile.haikuModel}`);
      }
      if (currentProfile.sonnetModel) {
        console.log(`${theme.dim('  Sonnet Model:')} ${currentProfile.sonnetModel}`);
      }
      if (currentProfile.opusModel) {
        console.log(`${theme.dim('  Opus Model:')} ${currentProfile.opusModel}`);
      }
      console.log();
    }

    // 获取已保存的配置
    const savedProfiles = getAllProfiles();

    // 构建菜单选项
    const choices: any[] = [
      {
        name: `Claude API ${theme.dim('(推荐 - 官方 API)')}`,
        value: { type: 'claude' },
      },
      {
        name: `智谱 GLM AI ${theme.dim('(开放平台)')}`,
        value: { type: 'glm' },
      },
      {
        name: `Kimi AI ${theme.dim('(月之暗面)')}`,
        value: { type: 'kimi' },
      },
      {
        name: `手动输入密钥 ${theme.dim('(自定义 Base URL)')}`,
        value: { type: 'manual' },
      },
    ];

    // 如果有已保存的配置，显示恢复选项
    if (savedProfiles.length > 0) {
      choices.push(new inquirer.Separator());
      choices.push(new inquirer.Separator(theme.dim('── 已保存的配置 ──')));

      for (const profile of savedProfiles) {
        const isCurrent = currentProfile?.id === profile.id;
        if (isCurrent) {
          // 当前配置也显示"恢复"按钮（因为可能卸载后需要重新配置）
          choices.push({
            name: `${theme.success('✓')} ${theme.info('恢复')} ${
              profile.name
            } ${theme.dim('(当前)')}`,
            value: { type: 'restore', profile },
          });
        } else {
          // 非当前配置显示"恢复"按钮
          choices.push({
            name: `  ${theme.info('恢复')} ${profile.name}`,
            value: { type: 'restore', profile },
          });
        }
      }

      choices.push({
        name: `  ${theme.error('✕')} 管理已保存的配置`,
        value: { type: 'manage' },
      });
    }

    choices.push(
      new inquirer.Separator(),
      {
        name: `${theme.dim('<-')} 返回`,
        value: { type: 'back' },
      },
      {
        name: `${theme.dim('X')}  退出`,
        value: { type: 'exit' },
      },
    );

    const { choice } = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: '请选择授权方式：',
        pageSize: 15,
        choices,
      },
    ]);

    switch (choice.type) {
      case 'claude':
        await handleClaudeAuth();
        break;
      case 'glm':
        await handleGlmAuth();
        break;
      case 'kimi':
        await handleKimiAuth();
        break;
      case 'manual':
        await handleManualAuth();
        break;
      case 'restore':
        await handleRestoreProfile(choice.profile);
        break;
      case 'manage':
        await handleManageProfiles();
        break;
      case 'back':
        return;
      case 'exit':
        process.exit(0);
    }
  }
}

/**
 * 处理 Claude 官方 API 授权
 */
async function handleClaudeAuth(): Promise<void> {
  console.log();

  console.log(theme.primary('Claude API 授权'));
  console.log();
  console.log(theme.dim('Base URL: ') + DEFAULT_BASE_URL);
  console.log();
  showInfo('获取 API Key 方式：');
  console.log(
    theme.dim('  1. 访问 https://console.anthropic.com/settings/keys'),
  );
  console.log(theme.dim('  2. 创建或复制 API Key'));
  console.log(theme.dim('  3. 粘贴到下方'));
  console.log();
  console.log(theme.dim('  (直接按回车可返回)'));
  console.log();

  const { apiKey } = await inquirer.prompt([
    {
      type: 'password',
      name: 'apiKey',
      message: '请输入 Claude API Key:',
      mask: '*',
    },
  ]);

  // 空输入则返回
  if (!apiKey || apiKey.trim().length === 0) {
    return;
  }

  // 验证 API Key
  console.log();
  const spinner = ora('正在验证 API Key...').start();
  const verification = await verifyApiKey(DEFAULT_BASE_URL, apiKey.trim());

  if (!verification.valid) {
    spinner.fail('API Key 验证失败');
    console.log();
    showError(verification.error || '未知错误');
    await waitForEnter();
    return;
  }

  spinner.succeed('API Key 验证通过');

  try {
    await saveApiConfig(DEFAULT_BASE_URL, apiKey.trim());

    console.log();
    showSuccess('Claude API 授权配置已生效');

    // 显示配置内容
    displaySavedConfig();

    // 询问是否保存配置
    await askToSaveProfile(
      'Claude API',
      DEFAULT_BASE_URL,
      apiKey.trim(),
    );
  } catch (error) {
    console.log();
    showError(`保存配置失败: ${(error as Error).message}`);
    await waitForEnter();
  }
}

/**
 * 处理智谱 GLM AI 授权
 */
async function handleGlmAuth(): Promise<void> {
  console.log();

  console.log(theme.primary('智谱 GLM AI 授权'));
  console.log();
  console.log(theme.dim('Base URL: ') + GLM_BASE_URL);
  console.log();
  showInfo('获取 API Key 方式：');
  console.log(
    theme.dim('  1. 访问 https://bigmodel.cn/usercenter/proj-mgmt/apikeys'),
  );
  console.log(theme.dim('  2. 创建或复制 API Key'));
  console.log(theme.dim('  3. 粘贴到下方'));
  console.log();
  console.log(theme.dim('  (直接按回车可返回)'));
  console.log();

  const { apiKey } = await inquirer.prompt([
    {
      type: 'password',
      name: 'apiKey',
      message: '请输入智谱 API Key:',
      mask: '*',
    },
  ]);

  // 空输入则返回
  if (!apiKey || apiKey.trim().length === 0) {
    return;
  }

  // 验证 API Key
  console.log();
  const spinner = ora('正在验证 API Key...').start();
  const verification = await verifyApiKey(GLM_BASE_URL, apiKey.trim());

  if (!verification.valid) {
    spinner.fail('API Key 验证失败');
    console.log();
    showError(verification.error || '未知错误');
    await waitForEnter();
    return;
  }

  spinner.succeed('API Key 验证通过');

  try {
    // 保存智谱 AI 配置（设置超时时间）
    await saveApiConfig(GLM_BASE_URL, apiKey.trim(), {
      timeout: '3000000',
    });

    console.log();
    showSuccess('智谱 GLM AI 授权配置已生效');

    // 显示配置内容
    displaySavedConfig();

    // 询问是否保存配置（包含超时时间）
    await askToSaveProfile(
      '智谱 GLM',
      GLM_BASE_URL,
      apiKey.trim(),
      undefined,
      '3000000',
    );
  } catch (error) {
    console.log();
    showError(`保存配置失败: ${(error as Error).message}`);
    await waitForEnter();
  }
}

/**
 * 处理 Kimi AI 授权
 */
async function handleKimiAuth(): Promise<void> {
  console.log();

  console.log(theme.primary('Kimi AI 授权'));
  console.log();
  console.log(theme.dim('Base URL: ') + KIMI_BASE_URL);
  console.log();
  showInfo('获取 API Key 方式：');
  console.log(theme.dim('  1. 访问 Kimi AI 官网获取 API Key'));
  console.log(theme.dim('  2. 创建或复制 API Key'));
  console.log(theme.dim('  3. 粘贴到下方'));
  console.log();
  console.log(theme.dim('  (直接按回车可返回)'));
  console.log();

  const { apiKey } = await inquirer.prompt([
    {
      type: 'password',
      name: 'apiKey',
      message: '请输入 Kimi API Key:',
      mask: '*',
    },
  ]);

  // 空输入则返回
  if (!apiKey || apiKey.trim().length === 0) {
    return;
  }

  // 验证 API Key
  console.log();
  const spinner = ora('正在验证 API Key...').start();
  const verification = await verifyApiKey(KIMI_BASE_URL, apiKey.trim());

  if (!verification.valid) {
    spinner.fail('API Key 验证失败');
    console.log();
    showError(verification.error || '未知错误');
    await waitForEnter();
    return;
  }

  spinner.succeed('API Key 验证通过');

  try {
    // 保存 Kimi AI 配置（设置超时时间）
    await saveApiConfig(KIMI_BASE_URL, apiKey.trim(), {
      timeout: '3000000',
    });

    console.log();
    showSuccess('Kimi AI 授权配置已生效');

    // 显示配置内容
    displaySavedConfig();

    // 询问是否保存配置（包含超时时间）
    await askToSaveProfile(
      'Kimi AI',
      KIMI_BASE_URL,
      apiKey.trim(),
      undefined,
      '3000000',
    );
  } catch (error) {
    console.log();
    showError(`保存配置失败: ${(error as Error).message}`);
    await waitForEnter();
  }
}


/**
 * 处理手动输入密钥
 */
async function handleManualAuth(): Promise<void> {
  console.log();
  console.log(theme.primary('手动输入配置'));
  console.log();
  console.log(theme.dim('只需配置以下必要字段：'));
  console.log(theme.dim('  - ANTHROPIC_AUTH_TOKEN'));
  console.log(theme.dim('  - ANTHROPIC_BASE_URL'));
  console.log(theme.dim('  - API_TIMEOUT_MS (可选)'));
  console.log(
    theme.dim('  - CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC (默认禁用)'),
  );
  console.log();
  console.log(theme.dim('(任意步骤直接按回车可返回)'));
  console.log();

  const { baseUrl } = await inquirer.prompt([
    {
      type: 'input',
      name: 'baseUrl',
      message: '请输入 ANTHROPIC_BASE_URL:',
      default: DEFAULT_BASE_URL,
    },
  ]);

  // 空输入则返回
  if (!baseUrl || baseUrl.trim().length === 0) {
    return;
  }

  const { apiKey } = await inquirer.prompt([
    {
      type: 'password',
      name: 'apiKey',
      message: '请输入 ANTHROPIC_AUTH_TOKEN:',
      mask: '*',
    },
  ]);

  // 空输入则返回
  if (!apiKey || apiKey.trim().length === 0) {
    return;
  }

  const { timeout } = await inquirer.prompt([
    {
      type: 'input',
      name: 'timeout',
      message: '请输入 API_TIMEOUT_MS（毫秒，直接回车跳过）:',
      default: '',
      validate: (input) => {
        if (!input || input.trim() === '') return true;
        const num = parseInt(input.trim(), 10);
        return (!isNaN(num) && num > 0) || '请输入有效的数字';
      },
    },
  ]);

  // 询问是否需要配置模型映射
  let haikuModel: string | undefined;
  let sonnetModel: string | undefined;
  let opusModel: string | undefined;

  const { configModels } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'configModels',
      message: '是否需要配置模型映射？（用于 ZenMux 等需要自定义模型的平台）',
      default: false,
    },
  ]);

  if (configModels) {
    console.log();
    console.log(theme.dim('请输入各模型的映射名称（直接回车跳过）：'));
    console.log();

    const modelAnswers = await inquirer.prompt([
      {
        type: 'input',
        name: 'haikuModel',
        message: 'ANTHROPIC_DEFAULT_HAIKU_MODEL（快速模型）:',
        default: '',
      },
      {
        type: 'input',
        name: 'sonnetModel',
        message: 'ANTHROPIC_DEFAULT_SONNET_MODEL（均衡模型）:',
        default: '',
      },
      {
        type: 'input',
        name: 'opusModel',
        message: 'ANTHROPIC_DEFAULT_OPUS_MODEL（最强模型）:',
        default: '',
      },
    ]);

    if (modelAnswers.haikuModel?.trim()) haikuModel = modelAnswers.haikuModel.trim();
    if (modelAnswers.sonnetModel?.trim()) sonnetModel = modelAnswers.sonnetModel.trim();
    if (modelAnswers.opusModel?.trim()) opusModel = modelAnswers.opusModel.trim();
  }

  // 验证 API Key（使用用户配置的模型名，优先 sonnet > haiku > opus）
  const verifyModel = sonnetModel || haikuModel || opusModel;
  console.log();
  const spinner = ora('正在验证 API Key...').start();
  const verification = await verifyApiKey(baseUrl.trim(), apiKey.trim(), verifyModel);

  if (!verification.valid) {
    spinner.fail('API Key 验证失败');
    console.log();
    showError(verification.error || '未知错误');
    await waitForEnter();
    return;
  }

  spinner.succeed('API Key 验证通过');

  try {
    // 使用 saveApiConfig 统一处理配置
    const options: any = {};
    if (timeout && timeout.trim()) {
      options.timeout = timeout.trim();
    }
    if (haikuModel) options.haikuModel = haikuModel;
    if (sonnetModel) options.sonnetModel = sonnetModel;
    if (opusModel) options.opusModel = opusModel;

    await saveApiConfig(baseUrl.trim(), apiKey.trim(), options);

    console.log();
    showSuccess('配置已生效');

    // 显示配置内容
    displaySavedConfig();

    // 询问是否保存配置（包含 timeout 和模型映射）
    await askToSaveProfile(
      '自定义配置',
      baseUrl.trim(),
      apiKey.trim(),
      undefined,
      timeout && timeout.trim() ? timeout.trim() : undefined,
      haikuModel,
      sonnetModel,
      opusModel,
    );
  } catch (error) {
    console.log();
    showError(`保存配置失败: ${(error as Error).message}`);
    await waitForEnter();
  }
}

/**
 * 询问是否保存配置
 */
async function askToSaveProfile(
  defaultName: string,
  baseUrl: string,
  apiKey: string,
  model?: string,
  timeout?: string,
  haikuModel?: string,
  sonnetModel?: string,
  opusModel?: string,
): Promise<void> {
  console.log();
  const { save } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'save',
      message: '是否保存此配置以便下次快速恢复？',
      default: true,
    },
  ]);

  if (!save) {
    await waitForEnter();
    return;
  }

  const { name } = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: '请输入配置名称：',
      default: defaultName,
      validate: (input) => input.trim() !== '' || '名称不能为空',
    },
  ]);

  try {
    const newProfile = addProfile({
      name: name.trim(),
      baseUrl,
      apiKey,
      model,
      timeout,
      haikuModel,
      sonnetModel,
      opusModel,
    });

    // 设置为当前配置
    switchProfile(newProfile.id);

    showSuccess(`配置 "${name.trim()}" 已保存`);
    showInfo('下次可以直接选择"恢复"来快速切换');
  } catch (error) {
    showError(`保存失败: ${(error as Error).message}`);
  }

  await waitForEnter();
}

/**
 * 恢复已保存的配置
 */
async function handleRestoreProfile(profile: ApiProfile): Promise<void> {
  console.log();

  try {
    const success = switchProfile(profile.id);
    if (success) {
      showSuccess(`已切换到：${profile.name}`);
      showInfo('配置已生效');
    } else {
      showError('切换失败');
    }
  } catch (error) {
    showError(`切换失败: ${(error as Error).message}`);
  }

  await waitForEnter();
}

/**
 * 管理已保存的配置（删除）
 */
async function handleManageProfiles(): Promise<void> {
  while (true) {
    const profiles = getAllProfiles();
    const currentProfile = getCurrentProfile();

    if (profiles.length === 0) {
      console.log();
      showWarning('没有已保存的配置');
      await waitForEnter();
      return;
    }

    showHeader();
    console.log(createBoxTitle('管理已保存的配置'));
    console.log();

    const choices: any[] = profiles.map((p) => {
      const isCurrent = currentProfile?.id === p.id;
      const suffix = isCurrent ? theme.warning(' (当前使用中)') : '';
      return {
        name: `${theme.error('✕')} 删除 ${p.name}${suffix} ${theme.dim(
          `- ${p.baseUrl}`,
        )}`,
        value: p,
      };
    });

    choices.push(new inquirer.Separator(), {
      name: `${theme.dim('<-')} 返回`,
      value: null,
    });

    const { profile } = await inquirer.prompt([
      {
        type: 'list',
        name: 'profile',
        message: '请选择要删除的配置：',
        pageSize: 10,
        choices,
      },
    ]);

    if (!profile) return;

    // 确认删除
    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: `确定要删除配置 "${profile.name}" 吗？`,
        default: false,
      },
    ]);

    if (!confirm) {
      // 用户取消删除，继续显示管理菜单
      continue;
    }

    try {
      deleteProfile(profile.id);
      showSuccess(`配置 "${profile.name}" 已删除`);
    } catch (error) {
      showError(`删除失败: ${(error as Error).message}`);
    }

    await waitForEnter();
    // 删除后继续循环，显示更新后的配置列表
  }
}

/**
 * 脱敏显示 API Key
 */
function maskApiKey(apiKey: string): string {
  if (apiKey.length <= 8) {
    return '*'.repeat(apiKey.length);
  }
  return apiKey.substring(0, 4) + '****' + apiKey.substring(apiKey.length - 4);
}

/**
 * 显示已保存的配置
 */
function displaySavedConfig(): void {
  const settings = readClaudeSettings();
  console.log();
  console.log(theme.dim('配置已同步：'));
  console.log(JSON.stringify(settings, null, 2));
}

/**
 * 等待用户按回车
 */
async function waitForEnter(): Promise<void> {
  console.log();
  await inquirer.prompt([
    { type: 'input', name: 'continue', message: '按回车键继续...' },
  ]);
}
