import { Component, Fragment, useEffect, useState, type ReactNode } from 'react'
import { fmt, historicalEvents, loadStudyData, outcomeCounts, pct, rate, type StudyData } from './data'
import { EventStudy } from './EventStudy'
import { Matrix } from './Matrix'
import { Discriminators } from './Discriminators'
import { forwardOutcomeStatus, Positioning } from './Positioning'
import { Explorer } from './Explorer'
import { Followup } from './Followup'
import { loadFollowupData, type FollowupData } from './followupData'
import { Followup2 } from './Followup2'
import { loadFollowup2Data, type Followup2Data } from './followup2Data'
import { Followup3 } from './Followup3'
import { loadFollowup3Data, type Followup3Data } from './followup3Data'

const sections = [
  ['summary', 'Summary', 'Executive summary'],
  ['followup', 'Follow-up', 'Three-up-day follow-up study'],
  ['followup2', 'Follow-up 2', 'Bar-by-bar follow-up 2'],
  ['followup3', 'Follow-up 3', 'Precedent analysis (WRO #103)'],
  ['paths', 'Event paths', 'Event-study paths'],
  ['returns', 'Returns & risk', 'Forward return & risk matrix'],
  ['discriminators', 'Discriminators', 'Bottom vs rollover discriminators'],
  ['positioning', 'Positioning', 'Current positioning & quantitative analogs'],
  ['explorer', 'Date explorer', 'Full date explorer'],
  ['methodology', 'Methodology', 'Methodology & caveats'],
] as const

function Section({ index, intro, children }: { index: number; intro?: string; children: ReactNode }) {
  const [id, , title] = sections[index]
  return <section id={id} className="study-section" aria-labelledby={`${id}-title`}>
    <div className="section-heading">
      <h2 id={`${id}-title`}>{title}</h2>
      {intro && <p>{intro}</p>}
    </div>
    {children}
  </section>
}

