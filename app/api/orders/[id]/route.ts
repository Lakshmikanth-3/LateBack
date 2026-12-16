import { db, respond, roleFrom } from '@/lib/http.ts';
import { viewOrder } from '@/lib/orders.ts';

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) => respond(async () => {
  const { id } = await params;
  return viewOrder(db(), id, roleFrom(request, id));
});
