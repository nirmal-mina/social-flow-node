export class FakeMetricsService {
  public counters: Record<string, number> = {};
  public histograms: Record<string, number[]> = {};
  public lastTags: Record<string, Record<string, string>> = {};

  increment(name: string, tags?: Record<string, string>) {
    this.counters[name] = (this.counters[name] || 0) + 1;
    if (tags) this.lastTags[name] = tags;
  }

  histogram(name: string, value: number, tags?: Record<string, string>) {
    if (!this.histograms[name]) this.histograms[name] = [];
    this.histograms[name].push(value);
    if (tags) this.lastTags[name] = tags;
  }

  putMetric(name: string, value: number) {
    this.counters[name] = (this.counters[name] || 0) + value;
  }

  async recordCacheOperation(hit: boolean, op: string) {
    this.increment(`cache.${op.toLowerCase()}.${hit ? 'hit' : 'miss'}`);
  }

  async recordLatency(name: string, value: number) {
    this.histogram(name, value);
  }
}

export const fakeMetrics = new FakeMetricsService();
