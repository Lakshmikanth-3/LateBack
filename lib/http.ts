import { openDb } from './db.ts';
import type { Db } from './db.ts';
import { ApiError, authorize } from './orders.ts';

const shared = globalThis as { lateBackDb?: Db };
export const db = () => (shared.lateBackDb ??= openDb());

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
