import { readBody, respond, roleFrom, withOrder } from '@/lib/http.ts';
import { ApiError, cancelBySeller, claimArrival, confirmArrival, receipt, respondToClaim, startPayment, viewOrder } from '@/lib/orders.ts';
import type { Db } from '@/lib/db.ts';
import type { Role } from '@/lib/secrets.ts';

type Context = { params: Promise<{ id: string; action: string }> };

const actions: Record<string, { role: Role; run: (db: Db, id: string, body: Record<string, unknown>) => void }> = {
  pay: { role: 'customer', run: (db, id) => startPayment(db, id) },
  confirm: { role: 'staff', run: (db, id, body) => confirmArrival(db, id, body.code) },
  arrived: { role: 'staff', run: (db, id, body) => claimArrival(db, id, body.location) },
  respond: {
    role: 'customer',
    run: (db, id, body) => {
      if (typeof body.here !== 'boolean') throw new ApiError(400, 'Answer yes or no.');
      respondToClaim(db, id, body.here);
    },
  },
  cancel: { role: 'seller', run: (db, id) => cancelBySeller(db, id) },
};

export const POST = (request: Request, { params }: Context) => respond(async () => {
  const { id, action } = await params;
  const role = roleFrom(request, id);
  const wanted = Object.hasOwn(actions, action) ? actions[action] : undefined;
  if (!wanted) throw new ApiError(404, 'Not found.');
  if (wanted.role !== role) throw new ApiError(403, `Only the ${wanted.role} can do this.`);
  const body = await readBody(request);
  return withOrder(id, (db) => {
    wanted.run(db, id, body);
    return viewOrder(db, id, role);
  });
});

export const GET = (request: Request, { params }: Context) => respond(async () => {
  const { id, action } = await params;
  if (action !== 'receipt') throw new ApiError(404, 'Not found.');
  const role = roleFrom(request, id);
  return withOrder(id, (db) => receipt(db, id, role));
});
