import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../live-content-schedule.js', import.meta.url), 'utf8');

function extractFunction(name) {
  const marker = 'function ' + name + '(';
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, 'Missing function: ' + name);
  const open = source.indexOf('{', start);
  let depth = 0, quote = '', escaped = false;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === String.fromCharCode(96)) { quote = ch; continue; }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  assert.fail('Unclosed function: ' + name);
}

function calendarEvents(data, now) {
  const parser = extractFunction('parseTimestamp');
  const fn = extractFunction('buildCalendarEvents');
  const sandbox = { Date, Number, String, Array, Math };
  const code = parser + '\\n' + fn + '; globalThis.buildCalendarEvents = buildCalendarEvents;';
  return import('node:vm').then(vm => {
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);
    return sandbox.buildCalendarEvents(data, now);
  });
}

test('calendar converts the existing three live schedule groups into dated entries', async () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const data = {
    smallAddition: { title: 'Field Report', startsAt: now + 86400000, endsAt: now + 172800000 },
    weeklyEvent: { title: 'Chapter 4', startsAt: now + 259200000, endsAt: now + 604800000 },
    monthlyEvent: { title: 'Winter Event', startsAt: now - 86400000, endsAt: now + 2500000000, active: true }
  };
  const events = await calendarEvents(data, now);
  assert.deepEqual(Array.from(events, item => item.title), ['Field Report', 'Chapter 4', 'Winter Event']);
  assert.deepEqual(Array.from(events, item => item.status), ['SCHEDULED', 'SCHEDULED', 'LIVE']);
});

test('calendar omits schedule groups without a usable date instead of inventing dates', async () => {
  const events = await calendarEvents({
    smallAddition: { title: 'Undated' },
    weeklyEvent: { title: 'Next Chapter', nextAt: '2026-12-20T00:00:00Z' },
    monthlyEvent: {}
  }, Date.parse('2026-12-10T12:00:00Z'));
  assert.equal(events.length, 1);
  assert.equal(events[0].title, 'Next Chapter');
});

test('live content panel includes a navigable month grid and accessible calendar labels', () => {
  assert.match(source, /OUTLAST UPDATE CALENDAR/);
  assert.match(source, /Previous month/);
  assert.match(source, /Next month/);
  assert.match(source, /role', 'grid'/);
  assert.match(source, /aria-label/);
  assert.match(source, /buildCalendarEvents/);
});

test('calendar uses the existing live-content API and does not introduce a second schedule endpoint', () => {
  assert.match(source, /api\/live-content/);
  assert.doesNotMatch(source, /api\/update-calendar/);
});
