import { SearchPostsUseCase, type SearchPostsRequest } from '../../../../src/application/use-cases/search/search-posts';
import { logger } from '../../../../src/observability/logger';

// Create fakes
class FakeCache {
  store = new Map<string, any>();
  async get<T>(key: string): Promise<T | null> { return this.store.get(key) ?? null; }
  async set<T>(key: string, value: T, ttl?: number): Promise<void> { this.store.set(key, value); }
  async delete(): Promise<void> { /* noop */ }
}

class FakeOpenSearchClient {
  // configurable response
  public nextSearchImpl: ((params: any) => Promise<any>) | null = null;
  async search(params: any): Promise<any> {
    if (this.nextSearchImpl) return this.nextSearchImpl(params);
    return {
      body: {
        hits: { total: { value: 0 }, hits: [] },
        suggest: {},
      },
    };
  }
}

describe('SearchPostsUseCase', () => {
  let cache: FakeCache; let os: FakeOpenSearchClient; let useCase: SearchPostsUseCase;

  beforeEach(() => {
    cache = new FakeCache();
    os = new FakeOpenSearchClient();
    useCase = new SearchPostsUseCase(os as any, cache as any);
    jest.spyOn(logger, 'info').mockImplementation(() => undefined as any);
    jest.spyOn(logger, 'debug').mockImplementation(() => undefined as any);
    jest.spyOn(logger, 'error').mockImplementation(() => undefined as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function buildHit(id: string, score = 42, title = 'Hello World') {
    return {
      _id: id,
      _score: score,
      _source: {
        id,
        title,
        body: 'Sample body text',
        tags: ['test'],
        category: 'general',
        createdAt: new Date().toISOString(),
        metrics: { totalEngagement: 10 },
        author: { verified: false },
      },
      highlight: { title: ['<mark>Hello</mark> World'] },
    };
  }

  it('returns cached response when present', async () => {
    const request: SearchPostsRequest = { query: 'hello' };
    const cached = { results: [], total: 0, took: 1, nextCursor: undefined, suggestions: [] };
    const cacheKey = (useCase as any).getCacheKey(request);
    await cache.set(cacheKey, cached, 300);

    const result = await useCase.execute(request);
    expect(result).toBe(cached);
    expect(logger.debug).toHaveBeenCalledWith({ query: 'hello' }, 'Search results served from cache');
  });

  it('executes search, parses hits, caches result, builds cursor when full page', async () => {
    const request: SearchPostsRequest = { query: 'video', limit: 2, sort: 'relevance' };
    os.nextSearchImpl = async () => ({
      body: {
        hits: {
          total: { value: 5 },
          hits: [buildHit('a', 5), buildHit('b', 4)],
        },
        suggest: {},
      },
    });

    const result = await useCase.execute(request);
    expect(result.results).toHaveLength(2);
    expect(result.total).toBe(5);
    expect(result.nextCursor).toBeTruthy();

    // second call should hit cache
    const again = await useCase.execute(request);
    expect(again).toBe(result);
  });

  it('generates suggestions when zero results and logs failures gracefully', async () => {
    const request: SearchPostsRequest = { query: 'typooo' };
    let first = true;
    os.nextSearchImpl = async (params) => {
      if (first) {
        first = false;
        return { body: { hits: { total: { value: 0 }, hits: [] }, suggest: {} } };
      }
      return {
        body: {
          hits: { total: { value: 0 }, hits: [] },
          suggest: {
            simple_phrase: [ { options: [ { text: 'typo' }, { text: 'type' } ] } ],
          },
        },
      };
    };

    const result = await useCase.execute(request);
    expect(result.suggestions).toEqual(['typo', 'type']);
  });

  it('applies filters in built query (category, tags, verifiedOnly, dateRange, minEngagement)', async () => {
    const from = new Date(Date.now() - 86400000);
    const to = new Date();
    const filters = {
      category: 'tech',
      tags: ['node', 'ts'],
      verifiedOnly: true,
      dateRange: { from, to },
      minEngagement: 50,
    };
    const built = (useCase as any).buildQuery('hello world', filters, 'engagement', 10, undefined);
    expect(built.query.bool.filter).toEqual(
      expect.arrayContaining([
        { term: { category: 'tech' } },
        { terms: { tags: ['node', 'ts'] } },
        { term: { 'author.verified': true } },
        expect.objectContaining({ range: expect.any(Object) }),
        { range: { 'metrics.totalEngagement': { gte: 50 } } },
      ]),
    );
    expect(built.sort[0]).toEqual({ 'metrics.totalEngagement': 'desc' });
  });

  it('decodes invalid cursor safely and proceeds', async () => {
    const request: SearchPostsRequest = { query: 'test', cursor: '!!!notBase64!!!' };
    os.nextSearchImpl = async ({ body }) => ({ body: { hits: { total: { value: 0 }, hits: [] }, suggest: {} } });
    await expect(useCase.execute(request)).resolves.toBeTruthy();
  });
});
