import { useState } from 'react';
import type { EventRecord, StudyData } from './data';
import './matrix.css';

type Stats = { n: number; mean: number; median: number; hit_rate_pct: number; q25: number; q75: number; iqr: number; min: number; max: number };
type Summary = { count: number; horizons: Record<string, Stats>; mfe_mae: Record<string, Stats>; undercut_rates: { undercut_signal_low_252d_pct: number; undercut_3d_low_252d_pct: number; undercut_3d_close_252d_pct: number; median_days_to_undercut_signal_low: number | null; median_days_to_undercut_3d_low: number | null } };
const signed = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
const pct = (v: number) => `${v.toFixed(1)}%`;
const tone = (v: number) => v >= 0 ? 'positive' : 'negative';
const heat = (v: number) => `rgba(${v >= 0 ? '32,117,99' : '168,89,69'},${.025 + Math.min(Math.abs(v) / 80, 1) * .12})`;
const hitHeat = (v: number) => `rgba(${v >= 50 ? '32,117,99' : '168,89,69'},${.03 + (v >= 50 ? v : 100 - v) / 900})`;
const round = (v: number, digits = 2) => Number(v.toFixed(digits));
const days = (v: number | null) => v === null ? '—' : v.toLocaleString();

function quantile(values: number[], p: number) {
  const i = (values.length - 1) * p;
  const lo = Math.floor(i);
  return values[lo] + (values[Math.ceil(i)] - values[lo]) * (i - lo);
}

// The JSON publishes only all-signal outcome summaries. Dedup outcome splits
// use the same linear percentile definition on the JSON's rounded event values.
export function deriveOutcomeSummary(rows: EventRecord[], template: Summary): Summary {
  const field = (key: string) => rows.map(row => row[key as keyof EventRecord]).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b);
  const summarize = (keys: string[]) => Object.fromEntries(keys.map(key => {
    const values = field(key);
    const q25 = quantile(values, .25), q75 = quantile(values, .75);
    return [key, { n: values.length, mean: round(values.reduce((a, b) => a + b, 0) / values.length), median: round(quantile(values, .5)), hit_rate_pct: round(values.filter(v => v > 0).length / values.length * 100, 1), q25: round(q25), q75: round(q75), iqr: round(q75 - q25), min: values[0], max: values.at(-1)! }];
  }));
  const rate = (key: keyof EventRecord) => round(rows.filter(row => row[key] === true).length / rows.length * 100, 1);
  const medianDays = (key: string) => { const values = field(key); return values.length ? round(quantile(values, .5)) : null; };
  return { count: rows.length, horizons: summarize(Object.keys(template.horizons)), mfe_mae: summarize(Object.keys(template.mfe_mae)), undercut_rates: {
    undercut_signal_low_252d_pct: rate('undercut_signal_low_252d'),
    undercut_3d_low_252d_pct: rate('undercut_3d_low_252d'),
    undercut_3d_close_252d_pct: rate('undercut_3d_close_252d'),
    median_days_to_undercut_signal_low: medianDays('days_to_undercut_signal_low'),
    median_days_to_undercut_3d_low: medianDays('days_to_undercut_3d_low'),
  } };
}

function StatsTable({ rows, label }: { rows: [string, Stats][]; label: string }) {
  return <div className="table-wrap matrix-table"><table aria-label={label}>
    <thead><tr><th scope="col">{label}</th><th scope="col">n</th><th scope="col">Mean</th><th scope="col">Median</th><th scope="col">Hit rate</th><th scope="col">Q25</th><th scope="col">Q75</th><th scope="col">IQR</th><th scope="col">Min</th><th scope="col">Max</th></tr></thead>
    <tbody>{rows.map(([key, stats]) => <tr key={key}>
      <th scope="row">{key}</th><td>{stats.n}</td>
      <td className={tone(stats.mean)} style={{ backgroundColor: heat(stats.mean) }}>{signed(stats.mean)}</td><td className={`matrix-median ${tone(stats.median)}`} style={{ backgroundColor: heat(stats.median) }}>{signed(stats.median)}</td>
      <td style={{ backgroundColor: hitHeat(stats.hit_rate_pct) }}>{pct(stats.hit_rate_pct)}</td>
      <td>{signed(stats.q25)}</td><td>{signed(stats.q75)}</td><td>{stats.iqr.toFixed(2)} pp</td><td className={tone(stats.min)}>{signed(stats.min)}</td><td className={tone(stats.max)}>{signed(stats.max)}</td>
    </tr>)}</tbody>
  </table></div>;
}

