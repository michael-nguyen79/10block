import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildRelease, releaseA } from './release-build';

type Manifest = {
  start_url: string;
  scope: string;
  icons: { src: string }[];
};

const loadBundle = createRequire(import.meta.url);
const origin = 'https://10block.example';
const entry = new URL(`${releaseA.base}index.html`, origin);
const manifestUrl = new URL('manifest.webmanifest', entry);
let outDir: string;
let html: Document;
let manifest: Manifest;

beforeAll(async () => {
  outDir = mkdtempSync(resolve(tmpdir(), '10block-release-'));
  await buildRelease(releaseA.base, outDir);
  const index = readFileSync(resolve(outDir, 'index.html'), 'utf8');
  html = new DOMParser().parseFromString(index, 'text/html');
  manifest = JSON.parse(readFileSync(resolve(outDir, 'manifest.webmanifest'), 'utf8')) as Manifest;
}, 30_000);

afterAll(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

it('links to the release manifest from the production entry page', () => {
  const href = html.querySelector('link[rel="manifest"]')?.getAttribute('href');
  expect(href && new URL(href, entry).href).toBe(manifestUrl.href);
});

it('launches the installed game at the exact release index object', () => {
  expect(manifest.start_url).toBe(entry.pathname);
});

it('scopes the installed game to its release directory', () => {
  expect(manifest.scope).toBe(releaseA.base);
});

it('resolves the installed game icons to files in the release', () => {
  const icons = manifest.icons.map(({ src }) => new URL(src, manifestUrl).href);
  expect(icons).toEqual(expect.arrayContaining([
    `${origin}${releaseA.base}icons/icon-192.png`,
    `${origin}${releaseA.base}icons/icon-512.png`,
  ]));
  for (const icon of icons) {
    const { origin: iconOrigin, pathname: key } = new URL(icon);
    expect(iconOrigin).toBe(origin);
    expect(key.startsWith(releaseA.base)).toBe(true);
    expect(statSync(resolve(outDir, key.slice(releaseA.base.length))).size).toBeGreaterThan(0);
  }
});

it.each([
  ['application module', 'script[type="module"][src]', 'src'],
  ['game stylesheet', 'link[rel="stylesheet"]', 'href'],
  ['Apple touch icon', 'link[rel="apple-touch-icon"]', 'href'],
])('uses the release directory for the %s', (_, selector, attribute) => {
  const asset = html.querySelector(selector)?.getAttribute(attribute);
  expect(asset).toBeTruthy();
  const url = new URL(asset!, entry);
  expect(url.origin).toBe(origin);
  expect(url.pathname.slice(0, releaseA.base.length)).toBe(releaseA.base);
  expect(statSync(resolve(outDir, url.pathname.slice(releaseA.base.length))).size).toBeGreaterThan(0);
});

describe('production bundle at the release URL', () => {
  const originalUrl = location.href;
  let requestedSounds: string[];

  beforeAll(() => {
    const src = html.querySelector('script[type="module"][src]')?.getAttribute('src');
    if (!src) throw new Error('The production entry page has no application module');
    const scriptPath = new URL(src, entry).pathname;
    // Inspect runtime URLs even when the emitted HTML points to the wrong base.
    const asset = scriptPath.startsWith(releaseA.base)
      ? scriptPath.slice(releaseA.base.length)
      : scriptPath.slice(1);
    const fetch = vi.spyOn(globalThis, 'fetch');
    history.replaceState(null, '', entry.pathname);
    document.body.innerHTML = '<div id="app"></div>';
    try {
      // The production bundle lives outside the Vitest project root.
      loadBundle(resolve(outDir, asset));
      requestedSounds = fetch.mock.calls
        .map(([input]) => new URL(input instanceof Request ? input.url : String(input), document.baseURI))
        .filter(({ pathname }) => pathname.endsWith('.mp3'))
        .map(({ href }) => href)
        .sort();
    } finally {
      fetch.mockRestore();
    }
  });

  afterAll(() => {
    document.body.replaceChildren();
    history.replaceState(null, '', originalUrl);
  });

  it('requests all seven SFX from the release', () => {
    expect(requestedSounds).toEqual([
      'clear', 'combo', 'gameover', 'perfect', 'pickup', 'place', 'reject',
    ].map((cue) => `${location.origin}${releaseA.base}sounds/${cue}.mp3`));
  });

  it('opens the Rules file in the same release', () => {
    const rules = document.querySelector<HTMLAnchorElement>('a.start-gate__rules');
    expect(rules?.href).toBe(`${location.origin}${releaseA.base}rules.html`);
    expect(statSync(resolve(outDir, 'rules.html')).size).toBeGreaterThan(0);
  });
});
