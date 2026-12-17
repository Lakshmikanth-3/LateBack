import { respond } from '@/lib/http.ts';
import { channelProof } from '@/lib/fiber/network.ts';

export const GET = () => respond(async () => (await channelProof().catch(() => null)) ?? { ready: false });
