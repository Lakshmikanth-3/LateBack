import { db, respond } from '@/lib/http.ts';
import { networkStats } from '@/lib/stats.ts';

export const GET = () => respond(() => networkStats(db()));
