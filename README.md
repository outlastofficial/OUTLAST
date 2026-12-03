# OUTLAST

OUTLAST is a static browser game with a separate Node.js server repository.

## Project entry points
- Game source: `index.html` and root-level JavaScript modules.
- Production game: https://outlastofficial.github.io/OUTLAST/
- Development: `testing` and isolated feature branches.
- Server repository: https://github.com/outlastofficial/outlast-server
- AI handoffs: use GitHub Issues and PR comments; follow [AI_COLLABORATION.md](AI_COLLABORATION.md) when present on the branch.

## Automatic update behavior
The page build is identified by the `outlast-build` and `build-version` metadata in `index.html`. The same-origin `version.json` advertises the latest deployed game version. `outlast-auto-update.js` checks it on page load, every 60 seconds, when the tab becomes visible, and when the browser reconnects. Requests use no-cache settings and a cache-busting query.

When a newer version is detected, the player sees **UPDATE AVAILABLE — RELOAD PAUSED**. The game never reloads or redirects automatically. The player chooses **RELOAD NOW** or **LATER**; a dismissed version is suppressed for that browser session. A failed manifest request is non-fatal and does not stop gameplay.

**Every release must update `version.json` to exactly match the `index.html` build metadata.** The automatic-update regression workflow checks the match. Also update the visible version marker, Update Log, How To, and this README after every release.

## Tests
Run with Node.js 22:
```sh
node --test tests/outlast-auto-update.test.cjs tests/outlast-auto-update-integration.test.cjs
```
The workflow `.github/workflows/outlast-auto-update.yml` runs these checks for relevant changes targeting `testing`.

## Branch and deployment safety
- Treat `main` and production as read-only unless the project owner explicitly authorizes otherwise.
- Make changes on isolated branches and verify only on tester services.
- Never merge to `main` or deploy to production automatically.
- Do not change authentication, account identity, player records, or save schemas without explicit authorization.
- Never commit API keys, tokens, secrets, or private player data.
- Never claim a tester deployment or live browser test unless actually performed and verified.
