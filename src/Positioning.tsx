import { useState } from 'react'
import { fmt, pct, topAnalogs, type StudyData } from './data'
import './explorer.css'

const metricLabels = {
  drawdown_cycle_pct: 'Cycle drawdown',
  drawdown_52w_pct: '52-week drawdown',
  pct_vs_sma200: 'Distance to 200 SMA',
  pct_vs_sma50: 'Distance to 50 SMA',
  days_below_sma200: 'Days below 200 SMA',
  rv20_ann_pct: '20-day realized volatility',
  vix_close: 'VIX close',
  calc_3d_pct: '3-day close return',
} as const

export function Positioning({ data, onSelect }: { data: StudyData; onSelect: (date: string) => void }) {
  const [withVix, setWithVix] = useState(false)
  const current = data.current_2026_12_18
  const event = current.event
  const historicalCount = data.events.filter(item => item.is_historical).length
  const vixCount = data.events.filter(item => item.is_historical && item.vix_close !== null).length
  const analogs = topAnalogs(data, withVix)

  return <div className="positioning-content">
    <div className="positioning-layout">
      <div className="panel positioning-panel">
        <div className="positioning-panel-heading">
          <div><span className="eyebrow">PRE-SIGNAL STATE</span><h3>Where this signal sits</h3></div>
          <span className="positioning-date">{event.date}</span>
        </div>
        <p className="positioning-caption">Percentile rank within historical signals. Rank measures the relative size of each reading. VIX uses available observations.</p>
        <div className="percentile-grid">
          {Object.entries(current.positioning_vs_history).map(([key, metric]) => {
            const name = key as keyof typeof metricLabels
            const value = (reading: number) => name === 'days_below_sma200' ? fmt(reading, Number.isInteger(reading) ? 0 : 1) : name === 'vix_close' ? fmt(reading) : pct(reading)
            return <div className="percentile-card" key={key}>
              <div className="percentile-card-top"><span>{metricLabels[name]}</span><strong>{value(metric.current_2026_12_18)}</strong></div>
              <div className="percentile-track" role="meter" aria-label={`${metricLabels[name]} historical percentile`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={metric.pct_rank_all_46}>
                <span className="percentile-fill" style={{ width: `${metric.pct_rank_all_46}%` }} />
                <span className="percentile-point" style={{ left: `${metric.pct_rank_all_46}%` }} />
              </div>
              <div className="percentile-scale"><span>0</span><b>{fmt(metric.pct_rank_all_46, 1)}th percentile</b><span>100</span></div>
              <details className="percentile-comparison">
                <summary>Compare outcome groups</summary>
                <dl>
                  <div><dt>Major Bottom median</dt><dd>{value(metric.median_major_bottom)}</dd></div>
                  <div><dt>Major Bottom IQR</dt><dd>{metric.iqr_major_bottom.map(value).join(' to ')}</dd></div>
                  <div><dt>Non-Bottom median</dt><dd>{value(metric.median_non_bottom)}</dd></div>
                  <div><dt>Non-Bottom IQR</dt><dd>{metric.iqr_non_bottom.map(value).join(' to ')}</dd></div>
                  <div><dt>Rank vs Major Bottoms</dt><dd>{fmt(metric.pct_rank_major_bottom, 1)}%</dd></div>
                  <div><dt>Rank vs Non-Bottoms</dt><dd>{fmt(metric.pct_rank_non_bottom, 1)}%</dd></div>
                </dl>
              </details>
            </div>
          })}
        </div>
      </div>

      <aside className="prove-it-panel">
        <span className="eyebrow">THE NEXT 10–21 TRADING DAYS</span>
        <h3>The prove-it checklist</h3>
        <p>Watch price defense and a reclaim of both moving averages. Reference levels are measured at the signal date.</p>
        <div className="prove-it-levels">
          {[
            ['01', 'Defend the signal-day low', event.signal_day_low, 'First line of price defense'],
            ['02', 'Hold the pre-3-day low', event.pre_3d_low, 'Deeper structural reference'],
            ['03', 'Reclaim the 50 SMA', event.sma50, `${pct(event.pct_vs_sma50)} at the signal close`],
            ['04', 'Reclaim the 200 SMA', event.sma200, `${pct(event.pct_vs_sma200)} at the signal close`],
          ].map(([number, label, level, hint]) => <div className="prove-it-level" key={number}>
            <span className="prove-it-number">{number}</span><div><span>{label}</span><strong>{fmt(Number(level))}</strong><small>{hint}</small></div>
          </div>)}
        </div>
        <div className="prove-it-status"><span className="pending-dot" />Forward outcomes are pending</div>
        <button className="positioning-detail-link" onClick={() => onSelect(event.date)}>Inspect the current signal <span aria-hidden="true">↗</span></button>
      </aside>
    </div>

    <div className="panel analog-panel">
      <div className="analog-heading"><div><span className="eyebrow">QUANTITATIVE NEIGHBORS</span><h3>Closest historical analogs</h3></div>
        <div className="segmented" aria-label="Analog model">
          <button aria-pressed={!withVix} onClick={() => setWithVix(false)}>State variables · {historicalCount}</button>
          <button aria-pressed={withVix} onClick={() => setWithVix(true)}>Include VIX · {vixCount}</button>
        </div>
      </div>
      <p className="positioning-caption">{withVix ? `Standardized Euclidean distance including VIX, restricted to the ${vixCount} historical signals with VIX observations.` : `${current.analog_method_all_46}.`} Lower distance means a closer state match.</p>
      <div className="table-wrap"><table className="analog-table"><caption className="sr-only">Top {analogs.length} quantitative analogs {withVix ? 'including VIX' : 'using five state variables'}</caption>
        <thead><tr><th>Rank / date</th><th>Market era</th><th>Outcome</th><th>Distance</th><th>+63d</th><th>+126d</th><th>+252d</th></tr></thead>
        <tbody>{analogs.map((analog, index) => <tr key={analog.date}>
          <td><span className="analog-rank">{String(index + 1).padStart(2, '0')}</span><button className="date-button" onClick={() => onSelect(analog.date)}>{analog.date}<span aria-hidden="true"> ↗</span></button></td>
          <td>{analog.era}</td><td><span className={`outcome-badge ${analog.outcome_bucket === 'Major Bottom' ? 'outcome-bottom' : 'outcome-other'}`}>{analog.outcome_bucket}</span></td><td>{fmt(analog.distance, 3)}</td>
          {([analog.fwd_63d, analog.fwd_126d, analog.fwd_252d]).map((value, i) => <td className={value > 0 ? 'positive' : value < 0 ? 'negative' : ''} key={i}>{pct(value)}</td>)}
        </tr>)}</tbody>
      </table></div>
    </div>
  </div>
}
