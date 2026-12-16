import { respond, roleFrom, withOrder } from '@/lib/http.ts';
import { viewOrder } from '@/lib/orders.ts';

export const GET = (request: Request, { params }: { params: Promise<{ id: string }> }) => respond(async () => {
  const { id } = await params;
  const role = roleFrom(request, id);
  return withOrder(id, (db) => viewOrder(db, id, role));
});
