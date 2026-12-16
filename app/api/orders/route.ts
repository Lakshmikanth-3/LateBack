import { readBody, respond, withNewOrder } from '@/lib/http.ts';
import { createOrder } from '@/lib/orders.ts';
import type { Unit } from '@/lib/rules.ts';

export const POST = (request: Request) => respond(async () => {
  const body = await readBody(request);
  return withNewOrder((db) => createOrder(db, {
    seller: body.seller as string, unit: (body.unit ?? 'minute') as Unit,
    item: body.item as string, total: body.total as number, guarantee: body.guarantee as number,
    promiseMinutes: body.promiseMinutes as number, fast: body.fast === true,
  }));
});