function ExecutiveSummary({ data, onSelect }: { data: StudyData; onSelect: (date: string) => void }) {
  const { metadata: meta, index_verification: verification, scan_discrepancies: scan, summary_stats: stats, current_2026_12_18: current } = data
  const episodes = historicalEvents(data, true)
  const outcomes = outcomeCounts(episodes)
  const bottomCount = episodes.filter(event => event.outcome_bucket === 'Major Bottom').length
  const bottomRate = bottomCount / episodes.length * 100
  const event = current.event
  const positioning = current.positioning_vs_history
  const exactDates = verification.matched_dates === verification.total_mike_dates && scan.total_scan_hits === verification.total_mike_dates && scan.mike_table_count === verification.total_mike_dates && scan.in_scan_not_in_mike.length === 0 && scan.in_mike_not_in_scan.length === 0 && verification.transcription_audit.date_discrepancies === 0
  const defense = data.discriminators.deduplicated_episodes_20d.find(item => item.feature === 'held_signal_low_21d_pct')!
  const outcomeClass = (outcome: string) => outcome === 'Major Bottom' ? 'bottom' : outcome === 'Tradable Rally then Roll' ? 'rally' : 'rollover'
  return <>
    <div className="summary-lead">
      <div>
        <p className="eyebrow">Historical evidence</p>
        <h3>Historical episode outcomes</h3>
        <p><strong>{rate(bottomRate)}</strong> of historical episodes with a 20-trading-day cooldown were classified as major bottoms. The median one-month return was <strong>{pct(stats.deduplicated_episodes_20d.horizons.fwd_21d.median)}</strong>, while <strong>{rate(stats.deduplicated_episodes_20d.undercut_rates.undercut_3d_low_252d_pct)}</strong> undercut their three-day pre-signal low within a year.</p>
      </div>
      <div className="summary-evidence">
        <span className="eyebrow">Signal-low comparison</span>
        <strong>{rate(defense.major_bottom.rate_pct)} <small>vs</small> {rate(defense.non_bottom_combined.rate_pct)}</strong>
        <p>Share of major-bottom and non-bottom episodes defending the signal-day low for the first 21 trading days.</p>
      </div>
    </div>
    <div className="kpi-grid">
      <article className="kpi"><span>Replication match</span><strong>{verification.matched_dates}<small>/{verification.total_mike_dates}</small></strong><p>{meta.index_symbol} · {exactDates ? 'exact date set' : `${scan.in_scan_not_in_mike.length} extra / ${scan.in_mike_not_in_scan.length} missing dates`}</p></article>
      <article className="kpi"><span>Deduplicated episodes</span><strong>{episodes.length}<small>/{meta.historical_events}</small></strong><p>First signals · 20-day cooldown</p></article>
      <article className="kpi"><span>Major-bottom base rate</span><strong>{rate(bottomRate)}</strong><p>{bottomCount} of {episodes.length} episodes</p></article>
      <article className="kpi"><span>One-year median return</span><strong className={stats.deduplicated_episodes_20d.horizons.fwd_252d.median > 0 ? 'positive' : stats.deduplicated_episodes_20d.horizons.fwd_252d.median < 0 ? 'negative' : undefined}>{pct(stats.deduplicated_episodes_20d.horizons.fwd_252d.median)}</strong><p>{rate(stats.deduplicated_episodes_20d.horizons.fwd_252d.hit_rate_pct)} positive · deduplicated</p></article>
    </div>
    <div className="summary-bottom">
      <article className="panel outcome-card">
        <div className="card-heading"><h3>Episode outcomes</h3><span>n = {episodes.length}</span></div>
        <div className="outcome-track" role="img" aria-label={outcomes.map(([name, count]) => `${name}: ${count}`).join(', ')}>
          {outcomes.map(([name, count]) => <span key={name} className={outcomeClass(name)} style={{ width: `${count / episodes.length * 100}%` }} />)}
        </div>
        {outcomes.map(([name, count]) => <div className="outcome-row" key={name}>
          <span><i className={`swatch ${outcomeClass(name)}`} />{name}</span><strong>{count}</strong><span>{rate(count / episodes.length * 100)}</span>
        </div>)}
      </article>
      <article className="spotlight">
        <div className="card-heading"><span className="eyebrow">Current signal · {event.date}</span><span className="status-tag">{forwardOutcomeStatus(event)}</span></div>
        <h3>{fmt(event.close)} <small>{meta.index_symbol} close</small></h3>
        <div className="spotlight-values">
          <div><span>3-day return</span><strong>{pct(event.calc_3d_pct)}</strong></div>
          <div><span>VIX close</span><strong>{fmt(event.vix_close)}</strong><small>{rate(positioning.vix_close.pct_rank_all_46)} percentile</small></div>
          <div><span>Vs. 200 SMA</span><strong>{pct(event.pct_vs_sma200)}</strong><small>{rate(positioning.pct_vs_sma200.pct_rank_all_46)} percentile</small></div>
        </div>
        <p>VIX is at the {fmt(positioning.vix_close.pct_rank_all_46, 1)}th historical percentile. Cycle drawdown is at the {fmt(positioning.drawdown_cycle_pct.pct_rank_all_46, 1)}th percentile. Compare the full state distribution below.</p>
        <a className="spotlight-link" href="#positioning">Examine the current signal ↓</a><button type="button" onClick={() => onSelect(event.date)} className="spotlight-link">Open event detail ↗</button>
      </article>
    </div>
  </>
}

