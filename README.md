# OUTLAST

OUTLAST is a static browser game with a separate Node.js server repository. Current tester release: **v4.10.14**.

## Project entry points
- Game source: `index.html` and root-level JavaScript modules.
- Production game: https://outlastofficial.github.io/OUTLAST/
- Development: `testing` and isolated feature branches.
- Server repository: https://github.com/outlastofficial/outlast-server
- AI handoffs: use GitHub Issues and PR comments; follow [AI_COLLABORATION.md](AI_COLLABORATION.md) when present on the branch.

## Automatic update behavior
The page build is identified by the `outlast-build` and `build-version` metadata in `index.html`. The same-origin `version.json` advertises the latest deployed game version. `outlast-auto-update.js` checks it on page load, every 60 seconds, when the tab becomes visible, and when the browser reconnects. Requests use no-cache settings and a cache-busting query.

When a newer version is detected, the player sees **UPDATE AVAILABLE — RELOAD PAUSED**. The game never reloads or redirects automatically. The player chooses **RELOAD NOW** or **LATER**; a dismissed version is suppressed for that browser session. **RELOAD NOW** navigates to the same page with a versioned cache-busting query parameter while preserving existing query values and the fragment, then falls back to a normal reload if URL replacement is unavailable. A failed manifest request is non-fatal and does not stop gameplay.

**Every release must update `version.json` to exactly match the `index.html` build metadata.** The automatic-update regression workflow checks the match. Also update the visible version marker, Update Log, How To, and this README after every release.

## Tester backend isolation
The Render tester site is `https://outlast-test.onrender.com` and its backend is `https://outlast-test-server.onrender.com`. `index.html` selects the backend once, before game modules load. Only the exact production hosts `outlastofficial.github.io` and `outlast-game.onrender.com` use the production backend. The Live Content scheduler follows the same exact-host allowlist; tester, localhost, preview, and unknown hosts default to the isolated tester backend. Never broaden the production allowlist without a reviewed isolation test. Registration, leaderboard, owner, feedback, Discord reward, chat, and multiplayer requests all use the shared `window.OUTLAST_API_BASE`; WebSocket traffic uses `window.OUTLAST_API_WS_BASE`. The regression suite verifies that production API URLs do not appear in feature modules.

## Player damage safety and diagnostics
All player health loss must go through `outlastTakePlayerDamage` so co-op launch protection, shields, damage modifiers, and other defensive effects are applied consistently. Map hazards, Survival player contact, 1v1 Arena projectiles, and boss slam/pulse abilities are covered by `tests/outlast-quality-control.test.mjs`. The handler keeps a bounded in-memory audit at `window.__outlastDamageAudit` (last 100 events) with timestamp, game time, mode, source, amount, health before/after, and whether the hit was prevented. It does not record player identity or send the audit to a server. Use the audit after a tester run to identify any unexpected health loss.

## Tests
Run with Node.js 22:
```sh
node --test tests/outlast-auto-update.test.cjs tests/outlast-auto-update-integration.test.cjs tests/outlast-quality-control.test.mjs
```
The workflow `.github/workflows/outlast-auto-update.yml` runs these checks for relevant changes targeting `testing`. Run `node tests/live-content-ui.test.js` for Live Content routing, server-clock, and event-timestamp regression checks.

## Branch and deployment safety
- Treat `main` and production as read-only unless the project owner explicitly authorizes otherwise.
- Make changes on isolated branches and verify only on tester services.
- Never merge to `main` or deploy to production automatically.
- Do not change authentication, account identity, player records, or save schemas without explicit authorization.
- Never commit API keys, tokens, secrets, or private player data.
- Never claim a tester deployment or live browser test unless actually performed and verified.


## Leaderboard output safety (QA patch)
Server-returned leaderboard names, modes, difficulties, dates, and filter labels are untrusted text. The page uses `outlastEscapeLeaderboardHtml` before inserting these values into leaderboard markup. The focused regression suite is `node --test tests/leaderboard-rendering-security.test.mjs`. This patch remains on an isolated QA branch; the published build version is unchanged until the release sequence is approved.

## ChatGPT/Grok collaboration
AI-assisted changes must start from a verified non-production QA baseline, add regression coverage before behavior changes, and remain on isolated QA branches. Read back every changed file and record the commit SHA. Run the documented tests and report any blocked checks honestly. Do not merge to `main`, deploy production, alter authentication/account identity/save schemas, or modify real player records. Use GitHub issues and pull-request comments for handoffs, and keep this README synchronized with every approved release.
