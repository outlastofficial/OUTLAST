(function () {
  'use strict';
  if (window.__OUTLAST_LIVE_CONTENT_UI__) return;
  window.__OUTLAST_LIVE_CONTENT_UI__ = true;

  var host = String(window.location && window.location.hostname || '').toLowerCase();
  var PRODUCTION_HOSTS = ['outlastofficial.github.io', 'outlast-game.onrender.com'];
  var isProductionHost = PRODUCTION_HOSTS.indexOf(host) !== -1;
  // Production is opt-in by exact hostname. Local, preview, tester, and unknown hosts
  // always use the isolated tester backend, matching the repository's isolation policy.
  var API = isProductionHost
    ? 'https://outlast-server.onrender.com/api/live-content'
    : 'https://outlast-test-server.onrender.com/api/live-content';
  var overlay = null, panelBody = null, statusLine = null;
  var serverClockOffset = 0, countdownTargets = [], calendarMonth = null;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function parseTimestamp(value) {
    if (value === null || value === undefined || value === '') return null;
    var numeric = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)));
    var timestamp = numeric ? Number(value) : Date.parse(value);
    return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : null;
  }
  function dateText(value) {
    var timestamp = parseTimestamp(value);
    if (timestamp === null) return 'Not scheduled';
    return new Date(timestamp).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function validateSchedule(data) {
    if (!data || typeof data !== 'object') return 'Live schedule response was incomplete';
    var serverTime = parseTimestamp(data.serverTime);
    if (!Number.isFinite(serverTime) || serverTime <= 0) return 'Live schedule returned an invalid server time';
    var groups = [
      { name: 'smallAddition', value: data.smallAddition, fields: ['startsAt', 'endsAt', 'nextAt'] },
      { name: 'weeklyEvent', value: data.weeklyEvent, fields: ['startsAt', 'endsAt', 'nextAt'] },
      { name: 'monthlyEvent', value: data.monthlyEvent, fields: ['startsAt', 'endsAt', 'nextAt'] }
    ];
    for (var i = 0; i < groups.length; i++) {
      var group = groups[i];
      if (!group.value || typeof group.value !== 'object') return 'Live schedule response was incomplete';
      var start = null, end = null;
      for (var j = 0; j < group.fields.length; j++) {
        var field = group.fields[j], value = group.value[field];
        if (value !== undefined && value !== null && value !== '' && parseTimestamp(value) === null) {
          return 'Live schedule contains an invalid ' + group.name + '.' + field + ' timestamp';
        }
        if (field === 'startsAt' && value !== undefined && value !== null && value !== '') start = parseTimestamp(value);
        if (field === 'endsAt' && value !== undefined && value !== null && value !== '') end = parseTimestamp(value);
      }
      if (start !== null && end !== null && end < start) return 'Live schedule has an event ending before it starts';
    }
    ['nextSmallAdditionAt', 'nextWeeklyEventAt', 'nextMonthlyEventAt'].forEach(function (field) {
      var value = data[field];
      if (value !== undefined && value !== null && value !== '' && parseTimestamp(value) === null) {
        throw new Error('Live schedule contains an invalid ' + field + ' timestamp');
      }
    });
    return null;
  }
  function formatCountdown(milliseconds) {
    var total = Math.max(0, Math.floor(milliseconds / 1000));
    var days = Math.floor(total / 86400);
    var hours = Math.floor((total % 86400) / 3600);
    var minutes = Math.floor((total % 3600) / 60);
    var seconds = total % 60;
    return (days ? days + 'd ' : '') + String(hours).padStart(2, '0') + 'h ' + String(minutes).padStart(2, '0') + 'm ' + String(seconds).padStart(2, '0') + 's';
  }
  function addCountdown(card, label, timestamp) {
    var line = el('div', 'olc-meta olc-countdown', label + ': calculating…');
    card.appendChild(line);
    var at = parseTimestamp(timestamp);
    if (at !== null) countdownTargets.push({ node: line, label: label, at: at });
    else line.textContent = label + ': Not scheduled';
  }
  function updateCountdowns() {
    var now = Date.now() + serverClockOffset;
    countdownTargets.forEach(function (target) {
      var remaining = target.at - now;
      target.node.textContent = target.label + ': ' + (remaining <= 0 ? 'Updating now…' : formatCountdown(remaining));
    });
  }
  function section(title, badge, description) {
    var card = el('section', 'olc-card');
    var head = el('div', 'olc-card-head');
    head.appendChild(el('h3', '', title));
    head.appendChild(el('span', 'olc-badge', badge));
    card.appendChild(head);
    card.appendChild(el('p', 'olc-description', description));
    return card;
  }

  function buildCalendarEvents(data, now) {
    data = data || {};
    var currentTime = Number(now);
    if (!Number.isFinite(currentTime)) currentTime = Date.now();
    var groups = [
      { key: 'smallAddition', title: 'Three-day addition', item: data.smallAddition || {}, start: (data.smallAddition || {}).startsAt || (data.smallAddition || {}).nextAt || data.nextSmallAdditionAt, end: (data.smallAddition || {}).endsAt },
      { key: 'weeklyEvent', title: 'Weekly update', item: data.weeklyEvent || {}, start: (data.weeklyEvent || {}).startsAt || (data.weeklyEvent || {}).nextAt || data.nextWeeklyEventAt, end: (data.weeklyEvent || {}).endsAt },
      { key: 'monthlyEvent', title: 'Monthly event', item: data.monthlyEvent || {}, start: (data.monthlyEvent || {}).startsAt || data.nextMonthlyEventAt, end: (data.monthlyEvent || {}).endsAt }
    ];
    var events = [];
    groups.forEach(function (group) {
      var start = parseTimestamp(group.start);
      if (start === null) return;
      var end = parseTimestamp(group.end);
      if (end === null || end < start) end = start;
      var active = group.item.active === true || (start <= currentTime && end >= currentTime);
      var status = active ? 'LIVE' : (start > currentTime ? 'SCHEDULED' : 'ENDED');
      var title = String(group.item.title || group.title);
      events.push({ id: group.key, title: title, kind: group.title, start: start, end: end, status: status });
    });
    return events.sort(function (a, b) { return a.start - b.start; });
  }
  function renderCalendar(data) {
    if (!panelBody) return;
    var previous = panelBody.querySelector('.olc-calendar');
    if (previous) previous.remove();
    var card = el('section', 'olc-card olc-calendar');
    var head = el('div', 'olc-card-head');
    head.appendChild(el('h3', '', 'OUTLAST UPDATE CALENDAR'));
    head.appendChild(el('span', 'olc-badge', 'SERVER SCHEDULE'));
    card.appendChild(head);
    var toolbar = el('div', 'olc-calendar-toolbar');
    var previousButton = el('button', 'olc-calendar-nav', '‹');
    previousButton.type = 'button';
    previousButton.setAttribute('aria-label', 'Previous month');
    var monthLabel = el('strong', 'olc-calendar-month', '');
    var nextButton = el('button', 'olc-calendar-nav', '›');
    nextButton.type = 'button';
    nextButton.setAttribute('aria-label', 'Next month');
    toolbar.append(previousButton, monthLabel, nextButton);
    card.appendChild(toolbar);
    var grid = el('div', 'olc-calendar-grid');
    grid.setAttribute('role', 'grid');
    var weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    weekdays.forEach(function (day) {
      var label = el('div', 'olc-calendar-weekday', day);
      label.setAttribute('role', 'columnheader');
      grid.appendChild(label);
    });
    var serverTime = parseTimestamp(data && data.serverTime) || Date.now();
    if (!calendarMonth) calendarMonth = new Date(serverTime.getFullYear ? serverTime.getFullYear() : serverTime);
    var year = calendarMonth.getFullYear(), month = calendarMonth.getMonth();
    monthLabel.textContent = new Date(year, month, 1).toLocaleDateString([], { month: 'long', year: 'numeric' });
    card.setAttribute('aria-label', 'Update calendar for ' + monthLabel.textContent);
    var events = buildCalendarEvents(data, serverTime);
    var firstDay = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    for (var blank = 0; blank < firstDay; blank++) {
      var emptyCell = el('div', 'olc-calendar-day olc-calendar-empty');
      emptyCell.setAttribute('aria-hidden', 'true');
      grid.appendChild(emptyCell);
    }
    for (var dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
      var cell = el('div', 'olc-calendar-day');
      cell.setAttribute('role', 'gridcell');
      var date = new Date(year, month, dayNumber);
      cell.setAttribute('aria-label', date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }));
      cell.appendChild(el('span', 'olc-calendar-date', dayNumber));
      var dayStart = date.getTime(), dayEnd = dayStart + 86400000;
      events.forEach(function (event) {
        if (event.start >= dayEnd || event.end < dayStart) return;
        var chip = el('span', 'olc-calendar-event olc-event-' + event.status.toLowerCase(), event.title);
        chip.title = event.kind + ' • ' + event.status + ' • ' + dateText(event.start);
        cell.appendChild(chip);
      });
      grid.appendChild(cell);
    }
    card.appendChild(grid);
    card.appendChild(el('p', 'olc-calendar-legend', 'Scheduled = upcoming • Live = active now • Ended = completed'));
    previousButton.addEventListener('click', function () {
      calendarMonth = new Date(year, month - 1, 1);
      renderCalendar(data);
    });
    nextButton.addEventListener('click', function () {
      calendarMonth = new Date(year, month + 1, 1);
      renderCalendar(data);
    });
    panelBody.insertBefore(card, panelBody.firstChild);
  }

  function syncReleaseBadge() {
    var meta = document.querySelector('meta[name="outlast-build"]') || document.querySelector('meta[name="build-version"]');
    var build = String(meta && meta.getAttribute('content') || '').replace(/^v/i, '').trim();
    if (!build) return;
    if (window.OUTLAST_MANDATORY_UPDATE_CHECK && typeof window.OUTLAST_MANDATORY_UPDATE_CHECK === 'object') {
      if (window.OUTLAST_MANDATORY_UPDATE_CHECK.version !== build) window.OUTLAST_MANDATORY_UPDATE_CHECK.version = build;
    }
    var badge = document.querySelector('#outlastMandatoryUpdateCheck .ver');
    var label = 'v' + build + ' • CURRENT BUILD';
    if (badge && badge.textContent !== label) badge.textContent = label;
  }
  function buildShell() {
    if (overlay) return overlay;
    var style = el('style');
    style.textContent = '#outlastLiveContentButton{position:fixed;left:12px;top:12px;z-index:119;border:1px solid #39708d;border-radius:11px;padding:9px 12px;background:linear-gradient(135deg,#102b3b,#101923);color:#eaf7ff;font:800 12px Arial;letter-spacing:.04em;box-shadow:0 5px 18px #0008;cursor:pointer}#outlastLiveContentButton:hover{filter:brightness(1.15)}#outlastLiveContentOverlay{position:fixed;inset:0;z-index:130000;display:none;align-items:center;justify-content:center;padding:14px;box-sizing:border-box;background:rgba(2,7,12,.84);backdrop-filter:blur(6px);font-family:Arial,sans-serif;color:#f3f8fc}#outlastLiveContentOverlay .olc-shell{width:min(760px,96vw);max-height:88vh;overflow:auto;box-sizing:border-box;padding:20px;border:1px solid #31536b;border-radius:20px;background:linear-gradient(145deg,#142333,#09121b);box-shadow:0 24px 80px #000a}#outlastLiveContentOverlay .olc-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px}#outlastLiveContentOverlay h2{margin:0 0 5px;font-size:26px}#outlastLiveContentOverlay .olc-sub{margin:0;color:#8faabd;font-size:12px}#outlastLiveContentOverlay .olc-close{border:1px solid #405d72;border-radius:9px;padding:8px 11px;background:#172b3b;color:#fff;font-weight:800;cursor:pointer}#outlastLiveContentOverlay .olc-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}#outlastLiveContentOverlay .olc-card{min-width:0;padding:13px;border:1px solid #2a4356;border-radius:14px;background:linear-gradient(145deg,#101d29,#0c151e)}#outlastLiveContentOverlay .olc-card-head{display:flex;justify-content:space-between;align-items:center;gap:8px}#outlastLiveContentOverlay h3{margin:0;font-size:15px;color:#e5f4ff}#outlastLiveContentOverlay .olc-badge{flex:none;padding:4px 7px;border-radius:999px;border:1px solid #3b6b89;background:#142d40;color:#8fd4ff;font-size:10px;font-weight:900;text-transform:uppercase}#outlastLiveContentOverlay .olc-description{color:#bdcbd6;font-size:13px;line-height:1.45;margin:10px 0}#outlastLiveContentOverlay .olc-meta{color:#8199aa;font-size:11px;line-height:1.6}#outlastLiveContentOverlay .olc-countdown{margin-top:7px;color:#8fd4ff;font-weight:800;letter-spacing:.02em}#outlastLiveContentOverlay .olc-month{grid-column:1/-1}#outlastLiveContentOverlay .olc-recap{margin:8px 0 0;padding-left:19px;color:#cbd8e2;font-size:12px;line-height:1.65}#outlastLiveContentOverlay .olc-footer{margin-top:12px;color:#7890a2;font-size:11px}#outlastLiveContentOverlay .olc-error{color:#ffb5a8}@media(max-width:600px){#outlastLiveContentOverlay .olc-grid{grid-template-columns:1fr}#outlastLiveContentOverlay .olc-month{grid-column:auto}#outlastLiveContentOverlay .olc-shell{padding:15px}#outlastLiveContentOverlay h2{font-size:22px}}';
    style.textContent += '#outlastLiveContentOverlay .olc-calendar{grid-column:1/-1}#outlastLiveContentOverlay .olc-calendar-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0}#outlastLiveContentOverlay .olc-calendar-month{color:#dceeff;font-size:15px}#outlastLiveContentOverlay .olc-calendar-nav{padding:5px 12px;border:1px solid #35536b;border-radius:8px;background:#142a3b;color:#dff4ff;font-size:20px;line-height:1;box-shadow:none;cursor:pointer}#outlastLiveContentOverlay .olc-calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}#outlastLiveContentOverlay .olc-calendar-weekday{text-align:center;color:#829bad;font-size:10px;font-weight:800;padding:5px 0}#outlastLiveContentOverlay .olc-calendar-day{min-height:74px;min-width:0;padding:5px;border:1px solid #263e51;border-radius:8px;background:#0c1721;overflow:hidden}#outlastLiveContentOverlay .olc-calendar-empty{background:transparent;border-color:transparent}#outlastLiveContentOverlay .olc-calendar-date{display:block;color:#c9d9e7;font-size:11px;font-weight:900;margin-bottom:4px}#outlastLiveContentOverlay .olc-calendar-event{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:3px 0;padding:3px 4px;border-radius:4px;font-size:9px;font-weight:800;background:#183047;color:#a9dfff}#outlastLiveContentOverlay .olc-event-live{background:#17402e;color:#a4f0c1}#outlastLiveContentOverlay .olc-event-ended{background:#303944;color:#a9b5c0}#outlastLiveContentOverlay .olc-calendar-legend{margin:9px 0 0;color:#8ca2b3;font-size:10px}@media(max-width:600px){#outlastLiveContentOverlay .olc-calendar-grid{gap:2px}#outlastLiveContentOverlay .olc-calendar-day{min-height:58px;padding:3px;border-radius:5px}#outlastLiveContentOverlay .olc-calendar-event{font-size:8px;padding:2px}}';
    document.head.appendChild(style);

    var button = el('button', '', '🗓️ UPDATE CALENDAR');
    button.id = 'outlastLiveContentButton';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', openPanel);
    document.body.appendChild(button);

    overlay = el('div');
    overlay.id = 'outlastLiveContentOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'OUTLAST live content schedule');
    var shell = el('div', 'olc-shell');
    var top = el('div', 'olc-top');
    var heading = el('div');
    heading.appendChild(el('h2', '', '🗓️ OUTLAST UPDATE CALENDAR'));
    heading.appendChild(el('p', 'olc-sub', 'Month view • Three-day additions • Saturday-to-Saturday weekly updates • Monthly events'));
    var close = el('button', 'olc-close', 'CLOSE');
    close.type = 'button';
    close.addEventListener('click', closePanel);
    top.append(heading, close);
    panelBody = el('div', 'olc-grid');
    statusLine = el('p', 'olc-footer', 'Connecting to the OUTLAST live schedule…');
    shell.append(top, panelBody, statusLine);
    overlay.appendChild(shell);
    overlay.addEventListener('click', function (event) { if (event.target === overlay) closePanel(); });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && overlay.style.display === 'flex') closePanel(); });
    document.body.appendChild(overlay);
    return overlay;
  }
  function render(data) {
    if (!panelBody) return;
    panelBody.textContent = '';
    countdownTargets = [];
    renderCalendar(data);
    serverClockOffset = parseTimestamp(data.serverTime) - Date.now();
    if (!Number.isFinite(serverClockOffset)) serverClockOffset = 0;
    var small = data.smallAddition || {};
    var smallCard = section('Every 3 Days: ' + (small.title || 'New Field Addition'), 'Cycle ' + (small.cycle || '?'), small.description || 'A new field report is being prepared.');
    smallCard.appendChild(el('div', 'olc-meta', (small.category || 'New content') + ' • Available: ' + dateText(small.startsAt) + ' → ' + dateText(small.endsAt)));
    addCountdown(smallCard, 'Next content drop in', small.nextAt || data.nextSmallAdditionAt || small.endsAt);
    panelBody.appendChild(smallCard);

    var weekly = data.weeklyEvent || {};
    var weeklyCard = section('Weekly Update: ' + (weekly.title || 'Next Operation'), weekly.active ? 'LIVE NOW' : 'UPCOMING', (weekly.subtitle ? weekly.subtitle + ' — ' : '') + (weekly.objective || 'A new weekly operation is on the way.'));
    weeklyCard.appendChild(el('div', 'olc-meta', 'Reward: ' + (weekly.reward || 'Event archive entry') + ' • Saturday → Saturday • ' + dateText(weekly.startsAt) + ' → ' + dateText(weekly.endsAt)));
    addCountdown(weeklyCard, weekly.active ? 'Next weekly chapter in' : 'Weekly update starts in', weekly.nextAt || data.nextWeeklyEventAt);
    panelBody.appendChild(weeklyCard);

    var monthly = data.monthlyEvent || {};
    var monthlyCard = section('Monthly Major Event: ' + (monthly.title || 'Monthly Finale'), monthly.active ? 'LIVE ALL MONTH' : 'NEXT MONTH', monthly.objective || 'This month’s ongoing investigation builds toward a final operation.');
    monthlyCard.className += ' olc-month';
    monthlyCard.appendChild(el('div', 'olc-meta', 'Theme: ' + (monthly.theme || 'Monthly outbreak') + ' • ' + dateText(monthly.startsAt) + ' → ' + dateText(monthly.endsAt)));
    addCountdown(monthlyCard, monthly.active ? 'Monthly event ends in' : 'Monthly event starts in', monthly.active ? monthly.endsAt : (data.nextMonthlyEventAt || monthly.startsAt));
    var recap = Array.isArray(monthly.monthlyRecap) ? monthly.monthlyRecap : [];
    if (recap.length) {
      var list = el('ul', 'olc-recap');
      recap.forEach(function (item) { list.appendChild(el('li', '', item)); });
      monthlyCard.appendChild(el('div', 'olc-meta', 'THIS MONTH’S FIELD REPORTS'));
      monthlyCard.appendChild(list);
    } else {
      monthlyCard.appendChild(el('div', 'olc-meta', 'The finale will bring together this month’s small additions and weekly update chapters.'));
    }
    panelBody.appendChild(monthlyCard);
    statusLine.className = 'olc-footer';
    statusLine.textContent = 'Server schedule: ' + dateText(data.serverTime) + ' • Times shown in your local timezone; unlocks are controlled by server time.';
    updateCountdowns();
    window.OUTLAST_LIVE_CONTENT = data;
  }
  async function refresh() {
    try {
      var response = await fetch(API, { method: 'GET', cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Live schedule unavailable (' + response.status + ')');
      var data = await response.json();
      if (!data || !data.ok) throw new Error('Live schedule response was incomplete');
      var validationError = validateSchedule(data);
      if (validationError) throw new Error(validationError);
      render(data);
      return data;
    } catch (error) {
      if (statusLine) {
        statusLine.textContent = String(error && error.message || 'Could not connect to the live schedule.') + ' • Try again in a moment.';
        statusLine.className = 'olc-footer olc-error';
      }
      window.OUTLAST_LIVE_CONTENT_ERROR = String(error && error.message || error);
      return null;
    }
  }
  function openPanel() {
    buildShell();
    overlay.style.display = 'flex';
    refresh();
  }
  function closePanel() { if (overlay) overlay.style.display = 'none'; }
  function install() {
    buildShell();
    syncReleaseBadge();
    try {
      var releaseObserver = new MutationObserver(syncReleaseBadge);
      releaseObserver.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });
      window.OUTLAST_LIVE_CONTENT_RELEASE_OBSERVER = releaseObserver;
    } catch (_) {}
    refresh();
    window.OUTLAST_LIVE_CONTENT_REFRESH = refresh;
    window.setInterval(updateCountdowns, 1000);
    if (typeof updates !== 'undefined' && Array.isArray(updates) && !updates.some(function (item) { return item && String(item[0]).indexOf('v4.10.15 — Update Calendar') === 0; })) {
      updates.unshift(['v4.10.15 — Update Calendar', 'Added a month-by-month in-game update calendar using the existing server-synchronized live schedule. Upcoming three-day additions, weekly chapters, and monthly events show their scheduled, live, or ended status.']);
    }
    if (typeof helpArticles !== 'undefined' && Array.isArray(helpArticles) && !helpArticles.some(function (item) { return item && item[0] === 'How do I use the OUTLAST Update Calendar?'; })) {
      helpArticles.unshift(['How do I use the OUTLAST Update Calendar?', 'Updates & Events', 'Open UPDATE CALENDAR from the game screen to view scheduled three-day additions, Saturday-to-Saturday weekly updates, and monthly events in a month grid. Use the left and right arrows to move between months. The calendar uses the existing live-content server schedule; it does not display unapproved ideas as confirmed updates. Event status is shown as Scheduled, Live, or Ended. Dates are displayed in your local timezone and unlocks remain controlled by server time.']);
    }
    if (typeof updates !== 'undefined' && Array.isArray(updates) && !updates.some(function (item) { return item && String(item[0]).indexOf('v4.9.5 — Live Event Countdowns') === 0; })) {
      updates.unshift(['v4.9.5 — Live Event Countdowns', 'Added live server-synchronized countdowns for the next three-day content drop, next Saturday chapter, and monthly event transition. The existing schedule, saves, and leaderboards are unchanged.']);
    }
    if (typeof helpArticles !== 'undefined' && Array.isArray(helpArticles) && !helpArticles.some(function (item) { return item && item[0] === 'How does the OUTLAST Live Content schedule work?'; })) {
      helpArticles.unshift(['How does the OUTLAST Live Content schedule work?', 'Events & Live Content', 'Open LIVE CONTENT from the game screen to see server-synchronized countdowns for the next three-day content drop, next Saturday chapter, and monthly event transition. A small addition rotates every 72 hours. Weekly updates run from Saturday to the following Saturday and continue the story in numbered parts. The major monthly event stays active all month, with weekly updates and three-day additions layered on top. The server controls all unlock times; dates are displayed in your local timezone.']);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
  window.setInterval(refresh, 5 * 60 * 1000);
})();