function Methodology({ data }: { data: StudyData }) {
  const { metadata: meta, index_verification: verification, scan_discrepancies: scan, summary_stats: stats } = data
  const audit = verification.transcription_audit
  const historical = historicalEvents(data)
  const missingVix = historical.filter(event => event.vix_close === null).length
  const missingHighLow = historical.filter(event => !event.has_intraday_hl).length
  return <div className="methodology-grid">
    <article className="panel method-rule">
      <h3>Replication rule</h3>
      <code>{meta.signal_rule}</code>
      <p>The recorded full-history scan covers {scan.full_history_range}.</p>
      <dl className="verification-grid">
        <div><dt>Matched dates</dt><dd>{verification.matched_dates}/{verification.total_mike_dates}</dd></div>
        <div><dt>Exact up-day matches</dt><dd>{verification.exact_up_days_matches}/{verification.total_mike_dates}</dd></div>
        <div><dt>Extra / missing dates</dt><dd>{scan.in_scan_not_in_mike.length} / {scan.in_mike_not_in_scan.length}</dd></div>
        <div><dt>Below both SMAs at signal</dt><dd>{verification.under_both_at_t_count}</dd></div>
        <div><dt>Below both at t−3</dt><dd>{verification.under_both_at_t_minus_3_count}</dd></div>
        <div><dt>Below both all three days</dt><dd>{verification.under_both_all_3_days_count}</dd></div>
      </dl>
    </article>
    <article className="panel method-sources">
      <h3>Data provenance</h3>
      <dl>{Object.entries(meta.data_sources).map(([name, source]) => <div key={name}><dt>{name.replaceAll('_', ' ')}</dt><dd>{source}</dd></div>)}</dl>
      <p className="muted">Study generated {meta.generated_at_utc}</p>
    </article>
    <article className="panel method-discrepancies">
      <h3>3-day return discrepancies</h3>
      <p>{verification.dates_with_diff_gt_0_015pct.length} dates exceed a difference of 0.015 percentage points. Maximum absolute difference {fmt(verification.max_abs_diff_3d_pct)} pp.</p>
      <div className="table-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Webster</th><th scope="col">Recalculated</th><th scope="col">Difference (pp)</th></tr></thead><tbody>{verification.dates_with_diff_gt_0_015pct.map(row => <tr key={row.date}><td>{row.date}</td><td>{pct(row.mike_3d_pct)}</td><td>{pct(row.calc_3d_pct)}</td><td>{fmt(row.diff_3d_pct)}</td></tr>)}</tbody></table></div>
      <p className="muted">Source-table audit checked {audit.csv_vs_image_rows_checked} rows with {audit.date_discrepancies} date, {audit.up_days_discrepancies} up-day and {audit.move_3d_pct_discrepancies} return discrepancies.</p>
      {audit.notes_discrepancies.map(note => <p className="muted" key={note}>{note}</p>)}
    </article>
    <article className="panel method-near">
      <h3>Near misses</h3><p>Recorded near misses from the full-history scan.</p>
      <div className="table-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">3-day return</th><th scope="col">Close</th></tr></thead><tbody>{scan.near_misses_ret3_6_85_to_7_00_under_both.map(row => <tr key={row.date}><td>{row.date}</td><td>{pct(row.ret3_pct)}</td><td>{fmt(row.close)}</td></tr>)}</tbody></table></div>
      <h3 className="subheading">Crossed above a moving average</h3>
      <p>{scan.crossed_above_sma50_or_sma200_on_day_t_count} excluded signals crossed above a moving average on day t.</p>
      <div className="table-wrap scan-table"><table><thead><tr><th scope="col">Date</th><th scope="col">3-day</th><th scope="col">Close</th><th scope="col">50 SMA</th><th scope="col">200 SMA</th></tr></thead><tbody>{scan.crossed_above_sma50_or_sma200_examples.map(row => <tr key={row.date}><td>{row.date}</td><td>{pct(row.ret3_pct)}</td><td>{fmt(row.close)}</td><td className={row.close >= row.sma50 ? 'above-sma' : ''}>{fmt(row.sma50)}</td><td className={row.close >= row.sma200 ? 'above-sma' : ''}>{fmt(row.sma200)}</td></tr>)}</tbody></table></div>
    </article>
    <article className="panel method-caveats">
      <h3>Interpretation & data caveats</h3>
      <ul>{meta.data_caveats.map(caveat => <li key={caveat}>{caveat}</li>)}</ul>
      <p><strong>Cooldown sensitivity.</strong> The {meta.historical_events} historical signals reduce to {stats.cooldown_sensitivity.cooldown_20d_episodes_hist}, {stats.cooldown_sensitivity.cooldown_42d_episodes_hist} and {stats.cooldown_sensitivity.cooldown_63d_episodes_hist} episodes using 20-, 42- and 63-trading-day cooldowns.</p>
      <p>{missingVix} historical signals have no VIX observation. {missingHighLow} have no intraday high/low data.</p>
      <p className="muted">Missing values appear as em dashes. {forwardOutcomeStatus(data.current_2026_12_18.event)} for the current signal in this dataset.</p>
    </article>
  </div>
}

