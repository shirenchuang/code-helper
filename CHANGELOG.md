# Changelog

## [0.1.3] - 2026-02-08

### Added
- 全局 Claude Code 权限配置功能
  - 提供三个权限级别：默认、中等权限、最大权限
  - 在设置菜单中添加权限配置选项
  - 支持详细的权限说明和安全确认
  - 包含反黑客操作防护机制

### Fixed
- 修复 Ubuntu/Debian 系统上安装失败的问题
  - 将 curl 管道执行改为先下载后执行
  - 使用 trap 确保临时文件自动清理
  - 使用 && 连接确保错误正确传播
  - 修改代理处理支持多个 curl 实例

### Documentation
- 添加权限配置测试指南 (PERMISSIONS_TEST_GUIDE.md)
- 添加安装脚本修复说明 (INSTALL_SCRIPT_FIX.md)

## [0.1.2] - 2026-02-04

### Added
- Initial release
- Claude Code 管理功能
- MCP 服务管理
- 插件市场
- Web UI 支持
