/**
 * PostgreSQL database helper for event tracking validation.
 * Connects to a PostgreSQL events/metrics DB (table name via DB_EVENTS_TABLE env var).
 * @author Template
 * @module db-helper
 */
import { Pool, PoolClient } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

export interface EventRecord {
  request_start: number;  // Epoch timestamp in milliseconds
  requestTimestamp: Date; // Converted Date object
  request_duration: number;
  system_id: string;
  fund_sponsor_id: string;
  operator_id: string;
  http_method: string;
  request_path: string;
  view: string;
  view_duration: number;
  error: string;
  app_id: string;
  screen: string;
  tags: string;
}

/** Events table (schema.table). Set DB_EVENTS_TABLE in your env file. */
const eventsTable = () => process.env.DB_EVENTS_TABLE || 'public.events_log';

export class DatabaseHelper {
  private pool: Pool;
  private readonly dbPassword: string | undefined;
  private readonly dbUser: string | undefined;
  private readonly envPath: string;
  private eventdbenv: string


  constructor() {

    // Determine environment based on ENV variable
    const isUAT = process.env.ENV?.includes('UAT');
    this.eventdbenv = isUAT ? 'UAT' : 'DEV';
    console.log(`Initializing DatabaseHelper for ${this.eventdbenv} environment`);
    console.log(`Executing Event Validation for ${process.env.WORKSPACE} workspace`);

    // Load database credentials from Database/.env file
    this.envPath = path.resolve(__dirname, `../../env/Database/.env.${this.eventdbenv}`);
    dotenv.config({ path: this.envPath });

    // Read credentials from GitHub secrets or fallback to .env file
    this.dbUser = process.env.DB_USER || '';
    this.dbPassword = isUAT
      ? (process.env.DB_PASSWORD_UAT || process.env.DB_PASSWORD || '')
      : (process.env.DB_PASSWORD_DEV || process.env.DB_PASSWORD || '');


    if (!this.dbUser || !this.dbPassword) {
      console.error(`Missing database credentials for ${this.eventdbenv} environment`);

    }

    this.pool = new Pool({
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME,
      user: this.dbUser,
      password: this.dbPassword,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  async connect(): Promise<void> {
    try {
      const client = await this.pool.connect();
      client.release();
      console.log('Database connection established');
    } catch (error) {
      throw new Error(`Database connection failed: ${error}`);
    }
  }

  async disconnect(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      console.log('Database connection closed');
    }
  }

  // Get events within a time window (using epoch timestamp)
  async getEventsWithinTimeWindow(
    app_id: string,
    operator_id: string,
    withinMinutes: number = 5,
    limit: number = 50
  ): Promise<EventRecord[]> {
    const nowMs = Date.now();
    const startTimeMs = nowMs - (withinMinutes * 60 * 1000);

    const query = `
      SELECT 
        request_start,
        request_duration,
        system_id,
        fund_sponsor_id,
        operator_id,
        http_method,
        request_path,
        view,
        view_duration,
        error,
        app_id,
        screen,
        tags
      FROM 
        ${eventsTable()}
      WHERE 
        app_id = $1
        AND operator_id = $2
        AND request_start >= $3
      ORDER BY request_start DESC 
      LIMIT $4
    `;

    try {
      const result = await this.pool.query(query, [app_id, operator_id, startTimeMs, limit]);
      return result.rows.map((row: any) => {
        const epochMs = Number(row.request_start);
        return {
          request_start: epochMs,
          requestTimestamp: new Date(epochMs),
          request_duration: row.request_duration,
          system_id: row.system_id,
          fund_sponsor_id: row.fund_sponsor_id,
          operator_id: row.operator_id,
          http_method: row.http_method,
          request_path: row.request_path,
          view: row.view,
          view_duration: row.view_duration,
          error: row.error,
          app_id: row.app_id,
          screen: row.screen,
          tags: row.tags
        };
      });
    } catch (error) {
      throw new Error(`Query failed: ${error}`);
    }
  }

  // Get events by endpoint with time window
  async getEventsByEndpoint(
    app_id: string,
    operator_id: string,
    request_path: string,
    withinMinutes: number = 5,
    limit: number = 10
  ): Promise<EventRecord[]> {
    const nowMs = Date.now();
    const startTimeMs = nowMs - (withinMinutes * 60 * 1000);

    const query = `
      SELECT 
        request_start,
        request_duration,
        system_id,
        fund_sponsor_id,
        operator_id,
        http_method,
        request_path,
        view,
        view_duration,
        error,
        app_id,
        screen,
        tags
      FROM 
        ${eventsTable()}
      WHERE 
        app_id = $1
        AND operator_id = $2
        AND request_path LIKE $3
        AND request_start >= $4
      ORDER BY request_start DESC 
      LIMIT $5
    `;

    try {
      const result = await this.pool.query(query, [app_id, operator_id, `%${request_path}%`, startTimeMs, limit]);
      return result.rows.map((row: any) => {
        const epochMs = Number(row.request_start);
        return {
          request_start: epochMs,
          requestTimestamp: new Date(epochMs),
          request_duration: row.request_duration,
          system_id: row.system_id,
          fund_sponsor_id: row.fund_sponsor_id,
          operator_id: row.operator_id,
          http_method: row.http_method,
          request_path: row.request_path,
          view: row.view,
          view_duration: row.view_duration,
          error: row.error,
          app_id: row.app_id,
          screen: row.screen,
          tags: row.tags
        };
      });
    } catch (error) {
      throw new Error(`Query failed: ${error}`);
    }
  }



  // Wait for event to appear (polling mechanism)
  async waitForEvent(
    app_id: string,
    operator_id: string,
    request_path?: string,
    timeoutSeconds: number = 30,
    pollIntervalMs: number = 2000
  ): Promise<EventRecord | null> {
    const startTime = Date.now();
    const timeoutMs = timeoutSeconds * 1000;

    console.log(` Waiting for event: ${request_path || 'any'} (App: ${app_id}, Operator: ${operator_id})`);

    while (Date.now() - startTime < timeoutMs) {
      let events: EventRecord[];

      if (request_path) {
        // Search within the last 2 minutes for specific endpoint
        events = await this.getEventsByEndpoint(app_id, operator_id, request_path, 2, 1);
      } else {
        // Search within the last 2 minutes for any event
        events = await this.getEventsWithinTimeWindow(app_id, operator_id, 2, 1);
      }

      if (events.length > 0) {
        const elapsedSeconds = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`  Event found after ${elapsedSeconds}s`);
        console.log(`  Timestamp: ${events[0].requestTimestamp.toISOString()}`);
        console.log(`  Endpoint: ${events[0].request_path}`);
        console.log(`  View: ${events[0].view}`);
        return events[0];
      }

      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));
    }

    console.log(` Event not found within ${timeoutSeconds}s timeout`);
    return null;
  }
}