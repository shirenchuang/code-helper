/**
 * 缓存管理器
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

export class CacheManager {
  private cacheDir: string;
  private cacheFile: string;

  constructor(cacheName: string) {
    this.cacheDir = path.join(os.homedir(), '.code-helper', 'cache');
    this.cacheFile = path.join(this.cacheDir, `${cacheName}.json`);
    this.ensureCacheDir();
  }

  /**
   * 加载缓存
   */
  load<T>(): { data: T; timestamp: number } | null {
    try {
      if (!fs.existsSync(this.cacheFile)) {
        return null;
      }

      const content = fs.readFileSync(this.cacheFile, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      return null;
    }
  }

  /**
   * 保存缓存
   */
  save(data: any): void {
    const cacheData = {
      data,
      timestamp: Date.now(),
    };
    fs.writeFileSync(this.cacheFile, JSON.stringify(cacheData, null, 2));
  }

  /**
   * 检查缓存是否过期
   */
  isExpired(ttl: number): boolean {
    try {
      if (!fs.existsSync(this.cacheFile)) {
        return true;
      }

      const content = fs.readFileSync(this.cacheFile, 'utf-8');
      const { timestamp } = JSON.parse(content);
      return Date.now() - timestamp > ttl;
    } catch (error) {
      return true;
    }
  }

  /**
   * 清除缓存
   */
  clear(): void {
    if (fs.existsSync(this.cacheFile)) {
      fs.unlinkSync(this.cacheFile);
    }
  }

  /**
   * 确保缓存目录存在
   */
  private ensureCacheDir(): void {
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }
  }
}
