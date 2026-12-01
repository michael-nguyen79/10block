import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { buildRelease, releaseA, releaseB } from '../release-build';

const contentTypes: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

let outDir: string;
let origin: string;
let originAvailable = true;
let server: Server;

test.beforeAll(async () => {
  outDir = await mkdtemp(join(tmpdir(), '10block-offline-'));
  const releases = [releaseA, releaseB].map((release) => ({
    ...release,
    directory: join(outDir, release.id),
  }));
  for (const release of releases) {
    await buildRelease(release.base, release.directory);
  }

  // Model exact R2 object URLs, including a 404 for directory and origin-root paths.
  server = createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    const release = releases.find(({ base }) => path.startsWith(base));
    response.setHeader('Cache-Control', 'no-store');
    if (!originAvailable) {
      response.writeHead(503).end();
      return;
    }
    if (release && !path.endsWith('/')) {
      const key = path.slice(release.base.length);
      const file = await readFile(join(release.directory, key)).catch(() => undefined);
      if (file) {
        response.setHeader('Content-Type', contentTypes[extname(key)] ?? 'application/octet-stream');
        response.end(file);
        return;
      }
    }
    response.writeHead(404).end();
  });

  await new Promise<void>((ready, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', ready);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a local HTTP server port');
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  if (server) await new Promise<void>((closed) => server.close(() => closed()));
  if (outDir) await rm(outDir, { recursive: true, force: true });
});

async function expectReleaseWorker(page: Page, base: string): Promise<void> {
  const scope = `${origin}${base}`;
  await expect.poll(async () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration(location.href);
    return {
      scope: registration?.scope ?? null,
      controller: navigator.serviceWorker.controller?.scriptURL ?? null,
    };
  }), { message: `Expected the production page to register and use a worker at ${scope}` })
    .toEqual({ scope, controller: `${scope}sw.js` });
}

test('two release workers keep their own game pages playable offline on the same origin', async ({ page, context }) => {
  const pageB = await context.newPage();
  await page.goto(`${origin}${releaseA.base}index.html`);
  await expectReleaseWorker(page, releaseA.base);
  const cacheNamesA = await page.evaluate(() => caches.keys());
  const releaseCachesA = cacheNamesA.filter((name) => name.includes(releaseA.id));
  expect(releaseCachesA, 'Release A should have a cache with its release ID').not.toHaveLength(0);

  await pageB.goto(`${origin}${releaseB.base}index.html`);
  await expectReleaseWorker(pageB, releaseB.base);
  await expectReleaseWorker(page, releaseA.base);
  const cacheNamesWithB = await pageB.evaluate(() => caches.keys());
  expect(cacheNamesWithB, 'Installing release B should preserve release A caches')
    .toEqual(expect.arrayContaining(releaseCachesA));
  expect(cacheNamesWithB.some((name) => name.includes(releaseB.id)),
    'Release B should have a cache with its own release ID').toBe(true);

  const controlsOutsideRelease = await pageB.evaluate(async () =>
    Boolean(await navigator.serviceWorker.getRegistration(`${location.origin}/outside/index.html`)),
  );
  expect(controlsOutsideRelease).toBe(false);

  // Disable the exact-file origin so every successful reload and cue must come from Cache Storage.
  originAvailable = false;
  for (const releasePage of [page, pageB]) {
    await releasePage.reload();
    await expect(releasePage.getByRole('button', { name: 'Tap to play with sound' })).toBeVisible();
    const cue = await releasePage.evaluate(async () => {
      const response = await fetch(new URL('sounds/place.mp3', location.href));
      return { ok: response.ok, bytes: (await response.arrayBuffer()).byteLength };
    });
    expect(cue.ok).toBe(true);
    expect(cue.bytes).toBeGreaterThan(0);
  }
});
