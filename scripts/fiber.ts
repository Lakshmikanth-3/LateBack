// Sets up and runs the two demo nodes. Usage: npm run fiber -- init | start | status | channel | rebalance <CKB>
import { ccc } from '@ckb-ccc/core';
import { execFileSync, spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from '../lib/config.ts';
import { rpc } from '../lib/fiber/rpc.ts';
import { SHANNONS, formatCkb, parseCkb } from '../lib/money.ts';
import type { Asset } from '../lib/money.ts';
import { assetOf, udtFields } from '../lib/fiber/assets.ts';

const VERSION = 'v0.10.1';
const root = resolve('fiber');
const bin = join(root, 'bin');
const exe = join(bin, process.platform === 'win32' ? 'fnn.exe' : 'fnn');
const CHANNEL_CKB = 500;
const nodes = {
  customer: { dir: join(root, 'customer'), rpc: config.customerRpc, p2p: 8228 },
  seller: { dir: join(root, 'restaurant'), rpc: config.sellerRpc, p2p: 8238 },
};
type Name = keyof typeof nodes;
const names = Object.keys(nodes) as Name[];
const hex = (value: number) => `0x${value.toString(16)}`;
const client = new ccc.ClientPublicTestnet();

async function install() {
  if (existsSync(exe)) return;
  const platform = { win32: 'x86_64-windows', linux: `${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}-linux-portable`, darwin: `${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}-darwin-portable` }[process.platform as string];
  if (!platform) throw new Error('No Fiber build for this computer.');
  const url = `https://github.com/nervosnetwork/fiber/releases/download/${VERSION}/fnn_${VERSION}-${platform}.tar.gz`;
  console.log(`Downloading ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'fnn.tar.gz'), Buffer.from(await response.arrayBuffer()));
  execFileSync('tar', ['xzf', 'fnn.tar.gz'], { cwd: bin });
}

async function init() {
  await install();
  for (const name of names) {
    const node = nodes[name];
    const addressFile = join(node.dir, 'address.txt');
    if (!existsSync(addressFile)) {
      mkdirSync(join(node.dir, 'ckb'), { recursive: true });
      const key = randomBytes(32).toString('hex');
      writeFileSync(join(node.dir, 'ckb', 'key'), key, { mode: 0o600 }); // fnn encrypts this on first start
      writeFileSync(addressFile, await new ccc.SignerCkbPrivateKey(client, `0x${key}`).getRecommendedAddress());
      // Both nodes stay on this computer: local addresses only, no public announcements.
      const settings = readFileSync(join(bin, 'config', 'testnet', 'config.yml'), 'utf8')
        .replace('/ip4/0.0.0.0/tcp/8228', `/ip4/127.0.0.1/tcp/${node.p2p}`)
        .replace('127.0.0.1:8227', new URL(node.rpc).host)
        .replace('announce_listening_addr: true', 'announce_listening_addr: false');
      writeFileSync(join(node.dir, 'config.yml'), settings);
    }
    console.log(`${name.padEnd(11)} ${readFileSync(addressFile, 'utf8')}`);
  }
  console.log(`\nFund both at https://faucet.nervos.org (customer: at least ${CHANNEL_CKB + 100} CKB, seller: at least 200 CKB).`);
}

function start() {
  if (!process.env.FIBER_SECRET_KEY_PASSWORD) throw new Error('FIBER_SECRET_KEY_PASSWORD is missing from .env');
  const children: ChildProcess[] = names.map((name) => {
    const child = spawn(exe, ['-c', join(nodes[name].dir, 'config.yml'), '-d', nodes[name].dir], { env: { ...process.env, RUST_LOG: process.env.RUST_LOG ?? 'info' } });
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (data: Buffer) => writeFileSync(join(nodes[name].dir, 'node.log'), data, { flag: 'a' }));
    child.on('exit', (code) => {
      console.log(`${name} node stopped (${code}). See ${join(nodes[name].dir, 'node.log')}`);
      process.exitCode = 1;
      children.forEach((each) => each.kill()); // orders need both nodes, so stop together and let the host restart us
    });
    console.log(`${name} node started, RPC ${nodes[name].rpc}`);
    return child;
  });
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => children.forEach((child) => child.kill()));
  void keepConnected();
}

/** The nodes don't announce their addresses, so after a restart they never find each other again by themselves. */
async function keepConnected() {
  let connected = false;
  for (;;) {
    try {
      const { pubkey } = await info('seller');
      const { peers } = await rpc<{ peers: { pubkey: string }[] }>(nodes.customer.rpc, 'list_peers');
      const found = peers.some((peer) => peer.pubkey === pubkey);
      if (found !== connected) console.log(found ? 'The nodes are connected to each other.' : 'The nodes lost each other. Reconnecting.');
      connected = found;
      if (!found) await connect(pubkey);
    } catch {
      connected = false; // still starting up: try again
    }
    await sleep(connected ? 15_000 : 2000);
  }
}
const connect = (pubkey: string) => rpc(nodes.customer.rpc, 'connect_peer', [{ address: `/ip4/127.0.0.1/tcp/${nodes.seller.p2p}`, pubkey }]);

