import { fetch } from 'undici';

export interface HttpClientConfig {
  userAgent: string;
  timeout: number;
  maxRetries: number;
  baseRetryDelay: number;
}

export class HttpClient {
  private config: HttpClientConfig;

  constructor(config: Partial<HttpClientConfig> = {}) {
    this.config = {
      userAgent: process.env['HTTP_USER_AGENT'] || 'mcp-wiki-arxiv/0.1 (+https://github.com/example/mcp-wiki-arxiv)',
      timeout: parseInt(process.env['HTTP_TIMEOUT_MS'] || '10000', 10),
      maxRetries: 3,
      baseRetryDelay: 1000,
      ...config,
    };
  }

  async get(url: string): Promise<Response> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'User-Agent': this.config.userAgent,
            'Accept': 'application/json, text/html, application/xml',
          },
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        // If successful or client error (4xx), don't retry
        if (response.ok || (response.status >= 400 && response.status < 500)) {
          return response as any; // Type assertion to work around undici/DOM Response differences
        }

        // Server error (5xx) or other errors, retry with exponential backoff
        if (attempt < this.config.maxRetries) {
          const delay = this.config.baseRetryDelay * Math.pow(2, attempt);
          await this.sleep(delay);
          continue;
        }

        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      } catch (error) {
        lastError = error as Error;

        // Don't retry on abort/timeout or network errors on the last attempt
        if (attempt === this.config.maxRetries) {
          break;
        }

        // Exponential backoff for retryable errors
        const delay = this.config.baseRetryDelay * Math.pow(2, attempt);
        await this.sleep(delay);
      }
    }

    throw lastError || new Error('Request failed after all retries');
  }

  async getJson<T>(url: string): Promise<T> {
    const response = await this.get(url);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  }

  async getText(url: string): Promise<string> {
    const response = await this.get(url);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.text();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
