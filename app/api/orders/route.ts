import { channelProofs } from '@/lib/fiber/network.ts';
import { ApiError } from '@/lib/orders.ts';
import { db, readBody, respond } from '@/lib/http.ts';
import { createOrder } from '@/lib/orders.ts';
import type { Unit } from '@/lib/rules.ts';
import type { Asset } from '@/lib/money.ts';

export const POST = (request: Request) => respond(async () => {
  const body = await readBody(request);
  const asset = (body.asset ?? 'CKB') as Asset;
  if (asset !== 'CKB' && !(await channelProofs().catch(() => [])).some((channel) => channel.asset === asset && channel.ready)) {
    throw new ApiError(400, `${asset} payments are not open yet. Choose CKB.`);
  }
  return createOrder(db(), {
    seller: body.seller as string, unit: (body.unit ?? 'minute') as Unit, asset,
    item: body.item as string, total: body.total as number, guarantee: body.guarantee as number,
    promiseMinutes: body.promiseMinutes as number, fast: body.fast === true,
  });
});
