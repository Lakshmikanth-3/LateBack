import type { NextConfig } from 'next';

const config: NextConfig = {
  turbopack: { root: import.meta.dirname },
  // On a host that cannot run the Fiber nodes, such as Vercel, orders go to the machine that does.
  async rewrites() {
    const backend = process.env.BACKEND_URL;
    return { beforeFiles: backend ? [{ source: '/api/:path*', destination: `${backend}/api/:path*` }] : [], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
    ] }];
  },
};
export default config;
