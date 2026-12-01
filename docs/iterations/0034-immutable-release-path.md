# Iteration 34 — Immutable release paths

Build 10Block for an immutable release directory so the game loads and remains playable offline at its published URL.

## Acceptance criteria

1. Building with `GAME_BASE_PATH=/releases/{releaseId}/` keeps the entry page's assets, all seven SFX requests, and the Start gate's Rules link under that directory.
2. The generated manifest launches the exact `/releases/{releaseId}/index.html` object, scopes the installed app to `/releases/{releaseId}/`, and resolves its icons within the release.
3. The production entry page registers its own service worker with the release directory as its scope. The worker can install on a host that serves exact file paths.
4. With two releases open on the same origin, each worker controls its own page, each precache carries its release ID, and opening the second release preserves the first release's cache. Both releases reload and serve SFX offline.
5. Existing saves remain compatible across release paths and the version badge advances to `v34`.

## Implementation outcome

The release base drives Vite assets, the runtime SFX and Rules URLs, and the service worker registration. Workbox namespaces and cleans up precaches using the worker's registration scope. The manifest launches the release's exact `index.html` and the two license notices ship in `dist/`.

Verified with 388 Vitest cases, TypeScript, the default and release builds, and all seven Playwright WebKit cases. A supplemental WebKit and Chromium smoke test placed a piece and toggled mute in release A, then loaded the save in release B directly and from a same-site iframe. Both releases also reloaded with cached SFX and Rules when the origin became unavailable.
