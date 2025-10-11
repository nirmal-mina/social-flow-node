export const redisCacheService = {
  get: jest.fn(),
  set: jest.fn(),
  mget: jest.fn(),
  mset: jest.fn(),
  increment: jest.fn(),
  decrement: jest.fn(),
  delete: jest.fn(),
  exists: jest.fn(),
  warmCache: jest.fn(),
};

// Provide a class-like export so tests importing { RedisCacheService } work
export class RedisCacheService {
  get = redisCacheService.get;
  set = redisCacheService.set;
  mget = redisCacheService.mget;
  mset = redisCacheService.mset;
  increment = redisCacheService.increment;
  decrement = redisCacheService.decrement;
  delete = redisCacheService.delete;
  exists = redisCacheService.exists;
  warmCache = redisCacheService.warmCache;
}

export default redisCacheService;
