/**
 * API 验证工具
 */
import http from 'http';
import https from 'https';

/**
 * 验证 API Key 是否有效
 * @param baseUrl API Base URL
 * @param apiKey API Key
 * @returns 验证结果，包括是否有效和错误信息
 */
export async function verifyApiKey(
  baseUrl: string,
  apiKey: string,
  model?: string,
): Promise<{ valid: boolean; error?: string }> {
  return new Promise((resolve) => {
    try {
      const url = new URL(baseUrl);
      const isHttps = url.protocol === 'https:';
      const client = isHttps ? https : http;

      // 构建一个最小的测试请求，优先使用用户指定的模型名
      const testPayload = JSON.stringify({
        model: model || 'claude-3-5-sonnet-20241022',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'test' }],
      });

      // 构建请求选项 - 使用 /v1/messages 端点来验证
      const requestOptions = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}/v1/messages`.replace(/\/+/g, '/'),
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(testPayload),
        },
        timeout: 15000, // 15秒超时
      };

      const req = client.request(requestOptions, (res) => {
        let responseData = '';

        res.on('data', (chunk) => {
          responseData += chunk;
        });

        res.on('end', () => {
          // 200-299 状态码认为是成功
          // 注意：即使返回错误响应（如 400 模型不存在），只要是 401/403 以外的状态码
          // 都说明 API Key 本身是有效的（服务器认可了这个 Key）
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ valid: true });
          } else if (res.statusCode === 401 || res.statusCode === 403) {
            // 401/403 说明 API Key 无效或未授权
            resolve({ valid: false, error: 'API Key 无效或未授权' });
          } else if (res.statusCode === 400) {
            // 400 通常是请求参数问题，但说明 API Key 是有效的
            // 尝试解析错误信息
            try {
              const errorData = JSON.parse(responseData);
              if (errorData.error?.message) {
                // 如果错误信息提到模型问题，认为验证通过
                if (
                  errorData.error.message.includes('model') ||
                  errorData.error.message.includes('不支持')
                ) {
                  resolve({ valid: true });
                  return;
                }
              }
            } catch {
              // 忽略 JSON 解析错误
            }
            // 其他 400 错误也认为 Key 有效（只是请求格式问题）
            resolve({ valid: true });
          } else {
            resolve({
              valid: false,
              error: `服务器返回错误 (${res.statusCode})`,
            });
          }
        });
      });

      req.on('error', (error) => {
        // 网络错误
        if (error.message.includes('ENOTFOUND')) {
          resolve({
            valid: false,
            error: 'Base URL 无法访问，请检查网络或 URL 是否正确',
          });
        } else if (
          error.message.includes('ETIMEDOUT') ||
          error.message.includes('ECONNREFUSED')
        ) {
          resolve({ valid: false, error: '连接超时，请检查网络或代理设置' });
        } else {
          resolve({ valid: false, error: `网络错误: ${error.message}` });
        }
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({ valid: false, error: '请求超时，请检查网络连接' });
      });

      // 发送请求体
      req.write(testPayload);
      req.end();
    } catch (error) {
      resolve({
        valid: false,
        error: `验证失败: ${(error as Error).message}`,
      });
    }
  });
}
