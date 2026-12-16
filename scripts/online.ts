// Puts the app running on this computer online: opens a Cloudflare quick tunnel to port 3000, then points the Vercel site at it.
// Needs cloudflared (on PATH, or in data/tunnel) and a signed-in Vercel CLI. Keep it running; the site works only while it does.
import { execFileSync, execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const SITE = 'lateback';
const local = resolve('data/tunnel/cloudflared.exe');
const reachable = async (url: string) => (await fetch(`${url}/api/orders/none`, { signal: AbortSignal.timeout(10_000) }).catch(() => null))?.status === 404;
if (!(await reachable('http://127.0.0.1:3000'))) throw new Error('The app is not running on port 3000. Run "npm run host" first.');

const tunnel = spawn(existsSync(local) ? local : 'cloudflared', ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:3000']);
tunnel.on('exit', (code) => { console.error(`The tunnel closed (${code}). The public site cannot reach this computer now.`); process.exit(1); });
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => tunnel.kill());
const address = await new Promise<string>((found) => {
  let seen = '';
  tunnel.stderr.on('data', (data: Buffer) => {
    seen = (seen + data).slice(-5000);
    const match = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(seen);
    if (match) found(match[0]);
  });
});
console.log(`Tunnel open: ${address}`);
for (let i = 0; i < 30 && !(await reachable(address)); i++) await sleep(2000);

// Deploys only committed files, so keys, data and private notes never leave this computer.
const copy = resolve('data/deploy');
rmSync(copy, { recursive: true, force: true });
mkdirSync(copy, { recursive: true });
execFileSync('git', ['archive', '--format=tar', '-o', 'data/deploy.tar', 'HEAD']);
execFileSync('tar', ['xf', '../deploy.tar'], { cwd: copy });
const vercel = (args: string) => execSync(`vercel ${args}`, { cwd: copy, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
vercel(`link --yes --project ${SITE}`);
vercel(`deploy --prod --yes --build-env BACKEND_URL=${address} --env BACKEND_URL=${address}`);

const site = `https://${SITE}.vercel.app`;
for (let i = 0; i < 30 && !(await reachable(site)); i++) await sleep(2000);
console.log(`${site} now uses this computer. Keep this window open.`);
