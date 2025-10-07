/**
 * ClickHouse Client
 * 
 * Wrapper around ClickHouse database for OLAP analytics queries.
 * ClickHouse provides extremely fast aggregation queries for time-series data.
 * 
 * Performance characteristics:
 * - Columnar storage for fast analytical queries
 * - Parallel query execution
 * - Data compression (10x typical)
 * - Real-time data ingestion
 * 
 * Use cases:
 * - Event tracking and analytics
 * - Time-series metrics
 * - User behavior analysis
 * - Business intelligence dashboards
 */

import { createClient, ClickHouseClient as CHClient } from '@clickhouse/client';
import { logger } from '../../observability/logger';
import { metrics } from '../../observability/metrics';

export interface ClickHouseConfig {
  host: string;
  port?: number;
  database: string;
  username?: string;
  password?: string;
  compression?: boolean;
  max_open_connections?: number;
}

export interface QueryOptions {
  format?: 'JSONEachRow' | 'JSON' | 'CSV';
  timeout?: number; // milliseconds
  maxRows?: number;
}

export interface InsertOptions {
  batchSize?: number;
  format?: 'JSONEachRow' | 'JSON';
}

export class ClickHouseClient {
  private client: CHClient;
  private config: ClickHouseConfig;
  private batchBuffer: Map<string, any[]> = new Map();
  private flushIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor(config: ClickHouseConfig) {
    this.config = config;
    this.client = createClient({
      host: `${config.host}:${config.port || 8123}`,
      database: config.database,
      username: config.username || 'default',
      password: config.password,
      compression: {
        request: config.compression ?? true,
        response: config.compression ?? true,
      },
      max_open_connections: config.max_open_connections || 10,
    });
  }

  /**
   * Execute a SELECT query
   */
  async query<T = any>(
    sql: string,
    params?: Record<string, any>,
    options: QueryOptions = {}
  ): Promise<T[]> {
    const startTime = Date.now();
    
    try {
      logger.debug('Executing ClickHouse query', { sql, params });

      const resultSet = await this.client.query({
        query: sql,
        query_params: params,
        format: options.format || 'JSONEachRow',
        clickhouse_settings: {
          max_execution_time: Math.floor((options.timeout || 30000) / 1000),
          max_result_rows: options.maxRows || 100000,
        },
      });

      const result = await resultSet.json<T>();
      const duration = Date.now() - startTime;

      metrics.histogram('clickhouse.query.duration', duration, {
        query_type: 'select',
      });

      logger.debug('ClickHouse query completed', {
        duration,
        rows: Array.isArray(result) ? result.length : 0,
      });

      return Array.isArray(result) ? result : [result] as T[];
    } catch (error) {
      const duration = Date.now() - startTime;
      
      metrics.increment('clickhouse.query.error', {
        query_type: 'select',
      });

      logger.error('ClickHouse query failed', {
        error,
        sql,
        params,
        duration,
      });

      throw error;
    }
  }

  /**
   * Execute a raw query (for CREATE, ALTER, etc.)
   */
  async execute(sql: string): Promise<void> {
    const startTime = Date.now();

    try {
      logger.debug('Executing ClickHouse command', { sql });

      await this.client.exec({
        query: sql,
      });

      const duration = Date.now() - startTime;

      metrics.histogram('clickhouse.execute.duration', duration, {
        command_type: 'ddl',
      });

      logger.debug('ClickHouse command completed', { duration });
    } catch (error) {
      metrics.increment('clickhouse.execute.error', {
        command_type: 'ddl',
      });

      logger.error('ClickHouse command failed', {
        error,
        sql,
      });

      throw error;
    }
  }

  /**
   * Insert single row
   */
  async insertOne(table: string, data: Record<string, any>): Promise<void> {
    return this.insert(table, [data]);
  }

  /**
   * Insert multiple rows
   */
  async insert(
    table: string,
    data: Record<string, any>[],
    options: InsertOptions = {}
  ): Promise<void> {
    if (data.length === 0) {
      return;
    }

    const startTime = Date.now();

    try {
      logger.debug('Inserting into ClickHouse', {
        table,
        rows: data.length,
      });

      await this.client.insert({
        table,
        values: data,
        format: options.format || 'JSONEachRow',
      });

      const duration = Date.now() - startTime;

      metrics.histogram('clickhouse.insert.duration', duration, {
        table,
      });
      metrics.histogram('clickhouse.insert.rows', data.length, {
        table,
      });

      logger.debug('ClickHouse insert completed', {
        table,
        rows: data.length,
        duration,
      });
    } catch (error) {
      metrics.increment('clickhouse.insert.error', {
        table,
      });

      logger.error('ClickHouse insert failed', {
        error,
        table,
        rows: data.length,
      });

      throw error;
    }
  }

