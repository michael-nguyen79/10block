import { execFile } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const exec = promisify(execFile);

export const releaseA = {
  id: '0123456789abcdef0123456789abcdef01234567-123456789-1',
  base: '/releases/0123456789abcdef0123456789abcdef01234567-123456789-1/',
};
export const releaseB = {
  id: '0123456789abcdef0123456789abcdef01234567-123456789-2',
  base: '/releases/0123456789abcdef0123456789abcdef01234567-123456789-2/',
};

export async function buildRelease(base: string, outDir: string): Promise<void> {
  await exec(process.execPath, [
    resolve(root, 'node_modules/vite/bin/vite.js'),
    'build',
    '--outDir',
    outDir,
  ], {
    cwd: root,
    env: { ...process.env, GAME_BASE_PATH: base },
  });
}
