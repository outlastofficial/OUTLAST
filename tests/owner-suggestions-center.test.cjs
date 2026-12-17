const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'outlast-v430-owner-control-center.js'), 'utf8');

test('Owner Control Center exposes a Player Suggestions review tab', () => {
  assert.match(source, /\['suggestions',\s*'Player Suggestions'\]/);
  assert.match(source, /else if\(tab==='suggestions'\)/);
});

test('suggestion center reads the existing owner feedback queue and displays moderation actions', () => {
  assert.match(source, /api\('\/api\/owner\/feedback'\)/);
  assert.match(source, /data-fb-action=/);
  assert.match(source, /resolve/);
  assert.match(source, /restore/);
  assert.match(source, /reject/);
});

test('suggestion moderation uses the existing owner feedback endpoint without changing identity or saves', () => {
  assert.match(source, /api\('\/api\/owner\/feedback','POST'/);
  assert.doesNotMatch(source, /localStorage\.setItem\([^\n]*(?:account|save)/i);
});
