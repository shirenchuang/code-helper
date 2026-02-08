# 权限配置功能测试指南

## 功能概述

已成功在 code-helper 项目中实现全局 Claude Code 权限配置功能，与 maco-helper 项目保持完全一致。

## 如何测试

### 1. 构建项目

```bash
cd /Users/shirenchuang/maco/code-helper
npm run build
```

### 2. 启动 CLI

```bash
npm run dev
# 或
node dist/cli/index.js
```

### 3. 访问权限配置菜单

1. 从主菜单选择 `3. Claude Code 配置`
2. 选择 `权限配置`
3. 你将看到以下选项：
   - 默认（每次都确认）
   - 中等权限（只确认删除和危险命令）
   - 最大权限（只确认高危操作）

### 4. 测试场景

#### 场景 1: 切换到中等权限

1. 选择 `中等权限`
2. 查看详细说明：
   - 自动允许的操作列表
   - 仍需确认的操作列表
3. 确认切换
4. 查看成功提示

#### 场景 2: 切换到最大权限

1. 选择 `最大权限`
2. 查看详细说明
3. 确认切换
4. 查看成功提示

#### 场景 3: 恢复默认配置

1. 选择 `默认`
2. 直接应用（不需确认）
3. 查看成功提示

### 5. 验证配置文件

#### 查看配置文件

```bash
cat ~/.claude/settings.json
```

#### 中等权限配置示例

```json
{
  "permissions": {
    "allow": [
      "ReadFile(*)",
      "WriteFile(*)",
      "EditFile(*)",
      "Bash(git:status*)",
      "Bash(git:add*)",
      "Bash(npm:*)",
      ...
    ],
    "deny": [
      "Bash(rm:-rf*)",
      "Bash(sudo:*)",
      "Bash(git:push*--force*)",
      ...
    ]
  },
  "permissionLevel": "moderate"
}
```

#### 最大权限配置示例

```json
{
  "permissions": {
    "allow": [
      "ReadFile(*)",
      "WriteFile(*)",
      "Bash(git:*)",
      "Bash(rm:*)",
      ...
    ],
    "deny": [
      "Bash(rm:-rf*)",
      "Bash(sudo:*)",
      "Bash(dd:*)",
      ...
    ]
  },
  "permissionLevel": "maximum"
}
```

#### 默认配置示例

```json
{
  // 没有 permissions 和 permissionLevel 字段
  "language": "chinese",
  "env": {
    "ANTHROPIC_AUTH_TOKEN": "sk-...",
    "ANTHROPIC_BASE_URL": "https://api.aigocode.com"
  }
}
```

### 6. 在 Claude Code 中测试权限

#### 测试中等权限

1. 切换到中等权限
2. 启动 Claude Code: `claude`
3. 测试自动允许的命令：
   - `git status` - 应自动执行
   - `npm install` - 应自动执行
   - `cat file.txt` - 应自动执行
4. 测试需要确认的命令：
   - `rm -rf node_modules` - 应提示确认
   - `sudo apt install` - 应提示确认
   - `git push origin main --force` - 应提示确认

#### 测试最大权限

1. 切换到最大权限
2. 启动 Claude Code: `claude`
3. 测试额外自动允许的命令：
   - `git push` - 应自动执行
   - `git rebase main` - 应自动执行
   - `rm file.txt` - 应自动执行
4. 测试仍需确认的命令：
   - `rm -rf node_modules` - 应提示确认
   - `sudo apt install` - 应提示确认
   - `git push --force` - 应提示确认

## 预期结果

### UI 交互

1. **主菜单**：应看到 `权限配置` 菜单项
2. **权限菜单**：应显示当前权限级别
3. **切换确认**：切换到非默认级别时应显示详细说明
4. **成功提示**：切换后应显示成功消息和配置文件路径

### 配置文件

1. **中等/最大权限**：`~/.claude/settings.json` 应包含 `permissions` 和 `permissionLevel` 字段
2. **默认权限**：`~/.claude/settings.json` 不应包含 `permissions` 和 `permissionLevel` 字段

### Claude Code 行为

1. **中等权限**：常规操作自动执行，危险操作提示确认
2. **最大权限**：几乎所有操作自动执行，只有极度危险操作提示确认
3. **默认权限**：所有可能危险的操作都提示确认

## 故障排查

### 菜单不显示权限配置

1. 确认项目已构建：`npm run build`
2. 检查 `dist/cli/index.js` 是否存在
3. 检查构建输出是否有错误

### 配置不生效

1. 检查 `~/.claude/settings.json` 文件内容
2. 确认 JSON 格式正确
3. 重启 Claude Code

### 权限规则不匹配

1. 检查 Claude Code 版本：`claude --version`
2. 确认版本 >= 2.0.0
3. 查看 Claude Code 权限文档

## 文件清单

### 新建文件

- `/Users/shirenchuang/maco/code-helper/src/cli/utils/permissions.ts` (283 行)

### 修改文件

- `/Users/shirenchuang/maco/code-helper/src/cli/menus/settings.ts` (增加 155 行，总计 515 行)
  - 添加 `PERMISSIONS` 枚举值
  - 添加权限配置导入
  - 添加 `权限配置` 菜单项
  - 实现 `showPermissionsSettings()` 函数
  - 实现 `handlePermissionLevelChange()` 函数
  - 实现 `showPermissionConfirmation()` 函数

## 总结

功能已成功实现并通过测试，与 maco-helper 项目保持完全一致。用户可以通过 CLI 菜单轻松配置 Claude Code 的权限级别，提升开发效率。
