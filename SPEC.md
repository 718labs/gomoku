# Gomoku — Spec

718labs client-only game. Zero-build vanilla HTML/CSS/ES modules, no server-side
components. Mobile-first, responsive, modern clean gamey UI in the Five Dice
collection style. Model: Five Dice / Five Letters / Solitaire / Reversi.

## Game
- 15×15 board, stones on intersections, star points (hoshi) marked.
- Two-player pass-and-play, editable names, stone-count HUD, active-turn highlight.
- Black first; five (or more) in a row horizontally, vertically, or diagonally
  wins (freestyle rules, overlines count). Full board with no five is a draw.
- Hover/focus ghost preview of the stone to place; last move ringed amber;
  winning line glows. Win/draw overlay with rematch / review board.
- Undo (replay-based, exact; undoing a finished game un-counts stats), restart,
  move history in board notation (A–O, 15–1; H8 center) in move pairs.
- Save/resume in localStorage (history replay, corrupt saves rejected),
  win stats per color + draws, Web Audio sounds with mute.
- Themes: dark / felt / light (board surface changes with theme).
- Rules dialog with permanent "Install on your phone" section.

## Input
- Unified Pointer Events (`pointerdown`) for mouse, trackpad, touch, pen — one
  code path, no hover-only or touch-only actions.
- Hover preview gated behind `@media (hover: hover) and (pointer: fine)`.
- Keyboard: arrows move between intersections, Enter/Space places a stone.
- Full-cell tap targets, controls ≥44px, no horizontal scroll at phone width.

## Engine
- `src/engine.js` pure, immutable, DOM-free: `createGame`, `isLegal`,
  `legalMoves`, `applyMove`, `winningLine`, `undo`, `stoneCounts`, `notation`,
  `serialize`/`deserialize`. AI-ready: a minimax/threat-space opponent only
  needs `legalMoves` + `applyMove` + an evaluation function. AI is a later
  upgrade; v1 is two-player only.

## PWA
- `manifest.webmanifest`: standalone, `start_url "."`, `scope "."`, 192/512
  icons + maskable 512. PNG/ICO/Apple-touch favicons (not SVG-only).
- `sw.js`: precaches app shell, cache-first static, network-first navigation
  with offline fallback, versioned cache with old-cache cleanup.
- Install button via `beforeinstallprompt`; iOS Share → Add to Home Screen hint.
- Asset versioning: CSS/JS URLs carry `?v=20261223-gomo001`; bump the version
  (and the service-worker cache name, which embeds it) on every CSS/JS change.

## Tests
- `npm test` — engine (win in all four directions, overline, illegal moves,
  immutability, undo incl. undoing a win, full-board draw, notation,
  serialize round-trip + corrupt rejection, random playouts) and PWA wiring.
- `npm run check` — syntax check for app/engine/pwa/sw.

## Deploy
- Public repo `718labs/gomoku`, GitHub Pages from `main`/root, `.nojekyll`.
- Binary icons (`favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`,
  `icon-192.png`, `icon-512.png`, `maskable-512.png`) go up via GitHub web
  upload; text files via the connector snapshot.
