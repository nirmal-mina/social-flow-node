// Mock for 'redis' module used by rate-limit-service
// Provides minimal RedisClient compatible with node-redis v4+

class MockRedisClient {
  private store: Record<string, string> = {};
  private ttls: Record<string, number> = {};
  private connected = false;

  async connect() {
    this.connected = true;
    return this;
  }

  async disconnect() {
    this.connected = false;
  }

  async quit() {
    this.connected = false;
  }

  async get(key: string): Promise<string | null> {
    return this.store[key] ?? null;
  }

  async set(key: string, value: string): Promise<string> {
    this.store[key] = value;
    return 'OK';
  }

  async setEx(key: string, ttl: number, value: string): Promise<string> {
    this.store[key] = value;
    this.ttls[key] = ttl;
    return 'OK';
  }

  async del(key: string | string[]): Promise<number> {
    const keys = Array.isArray(key) ? key : [key];
    let count = 0;
    keys.forEach(k => {
      if (k in this.store) {
        delete this.store[k];
        count++;
      }
    });
    return count;
  }

  async exists(key: string): Promise<number> {
    return key in this.store ? 1 : 0;
  }

  async incr(key: string): Promise<number> {
    const val = (this.store[key] ? parseInt(this.store[key], 10) : 0) + 1;
    this.store[key] = String(val);
    return val;
  }

  async incrBy(key: string, increment: number): Promise<number> {
    const val = (this.store[key] ? parseInt(this.store[key], 10) : 0) + increment;
    this.store[key] = String(val);
    return val;
  }

  async decr(key: string): Promise<number> {
    const val = (this.store[key] ? parseInt(this.store[key], 10) : 0) - 1;
    this.store[key] = String(val);
    return val;
  }

  async decrBy(key: string, decrement: number): Promise<number> {
    const val = (this.store[key] ? parseInt(this.store[key], 10) : 0) - decrement;
    this.store[key] = String(val);
    return val;
  }

  async expire(key: string, seconds: number): Promise<number> {
    if (key in this.store) {
      this.ttls[key] = seconds;
      return 1;
    }
    return 0;
  }

  async ttl(key: string): Promise<number> {
    if (key in this.store) {
      return this.ttls[key] ?? -1;
    }
    return -2;
  }

  async keys(pattern: string): Promise<string[]> {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return Object.keys(this.store).filter(k => regex.test(k));
  }

  async mGet(keys: string[]): Promise<(string | null)[]> {
    return keys.map(k => this.store[k] ?? null);
  }

  async mSet(keyValues: Record<string, string>): Promise<string> {
    Object.assign(this.store, keyValues);
    return 'OK';
  }

  // Multi/pipeline support
  multi() {
    const commands: Array<() => Promise<any>> = [];
    const mockMulti = {
      get: (key: string) => {
        commands.push(() => this.get(key));
        return mockMulti;
      },
      set: (key: string, value: string) => {
        commands.push(() => this.set(key, value));
        return mockMulti;
      },
      setEx: (key: string, ttl: number, value: string) => {
        commands.push(() => this.setEx(key, ttl, value));
        return mockMulti;
      },
      del: (key: string | string[]) => {
        commands.push(() => this.del(key));
        return mockMulti;
      },
      incr: (key: string) => {
        commands.push(() => this.incr(key));
        return mockMulti;
      },
      incrBy: (key: string, increment: number) => {
        commands.push(() => this.incrBy(key, increment));
        return mockMulti;
      },
      expire: (key: string, seconds: number) => {
        commands.push(() => this.expire(key, seconds));
        return mockMulti;
      },
      exec: async () => {
        return Promise.all(commands.map(cmd => cmd()));
      },
    };
    return mockMulti;
  }

  // Helper to reset state (useful for tests)
  _reset() {
    this.store = {};
    this.ttls = {};
  }
}

export function createClient(_options?: any): MockRedisClient {
  return new MockRedisClient();
}

export { MockRedisClient as RedisClient };
export default { createClient };

// Provide compatibility helpers expected by some code paths (event emitter style)
// so tests that call `client.on('error', ...)` work against this mock.
// The methods are implemented on the prototype to match real client behaviour.
;(MockRedisClient.prototype as any).on = function (event: string, cb: Function) {
  // No-op: store listener but do not actively emit unless tests call emit
  (this as any)._listeners = (this as any)._listeners || {};
  (this as any)._listeners[event] = (this as any)._listeners[event] || [];
  (this as any)._listeners[event].push(cb);
  return this;
};

;(MockRedisClient.prototype as any).emit = function (event: string, ...args: any[]) {
  const listeners = (this as any)._listeners?.[event] || [];
  listeners.forEach((fn: Function) => fn(...args));
};