export function Study({ data, followup, followupError, retryFollowup, followup2, followup2Error, retryFollowup2, followup3, followup3Error, retryFollowup3 }: {
  data: StudyData; followup?: FollowupData; followupError?: string | null; retryFollowup?: () => void
  followup2?: Followup2Data; followup2Error?: string | null; retryFollowup2?: () => void
  followup3?: Followup3Data; followup3Error?: string | null; retryFollowup3?: () => void
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [activeSection, setActiveSection] = useState('summary')
  const { metadata: meta } = data
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActiveSection(entry.target.id)
    }, { rootMargin: '-12% 0px -70% 0px' })
    for (const [id] of sections) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [])
  function openExplorer(date: string) {
    setSelectedDate(date)
    document.getElementById('explorer')?.scrollIntoView?.({ behavior: 'smooth' })
  }
  return <>
    <header className="masthead">
      <div className="masthead-inner">
        <div className="masthead-meta"><span>{meta.index_name} <span className="ticker">{meta.index_symbol}</span></span><span>As of {meta.as_of_date}</span></div>
        <h1>{meta.title}</h1>
        <p>{data.events[0].date.slice(0, 4)}–{meta.as_of_date.slice(0, 4)} · {meta.total_events} signal dates · {meta.deduplicated_historical_episodes_20d} historical episodes</p>
      </div>
    </header>
    <nav className="section-nav" aria-label="Study sections"><div className="nav-inner">{sections.map(([id, label]) => <a key={id} href={`#${id}`} className={activeSection === id ? 'active' : ''} aria-current={activeSection === id ? 'location' : undefined} onClick={() => setActiveSection(id)}>{label}</a>)}</div></nav>
    <main className="study-content">
      <Section index={0}><ExecutiveSummary data={data} onSelect={openExplorer} /></Section>
      <Section index={1} intro={typeof followup?.metadata?.title === 'string' ? followup.metadata.title : undefined}>
        <ErrorBoundary renderError={(error, retry) => <FollowupError title="Follow-up could not be displayed" error={error} onRetry={() => { retryFollowup?.(); retry() }} />}>
          {followupError != null ? <FollowupError title="Follow-up data unavailable" error={followupError} onRetry={retryFollowup} />
            : followup === undefined ? <div className="panel" role="status">Loading follow-up data…</div>
            : <Followup data={followup} />}
        </ErrorBoundary>
      </Section>
      <Section index={2}>
        <ErrorBoundary renderError={(error, retry) => <FollowupError title="Follow-up 2 could not be displayed" error={error} onRetry={() => { retryFollowup2?.(); retry() }} />}>
          {followup2Error != null ? <FollowupError title="Follow-up 2 data unavailable" error={followup2Error} onRetry={retryFollowup2} />
            : followup2 === undefined ? <div className="panel" role="status">Loading follow-up 2 data…</div>
            : <Followup2 data={followup2} />}
        </ErrorBoundary>
      </Section>
      <Section index={3}>
        <ErrorBoundary renderError={(error, retry) => <FollowupError title="Follow-up 3 could not be displayed" error={error} onRetry={() => { retryFollowup3?.(); retry() }} />}>
          {followup3Error != null ? <FollowupError title="Follow-up 3 data unavailable" error={followup3Error} onRetry={retryFollowup3} />
            : followup3 === undefined ? <div className="panel" role="status">Loading follow-up 3 data…</div>
            : <Followup3 data={followup3} />}
        </ErrorBoundary>
      </Section>
      <Section index={4} intro="Compare normalized closes around each historical signal. Filter the sample to see how the median and distribution evolve."><EventStudy data={data} onSelect={setSelectedDate} selectedDate={selectedDate} /></Section>
      <Section index={5} intro="Forward close returns, favorable and adverse excursions, and low-undercut frequency by sample."><Matrix data={data} /></Section>
      <Section index={6} intro="Compare pre-signal and post-signal measurements across historical outcome groups."><Discriminators data={data} /></Section>
      <Section index={7} intro={`Place ${data.current_2026_12_18.event.date} against the historical distribution and the closest quantitative matches.`}><Positioning data={data} onSelect={openExplorer} /></Section>
      <Section index={8} intro={`Inspect the complete ${meta.total_events}-date record with the original Webster notes and event-level measurements.`}><Explorer data={data} selectedDate={selectedDate} onSelect={setSelectedDate} onClose={() => setSelectedDate(null)} /></Section>
      <Section index={9}><Methodology data={data} /></Section>
    </main>
    <footer className="site-footer"><span>{meta.index_name} · Event study</span><span>Data as of {meta.as_of_date}</span><a href="#summary">Back to summary ↑</a></footer>
  </>
}