export function Matrix({ data }: { data: StudyData }) {
  const [dedup, setDedup] = useState(false);
  const [mode, setMode] = useState<'overall' | 'up' | 'outcome'>('overall');
  const [upGroup, setUpGroup] = useState(() => Object.keys(data.summary_stats.by_up_days)[0]);
  const [outcomeGroup, setOutcomeGroup] = useState(() => Object.keys(data.summary_stats.by_outcome_bucket)[0]);
  const breakdown = mode === 'overall' ? 'all' : mode === 'up' ? `up:${upGroup}` : `outcome:${outcomeGroup}`;
  const base = dedup ? data.summary_stats.deduplicated_episodes_20d : data.summary_stats.all_46;
  let summary: Summary = base;
  const isOutcome = breakdown.startsWith('outcome:');
  if (breakdown.startsWith('up:')) {
    const groups = dedup ? data.summary_stats.by_up_days_dedup : data.summary_stats.by_up_days;
    summary = groups[breakdown.slice(3) as keyof typeof groups];
  } else if (isOutcome) {
    const outcome = breakdown.slice(8) as keyof StudyData['summary_stats']['by_outcome_bucket'];
    summary = dedup
      ? deriveOutcomeSummary(data.events.filter(row => row.is_historical && row.is_episode_first && row.outcome_bucket === outcome), base)
      : data.summary_stats.by_outcome_bucket[outcome];
  }
  const rates = summary.undercut_rates;
  const riskRows = Object.entries(summary.mfe_mae).map(([key, stats]): [string, Stats] => [key.replace('mfe_', 'MFE · ').replace('mae_', 'MAE · ').replace('intraday_', 'Intraday · ').replace('close_', 'Close · '), stats]);
  return <div className="matrix-content">
    <div className="controls matrix-controls">
      <div className="segmented" aria-label="Return matrix sample">
        <button aria-pressed={!dedup} className={!dedup ? 'active' : ''} onClick={() => setDedup(false)}>All {data.summary_stats.all_46.count} signals</button>
        <button aria-pressed={dedup} className={dedup ? 'active' : ''} onClick={() => setDedup(true)}>Deduplicated {data.summary_stats.deduplicated_episodes_20d.count} episodes</button>
      </div>
      <span className="matrix-n">n = {summary.count}</span>
    </div>
    <div className="controls matrix-breakdowns">
      <div className="segmented" aria-label="Return matrix breakdown">
        {([{ key: 'overall', label: 'Overall' }, { key: 'up', label: 'Up-days' }, { key: 'outcome', label: 'Outcome bucket' }] as const).map(tab => <button key={tab.key} aria-pressed={mode === tab.key} className={mode === tab.key ? 'active' : ''} onClick={() => setMode(tab.key)}>{tab.label}</button>)}
      </div>
      {mode !== 'overall' && <label className="matrix-select">Breakdown<select value={breakdown} onChange={e => mode === 'up' ? setUpGroup(e.target.value.slice(3)) : setOutcomeGroup(e.target.value.slice(8))}>
        {mode === 'up'
          ? Object.keys(data.summary_stats.by_up_days).map(key => <option key={key} value={`up:${key}`}>{key.replace('_of_', '/')} up-days</option>)
          : Object.keys(data.summary_stats.by_outcome_bucket).map(key => <option key={key} value={`outcome:${key}`}>{key}</option>)}
      </select></label>}
    </div>
    <div className="panel matrix-panel">
      <div className="matrix-caption"><h3>Forward returns</h3><span>From signal-day close · trading days</span></div>
      <StatsTable rows={Object.entries(summary.horizons).map(([key, stats]) => [key.replace('fwd_', '+'), stats])} label="Horizon" />
      <p className="matrix-footnote">Hit rate = returns above zero. IQR = Q75 − Q25 in percentage points. {dedup && isOutcome ? 'Source: derived from historical episode-first JSON event records using linear-interpolated percentiles. Event values are rounded in the source.' : 'Source: published summary_stats in the study dataset.'}</p>
    </div>
    <div className="matrix-undercuts">
      <article className="panel"><span className="matrix-eyebrow">Signal-day low undercut</span><strong>{pct(rates.undercut_signal_low_252d_pct)}</strong><p>Within +252 trading days</p><small>{days(rates.median_days_to_undercut_signal_low)} days · median time among undercuts</small></article>
      <article className="panel"><span className="matrix-eyebrow">Pre-signal 3-day low undercut</span><strong>{pct(rates.undercut_3d_low_252d_pct)}</strong><p>Within +252 trading days</p><small>{days(rates.median_days_to_undercut_3d_low)} days · median time among undercuts</small></article>
      <article className="panel"><span className="matrix-eyebrow">Pre-signal 3-day close undercut</span><strong>{pct(rates.undercut_3d_close_252d_pct)}</strong><p>Within +252 trading days</p><small>Close-based comparison</small></article>
    </div>
    <details className="panel matrix-risk" open>
      <summary>Excursion & risk detail <span>Close and intraday MFE / MAE</span></summary>
      <p className="matrix-footnote">MFE = maximum favorable excursion; MAE = maximum adverse excursion, each relative to signal-day close. Expand the distribution beyond the endpoint return.</p>
      <StatsTable rows={riskRows} label="Excursion / window" />
      <p className="matrix-footnote">{data.metadata.data_caveats[0]}</p>
    </details>
  </div>;
}
