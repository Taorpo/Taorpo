// Exercise performance panel: PRs, trend, charts and the session-by-session
// record. Used by the Library detail page and by Analytics.

import { h, icon } from '../lib/dom.js';
import { WORKOUTS } from '../data/program.js';
import { formatDate, formatShort } from '../lib/dates.js';
import { fmtNum, fmtCompact, fmtSet, plural } from '../lib/format.js';
import { exerciseHistory, personalRecords, trendSummary } from '../model/analytics.js';
import { programInfo } from '../model/program.js';
import { lineChart } from './charts.js';
import { statTile, emptyState, segmented } from './components.js';

export function exercisePanel(store, exercise, sessions, { unit, startDate, showHistory = true } = {}) {
  const weighted = exercise.weighted !== false;
  const hist = exerciseHistory(sessions, exercise.id, unit, { weighted });
  const wrap = h('div', { class: 'stack' });
  if (!hist.length) {
    wrap.append(h('section', { class: 'card' }, emptyState('chart', 'No logged sessions yet', `Complete a set of ${exercise.name} and its history, records and charts will appear here.`)));
    return wrap;
  }
  const pr = personalRecords(hist, { weighted });
  const trend = trendSummary(hist, { weighted });
  const last = hist[hist.length - 1];
  const totalSets = hist.reduce((a, r) => a + r.setCount, 0);
  const totalReps = hist.reduce((a, r) => a + r.reps, 0);
  const totalVol = weighted ? hist.reduce((a, r) => a + (r.volume || 0), 0) : null;

  wrap.append(h('div', { class: 'stat-grid' },
    statTile('Sessions logged', String(hist.length), `Last ${formatDate(last.date)}`),
    weighted && pr.heaviest ? statTile('Heaviest set', `${fmtNum(pr.heaviest.weight)} ${unit}`, `× ${pr.heaviest.reps} · ${formatDate(pr.heaviest.date)}`) : statTile('Most reps in a set', String(pr.mostReps.reps), formatDate(pr.mostReps.date)),
    statTile('Completed sets', String(totalSets), `${fmtCompact(totalReps)} reps total`),
    weighted ? statTile('Total volume', `${fmtCompact(totalVol)} ${unit}`, pr.bestVolume ? `Best session ${fmtCompact(pr.bestVolume.volume)} ${unit}` : null) : statTile('Best session reps', String(pr.mostSessionReps.reps), formatDate(pr.mostSessionReps.date))));

  if (trend) {
    const fmt = (v) => (trend.metric === 'topWeight' ? `${fmtNum(v)} ${unit}` : `${v} reps`);
    const what = trend.metric === 'topWeight' ? 'Top working weight' : 'Total reps per session';
    wrap.append(h('p', { class: 'trend-line' }, icon('chart', 16),
      `${what}: ${fmt(trend.from)} on ${formatDate(trend.fromDate)} → ${fmt(trend.to)} on ${formatDate(trend.toDate)} across ${trend.sessions} sessions.`));
  }

  // Charts — one metric at a time, chosen with a segmented control.
  const metrics = weighted
    ? [{ value: 'top', label: 'Top weight' }, { value: 'volume', label: 'Volume' }, { value: 'reps', label: 'Total reps' }]
    : [{ value: 'reps', label: 'Total reps' }, { value: 'max', label: 'Best set' }];
  let metric = metrics[0].value;
  const chartHost = h('div', { class: 'chart-host' });
  const caption = h('p', { class: 'chart-caption' });
  const drawChart = () => {
    const rows = hist.filter((r) => (metric === 'top' ? r.topWeight != null : metric === 'volume' ? r.volume != null : true));
    const pts = rows.map((r) => {
      const info = programInfo(startDate, r.date);
      const sub = [WORKOUTS[r.workoutKey]?.short, info.inProgram ? `Day ${info.day}` : null].filter(Boolean).join(' · ');
      if (metric === 'top') return { label: formatShort(r.date), value: r.topWeight, display: `${fmtNum(r.topWeight)} ${unit} × ${r.topWeightReps}`, sub };
      if (metric === 'volume') return { label: formatShort(r.date), value: r.volume, display: `${fmtCompact(r.volume)} ${unit}`, sub };
      if (metric === 'max') return { label: formatShort(r.date), value: r.maxReps, display: `${r.maxReps} reps`, sub };
      return { label: formatShort(r.date), value: r.reps, display: `${r.reps} reps · ${r.setCount} sets`, sub };
    });
    caption.textContent = {
      top: `Heaviest completed set per session (${unit}). Hover or tap a point for details.`,
      volume: `Weight × reps summed over completed sets each session (${unit}).`,
      reps: 'Total completed reps each session.',
      max: 'Most reps in a single set each session.',
    }[metric];
    chartHost.replaceChildren(pts.length ? lineChart({ points: pts, ariaLabel: `${exercise.name} — ${metrics.find((m) => m.value === metric).label} by session` }) : h('p', { class: 'muted' }, 'No data for this metric.'));
  };
  drawChart();
  wrap.append(h('section', { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Progress'), segmented(metrics, metric, (v) => { metric = v; drawChart(); }, { ariaLabel: 'Chart metric', small: true })),
    chartHost, caption,
    hist.some((r) => r.substitutedFor) ? h('p', { class: 'muted small' }, 'Some sessions were logged as a substitute in another program slot; they are shown here because the same exercise was performed.') : null));

  if (pr) {
    const rows = [];
    if (weighted && pr.heaviest) rows.push(['Heaviest weight', `${fmtNum(pr.heaviest.weight)} ${unit} × ${pr.heaviest.reps}`, pr.heaviest.date]);
    rows.push(['Most reps in a set', `${pr.mostReps.reps}${weighted && pr.mostReps.weight != null ? ` @ ${fmtNum(pr.mostReps.weight)} ${unit}` : ''}`, pr.mostReps.date]);
    if (weighted && pr.bestVolume) rows.push(['Highest session volume', `${fmtCompact(pr.bestVolume.volume)} ${unit}`, pr.bestVolume.date]);
    rows.push(['Most reps in a session', String(pr.mostSessionReps.reps), pr.mostSessionReps.date]);
    wrap.append(h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Personal records')),
      h('div', { class: 'pr-list' }, rows.map(([k, v, d]) => h('div', { class: 'pr-row' }, icon('trophy', 16), h('span', { class: 'grow' }, k), h('strong', null, v), h('a', { class: 'muted small', href: `#/workout/${d}` }, formatDate(d))))),
      h('p', { class: 'muted small' }, 'Records describe what you have done. They are not targets — progress when technique, comfort and recovery allow.')));
  }

  if (showHistory) {
    wrap.append(h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', { class: 'card-title' }, 'Session history'), h('span', { class: 'muted small' }, `${hist.length} sessions`)),
      h('div', { class: 'hist-list' }, hist.slice().reverse().map((r) => {
        const info = programInfo(startDate, r.date);
        return h('div', { class: 'hist-item' },
          h('div', { class: 'hist-date' },
            h('a', { href: `#/workout/${r.date}` }, formatDate(r.date, { weekday: true, year: true })),
            h('span', { class: 'muted' }, ` · ${[WORKOUTS[r.workoutKey]?.short, info.inProgram ? `Day ${info.day}` : null].filter(Boolean).join(' · ')}`)),
          h('div', { class: 'hist-sets' }, r.sets.map((s, i) => h('span', { class: 'chip' }, `${i + 1}: ${fmtSet(s, unit, weighted)}`))),
          h('div', { class: 'hist-meta muted small' }, [
            plural(r.setCount, 'set'), plural(r.reps, 'rep'),
            r.volume != null ? `${fmtCompact(r.volume)} ${unit} volume` : null,
          ].filter(Boolean).join(' · ')),
          r.notes ? h('p', { class: 'note-quote' }, r.notes) : null,
          r.sets.some((s) => s.note) ? h('ul', { class: 'set-notes' }, r.sets.map((s, i) => (s.note ? h('li', null, `Set ${i + 1}: ${s.note}`) : null))) : null);
      }))));
  }
  return wrap;
}