function describeError(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function FollowupError({ title, error, onRetry }: { title: string; error: string; onRetry?: () => void }) {
  return <div className="panel followup-load-state" role="alert"><h3>{title}</h3><p>{error}</p><button type="button" onClick={onRetry}>Try again</button></div>
}

export class ErrorBoundary extends Component<{
  children: ReactNode; renderError?: (error: string, retry: () => void) => ReactNode
}, { error: string | null; attempt: number }> {
  state = { error: null as string | null, attempt: 0 }

  static getDerivedStateFromError(error: unknown) {
    return { error: describeError(error) }
  }

  render() {
    if (this.state.error !== null) {
      const retry = () => this.setState(({ attempt }) => ({ error: null, attempt: attempt + 1 }))
      if (this.props.renderError) return this.props.renderError(this.state.error, retry)
      return <main className="load-state" role="alert"><h1>Study could not be displayed</h1><p>{this.state.error}</p><button type="button" onClick={retry}>Try again</button></main>
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>
  }
}

function StudyLoader() {
  const [data, setData] = useState<StudyData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [followup, setFollowup] = useState<FollowupData>()
  const [followupError, setFollowupError] = useState<string | null>(null)
  const [followupAttempt, setFollowupAttempt] = useState(0)
  const [followup2, setFollowup2] = useState<Followup2Data>()
  const [followup2Error, setFollowup2Error] = useState<string | null>(null)
  const [followup2Attempt, setFollowup2Attempt] = useState(0)
  const [followup3, setFollowup3] = useState<Followup3Data>()
  const [followup3Error, setFollowup3Error] = useState<string | null>(null)
  const [followup3Attempt, setFollowup3Attempt] = useState(0)
  useEffect(() => {
    let active = true
    loadStudyData().then(study => { if (active) setData(study) }).catch(reason => { if (active) setError(describeError(reason)) })
    return () => { active = false }
  }, [attempt])
  useEffect(() => {
    let active = true
    loadFollowupData().then(result => { if (active) setFollowup(result) }).catch(reason => { if (active) setFollowupError(describeError(reason)) })
    return () => { active = false }
  }, [followupAttempt])
  useEffect(() => {
    let active = true
    loadFollowup2Data().then(result => { if (active) setFollowup2(result) }).catch(reason => { if (active) setFollowup2Error(describeError(reason)) })
    return () => { active = false }
  }, [followup2Attempt])
  useEffect(() => {
    let active = true
    loadFollowup3Data().then(result => { if (active) setFollowup3(result) }).catch(reason => { if (active) setFollowup3Error(describeError(reason)) })
    return () => { active = false }
  }, [followup3Attempt])
  function retryFollowup3() {
    setFollowup3(undefined)
    setFollowup3Error(null)
    setFollowup3Attempt(value => value + 1)
  }
  function retryFollowup2() {
    setFollowup2(undefined)
    setFollowup2Error(null)
    setFollowup2Attempt(value => value + 1)
  }
  function retryFollowup() {
    setFollowup(undefined)
    setFollowupError(null)
    setFollowupAttempt(value => value + 1)
  }
  if (error !== null) return <main className="load-state" role="alert"><h1>Study data unavailable</h1><p>{error}</p><button type="button" onClick={() => { setError(null); setAttempt(value => value + 1) }}>Try again</button></main>
  if (!data) return <main className="load-state" role="status"><span className="loading-dot" /><h1>Loading study data…</h1></main>
  return <Study data={data} followup={followup} followupError={followupError} retryFollowup={retryFollowup} followup2={followup2} followup2Error={followup2Error} retryFollowup2={retryFollowup2} followup3={followup3} followup3Error={followup3Error} retryFollowup3={retryFollowup3} />
}

export function App() {
  return <ErrorBoundary><StudyLoader /></ErrorBoundary>
}
