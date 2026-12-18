import { db, respond } from '@/lib/http.ts';
import { ApiError } from '@/lib/orders.ts';
import { sellerProfile } from '@/lib/stats.ts';

export const GET = (_request: Request, { params }: { params: Promise<{ name: string }> }) => respond(async () => {
  const name = decodeURIComponent((await params).name).trim();
  if (!name || name.length > 60) throw new ApiError(400, 'That is not a business name.');
  return sellerProfile(db(), name);
});
