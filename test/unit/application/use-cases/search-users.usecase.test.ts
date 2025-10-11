import { SearchUsersUseCase } from '../../../../src/application/use-cases/search/search-users.js';
import { logger } from '../../../../src/observability/logger.js';

jest.mock('../../../../src/observability/logger.js', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}));

type CacheEntry = { value: any; expiresAt: number };

class FakeCacheService {
  store = new Map<string, CacheEntry>();
  async get<T>(key: string): Promise<T | undefined> {
    const e = this.store.get(key);
    if (!e) return undefined;
    if (Date.now() > e.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return e.value as T;
  }
  async set(key: string, value: any, ttlSeconds: number): Promise<void> {
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }
}

class FakeOpenSearchClient {
  search = jest.fn(async () => ({
    body: {
      hits: {
        total: { value: 42 },
        hits: [
          { _id: 'u1', _score: 10, _source: { id: 'u1', handle: 'alice', displayName: 'Alice', verified: true, followerCount: 100, followingCount: 50 } },
          { _id: 'u2', _score: 8, _source: { id: 'u2', handle: 'bob', displayName: 'Bob', verified: false, followerCount: 70, followingCount: 40 } },
        ],
      },
    },
  }));
}

describe('SearchUsersUseCase', () => {
  let cache: FakeCacheService;
  let client: FakeOpenSearchClient;
  let useCase: SearchUsersUseCase;

  beforeEach(() => {
    jest.clearAllMocks();
    cache = new FakeCacheService();
    client = new FakeOpenSearchClient();
    // @ts-ignore cache matches minimal methods
    useCase = new SearchUsersUseCase(client as any, cache as any);
  });

  function findQueryBody() {
    return client.search.mock.calls[0][0].body;
  }

  it('returns cached result when present', async () => {
    const request = { query: 'alice', limit: 2 };
    // Prime cache via first call
    await useCase.execute(request);
    expect(client.search).toHaveBeenCalledTimes(1);
    client.search.mockClear();
    const again = await useCase.execute(request);
    expect(client.search).not.toHaveBeenCalled();
    expect(logger.debug).toHaveBeenCalledWith(expect.objectContaining({ query: 'alice' }), 'User search results served from cache');
    expect(again.results.length).toBeGreaterThan(0);
  });

  it('executes search on cache miss and builds correct query structure', async () => {
    const request = { query: 'al', limit: 2 };
    const response = await useCase.execute(request as any);
    expect(response.results.length).toBe(2);
    const q = findQueryBody();
    expect(q.query.function_score).toBeDefined();
    expect(q.size).toBe(2);
    expect(Array.isArray(q.sort)).toBe(true);
  });

  it('autocomplete branch uses match_phrase_prefix', async () => {
    await useCase.execute({ query: 'ali', autocomplete: true } as any);
    const q = findQueryBody();
    const should = q.query.function_score.query.bool.must[0].bool.should;
    const hasPrefix = should.some((clause: any) => clause.match_phrase_prefix);
    expect(hasPrefix).toBe(true);
  });

  it('applies filters (verified, minFollowers, location)', async () => {
    await useCase.execute({
      query: 'pro',
      filters: { verified: true, minFollowers: 50, location: { latitude: 10, longitude: 20, radius: 5 } },
    } as any);
    const q = findQueryBody();
    const filter = q.query.function_score.query.bool.filter;
    expect(filter.find((f: any) => f.term && f.term.verified === true)).toBeTruthy();
    expect(filter.find((f: any) => f.range && f.range.followerCount)).toBeTruthy();
    expect(filter.find((f: any) => f.geo_distance)).toBeTruthy();
  });

  it('generates nextCursor when results length equals limit', async () => {
    // Override client to return exactly limit items
    client.search.mockResolvedValueOnce({
      body: {
        hits: {
          total: { value: 3 },
          hits: [
            { _id: 'u1', _score: 10, _source: { id: 'u1', handle: 'a', displayName: 'A', verified: false, followerCount: 5, followingCount: 1 } },
            { _id: 'u2', _score: 9, _source: { id: 'u2', handle: 'b', displayName: 'B', verified: false, followerCount: 4, followingCount: 1 } },
          ],
        },
      },
    });
    const res = await useCase.execute({ query: 'any', limit: 2 } as any);
    expect(res.nextCursor).toBeTruthy();

    // Use cursor in second call - ensure search_after was placed
    client.search.mockClear();
    await useCase.execute({ query: 'any', limit: 2, cursor: res.nextCursor } as any);
    const q = findQueryBody();
    expect(q.search_after).toBeDefined();
    expect(Array.isArray(q.search_after)).toBe(true);
  });

  it('logs and rethrows on OpenSearch error', async () => {
    client.search.mockRejectedValueOnce(new Error('boom'));
    await expect(useCase.execute({ query: 'err' } as any)).rejects.toThrow('boom');
    expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({ query: 'err', error: expect.any(Error) }), 'User search failed');
  });
});
