// End-to-end browser test (Playwright). Serve this folder first, e.g.
//   python3 -m http.server 8765 --bind 127.0.0.1
// then run: node tests/e2e.cjs [screenshot-dir]
// Uses a fresh browser profile; it never touches your real data.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2] || require('os').tmpdir();
const URL = process.env.APP_URL || 'http://127.0.0.1:8765/';
// Dates are relative to today, so the suite is valid on any day: today is always Day 8 of the test program.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayN = (n) => { const d = new Date(); d.setDate(d.getDate() + n - 8); return iso(d); };
const D1 = dayN(1); const D2 = dayN(2); const D4 = dayN(4); const D7 = dayN(7);
const results = [];
const check = (name, ok, extra = '') => { results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  const shot = (n) => p.screenshot({ path: `${OUT}/m-${n}.png`, fullPage: true });
  const overflow = async (name) => {
    const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`no horizontal overflow: ${name}`, o <= 0, `overflow=${o}px`);
  };

  await p.goto(URL);
  // 1. setup
  await p.fill('.setup-card input[type=date]', D1);
  await p.click('text=Start program');
  await p.waitForTimeout(300);
  check('dashboard shows Day 8', (await p.textContent('.hero-kicker')).includes('Day 8'));
  check('today is Push (day 8 = cycle day 1)', (await p.textContent('.hero-title')).trim() === 'Push');
  await overflow('overview');
  await shot('overview');

  // 2. log Day 1
  await p.goto(URL + '#/workout/' + D1);
  await p.waitForTimeout(300);
  check('day 1 workout is Push', (await p.textContent('.workout-page .page-title')).trim() === 'Push');
  const cards = p.locator('.ex-card');
  check('6 exercises generated', (await cards.count()) === 6);
  const c0 = () => cards.nth(0);
  const row = (i) => c0().locator('.set-row').nth(i);
  check('3 prescribed sets for chest press', (await c0().locator('.set-row').count()) === 3);
  await row(0).locator('.num-input').nth(0).fill('25');
  await row(0).locator('.num-input').nth(1).fill('10');
  await row(0).locator('.done-btn').click(); await p.waitForTimeout(150);
  await p.waitForTimeout(200);
  check('rest timer appears after set', await p.isVisible('.rest-timer'));
  check('next set weight auto-filled', (await row(1).locator('.num-input').nth(0).inputValue()) === '25');
  check('next set reps placeholder = 10', (await row(1).locator('.num-input').nth(1).getAttribute('placeholder')) === '10');
  await row(1).locator('.done-btn').click(); await p.waitForTimeout(150); // one-tap accept placeholder
  check('one-tap done uses placeholder reps', (await row(1).locator('.num-input').nth(1).inputValue()) === '10');
  await row(2).locator('.num-input').nth(1).fill('9');
  await row(2).locator('.done-btn').click();
  await p.waitForTimeout(150);
  check('completed card collapses', await c0().evaluate((e) => e.classList.contains('collapsed') && e.classList.contains('complete')));
  // reopen card & add/remove set
  await c0().locator('.ex-head-main').click();
  await c0().locator('text=Add set').click();
  check('add set', (await c0().locator('.set-row').count()) === 4);
  await c0().locator('text=Remove set').click();
  check('remove empty set (no confirm)', (await c0().locator('.set-row').count()) === 3);
  // stepper on exercise 2
  const c1 = cards.nth(1);
  await c1.locator('.set-row').nth(0).locator('.step').nth(1).click(); // + weight from 0
  check('weight stepper +5', (await c1.locator('.set-row').nth(0).locator('.num-input').nth(0).inputValue()) === '5');
  await c1.locator('.set-row').nth(0).locator('.num-input').nth(0).fill('20');
  await c1.locator('.set-row').nth(0).locator('.num-input').nth(1).fill('12');
  await c1.locator('.set-row').nth(0).locator('.done-btn').click();
  // swap exercise 3 -> machine shoulder press, remember
  await cards.nth(2).locator('.ex-head .icon-btn').click();
  await p.click('.menu-item:has-text("Swap exercise")');
  await p.click('.check-line input');
  await p.locator('.pick-row:has-text("Machine shoulder press")').first().click();
  await p.waitForTimeout(200);
  check('swap applied', (await cards.nth(2).locator('.ex-name').textContent()) === 'Machine shoulder press');
  // skip ex 6
  await cards.nth(5).locator('.ex-head .icon-btn').click();
  await p.click('.menu-item:has-text("Skip this exercise")');
  check('skip applied', await cards.nth(5).evaluate((e) => e.classList.contains('skipped')));
  // set note
  await c1.locator('.set-num').nth(0).click();
  await p.fill('dialog textarea', 'felt strong');
  await p.click('dialog button:has-text("Save note")');
  await p.fill('textarea[aria-label="Session notes"]', 'Good first day');
  await p.waitForTimeout(700);
  check('autosave indicator says Saved', (await p.textContent('.save-state')).includes('Saved'));
  await overflow('workout');
  await shot('workout-day1');
  // enter values but don't tick, then finish -> unchecked modal
  await cards.nth(3).locator('.set-row').nth(0).locator('.num-input').nth(0).fill('10');
  await cards.nth(3).locator('.set-row').nth(0).locator('.num-input').nth(1).fill('15');
  await p.click('button:has-text("Finish workout")');
  await p.waitForSelector('dialog:has-text("Unchecked sets")');
  await p.click('dialog button:has-text("Mark complete")');
  await p.waitForTimeout(300);
  check('finish marks completed', (await p.textContent('.workout-summary .tag')).includes('Completed'));
  check('finish toast', (await p.textContent('.toast-host')).includes('saved as completed'));

  // 3. persistence across reload / restart
  await p.reload();
  await p.waitForTimeout(400);
  check('persisted: day 1 completed after reload', (await p.textContent('.workout-summary .tag')).includes('Completed'));
  check('persisted: swap', (await p.locator('.ex-card').nth(2).locator('.ex-name').textContent()) === 'Machine shoulder press');
  check('persisted: notes', (await p.inputValue('textarea[aria-label="Session notes"]')) === 'Good first day');
  check('persisted: set note', (await p.locator('.set-note').first().textContent()).includes('felt strong'));
  // new context = browser restart with same storage
  const state = await ctx.storageState();
  const ctx2 = await b.newContext({ ...devices['iPhone 13'], storageState: state });
  const p2 = await ctx2.newPage();
  await p2.goto(URL + '#/workout/' + D1);
  await p2.waitForTimeout(400);
  check('persisted across browser restart', (await p2.locator('.ex-card').nth(0).locator('.ex-rx').textContent()).includes('3/3 done'));
  await ctx2.close();

  // 4. today (day 8): previous performance + remembered swap
  await p.goto(URL + '#/workout');
  await p.waitForTimeout(300);
  const prevText = await p.locator('.ex-card').nth(0).locator('.prev').textContent();
  check('previous performance shown', prevText.includes('25 lb × 10') && prevText.includes('25 lb × 9'), prevText);
  check('remembered substitution applied to new Push', (await p.locator('.ex-card').nth(2).locator('.ex-name').textContent()) === 'Machine shoulder press');
  check('placeholder from last time', (await p.locator('.ex-card').nth(0).locator('.set-row').nth(0).locator('.num-input').nth(0).getAttribute('placeholder')) === '25');
  check('draft not saved before data', (await p.textContent('.save-state')).includes('Not started'));
  await p.locator('.ex-card').nth(0).locator('.set-row').nth(0).locator('.num-input').nth(0).fill('30');
  await p.locator('.ex-card').nth(0).locator('.set-row').nth(0).locator('.num-input').nth(1).fill('8');
  await p.locator('.ex-card').nth(0).locator('.set-row').nth(0).locator('.done-btn').click();
  await p.click('.workout-footer button:has-text("Save")');
  await p.waitForTimeout(300);
  check('save toast', (await p.textContent('.toast-host')).includes('saved'));
  await shot('workout-today');
  // rest timer dismiss
  if (await p.isVisible('.rest-timer')) { await p.click('.rest-close'); check('rest timer dismiss', !(await p.isVisible('.rest-timer'))); }

  // recovery day (day 4 = 11-27)
  await p.goto(URL + '#/workout/' + D4);
  await p.waitForTimeout(200);
  check('day 4 is recovery', (await p.textContent('.workout-page .page-title')).trim() === 'Active Recovery');
  await p.click('.check-card:has-text("Outdoor walk")');
  await p.click('button:has-text("Log walk or cardio")');
  await p.fill('dialog input[type=number] >> nth=0', '35');
  await p.fill('dialog input[type=number] >> nth=1', '1.8');
  await p.click('dialog button:has-text("Save")');
  await p.waitForTimeout(300);
  check('cardio logged on recovery day', (await p.textContent('.workout-page')).includes('Walk · 35 min'));
  await p.click('button:has-text("Mark recovery done")');
  await p.waitForTimeout(200);
  await shot('recovery');
  // rest day 7 (11-30)
  await p.goto(URL + '#/workout/' + D7);
  await p.waitForTimeout(200);
  check('day 7 rest', (await p.textContent('.rest-card')).includes('Rest day'));

  // switch workout type on a day with data -> confirm
  await p.goto(URL + '#/workout/' + D2);
  await p.waitForTimeout(200);
  check('day 2 pull', (await p.textContent('.workout-page .page-title')).trim() === 'Pull');
  check('pull day lists the seated biceps curl (3 sets)', (await p.locator('.ex-card').nth(4).locator('.ex-name').textContent()) === 'Seated biceps curl' && (await p.locator('.ex-card').nth(4).locator('.set-row').count()) === 3);
  await p.selectOption('.workout-title-actions select', 'legsA');
  await p.waitForTimeout(200);
  check('switch workout type (no data)', (await p.textContent('.workout-page .page-title')).trim() === 'Legs A');
  const sq = p.locator('.ex-card').nth(0);
  check('legs A first slot is barbell squat', (await sq.locator('.ex-name').textContent()) === 'Barbell squat');
  await sq.locator('.set-row').nth(0).locator('.num-input').nth(0).fill('95');
  await sq.locator('.set-row').nth(0).locator('.num-input').nth(1).fill('8');
  await sq.locator('.set-row').nth(0).locator('.done-btn').click();
  await p.waitForTimeout(600);

  // 5. calendar
  await p.goto(URL + '#/calendar');
  await p.waitForTimeout(300);
  check('calendar has 75 days', (await p.locator('.cal-cell:not(.empty)').count()) === 75);
  check('day 1 shows completed', await p.locator('.cal-cell').nth(0).evaluate((e) => e.classList.contains('st-done')));
  check('day 2 shows overridden Legs A', (await p.locator('.cal-cell').nth(1).locator('.cal-name-full').textContent()) === 'Legs A');
  await p.locator('.cal-cell').nth(0).click();
  check('calendar detail', (await p.textContent('.cal-detail')).includes('Completed'));
  await overflow('calendar');
  await shot('calendar');
  await p.click('.cal-detail a:has-text("View / edit log")');
  await p.waitForTimeout(200);
  check('calendar -> edit historical record', p.url().includes('#/workout/' + D1));

  // 6. analytics
  await p.goto(URL + '#/analytics');
  await p.waitForTimeout(500);
  const statText = await p.textContent('.stat-grid');
  const flat = statText.replace(/\s+/g, '');
  check('analytics totals match hand-computed (7 sets, 72 reps, 2,115 lb)', flat.includes('Completedsets7') && flat.includes('Totalreps72') && flat.includes('2,115lb'), flat);
  check('bar charts rendered', (await p.locator('.chart svg').count()) >= 2);
  await overflow('analytics');
  await shot('analytics');
  await p.click('.ex-row:has-text("Dumbbell chest press")');
  await p.waitForTimeout(500);
  check('exercise analytics line chart', (await p.locator('.chart-svg .series-line').count()) === 1);
  const pr = await p.textContent('.pr-list');
  check('PR heaviest 30 lb × 8', pr.includes('30 lb × 8'), pr);
  // tap chart
  const box = await p.locator('.chart-svg').boundingBox();
  await p.tap('.chart-svg', { position: { x: box.width - 20, y: 60 } });
  check('chart tooltip on tap', await p.isVisible('.chart-tip'));
  await shot('analytics-exercise');
  // filter by workout type pull -> nothing
  await p.goto(URL + '#/analytics');
  await p.waitForTimeout(200);
  await p.selectOption('.filter:has-text("Workout") select', 'legsA');
  await p.waitForTimeout(300);
  check('workout filter', (await p.textContent('.ex-table')).includes('Barbell squat') && !(await p.textContent('.ex-table')).includes('chest press'));

  // 7. library
  await p.goto(URL + '#/library');
  await p.waitForTimeout(200);
  await p.fill('input[type=search]', 'curl');
  await p.waitForTimeout(250);
  const libText = await p.textContent('.lib-list');
  check('library search', libText.includes('Hammer curl') && !libText.includes('Lat pulldown'));
  await overflow('library');
  await p.fill('input[type=search]', '');
  await p.click('button:has-text("Custom exercise")');
  await p.fill('dialog input >> nth=0', 'Cable crunch');
  await p.click('dialog button:has-text("Add exercise")');
  await p.waitForTimeout(300);
  check('custom exercise created', p.url().includes('#/library/custom-'));
  check('custom exercise has no stock illustration', (await p.locator('.il-svg').count()) === 0);
  await p.goto(URL + '#/library/db-chest-press');
  await p.waitForTimeout(300);
  check('exercise detail history', (await p.locator('.hist-item').count()) === 2);
  check('form guide shows start + finish illustrations', (await p.locator('.il-svg').count()) === 2);
  check('illustrations contain real drawn geometry', (await p.locator('.il-svg line, .il-svg circle').count()) > 20);
  await p.goto(URL + '#/workout/' + D1); await p.waitForTimeout(300);
  await p.locator('.ex-card').nth(1).locator('button:has-text("Form")').click();
  await p.waitForSelector('dialog[open] .il-svg');
  check('Form button opens illustrated guide in logger', (await p.locator('dialog[open] .il-svg').count()) === 2);
  await p.click('dialog[open] button:has-text("Close")');
  await p.goto(URL + '#/library/db-chest-press'); await p.waitForTimeout(300);
  await p.fill('.detail-grid textarea', 'Bench at 2nd notch');
  await p.waitForTimeout(700);
  await shot('exercise-detail');
  await overflow('exercise detail');

  // 8. habits
  await p.goto(URL + '#/habits');
  await p.waitForTimeout(200);
  await p.click('.habit:has-text("Reading")');
  await p.click('.habit:has-text("Sleep")');
  await p.reload(); await p.waitForTimeout(300);
  check('habits persisted', (await p.locator('.habit.on').count()) === 2);
  check('weekly summary', (await p.locator('.hw-cell.on').count()) >= 2);
  await overflow('habits');
  await shot('habits');

  // 9. settings: export / import
  await p.goto(URL + '#/settings');
  await p.waitForTimeout(200);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Export all data")')]);
  const jsonPath = `${OUT}/backup.json`; await dl.saveAs(jsonPath);
  const backup = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  check('JSON export contains sessions', backup.data.sessions.length === 4, `sessions=${backup.data.sessions.length}`);
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Export workouts")')]);
  const csvPath = `${OUT}/workouts.csv`; await dl2.saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  check('CSV export', csv.startsWith('date,challenge_day') && csv.includes('Dumbbell chest press'));
  await overflow('settings');
  await shot('settings');
  // import malformed
  fs.writeFileSync(`${OUT}/bad.json`, '{"hello":');
  let [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('button:has-text("Import backup")')]);
  await fc.setFiles(`${OUT}/bad.json`);
  await p.waitForTimeout(300);
  check('malformed import rejected', (await p.textContent('.toast-host')).includes('not valid JSON'));
  // delete all, then import (replace)
  await p.click('button:has-text("Delete all data")');
  await p.fill('dialog input', 'RESET');
  await p.click('dialog button:has-text("Delete everything")');
  await p.waitForTimeout(400);
  check('reset clears data', await p.isVisible('.setup-card'));
  await p.goto(URL + '#/settings');
  await p.waitForTimeout(200);
  [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('button:has-text("Import backup")')]);
  await fc.setFiles(jsonPath);
  await p.waitForSelector('dialog:has-text("Import backup")');
  await p.click('dialog button:has-text("Import")');
  await p.waitForTimeout(400);
  check('import restores sessions', (await p.textContent('.settings-section:has-text("Backup")')).includes('4 workout records'));
  // merge again: no duplicates
  [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('button:has-text("Import backup")')]);
  await fc.setFiles(jsonPath);
  await p.waitForSelector('dialog:has-text("Import backup")');
  await p.click('dialog button:has-text("Import")');
  await p.waitForTimeout(400);
  check('re-import merge avoids duplicates', (await p.textContent('.settings-section:has-text("Backup")')).includes('4 workout records'));
  await p.goto(URL + '#/library/db-chest-press'); await p.waitForTimeout(300);
  check('history intact after restore', (await p.locator('.hist-item').count()) === 2);

  // delete a workout + undo
  await p.goto(URL + '#/workout/' + D2); await p.waitForTimeout(200);
  await p.click('.workout-footer button:has-text("Delete")');
  await p.click('dialog button:has-text("Delete")');
  await p.waitForTimeout(300);
  check('delete record', (await p.textContent('.workout-page .page-title')).trim() === 'Pull');
  await p.click('.toast-action');
  await p.waitForTimeout(300);
  check('undo delete', (await p.textContent('.workout-page .page-title')).trim() === 'Legs A');

  // desktop screenshots
  const d = await b.newContext({ viewport: { width: 1440, height: 1000 }, storageState: await ctx.storageState() });
  const dp = await d.newPage();
  dp.on('pageerror', (e) => errs.push('desktop pageerror: ' + e.message));
  for (const r of ['', 'workout', 'calendar', 'analytics', 'library/db-chest-press', 'habits', 'settings']) {
    await dp.goto(URL + '#/' + r); await dp.waitForTimeout(400);
    await dp.screenshot({ path: `${OUT}/d-${r.replace('/', '-') || 'overview'}.png`, fullPage: true });
  }
  // narrow phone (360px) + light theme
  const n = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, storageState: await ctx.storageState() });
  const np = await n.newPage();
  np.on('pageerror', (e) => errs.push('narrow pageerror: ' + e.message));
  for (const r of ['', 'workout', 'calendar', 'analytics', 'library', 'habits', 'settings']) {
    await np.goto(URL + '#/' + r); await np.waitForTimeout(350);
    const o = await np.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`360px no overflow: ${r || 'overview'}`, o <= 0, `overflow=${o}`);
  }
  await np.goto(URL + '#/workout'); await np.waitForTimeout(300);
  await np.screenshot({ path: `${OUT}/n-workout.png` });
  await np.goto(URL + '#/settings'); await np.waitForTimeout(200);
  await np.click('.segmented button:has-text("Light")');
  await np.waitForTimeout(200);
  check('light theme applied', (await np.evaluate(() => document.documentElement.dataset.theme)) === 'light');
  await np.goto(URL + '#/analytics?ex=db-chest-press'); await np.waitForTimeout(500);
  await np.screenshot({ path: `${OUT}/n-light-analytics.png` });
  await np.goto(URL + '#/calendar'); await np.waitForTimeout(300);
  await np.screenshot({ path: `${OUT}/n-light-calendar.png` });
  check('no console/page errors', errs.length === 0, errs.join(' | '));
  console.log(results.join('\n'));
  await b.close();
})().catch((e) => { console.log(results.join('\n')); console.error('E2E CRASH:', e.message); process.exit(1); });