type Channel = { channel_id: string; state: { state_name: string }; local_balance: string; remote_balance: string; offered_tlc_balance: string; funding_udt_type_script: { args: string } | null };
const info = (name: Name) => rpc<{ pubkey: string; default_funding_lock_script: { args: string } }>(nodes[name].rpc, 'node_info');
const channels = async () => (await rpc<{ channels: Channel[] }>(nodes.customer.rpc, 'list_channels', [{ pubkey: (await info('seller')).pubkey }])).channels;

async function status() {
  for (const name of names) {
    const address = readFileSync(join(nodes[name].dir, 'address.txt'), 'utf8');
    const { script } = await ccc.Address.fromString(address, client);
    const balance = await client.getBalance([script]);
    console.log(`${name}: ${formatCkb(Number(balance))} in wallet, ${address}`);
    console.log(`  node ${await info(name).then((node) => `running, ${node.default_funding_lock_script.args === script.args ? 'uses this wallet' : 'WARNING: USES A DIFFERENT WALLET, do not fund this address'}`, (error: Error) => `not reachable (${error.message})`)}`);
  }
  for (const channel of await channels().catch(() => [])) {
    const asset = assetOf(channel.funding_udt_type_script) ?? 'CKB';
    console.log(`${asset} channel ${channel.state.state_name}: customer can pay ${formatCkb(Number(channel.local_balance), asset)}, seller holds ${formatCkb(Number(channel.remote_balance), asset)}, ${formatCkb(Number(channel.offered_tlc_balance), asset)} held for open orders`);
  }
}

/** One channel per coin. RUSD: npm run fiber -- channel-rusd 500 (the customer wallet must hold that much RUSD). */
async function openChannel(asset: Asset = 'CKB') {
  const { pubkey } = await info('seller');
  const mine = async () => (await channels()).filter((channel) => assetOf(channel.funding_udt_type_script) === asset);
  if (!(await mine()).length) {
    const amount = asset === 'CKB' ? CHANNEL_CKB * SHANNONS : parseCkb(process.argv[3] ?? '');
    if (!amount) throw new Error('Say how much RUSD to put in the channel, for example: npm run fiber -- channel-rusd 500');
    await connect(pubkey).catch(() => {});
    await sleep(2000);
    await rpc(nodes.customer.rpc, 'open_channel', [{ pubkey, funding_amount: hex(amount), public: false, ...udtFields(asset) }]);
    console.log(`${asset} channel requested. Waiting for the testnet to confirm it (a few minutes)…`);
  }
  for (let i = 0; i < 120; i++) {
    const state = (await mine())[0]?.state.state_name;
    if (state === 'ChannelReady') {
      await testPayment(asset);
      return status();
    }
    await sleep(5000);
  }
  throw new Error('The channel is still not ready. Check node.log, then run this again.');
}

/** Routes can fail just after a channel opens, so prove a payment works before the first order. */
async function testPayment(asset: Asset = 'CKB') {
  let problem = '';
  for (let i = 0; i < 12; i++) {
    const { invoice_address, invoice } = await rpc<{ invoice_address: string; invoice: { data: { payment_hash: string } } }>(
      nodes.seller.rpc, 'new_invoice', [{ amount: hex(SHANNONS / 100), currency: 'Fibt', description: 'LateBack channel test', ...udtFields(asset) }]);
    try {
      await rpc(nodes.customer.rpc, 'send_payment', [{ invoice: invoice_address }]);
      for (let wait = 0; wait < 20; wait++) {
        const { status: result } = await rpc<{ status: string }>(nodes.customer.rpc, 'get_payment', [{ payment_hash: invoice.data.payment_hash }]);
        if (result === 'Success') return console.log(`Test payment of 0.01 ${asset} worked. Ready for orders.`);
        if (result === 'Failed') throw new Error('payment failed');
        await sleep(500);
      }
      problem = 'payment is still in flight';
    } catch (error) {
      problem = (error as Error).message;
    }
    await sleep(5000);
  }
  throw new Error(`The channel is open but a test payment failed: ${problem}. If it says "Failed to build route", the private channel (public: false in this script) is the first thing to change.`);
}

/** Orders only move money one way, so send some back when the customer node runs low. */
async function rebalance() {
  const amount = parseCkb(process.argv[3] ?? '');
  if (!amount) throw new Error('Say how much, for example: npm run fiber -- rebalance 200');
  const { invoice_address } = await rpc<{ invoice_address: string }>(nodes.customer.rpc, 'new_invoice', [{ amount: hex(amount), currency: 'Fibt', description: 'LateBack rebalance' }]);
  await rpc(nodes.seller.rpc, 'send_payment', [{ invoice: invoice_address }]);
  await sleep(3000);
  await status();
}

const commands: Record<string, () => unknown> = { init, start, status, channel: () => openChannel('CKB'), 'channel-rusd': () => openChannel('RUSD'), rebalance };
const command = commands[process.argv[2] ?? ''];
if (!command) throw new Error(`Choose one: ${Object.keys(commands).join(', ')}`);
await command();
if (command !== start) process.exit(0); // the CKB client keeps its connection open