  /**
   * Batch insert with automatic flushing
   * Accumulates rows and flushes when batch size is reached
   */
  batchInsert(
    table: string,
    data: Record<string, any>,
    batchSize: number = 1000,
    flushInterval: number = 5000 // 5 seconds
  ): void {
    // Get or create buffer for this table
    if (!this.batchBuffer.has(table)) {
      this.batchBuffer.set(table, []);
      
      // Set up automatic flush interval
      const interval = setInterval(() => {
        this.flushBatch(table).catch(error => {
          logger.error('Failed to flush batch', { error, table });
        });
      }, flushInterval);
      
      this.flushIntervals.set(table, interval);
    }

    const buffer = this.batchBuffer.get(table)!;
    buffer.push(data);

    // Flush if batch size reached
    if (buffer.length >= batchSize) {
      this.flushBatch(table).catch(error => {
        logger.error('Failed to flush batch', { error, table });
      });
    }
  }

  /**
   * Manually flush batch for a table
   */
  async flushBatch(table: string): Promise<void> {
    const buffer = this.batchBuffer.get(table);
    
    if (!buffer || buffer.length === 0) {
      return;
    }

    // Clear buffer immediately to avoid duplicates
    this.batchBuffer.set(table, []);

    try {
      await this.insert(table, buffer);
      
      logger.debug('Flushed batch', {
        table,
        rows: buffer.length,
      });
    } catch (error) {
      logger.error('Failed to flush batch', {
        error,
        table,
        rows: buffer.length,
      });
      
      // Re-add failed rows to buffer for retry
      const currentBuffer = this.batchBuffer.get(table) || [];
      this.batchBuffer.set(table, [...buffer, ...currentBuffer]);
    }
  }

  /**
   * Flush all batches
   */
  async flushAllBatches(): Promise<void> {
    const tables = Array.from(this.batchBuffer.keys());
    
    await Promise.all(
      tables.map(table => this.flushBatch(table))
    );
  }

  /**
   * Close connection and cleanup
   */
  async close(): Promise<void> {
    // Clear all flush intervals
    for (const interval of this.flushIntervals.values()) {
      clearInterval(interval);
    }
    this.flushIntervals.clear();

    // Flush remaining batches
    await this.flushAllBatches();

    // Close client
    await this.client.close();
    
    logger.info('ClickHouse client closed');
  }

  /**
   * Health check
   */
  async ping(): Promise<boolean> {
    try {
      await this.client.ping();
      return true;
    } catch (error) {
      logger.error('ClickHouse ping failed', { error });
      return false;
    }
  }

  /**
   * Get database statistics
   */
  async getStats(table?: string): Promise<any> {
    const whereClause = table ? `WHERE table = '${table}'` : '';
    
    const query = `
      SELECT
        database,
        table,
        formatReadableSize(sum(bytes)) as size,
        sum(rows) as rows,
        max(modification_time) as last_modified
      FROM system.parts
      ${whereClause}
      GROUP BY database, table
      ORDER BY sum(bytes) DESC
    `;

    return this.query(query);
  }
}

/**
 * Singleton instance
 */
let clickhouseClient: ClickHouseClient | null = null;

export function getClickHouseClient(): ClickHouseClient {
  if (!clickhouseClient) {
    clickhouseClient = new ClickHouseClient({
      host: process.env.CLICKHOUSE_HOST || 'localhost',
      port: parseInt(process.env.CLICKHOUSE_PORT || '8123'),
      database: process.env.CLICKHOUSE_DATABASE || 'analytics',
      username: process.env.CLICKHOUSE_USERNAME,
      password: process.env.CLICKHOUSE_PASSWORD,
      compression: true,
      max_open_connections: 10,
    });
  }

  return clickhouseClient;
}

/**
 * Close global client
 */
export async function closeClickHouseClient(): Promise<void> {
  if (clickhouseClient) {
    await clickhouseClient.close();
    clickhouseClient = null;
  }
}
