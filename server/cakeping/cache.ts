interface MemoryEntry {
  value: string;
  expiresAt: number;
}

export interface CacheStats {
  backend: 'redis' | 'memory';
  connected: boolean;
  hits: number;
  misses: number;
  keys: number;
}

export class CacheService {
  private memoryStore = new Map<string, MemoryEntry>();
  private hits = 0;
  private misses = 0;
  private readonly maxMemoryKeys = 2000;

  private pruneExpired(): void {
    const now = Date.now();
    for (const [k, entry] of this.memoryStore.entries()) {
      if (entry.expiresAt <= now) {
        this.memoryStore.delete(k);
      }
    }
  }

  private evictIfFull(): void {
    if (this.memoryStore.size >= this.maxMemoryKeys) {
      this.pruneExpired();
      if (this.memoryStore.size >= this.maxMemoryKeys) {
        const firstKey = this.memoryStore.keys().next().value;
        if (firstKey !== undefined) {
          this.memoryStore.delete(firstKey);
        }
      }
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.memoryStore.get(key);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    if (entry.expiresAt <= Date.now()) {
      this.memoryStore.delete(key);
      this.misses += 1;
      return null;
    }
    this.hits += 1;
    return JSON.parse(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlSeconds = 120): Promise<void> {
    const serialized = JSON.stringify(value);
    this.evictIfFull();
    this.memoryStore.set(key, {
      value: serialized,
      expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000,
    });
  }

  async del(key: string): Promise<void> {
    this.memoryStore.delete(key);
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of Array.from(this.memoryStore.keys())) {
      if (key.startsWith(prefix)) {
        this.memoryStore.delete(key);
      }
    }
  }

  async getOrSet<T>(key: string, ttlSeconds: number, fetcher: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }
    const fresh = await fetcher();
    await this.set(key, fresh, ttlSeconds);
    return fresh;
  }

  getStats(): CacheStats {
    this.pruneExpired();
    return {
      backend: 'memory',
      connected: true,
      hits: this.hits,
      misses: this.misses,
      keys: this.memoryStore.size,
    };
  }

  async close(): Promise<void> {
    this.memoryStore.clear();
  }
}

export const cacheService = new CacheService();
