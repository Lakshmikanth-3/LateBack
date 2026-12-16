import { config } from './config.ts';
import { openDb } from './db.ts';
import type { Db } from './db.ts';
import { changeHosted, createHosted, neonStore } from './hosted.ts';
import type { Store } from './hosted.ts';
import { ApiError, authorize } from './orders.ts';

const shared = globalThis as { lateBackDb?: Db; lateBackStore?: Store };
const db = () => (shared.lateBackDb ??= openDb());

/** With DATABASE_URL set there is no worker, so orders are kept in Postgres and brought up to date on each request. */
function hosted(): Store | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (config.fiberMode !== 'simulated') throw new Error('DATABASE_URL works with simulated payments only. Fiber testnet needs the worker and SQLite.');
  return (shared.lateBackStore ??= neonStore(url));
}

export async function withNewOrder<T extends { id: string }>(work: (db: Db) => T): Promise<T> {
  const store = hosted();
  return store ? createHosted(store, work) : work(db());
}
export async function withOrder<T>(id: string, work: (db: Db) => T): Promise<T> {
  const store = hosted();
  return store ? changeHosted(store, id, work) : work(db());
}

export const roleFrom = (request: Request, id: string) =>
  authorize(id, request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '');

export async function respond(work: () => unknown): Promise<Response> {
  try {
    return Response.json(await work(), { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: 'Something went wrong on our side. Try again.' }, { status: 500 });
  }
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null) throw new ApiError(400, 'The request was not valid.');
  return body as Record<string, unknown>;
}
