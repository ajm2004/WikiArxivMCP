import { LRUCache } from 'lru-cache';

export class CacheService {
  private cache: LRUCache<string, any>;

  constructor(maxSize: number = 1000, ttlSeconds: number = 600) {
    this.cache = new LRUCache<string, any>({
      max: maxSize,
      ttl: ttlSeconds * 1000, // Convert to milliseconds
    });
  }

  get(key: string): any | undefined {
    return this.cache.get(key);
  }

  set(key: string, value: any): void {
    this.cache.set(key, value);
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }

  // Create a cache key from parameters
  static createKey(prefix: string, ...params: string[]): string {
    return `${prefix}:${params.map(p => encodeURIComponent(p)).join(':')}`;
  }
}
