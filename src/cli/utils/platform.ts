/**
 * 系统检测工具
 */
import os from 'os';

/**
 * 平台信息
 */
export interface PlatformInfo {
  os: NodeJS.Platform;
  osName: string;
  arch: string;
  isWindows: boolean;
  isMac: boolean;
  isLinux: boolean;
}

/**
 * 获取操作系统友好名称
 */
function getOsName(platform: NodeJS.Platform): string {
  switch (platform) {
    case 'darwin':
      return 'macOS';
    case 'win32':
      return 'Windows';
    case 'linux':
      return 'Linux';
    default:
      return platform;
  }
}

/**
 * 获取架构友好名称
 */
function getArchName(arch: string): string {
  switch (arch) {
    case 'x64':
      return 'x64';
    case 'arm64':
      return 'arm64';
    case 'ia32':
      return 'x86';
    default:
      return arch;
  }
}

/**
 * 检测当前平台信息
 */
export function detectPlatform(): PlatformInfo {
  const platform = os.platform();
  const arch = os.arch();

  return {
    os: platform,
    osName: getOsName(platform),
    arch: getArchName(arch),
    isWindows: platform === 'win32',
    isMac: platform === 'darwin',
    isLinux: platform === 'linux',
  };
}
