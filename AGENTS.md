# AGENTS.md

Static HTML5 Canvas game — zero dependencies, no bundler, no `package.json`, no tests or CI. There is nothing to build, lint, or typecheck.

## Run / verify

- Open `index.html` directly in a browser, or `npx serve .` → `http://localhost:3000`.
- Verification is manual: there is no headless test setup. To check changes, load the page and play (arrows to rotate/thrust, Space to shoot).
- `game.js` is a plain script (not a module) loaded by `index.html`; it runs top-to-bottom and ends with `initGame()` + `requestAnimationFrame`. No build step means edits are live on refresh.

## Structure

- The whole game lives in `game.js`: classes (`Ship`, `Asteroid`, `Bullet`, `Particle`), input handling, fixed 800×600 world (`W`/`H`), and the `update`/`draw`/`loop` at the bottom. Sections are separated by `── Header ──` comments — keep new code in the matching section.
- `index.html` owns the canvas element and CSS. The canvas `width="800" height="600"` attributes duplicate the `W`/`H` constants in `game.js` — change both together.
- Asteroid size semantics are index-based (`RADII`, `SPEEDS`, `POINTS` arrays): size 3 = large → splits into two size 2 → two size 1. Index 0 is unused padding.
- Comments, UI text, and README are in Spanish — match that.

## Gotchas

- `justPressed`/`pressed()` is an edge-triggered input layer on top of the `keys` map: any `pressed(code)` check consumes the press. Don't check the same key with `pressed()` in two places in one frame.
- The README describes features that don't exist in the code (power-ups, "estrella fugaz" asteroids). Trust the code, not the README's feature list.
