# 10Block

**A free, open-source 10×10 block puzzle.** Same family as *Block Blast*, *1010!*, and *Wood Block Puzzle* — but no ads, no tracking, no paywalls. Built as a Progressive Web App: iPad, iPhone, Android, desktop. Online or off.

> Status: v1 feature-complete · 288 tests · TypeScript strict mode

## Play

**→ [10block.pages.dev](https://10block.pages.dev)**

Or run it locally — see **Run it yourself** below.

## How it works

- A 10 × 10 grid. Each turn the tray below the board offers you three pieces.
- Drag a piece onto the board. It lands where you drop it. No rotation.
- Fill a row or column entirely and it clears.
- Clear multiple lines at once (or build a streak) for combo bonuses. Empty the entire board for a perfect-clear bonus.
- The game ends when **none** of the three current tray pieces fits anywhere.

Score formula, the 19-piece catalogue, and every other rule live in [`SPEC.md`](./SPEC.md).

## Install to your home screen

10Block is a real PWA — install it once and it behaves like a native app:

- **iPad / iPhone (Safari)** — tap the share icon → *Add to Home Screen*.
- **Android / desktop Chrome, Edge, Brave** — look for the install icon in the address bar.

Once installed, the game:

- Launches full-screen with no browser chrome.
- Runs **fully offline** after the first load (every asset is precached by a service worker).
- Remembers your **best score** across sessions.
- **Resumes** the in-progress game if you close the tab mid-move.

## Run it yourself

Requirements: Node 22+ and a recent npm.

```bash
git clone <repo-url>
cd blockly
npm run refresh-npm-min-age   # roll the supply-chain cutoff forward
npm install
npm run dev                   # http://localhost:5173
```

Production build (emits the service worker + manifest):

```bash
npm run build
npm run preview               # serves dist/
```

The full test suite:

```bash
npm test            # vitest watch
npm run typecheck   # strict TS check
```

## What's in the box

- **Drag-and-drop with live preview** — the cells where the piece will land light up green (legal) or red (illegal) in real time.
- **Snappy SFX + best-effort haptics** — seven short cues for pickup / place / reject / clear / combo / perfect / game-over. Mute toggle in the HUD.
- **Combo callout** — a brief "COMBO ×N" badge when you chain clears.
- **Modern Dark palette** — calm, colourblind-friendly, low stimulation.
- **Two screen sizes** — iPad-portrait (default) and iPhone-portrait (auto via media query).
- **No accounts, no telemetry, no network calls during gameplay.**

## Tech

Vanilla TypeScript + Vite + Vitest + Playwright. No UI framework, no CSS framework, no state-management library. The game is one screen and stays that way. The drag layer uses native Pointer Events and `document.elementsFromPoint`; the engine is a small set of pure functions (`canPlace`, `applyPlacement`, `resolveClears`, `hasAnyLegalPlacement`, `lineBonus`, `streakMultiplier`).

Why this approach: the codebase has stayed under ~2 000 lines of source through 20 small TDD iterations, every visual rule is a token, and every behaviour change is reviewed by a fresh-context verifier before commit. The full workflow + conventions live in [`CLAUDE.md`](./CLAUDE.md); the design vocabulary in [`CONTEXT.md`](./CONTEXT.md); per-slice decision logs in [`docs/iterations/`](./docs/iterations/).

## Deployment

Funny Games hosts this game as a complete immutable R2 release at `10block.funnygames.dpdns.org/releases/<release-id>/index.html`, embedded at [Funny Games](https://funnygames.dpdns.org/game/10block/).

GitHub Actions checks the source, builds once with `GAME_RELEASE_ID` and `GAME_BASE_PATH`, packages the exact output and smoke-tests nested object hosting. A trusted push to `main` uploads with a credential restricted to `fg-game-10block-prod`. Public browser verification runs separately from credential-bearing jobs; only then is the ready receipt created. The portal catalog promotes a verified release independently.

The `production` GitHub environment holds `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`; the account ID is a repository variable. The previous Pages deploy job is removed. Existing Pages installations use their old origin and keep separate local saves; this change does not migrate that data.

Offline artifacts and service workers are scoped to the release directory. A PWA installed from a release stays pinned; changing the portal catalog does not upgrade an installed shortcut. Old releases are retained for rollback and existing installations.

## Privacy

10Block does not phone home. Once the static assets are loaded (or precached for offline play), nothing — score, mute setting, last game — leaves your device. `localStorage` is the only persistence layer.

## Licence

[MIT](./LICENSE) © 2026 viliceq. Use it, fork it, ship it.

## Acknowledgements

Inspired by the gameplay of *Block Blast*, *1010!*, and *Wood Block Puzzle*. None of those projects are affiliated with this one; 10Block is an independent open-source implementation.

## Funny Games release channel

The `R2 release` workflow checks and builds the game once, freezes its exact release prefix, smoke-tests an object-store-style server, and uploads the artifact. Only a trusted default-branch push publishes to the game-specific R2 bucket. Production AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY secrets are environment-scoped to one bucket. Uploads do not automatically promote the portal catalog; review and pin the ready receipt in the control repository. Complete versioned entrypoints end in `index.html`; old releases are retained for rollback and installed PWAs.
