import { ClickHouseClient } from '@infrastructure/analytics/clickhouse-client';

/**
 * Fake ClickHouse client for unit tests.
 * Captures queries, inserts, exec calls, and allows injecting failures.
 */
export class FakeClickHouseClient extends ClickHouseClient {
  public queries: Array<{ sql: string; params?: Record<string, any> }> = [];
  public inserts: Array<{ table: string; rows: any[] }> = [];
  public executes: string[] = [];
  public pings = 0;
  public failNextQuery = false;
  public failNextInsert = false;
  public failNextExec = false;
  public closed = false;

  constructor() {
    // @ts-ignore - supply minimal acceptable config
    super({ host: 'fake', database: 'test' });
  }

  // Override protected runtime internals by monkey-patching after construction
  override async query<T = any>(sql: string, params?: Record<string, any>): Promise<T[]> {
    if (this.failNextQuery) {
      this.failNextQuery = false;
      throw new Error('Injected query failure');
    }
    this.queries.push({ sql, params });
    return [] as T[]; // return empty result by default
  }

  override async insert(table: string, data: Record<string, any>[]): Promise<void> {
    if (this.failNextInsert) {
      this.failNextInsert = false;
      throw new Error('Injected insert failure');
    }
    this.inserts.push({ table, rows: data });
  }

  override batchInsert(table: string, data: Record<string, any>): void {
    // For deterministic tests, just push immediately rather than scheduling interval
    const existing = this.inserts.find(i => i.table === table);
    if (existing) {
      existing.rows.push(data);
    } else {
      this.inserts.push({ table, rows: [data] });
    }
  }

  override async execute(sql: string): Promise<void> {
    if (this.failNextExec) {
      this.failNextExec = false;
      throw new Error('Injected exec failure');
    }
    this.executes.push(sql);
  }

  override async ping(): Promise<boolean> {
    this.pings += 1;
    return true;
  }

  override async close(): Promise<void> {
    this.closed = true;
  }
}
