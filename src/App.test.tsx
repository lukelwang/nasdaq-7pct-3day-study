import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import data from '../public/data/study_data.json'
import { App, ErrorBoundary, Study } from './App'
import * as EventStudyModule from './EventStudy'
import type { StudyData } from './data'
import { forwardOutcomeStatus } from './Positioning'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const section = (id: string) => within(document.getElementById(id)!)

describe('Webster study app', () => {
  it('loads relative runtime data and renders seven sections and all 47 dates', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('./data/study_data.json')
    expect(document.querySelectorAll('main .study-section')).toHaveLength(7)
    expect(screen.getByRole('navigation', { name: 'Study sections' })).toBeInTheDocument()
    expect(screen.getAllByTestId('event-row')).toHaveLength(47)
    expect(section('explorer').getByRole('button', { name: `Inspect signal ${data.metadata.as_of_date}` })).toBeInTheDocument()
    expect(section('positioning').getAllByRole('meter')).toHaveLength(Object.keys(data.current_2026_12_18.positioning_vs_history).length)
    expect(section('methodology').getByText(data.metadata.data_caveats[0])).toBeInTheDocument()
  })

  it('filters and sorts explorer rows, then opens the current signal with missing forward returns', () => {
    render(<Study data={data} />)
    const explorer = section('explorer')
    const search = explorer.getByRole('searchbox')
    fireEvent.change(search, { target: { value: data.metadata.as_of_date } })
    expect(screen.getAllByTestId('event-row')).toHaveLength(1)
    const trigger = explorer.getByRole('button', { name: `Inspect signal ${data.metadata.as_of_date}` })
    trigger.focus()
    expect(trigger).toHaveFocus()
    // Native keyboard activation of a focused button dispatches a click with detail zero.
    fireEvent.click(trigger, { detail: 0 })
    const drilldown = explorer.getByRole('article', { name: `Episode detail ${data.metadata.as_of_date}` })
    expect(drilldown).toHaveFocus()
    expect(drilldown).toHaveAttribute('tabindex', '-1')
    expect(within(drilldown).getByText('“???”')).toBeInTheDocument()
    expect(within(drilldown).getByText(/not yet observed/i)).toBeInTheDocument()
    expect(within(drilldown).getAllByText('—').length).toBeGreaterThan(0)
    const close = within(drilldown).getByRole('button', { name: 'Close episode detail' })
    close.focus()
    fireEvent.click(close, { detail: 0 })
    expect(drilldown).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    fireEvent.click(explorer.getByRole('button', { name: 'Reset filters' }))
    fireEvent.click(explorer.getByRole('button', { name: /Signal date/ }))
    expect(screen.getAllByTestId('event-row')[0]).toHaveTextContent(data.metadata.as_of_date)
    fireEvent.click(explorer.getByRole('checkbox', { name: /Episode-first only/ }))
    expect(screen.getAllByTestId('event-row')).toHaveLength(24)
  })

  it('restores explorer focus to search when the opening date is filtered out', () => {
    render(<Study data={data} />)
    const explorer = section('explorer')
    const trigger = explorer.getByRole('button', { name: 'Inspect signal 1974-10-11' })
    trigger.focus()
    fireEvent.click(trigger, { detail: 0 })
    const detail = explorer.getByRole('article', { name: 'Episode detail 1974-10-11' })
    expect(detail).toHaveFocus()
    const search = explorer.getByRole('searchbox')
    fireEvent.change(search, { target: { value: data.metadata.as_of_date } })
    expect(trigger).not.toBeInTheDocument()
    fireEvent.click(within(detail).getByRole('button', { name: 'Close episode detail' }))
    expect(search).toHaveFocus()
  })

  it('determines forward outcome availability from actual forward observations', () => {
    const current = data.current_2026_12_18.event
    expect(forwardOutcomeStatus(current)).toBe('Forward outcomes are pending')
    expect(forwardOutcomeStatus({ ...current, fwd_1d: 1 })).toBe('Forward outcomes are partially available')
    expect(forwardOutcomeStatus(data.events[0])).toBe('Forward outcomes are available')
  })

  it('switches independent sample and breakdown in the matrix, discriminator and analog model', () => {
    render(<Study data={data} />)
    const matrix = section('returns')
    fireEvent.click(matrix.getByRole('button', { name: /Deduplicated 23 episodes/ }))
    expect(matrix.getByText('n = 23')).toBeInTheDocument()
    fireEvent.click(matrix.getByRole('button', { name: 'Outcome bucket' }))
    fireEvent.change(matrix.getByRole('combobox', { name: 'Breakdown' }), { target: { value: 'outcome:Major Bottom' } })
    expect(matrix.getByText('n = 7')).toBeInTheDocument()
    expect(matrix.getByText(/derived from historical episode-first/)).toBeInTheDocument()
    fireEvent.change(matrix.getByRole('combobox', { name: 'Breakdown' }), { target: { value: 'outcome:Tradable Rally then Roll' } })
    expect(matrix.getByText('n = 5')).toBeInTheDocument()
    fireEvent.change(matrix.getByRole('combobox', { name: 'Breakdown' }), { target: { value: 'outcome:Rollover / Chop' } })
    expect(matrix.getByText('n = 11')).toBeInTheDocument()
    const discriminators = section('discriminators')
    expect(discriminators.getByText('85.7%')).toBeInTheDocument()
    fireEvent.click(discriminators.getByRole('button', { name: /All 46 signals/ }))
    expect(discriminators.getByText('76.9%')).toBeInTheDocument()
    const positioning = section('positioning')
    const table = positioning.getByRole('table')
    const datesInRankOrder = () => within(table).getAllByRole('row').slice(1).map(row => within(row).getByRole('button').textContent?.trim().slice(0, 10))
    expect(datesInRankOrder()).toEqual(['2022-03-17', '2015-08-28', '1998-10-16', '2022-02-01', '2025-04-24'])
    fireEvent.click(positioning.getByRole('button', { name: /Include VIX/ }))
    expect(datesInRankOrder()).toEqual(['2022-03-17', '2015-08-28', '2022-02-01', '2025-04-24', '1998-10-16'])
    expect(within(table).getByText('0.993')).toBeInTheDocument()
  })

  it('derives analytical text, replication status and reference features from the loaded payload', async () => {
    const changed = structuredClone(data)
    changed.index_verification.matched_dates = 46
    Object.assign(changed.scan_discrepancies, { in_scan_not_in_mike: ['2020-03-24'], in_mike_not_in_scan: ['2020-03-25'] })
    changed.current_2026_12_18.positioning_vs_history.vix_close.pct_rank_all_46 = 55.5
    changed.current_2026_12_18.positioning_vs_history.drawdown_cycle_pct.pct_rank_all_46 = 44.4
    changed.current_2026_12_18.analog_method_all_46 = 'Recorded state model [drawdown_cycle_pct, pct_vs_sma200]'
    changed.metadata.data_caveats = ['Updated caveat from the payload.']
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => changed }))
    render(<App />)
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
    const summary = section('summary')
    expect(summary.getByText(/1 extra \/ 1 missing dates/)).toBeInTheDocument()
    expect(summary.queryByText(/exact date set/)).not.toBeInTheDocument()
    expect(summary.getByText(/VIX is at the 55.5th historical percentile. Cycle drawdown is at the 44.4th percentile/)).toBeInTheDocument()
    expect(summary.queryByText(/Historically low implied volatility/)).not.toBeInTheDocument()
    const positioning = section('positioning')
    expect(positioning.getByRole('heading', { name: 'Key Price Levels to Watch' })).toBeInTheDocument()
    expect(positioning.getByRole('table', { name: /2 state variables: Cycle drawdown, Distance to 200 SMA/ })).toBeInTheDocument()
    expect(positioning.getByText('Forward outcomes are pending')).toBeInTheDocument()
    expect(section('methodology').getByText('Updated caveat from the payload.')).toBeInTheDocument()
  })

  const malformedCases: [string, (payload: StudyData) => void][] = [
    ['discriminators.deduplicated_episodes_20d', payload => { payload.discriminators.deduplicated_episodes_20d = [] }],
    ['summary_stats.all_46.horizons', payload => { Reflect.deleteProperty(payload.summary_stats.all_46, 'horizons') }],
    ['event_study_bands.major_bottom', payload => { Reflect.deleteProperty(payload.event_study_bands, 'major_bottom') }],
    ['fwd_1d', payload => { payload.events.find(event => !event.is_historical)!.fwd_1d = 1 }],
    ['mfe_intraday_1m', payload => { Object.assign(payload.current_2026_12_18.event, { mfe_intraday_1m: 1 }) }],
  ]

  it.each(malformedCases)('shows a descriptive error and retries for malformed %s', async (field, mutate) => {
    const payload = structuredClone(data)
    mutate(payload)
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => payload }).mockResolvedValueOnce({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Invalid study data')
    expect(alert).toHaveTextContent(field)
    expect(screen.queryByRole('heading', { name: data.metadata.title })).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('catches an unexpected component render error and remounts after retry', () => {
    let shouldThrow = true
    function FragileChild() {
      if (shouldThrow) throw new Error('Unexpected chart render failure')
      return <p>Recovered chart</p>
    }
    render(<ErrorBoundary><FragileChild /></ErrorBoundary>, { onCaughtError: () => {} })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByRole('heading', { name: 'Study could not be displayed' })).toBeInTheDocument()
    expect(alert).toHaveTextContent('Unexpected chart render failure')
    shouldThrow = false
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('Recovered chart')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('protects the complete loaded app from render failures and reloads data on retry', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetchMock)
    const spy = vi.spyOn(EventStudyModule, 'EventStudy').mockImplementation(() => { throw new Error('Unexpected event-chart failure') })
    try {
      render(<App />, { onCaughtError: () => {} })
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Unexpected event-chart failure')
      spy.mockRestore()
      fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
      expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally { spy.mockRestore() }
  })

  it('shows a recoverable runtime data error', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('404')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
  })
})
