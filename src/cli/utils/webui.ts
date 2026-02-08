/**
 * Web UI 启动工具
 */
import chalk from 'chalk';
import inquirer from 'inquirer';

/**
 * 显示 Web UI 启动提示
 */
export async function launchWebUI(): Promise<void> {
  console.log(chalk.cyan('\n🚀 ClaudeCode UI 启动指南\n'));
  console.log(chalk.yellow('请在终端中手动执行以下命令来启动 Web UI：\n'));
  console.log(chalk.green.bold('  npx @siteboon/claude-code-ui\n'));
  console.log(
    chalk.dim('说明: 使用开源版本的 Claude Code UI'),
  );
  console.log(chalk.dim('      这样可以确保使用正确的 Node.js 版本和依赖'));
  console.log();

  // 等待用户按回车返回
  await inquirer.prompt([
    {
      type: 'input',
      name: 'confirm',
      message: '按 Enter 键返回主菜单',
    },
  ]);
}
