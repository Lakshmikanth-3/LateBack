import { respond } from '@/lib/http.ts';
import { channelProofs } from '@/lib/fiber/network.ts';

export const GET = () => respond(async () => ({ channels: await channelProofs().catch(() => []) }));
