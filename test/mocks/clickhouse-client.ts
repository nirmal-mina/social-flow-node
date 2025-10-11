// Minimal mock for @clickhouse/client used in tests.
export function createClient() {
  return {
    query: async () => ({ json: async () => [] }),
    exec: async () => undefined,
    insert: async () => undefined,
    close: async () => undefined,
    ping: async () => true,
  } as any;
}

export class ClickHouseClient {}
