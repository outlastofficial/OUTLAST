const fs = require('node:fs');
const assert = require('node:assert/strict');

const read = name => fs.readFileSync(name, 'utf8');
const html = read('index.html');
const systems = read('outlast-v3370-game-systems.js');
const core = read('outlast-v33500-core-content-engine.js');
const updater = read('outlast-auto-update.js');

assert.match(html, /<meta name="outlast-build" content="4\.10\.14">/);
assert.match(html, /outlast-auto-update\.js\?v=4\.10\.14/);
assert.match(updater, /RELOAD NOW/);
assert.match(updater, /UPDATE AVAILABLE — RELOAD PAUSED/);

assert.match(html, /function outlastTakePlayerDamage\(/);
assert.match(html, /function outlastHasPlayerContact\(/);
assert.match(html, /function outlastApplyEnemyContactDamage\(/);
assert.match(html, /outlastApplyEnemyContactDamage\(e,p,dt\)/);
assert.match(html, /outlastTakePlayerDamage\(target,h\.damage,'map hazard'\)/);
assert.match(html, /outlastTakePlayerDamage\(p,b\.dmg,'enemy projectile'\)/);
assert.match(html, /if\(outlastBossIsAlive\(\)\)return false;/);

assert.match(html, /outlast-v33500-core-content-engine\.js/);
assert.match(html, /outlast-v3370-game-systems\.js/);
assert.match(core, /window\.OUTLAST_CORE_CONTENT/);
assert.match(systems, /function achievements37\(/);
assert.match(systems, /progressAchievements37/);
assert.match(systems, /function syncOwnerLauncher37\(/);
assert.doesNotMatch(html + systems, /ownerPasswordInput/);

console.log('OUTLAST current systems and damage regression checks passed.');

