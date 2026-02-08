/**
 * 命令执行工具
 */
import execa from 'execa';

/**
 * 执行 shell 命令
 */
export async function executeCommand(
  command: string,
  envVars?: Record<string, string>,
): Promise<string> {
  try {
    // 如果是管道命令，使用 pipefail 确保管道中任何命令失败都会被捕获
    let finalCommand = command;
    if (command.includes('|')) {
      finalCommand = `set -o pipefail && ${command}`;
    }

    const { stdout } = await execa.command(finalCommand, {
      shell: true,
      stdio: 'inherit',
      env: envVars ? { ...process.env, ...envVars } : undefined,
    });
    return stdout || '';
  } catch (error) {
    const execError = error as any;
    throw new Error(execError.stderr || execError.message || '命令执行失败');
  }
}

/**
 * 执行命令并返回输出（不显示在终端）
 */
export async function executeCommandQuiet(command: string): Promise<string> {
  try {
    const { stdout } = await execa.command(command, {
      shell: true,
    });
    return stdout || '';
  } catch (error) {
    const execError = error as any;
    throw new Error(execError.stderr || execError.message || '命令执行失败');
  }
}

/**
 * 检查命令是否存在
 */
export async function commandExists(command: string): Promise<boolean> {
  try {
    await execa.command(`which ${command}`, { shell: true });
    return true;
  } catch {
    return false;
  }
}
