import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function extractFunction(source, name) {
  const marker = 'function ' + name + '(';
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, 'Missing function: ' + name);
  const open = source.indexOf('{', start);
  assert.notEqual(open, -1, 'Missing function body: ' + name);
  let depth = 0, quote = '', escaped = false, lineComment = false, blockComment = false;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i], next = source[i + 1];
    if (lineComment) { if (ch === '\n') lineComment = false; continue; }
    if (blockComment) { if (ch === '*' && next === '/') { blockComment = false; i += 1; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '/' && next === '/') { lineComment = true; i += 1; continue; }
    if (ch === '/' && next === '*') { blockComment = true; i += 1; continue; }
    if (ch === '"' || ch === "'" || ch === String.fromCharCode(96)) { quote = ch; continue; }
    if (ch === '{') depth += 1;
    if (ch === '}') { depth -= 1; if (depth === 0) return source.slice(start, i + 1); }
  }
  assert.fail('Unclosed function body: ' + name);
}

function makeHarness() {
  const host = { innerHTML: '' };
  const sandbox = {
    document: { getElementById(id) { return id === 'leaderboardRows' ? host : null; } },
    Math,
    Number,
    String
  };
  vm.createContext(sandbox);
  const helper = extractFunction(html, 'outlastEscapeLeaderboardHtml');
  const renderer = extractFunction(html, 'renderServerLeaderboard');
  vm.runInContext(helper + '\n' + renderer + '; globalThis.__render = renderServerLeaderboard;', sandbox);
  return { host, render: sandbox.__render, sandbox };
}

test('leaderboard HTML escaping encodes all markup-significant characters', () => {
  const { sandbox } = makeHarness();
  const escape = sandbox.outlastEscapeLeaderboardHtml;
  assert.equal(escape('<tag attr="x" data-y=\'z\'>&'), '&lt;tag attr=&quot;x&quot; data-y=&#39;z&#39;&gt;&amp;');
});

test('server leaderboard renders untrusted name, mode, difficulty, and date as text', () => {
  const { host, render } = makeHarness();
  const payload = '<img src=x onerror=alert(1)>';
  render([{
    name: payload,
    score: 120,
    level: 8,
    kills: 12,
    mode: payload,
    difficulty: payload,
    date: payload
  }], payload, payload);
  assert.equal(host.innerHTML.includes('<img'), false, 'untrusted values must never become HTML elements');
  assert.equal((host.innerHTML.match(/&lt;img/g) || []).length >= 4, true,
    'untrusted values should be HTML-escaped in every rendered field');
});

test('leaderboard filter option values and labels use the shared HTML escaper', () => {
  const open = extractFunction(html, 'openServerLeaderboard');
  assert.match(open, /outlastEscapeLeaderboardHtml\(m\)/);
  assert.match(open, /outlastEscapeLeaderboardHtml\(d\)/);
});
