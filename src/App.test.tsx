import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import data from '../public/data/study_data.json'
import followup from '../public/data/followup_data.json'
import followup2 from '../public/data/followup2_data.json'
import followup3 from '../public/data/followup3_data.json'
import { App, ErrorBoundary, Study } from './App'
import * as EventStudyModule from './EventStudy'
import type { StudyData } from './data'
import { forwardOutcomeStatus } from './Positioning'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const section = (id: string) => within(document.getElementById(id)!)
const response = (payload: unknown) => ({ ok: true, json: async () => payload })
const mockRuntimeData = (studyResponse = vi.fn().mockResolvedValue(response(data)), followupResponse = vi.fn().mockResolvedValue(response(followup)), followup2Response = vi.fn().mockResolvedValue(response(followup2)), followup3Response = vi.fn().mockResolvedValue(response(followup3))) => {
  const fetchMock = vi.fn((url: string) => {
    if (url === './data/study_data.json') return studyResponse()
    if (url === './data/followup_data.json') return followupResponse()
    if (url === './data/followup2_data.json') return followup2Response()
    if (url === './data/followup3_data.json') return followup3Response()
    throw new Error(`Unexpected fetch: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function expectOriginalStudyAvailable() {
  const originalSections = ['summary', 'paths', 'returns', 'discriminators', 'positioning', 'explorer', 'methodology']
  expect(Array.from(document.querySelectorAll('main .study-section:not(#followup):not(#followup2):not(#followup3)'), element => element.id)).toEqual(originalSections)
  for (const id of originalSections) expect(section(id).getByRole('heading', { level: 2 })).toBeVisible()
  expect(screen.getByRole('heading', { name: data.metadata.title })).toBeVisible()
  expect(section('summary').getByRole('heading', { name: 'Historical episode outcomes' })).toBeVisible()
  expect(section('paths').getByLabelText(/^Normalized event-study paths/)).toBeVisible()
  expect(section('returns').getByRole('heading', { name: 'Forward returns' })).toBeVisible()
  expect(section('discriminators').getByRole('heading', { name: 'Did the signal-day low hold?' })).toBeVisible()
  expect(section('positioning').getByRole('heading', { name: 'Where this signal sits' })).toBeVisible()
  expect(screen.getAllByTestId('event-row')).toHaveLength(47)
  expect(section('methodology').getByText(data.metadata.data_caveats[0])).toBeVisible()
}

describe('Webster study app', () => {
  it('loads relative runtime data and renders the original seven sections, both follow-ups, and all 47 original dates', async () => {
    const fetchMock = mockRuntimeData()
    render(<App />)
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('./data/study_data.json')
    expect(fetchMock).toHaveBeenCalledWith('./data/followup_data.json')
    expect(fetchMock).toHaveBeenCalledWith('./data/followup2_data.json')
    expect(Array.from(document.querySelectorAll('main .study-section'), element => element.id)).toEqual([
      'summary', 'followup', 'followup2', 'followup3', 'paths', 'returns', 'discriminators', 'positioning', 'explorer', 'methodology',
    ])
    expect(screen.getByRole('link', { name: 'Follow-up' })).toHaveAttribute('href', '#followup')
    expect(screen.getByRole('link', { name: 'Follow-up 2' })).toHaveAttribute('href', '#followup2')
    expect(screen.getByRole('navigation', { name: 'Study sections' })).toBeInTheDocument()
    expect(screen.getAllByTestId('event-row')).toHaveLength(47)
    expect(section('explorer').getByRole('button', { name: `Inspect signal ${data.metadata.as_of_date}` })).toBeInTheDocument()
    expect(section('positioning').getAllByRole('meter')).toHaveLength(Object.keys(data.current_2026_12_18.positioning_vs_history).length)
    expect(section('methodology').getByText(data.metadata.data_caveats[0])).toBeInTheDocument()
  })

  it('renders the follow-up interpretation and reconciles the historical sample and current signal to the JSON', async () => {
    mockRuntimeData()
    render(<App />)
    await screen.findByRole('heading', { name: 'What the filtered study teaches' })
    const followupSection = section('followup')
    const interpretation = followup.interpretation
    const current = interpretation.current_price_action
    for (const item of [...interpretation.takeaways, current.note, current.closing_range_reading, current.gain_reading,
      current.position_reading, current.caution_still_holds, current.closest_analogs.summary,
      ...interpretation.bottom_confirmation, ...interpretation.rollover_warning, ...interpretation.caveats]) {
      expect(followupSection.getByText(item)).toBeVisible()
    }
    const historical = followup.events.filter(event => event.is_historical)
    const green = historical.filter(event => event.color_group === 'green').length
    const orange = historical.filter(event => event.color_group === 'orange').length
    expect([historical.length, green, orange, current.latest_close_in_data]).toEqual([21, 7, 14, '2026-12-18'])
    const sample = followupSection.getByLabelText('Filtered historical sample')
    expect(sample).toHaveTextContent(`${historical.length} historical filtered dates`)
    expect(sample).toHaveTextContent(`${green} green`)
    expect(sample).toHaveTextContent(`${orange} orange`)
    expect(followupSection.getByRole('heading', { name: `How to read the price action now (${current.latest_close_in_data})` })).toBeVisible()
    expect(Array.from(document.querySelectorAll('#followup h3'), heading => heading.textContent)).toEqual([
      'What the filtered study teaches', `How to read the price action now (${current.latest_close_in_data})`,
      'What would confirm a bottom', 'What would warn of a rollover', 'Caveats', 'Supporting evidence',
    ])
    const evidence = document.querySelectorAll<HTMLDetailsElement>('#followup details')
    expect(evidence).toHaveLength(6)
    for (const disclosure of evidence) {
      expect(disclosure.open).toBe(false)
      fireEvent.click(disclosure.querySelector('summary')!)
      expect(disclosure.open).toBe(true)
    }
    const eventTable = followupSection.getByRole('table', { name: 'Filtered events' })
    const rows = within(eventTable).getAllByRole('row')
    expect(rows).toHaveLength(followup.events.length + 1)
    const currentRow = rows.find(row => within(row).queryByRole('rowheader', { name: current.latest_close_in_data }))!
    expect(currentRow).toHaveTextContent(`+${current.calc_3d_pct.toFixed(2)}%`)
    const colorCell = within(currentRow).getAllByRole('cell')[0]
    expect(colorCell.textContent).toBe('blue')
    expect(within(colorCell).getByText('blue')).toHaveClass('followup-color-blue')
    expect(currentRow).toHaveTextContent('—')
    const headlineTable = followupSection.getByRole('table', { name: 'Sample comparisons' })
    const filtered = followup.filtered_vs_yesterday.filtered_21
    const filteredRow = within(headlineTable).getByRole('rowheader', { name: filtered.label }).closest('tr')!
    expect(filteredRow).toHaveTextContent(`${filtered.major_bottom_share_pct}%`)
    expect(filteredRow).toHaveTextContent(`${filtered.horizons.fwd_21d.median}% (${filtered.horizons.fwd_21d.hit_rate_pct}%)`)
    expect(followupSection.getByRole('table', { name: 'Dropped dates' })).toHaveTextContent(followup.date_reconciliation.dropped_three_up_dates[0])
  })

  it('renders the bar-by-bar insight, current reading, charts and caveats in source order', async () => {
    mockRuntimeData()
    render(<App />)
    await screen.findByRole('heading', { name: followup2.insight.heading })
    const followup2Section = section('followup2')
    const [insight, current, charts, caveats, evidence] = document.querySelectorAll('#followup2 .followup2 > *')
    expect(insight).toHaveTextContent(followup2.insight.heading)
    expect(current).toHaveTextContent(followup2.currentPriceAction.heading)
    for (const [element, source] of [[insight, followup2.insight], [current, followup2.currentPriceAction]] as const) {
      for (const block of source.blocks) {
        for (const text of block.text ? [block.text] : block.items ?? []) {
          expect(element).toHaveTextContent(text.replaceAll('**', ''))
        }
      }
    }
    expect(within(charts as HTMLElement).getAllByRole('img')).toHaveLength(4)
    for (const chart of followup2.charts) {
      expect(followup2Section.getByRole('img', { name: chart.caption })).toHaveAttribute('src', chart.path)
      expect(followup2Section.getByRole('link', { name: `Open full-size chart: ${chart.caption}` })).toHaveAttribute('href', chart.path)
    }
    expect(caveats).toHaveTextContent('Caveats')
    for (const caveat of followup2.caveats) expect(caveats).toHaveTextContent(caveat.replaceAll('**', ''))
    expect(evidence).toHaveTextContent('Supporting evidence')
    expect(Array.from(evidence.querySelectorAll('details')).every(detail => !detail.open)).toBe(true)
    expectOriginalStudyAvailable()
    expect(section('followup').getByRole('heading', { name: 'What the filtered study teaches' })).toBeVisible()
  })

  it('uses the runtime follow-up 2 insight and current reading', async () => {
    const payload = structuredClone(followup2)
    payload.insight.blocks[0].text = 'Updated bar-by-bar insight from runtime data.'
    payload.currentPriceAction.blocks[0].text = 'Updated current reading from runtime data.'
    mockRuntimeData(undefined, undefined, vi.fn().mockResolvedValue(response(payload)))
    render(<App />)
    expect(await screen.findByText(payload.insight.blocks[0].text)).toBeVisible()
    expect(section('followup2').getByText(payload.currentPriceAction.blocks[0].text)).toBeVisible()
    expect(section('followup2').queryByText(followup2.insight.blocks[0].text!)).not.toBeInTheDocument()
    expect(section('followup2').queryByText(followup2.currentPriceAction.blocks[0].text!)).not.toBeInTheDocument()
  })

  it('keeps the original study and Dec 19 follow-up available while follow-up 2 is pending', async () => {
    mockRuntimeData(undefined, undefined, vi.fn().mockReturnValue(new Promise(() => {})))
    render(<App />)
    await screen.findByRole('heading', { name: 'What the filtered study teaches' })
    expectOriginalStudyAvailable()
    expect(section('followup2').getByRole('status')).toHaveTextContent('Loading follow-up 2 data')
  })

  it('isolates a failed follow-up 2 load and retries only its request', async () => {
    const fetchMock = mockRuntimeData(undefined, undefined, vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce(response(followup2)))
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(section('followup2').getByRole('alert')).toBe(alert)
    expect(alert).toHaveTextContent('Unable to load follow-up 2 data (HTTP 404)')
    expectOriginalStudyAvailable()
    expect(section('followup').getByRole('heading', { name: 'What the filtered study teaches' })).toBeVisible()
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await section('followup2').findByRole('heading', { name: followup2.insight.heading })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/study_data.json')).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/followup_data.json')).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/followup2_data.json')).toHaveLength(2)
  })

  it('uses the runtime follow-up interpretation rather than bundled copy', async () => {
    const payload = structuredClone(followup)
    payload.interpretation.takeaways[0] = 'Updated follow-up takeaway from the runtime payload.'
    payload.interpretation.current_price_action.position_reading = 'Updated price-action reading from the runtime payload.'
    mockRuntimeData(undefined, vi.fn().mockResolvedValue(response(payload)))
    render(<App />)
    await screen.findByRole('heading', { name: 'What the filtered study teaches' })
    expect(section('followup').getByText(payload.interpretation.takeaways[0])).toBeVisible()
    expect(section('followup').getByText(payload.interpretation.current_price_action.position_reading)).toBeVisible()
    expect(section('followup').queryByText(followup.interpretation.takeaways[0])).not.toBeInTheDocument()
  })

  it('filters and sorts explorer rows, then opens the current signal with missing forward returns', () => {
    render(<Study data={data} followup={followup} />)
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
    render(<Study data={data} followup={followup} />)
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
    render(<Study data={data} followup={followup} />)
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
    mockRuntimeData(vi.fn().mockResolvedValue(response(changed)))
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
    const fetchMock = mockRuntimeData(vi.fn().mockResolvedValueOnce(response(payload)).mockResolvedValueOnce(response(data)))
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Invalid study data')
    expect(alert).toHaveTextContent(field)
    expect(screen.queryByRole('heading', { name: data.metadata.title })).not.toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/study_data.json')).toHaveLength(2)
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/followup_data.json')).toHaveLength(1)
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
    const fetchMock = mockRuntimeData()
    const spy = vi.spyOn(EventStudyModule, 'EventStudy').mockImplementation(() => { throw new Error('Unexpected event-chart failure') })
    try {
      render(<App />, { onCaughtError: () => {} })
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Unexpected event-chart failure')
      spy.mockRestore()
      fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
      expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
      expect(fetchMock).toHaveBeenCalledTimes(8)
    } finally { spy.mockRestore() }
  })

  it('keeps the original study available while the follow-up request is pending', async () => {
    mockRuntimeData(undefined, vi.fn().mockReturnValue(new Promise(() => {})))
    render(<App />)
    await screen.findByRole('heading', { name: data.metadata.title })
    expectOriginalStudyAvailable()
    expect(section('followup').getByRole('status')).toHaveTextContent('Loading follow-up data')
  })

  it('keeps all seven original sections available and retries only the failed follow-up request', async () => {
    const fetchMock = mockRuntimeData(undefined, vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce(response(followup)))
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(section('followup').getByRole('alert')).toBe(alert)
    expect(alert).toHaveTextContent('Unable to load follow-up data (HTTP 404)')
    expectOriginalStudyAvailable()
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await section('followup').findByRole('heading', { name: 'What the filtered study teaches' })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expectOriginalStudyAvailable()
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/study_data.json')).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/followup_data.json')).toHaveLength(2)
  })

  it('isolates a follow-up rendering failure and recovers on section-local retry', async () => {
    const payload = structuredClone(followup)
    Reflect.deleteProperty(payload, 'interpretation')
    const fetchMock = mockRuntimeData(undefined, vi.fn().mockResolvedValueOnce(response(payload)).mockResolvedValueOnce(response(followup)))
    render(<App />, { onCaughtError: () => {} })
    const alert = await screen.findByRole('alert')
    expect(section('followup').getByRole('alert')).toBe(alert)
    expect(alert).toHaveTextContent('Follow-up could not be displayed')
    expectOriginalStudyAvailable()
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await section('followup').findByRole('heading', { name: 'What the filtered study teaches' })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expectOriginalStudyAvailable()
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/study_data.json')).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([url]) => url === './data/followup_data.json')).toHaveLength(2)
  })

  it('shows a recoverable runtime data error', async () => {
    mockRuntimeData(vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce(response(data)))
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('404')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
  })

  it('renders Follow-up 3 precedent analysis insight, levels, charts, outcome ranges and reconciliation', async () => {
    mockRuntimeData()
    render(<App />)
    await screen.findByRole('heading', { name: followup3.insight.heading })
    const f3 = section('followup3')
    expect(f3.getByRole('heading', { name: followup3.levelsTable.heading })).toBeVisible()
    expect(f3.getByRole('heading', { name: followup3.outcomeRangesTable.heading })).toBeVisible()
    expect(f3.getByRole('heading', { name: followup3.reconciliationTable.heading })).toBeVisible()
    expect(f3.getAllByRole('img')).toHaveLength(followup3.charts.length)
  })
})
