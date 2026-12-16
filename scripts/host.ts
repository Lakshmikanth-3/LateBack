// Runs the web app and the worker together, for hosts that give you one process. If either stops, both stop, so the host restarts them.
import { spawn, spawnSync } from 'node:child_process';

if (!process.env.LATEBACK_SECRET) spawnSync(process.execPath, ['scripts/setup-env.ts'], { stdio: 'inherit' });

const children = [['node_modules/next/dist/bin/next', 'start'], ['--disable-warning=ExperimentalWarning', 'worker/main.ts']]
  .map((args) => spawn(process.execPath, args, { stdio: 'inherit' }));

let stopping = false;
const stop = (code: number) => {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill('SIGTERM');
};
for (const child of children) {
  child.on('error', (error) => { console.error(error); stop(1); });
  child.on('exit', (code) => stop(code || 1));
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => stop(0));
