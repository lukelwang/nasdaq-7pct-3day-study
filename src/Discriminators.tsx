import { useState } from 'react';
import type { EventRecord, StudyData } from './data';
import './matrix.css';

type Comparison = StudyData['discriminators']['deduplicated_episodes_20d'][number];
type Distribution = { n: number; mean: number; median: number; hit_rate_pct: number; q25: number; q75: number; iqr: number; min: number; max: number };
const features = ['vix_close', 'drawdown_cycle_pct', 'pct_vs_sma200', 'rv20_ann_pct', 'days_below_sma200', 'fwd_10d'];
const isDistribution = (value: Comparison['major_bottom']): value is Distribution => typeof value.median === 'number';

function RangeComparison({ item }: { item: Comparison }) {
  const bottom = item.major_bottom, other = item.non_bottom_combined;
  if (!isDistribution(bottom) || !isDistribution(other)) return null;
  const isPct = item.feature.endsWith('_pct') || item.feature.startsWith('pct_') || item.feature.startsWith('fwd_');
  const format = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(2)}${isPct ? '%' : ''}`;
  const min = Math.min(bottom.min, other.min), max = Math.max(bottom.max, other.max);
  const position = (value: number) => 4 + (value - min) / (max - min || 1) * 92;
  return <article className="panel discriminator-card">
    <h3>{item.label}</h3>
    <div className="discriminator-range" aria-label={`${item.label}: interquartile ranges and medians`}>
      {[{ label: 'Major Bottom', stats: bottom, className: 'discriminator-bottom' }, { label: 'Non-Bottom', stats: other, className: 'discriminator-nonbottom' }].map(({ label, stats, className }) => <div className={`range-row ${className}`} key={label}>
        <div className="range-row-label"><span>{label} <small>n={stats.n}</small></span><strong>{format(stats.median)}</strong></div>
        <div className="range-track" title={`${label}: median ${format(stats.median)}, Q25 ${format(stats.q25)}, Q75 ${format(stats.q75)}`}>
          <span className="range-line" style={{ left: `${position(stats.min)}%`, width: `${position(stats.max) - position(stats.min)}%` }} />
          <span className="range-iqr" style={{ left: `${position(stats.q25)}%`, width: `${position(stats.q75) - position(stats.q25)}%` }} />
          <span className="range-median" style={{ left: `${position(stats.median)}%` }} />
        </div>
        <small className="range-values">IQR {format(stats.q25)} to {format(stats.q75)}</small>
      </div>)}
    </div>
    <div className="range-axis"><span>{format(min)}</span><span>{format(max)}</span></div>
  </article>;
}

export function Discriminators({ data }: { data: StudyData }) {
  const [dedup, setDedup] = useState(true);
  const comparisons = dedup ? data.discriminators.deduplicated_episodes_20d : data.discriminators.all_46;
  const defense = comparisons.find(item => item.feature === 'held_signal_low_21d_pct')!;
  const rows: EventRecord[] = data.events.filter(row => row.is_historical && (!dedup || row.is_episode_first));
  const groups = [{ label: 'Major Bottom', stats: defense.major_bottom, className: 'discriminator-bottom', events: rows.filter(row => row.outcome_bucket === 'Major Bottom') }, { label: 'Non-Bottom combined', stats: defense.non_bottom_combined, className: 'discriminator-nonbottom', events: rows.filter(row => row.outcome_bucket !== 'Major Bottom') }];
  return <div className="discriminators-content">
    <div className="controls discriminator-controls">
      <div className="segmented" aria-label="Discriminator sample">
        <button aria-pressed={!dedup} className={!dedup ? 'active' : ''} onClick={() => setDedup(false)}>All {data.summary_stats.all_46.count} signals</button>
        <button aria-pressed={dedup} className={dedup ? 'active' : ''} onClick={() => setDedup(true)}>Deduplicated {data.summary_stats.deduplicated_episodes_20d.count} episodes</button>
      </div>
      <div className="discriminator-legend"><span className="discriminator-bottom-dot" />Major Bottom <span className="discriminator-nonbottom-dot" />Non-Bottom combined</div>
    </div>
    <article className="panel defense-panel">
      <div className="defense-copy"><span className="matrix-eyebrow">Post-signal confirmation</span><h3>Did the signal-day low hold?</h3><p>{defense.label}</p><span className="defense-gap">{'+' + defense.median_diff_bottom_minus_nonbottom.toFixed(1)} pp <small>difference between outcome groups</small></span></div>
      <div className="defense-bars">{groups.map(({ label, stats, className, events }) => typeof stats.rate_pct === 'number' && <div className={`defense-row ${className}`} key={label}>
        <div><span>{label}</span><strong>{stats.rate_pct.toFixed(1)}%</strong></div>
        <div className="defense-track"><span style={{ width: `${stats.rate_pct}%` }} /></div>
        <small>{events.filter(row => row.held_signal_low_21d).length} / {stats.n} held · n={stats.n}</small>
      </div>)}</div>
    </article>
    <div className="discriminator-grid">{features.map(feature => {
      const item = comparisons.find(entry => entry.feature === feature);
      return item ? <RangeComparison key={feature} item={item} /> : null;
    })}</div>
    <p className="matrix-footnote">Bars show the middle half of observations (Q25–Q75). The mark is the median and the line spans min–max. Each card uses its own scale. Non-Bottom combines Tradable Rally then Roll and Rollover / Chop. Source: discriminators in the study dataset.</p>
    <p className="matrix-footnote">{data.metadata.data_caveats.find(caveat => caveat.startsWith('VIX'))}</p>
  </div>;
}
