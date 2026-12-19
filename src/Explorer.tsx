import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { filterEvents, fmt, pct, sortEvents, type EventRecord, type StudyData } from './data'
import { MiniPath } from './EventStudy'
import './explorer.css'

const forwardColumns = [
  ['fwd_1d', '+1d'], ['fwd_5d', '+5d'], ['fwd_10d', '+10d'], ['fwd_21d', '+21d'],
  ['fwd_42d', '+42d'], ['fwd_63d', '+63d'], ['fwd_126d', '+126d'], ['fwd_252d', '+252d'],
] as const

function ReturnValue({ value }: { value: number | null | undefined }) {
  return <span className={value != null && value > 0 ? 'positive' : value != null && value < 0 ? 'negative' : ''}>{pct(value)}</span>
}

function Flag({ value, positiveWhenTrue = false }: { value: boolean | null; positiveWhenTrue?: boolean }) {
  return <span className={value === null ? 'pending-flag' : value === positiveWhenTrue ? 'positive' : 'negative'}>{value === null ? 'Pending' : value ? 'Yes' : 'No'}</span>
}

function EpisodeDetail({ event, data, onClose }: { event: EventRecord; data: StudyData; onClose: () => void }) {
  const exactMetrics = [
    ['Close', fmt(event.close)], ['Open', fmt(event.open)], ['High', fmt(event.high)], ['Low', fmt(event.low)],
    ['3-day return (calculated)', pct(event.calc_3d_pct)], ["3-day return (Mike's table)", pct(event.mike_3d_pct)],
    ['Difference (percentage points)', fmt(event.diff_3d_pct)], ['Up days / 3 (calculated)', `${event.calc_up_days}/3`],
    ["Up days / 3 (Mike's table)", `${event.mike_up_days}/3`], ['50 SMA', fmt(event.sma50)], ['Distance to 50 SMA', pct(event.pct_vs_sma50)],
    ['200 SMA', fmt(event.sma200)], ['Distance to 200 SMA', pct(event.pct_vs_sma200)], ['Cycle drawdown', pct(event.drawdown_cycle_pct)],
    ['52-week drawdown', pct(event.drawdown_52w_pct)], ['Days below 200 SMA', fmt(event.days_below_sma200, 0)],
    ['Realized volatility (20d ann.)', pct(event.rv20_ann_pct)], ['VIX close', event.vix_close === null ? 'Unavailable' : fmt(event.vix_close)],
    ['Signal-day low', fmt(event.signal_day_low)], ['Pre-3-day low', fmt(event.pre_3d_low)],
  ]

  return <article className="panel episode-detail" tabIndex={-1} aria-label={`Episode detail ${event.date}`}>
    <div className="episode-detail-heading"><div><span className="eyebrow">EPISODE {event.episode_id} · {event.is_episode_first ? 'FIRST SIGNAL' : 'FOLLOW-ON SIGNAL'}</span><h3>{event.date}<span className={`outcome-badge ${event.outcome_bucket === 'Major Bottom' ? 'outcome-bottom' : 'outcome-other'}`}>{event.outcome_bucket}</span></h3><p>{event.era}</p></div><button className="close-detail" onClick={onClose} aria-label="Close episode detail">Close <span aria-hidden="true">×</span></button></div>
    <blockquote className="mike-note"><span>MIKE WEBSTER’S VERBATIM NOTE</span><p>“{event.mike_notes}”</p></blockquote>
    {forwardColumns.some(([key]) => event[key] === null) && <p className="episode-caveat">Forward return observations are pending. Em dashes denote missing data.</p>}
    {!event.has_intraday_hl && <p className="episode-caveat">Intraday high/low observations are unavailable for this signal. {event.high === event.close && event.low === event.close && 'Both recorded levels equal the close.'}</p>}
    <div className="episode-chart"><MiniPath event={event} data={data} /></div>
    <h4 className="detail-subheading">Exact signal metrics</h4>
    <dl className="episode-metrics">{exactMetrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <h4 className="detail-subheading">Forward close returns</h4>
    <div className="episode-forward">{forwardColumns.map(([key, label]) => <div key={key}><span>{label}</span><strong><ReturnValue value={event[key]} /></strong></div>)}</div>
    <h4 className="detail-subheading">Excursions from the signal close</h4>
    <div className="table-wrap"><table className="episode-risk-table"><caption className="sr-only">Maximum favorable and adverse excursions</caption><thead><tr><th>Window</th><th>Close MFE</th><th>Close MAE</th><th>Intraday MFE</th><th>Intraday MAE</th></tr></thead>
      <tbody>{(['1m', '3m', '6m', '1y'] as const).map(window => <tr key={window}><th>{window}</th>{(['mfe_close', 'mae_close', 'mfe_intraday', 'mae_intraday'] as const).map(metric => <td key={metric}><ReturnValue value={event[`${metric}_${window}`]} /></td>)}</tr>)}</tbody>
    </table></div>
    <h4 className="detail-subheading">Price defense & replication flags</h4>
    <dl className="episode-flags">
      <div><dt>Held signal-day low · first 21d</dt><dd><Flag value={event.held_signal_low_21d} positiveWhenTrue /></dd></div>
      <div><dt>Undercut signal-day low · within 252d</dt><dd><Flag value={event.undercut_signal_low_252d} />{event.days_to_undercut_signal_low !== null && <small>Day {event.days_to_undercut_signal_low}</small>}</dd></div>
      <div><dt>Undercut pre-3-day low · within 252d</dt><dd><Flag value={event.undercut_3d_low_252d} />{event.days_to_undercut_3d_low !== null && <small>Day {event.days_to_undercut_3d_low}</small>}</dd></div>
      <div><dt>Undercut pre-3-day close · within 252d</dt><dd><Flag value={event.undercut_3d_close_252d} />{event.days_to_undercut_3d_close !== null && <small>Day {event.days_to_undercut_3d_close}</small>}</dd></div>
      <div><dt>Below both SMAs at signal close</dt><dd><Flag value={event.under_both_at_t} positiveWhenTrue /></dd></div>
      <div><dt>Below both SMAs at t−3</dt><dd><Flag value={event.under_both_at_t_minus_3} positiveWhenTrue /></dd></div>
      <div><dt>Below both SMAs throughout all 3 days</dt><dd><Flag value={event.under_both_all_3_days} positiveWhenTrue /></dd></div>
      <div><dt>Episode first · 20d / 42d / 63d cooldown</dt><dd>{[event.is_episode_first, event.is_episode_first_42d, event.is_episode_first_63d].map((value, index) => <span key={index}>{index > 0 ? ' / ' : ''}{value ? 'Yes' : 'No'}</span>)}</dd></div>
    </dl>
    <p className="objective-outcome"><span>Objective outcome</span>{event.objective_outcome}</p>
  </article>
}

export function Explorer({ data, selectedDate, onSelect, onClose }: { data: StudyData; selectedDate: string | null; onSelect: (date: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [era, setEra] = useState('All')
  const [outcome, setOutcome] = useState('All')
  const [upDays, setUpDays] = useState('All')
  const [episodeFirst, setEpisodeFirst] = useState(false)
  const [sortKey, setSortKey] = useState<keyof EventRecord>('date')
  const [direction, setDirection] = useState<'asc' | 'desc'>('asc')
  const [scrollRequest, setScrollRequest] = useState(0)
  const detailRef = useRef<HTMLDivElement>(null)
  const trigger = useRef<{ date: string; button: HTMLButtonElement } | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (scrollRequest) {
      detailRef.current?.querySelector('article')?.focus({ preventScroll: true })
      detailRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    }
  }, [scrollRequest])
  useLayoutEffect(() => {
    if (selectedDate === null && trigger.current) {
      const button = trigger.current.button
      if (button.isConnected) button.focus()
      else searchRef.current?.focus()
    }
    if (trigger.current?.date !== selectedDate) trigger.current = null
  }, [selectedDate])
  const rows = useMemo(() => sortEvents(filterEvents(data.events, { query, era, outcome, upDays, episodeFirst }), sortKey, direction), [data.events, query, era, outcome, upDays, episodeFirst, sortKey, direction])
  const selected = data.events.find(event => event.date === selectedDate)
  const eras = [...new Set(data.events.map(event => event.era))]
  const outcomes = [...new Set(data.events.map(event => event.outcome_bucket))]
  const upDayOptions = [...new Set(data.events.map(event => event.calc_up_days))].sort((a, b) => b - a)
  const columns: [keyof EventRecord, string][] = [
    ['date', 'Signal date'], ['era', 'Era'], ['calc_3d_pct', '3-day %'], ['calc_up_days', 'Up days'], ['outcome_bucket', 'Outcome'],
    ['vix_close', 'VIX'], ['drawdown_cycle_pct', 'Cycle DD'], ...forwardColumns.map(([key, label]): [keyof EventRecord, string] => [key, label]),
  ]
  function sort(key: keyof EventRecord) { setSortKey(key); setDirection(key === sortKey && direction === 'asc' ? 'desc' : 'asc') }
  function reset() { setQuery(''); setEra('All'); setOutcome('All'); setUpDays('All'); setEpisodeFirst(false) }
  function selectRow(date: string, button: HTMLButtonElement | null) {
    trigger.current = button ? { date, button } : null
    onSelect(date)
    setScrollRequest(value => value + 1)
  }


  return <div className="explorer-content">
    {selected && <div className="episode-detail-anchor" ref={detailRef}><EpisodeDetail key={selected.date} event={selected} data={data} onClose={onClose} /></div>}
    <div className="panel explorer-panel">
      <div className="explorer-toolbar">
        <label className="explorer-search"><span>Search the record</span><input ref={searchRef} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Date, era or Mike’s note…" /></label>
        <label><span>Market era</span><select value={era} onChange={event => setEra(event.target.value)}><option value="All">All eras</option>{eras.map(value => <option key={value}>{value}</option>)}</select></label>
        <label><span>Outcome bucket</span><select value={outcome} onChange={event => setOutcome(event.target.value)}><option value="All">All outcomes</option>{outcomes.map(value => <option key={value}>{value}</option>)}<option value="Non-Bottom Combined">Non-Bottom Combined</option></select></label>
        <label><span>Up days / 3</span><select value={upDays} onChange={event => setUpDays(event.target.value)}><option value="All">All up-days</option>{upDayOptions.map(value => <option key={value} value={String(value)}>{value}/3</option>)}</select></label>
      </div>
      <div className="explorer-table-meta"><label className="episode-only"><input type="checkbox" checked={episodeFirst} onChange={event => setEpisodeFirst(event.target.checked)} />Episode-first only · 20d cooldown</label><div><span aria-live="polite">{rows.length} of {data.events.length} dates</span><button className="reset-filters" onClick={reset}>Reset filters</button></div></div>
      <div className="table-wrap explorer-table-wrap"><table className="explorer-table" id="date-explorer-table"><caption className="sr-only">All signal dates. Select a date to inspect its episode. Sort by any column heading.</caption>
        <thead><tr>{columns.map(([key, label]) => <th key={key} aria-sort={sortKey === key ? direction === 'asc' ? 'ascending' : 'descending' : 'none'}><button onClick={() => sort(key)}>{label}<span aria-hidden="true">{sortKey === key ? direction === 'asc' ? ' ↑' : ' ↓' : ' ↕'}</span></button></th>)}</tr></thead>
        <tbody>{rows.map(event => <tr key={event.date} data-testid="event-row" className={`${selectedDate === event.date ? 'selected-event' : ''} ${event.is_historical ? '' : 'current-event'}`} onClick={click => selectRow(event.date, click.currentTarget.querySelector<HTMLButtonElement>('.date-button'))}>
          <td><button className="date-button" onClick={click => { click.stopPropagation(); selectRow(event.date, click.currentTarget) }} aria-label={`Inspect signal ${event.date}`}>{event.date}{!event.is_historical && <span className="current-tag">CURRENT</span>}</button>{event.is_episode_first && <span className="episode-first-indicator" title="First signal of its 20-trading-day episode" aria-label="Episode first">●</span>}</td>
          <td>{event.era}</td><td title={`Mike's table: ${pct(event.mike_3d_pct)}`}><ReturnValue value={event.calc_3d_pct} /></td><td>{event.calc_up_days}/3</td><td><span className={`outcome-badge ${event.outcome_bucket === 'Major Bottom' ? 'outcome-bottom' : 'outcome-other'}`}>{event.outcome_bucket}</span></td>
          <td>{fmt(event.vix_close)}</td><td>{pct(event.drawdown_cycle_pct)}</td>{forwardColumns.map(([key]) => <td key={key}><ReturnValue value={event[key]} /></td>)}
        </tr>)}</tbody>
      </table></div>
      {rows.length === 0 && <div className="explorer-empty"><strong>No signals match these filters.</strong><p>Try a different date, note or market era.</p><button onClick={reset}>Show all {data.events.length} dates</button></div>}
      <div className="explorer-footnote"><span>● Episode-first signal</span><span>3-day % uses calculated close-to-close returns. — denotes unavailable or pending data. Scroll horizontally for all horizons.</span></div>
    </div>
  </div>
}
