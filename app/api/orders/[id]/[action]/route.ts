import { db, readBody, respond, roleFrom } from '@/lib/http.ts';
import { ApiError, cancelByRestaurant, claimArrival, confirmArrival, receipt, respondToClaim, startPayment, viewOrder } from '@/lib/orders.ts';
import type { Role } from '@/lib/secrets.ts';

type Context = { params: Promise<{ id: string; action: string }> };

const actions: Record<string, { role: Role; run: (id: string, body: Record<string, unknown>) => void }> = {
  pay: { role: 'customer', run: (id) => startPayment(db(), id) },
  confirm: { role: 'rider', run: (id, body) => confirmArrival(db(), id, body.code) },
  arrived: { role: 'rider', run: (id, body) => claimArrival(db(), id, body.location) },
  respond: {
    role: 'customer',
    run: (id, body) => {
      if (typeof body.here !== 'boolean') throw new ApiError(400, 'Answer yes or no.');
      respondToClaim(db(), id, body.here);
    },
  },
  cancel: { role: 'restaurant', run: (id) => cancelByRestaurant(db(), id) },
};

export const POST = (request: Request, { params }: Context) => respond(async () => {
  const { id, action } = await params;
  const role = roleFrom(request, id);
  const wanted = Object.hasOwn(actions, action) ? actions[action] : undefined;
  if (!wanted) throw new ApiError(404, 'Not found.');
  if (wanted.role !== role) throw new ApiError(403, `Only the ${wanted.role} can do this.`);
  wanted.run(id, await readBody(request));
  return viewOrder(db(), id, role);
});

export const GET = (request: Request, { params }: Context) => respond(async () => {
  const { id, action } = await params;
  if (action !== 'receipt') throw new ApiError(404, 'Not found.');
  return receipt(db(), id, roleFrom(request, id));
});
