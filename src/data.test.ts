import { describe, expect, it, vi } from 'vitest'
import data from '../public/data/study_data.json'
import { filterEvents, historicalEvents, loadStudyData, outcomeCounts, sortEvents, topAnalogs, validateStudyData, pct } from './data'
import { deriveOutcomeSummary } from './Matrix'

describe('study dataset integrity', () => {
  it('validates the exact event, history and deduplicated sample counts', () => {
    expect(() => validateStudyData(data)).not.toThrow()
    expect(data.events).toHaveLength(47)
    expect(historicalEvents(data)).toHaveLength(46)
    expect(historicalEvents(data, true)).toHaveLength(23)
    expect(new Set(historicalEvents(data, true).map(event => event.episode_id)).size).toBe(23)
    expect(data.index_verification.matched_dates).toBe(data.metadata.total_events)
    expect(data.scan_discrepancies.in_scan_not_in_mike).toEqual([])
    expect(data.scan_discrepancies.in_mike_not_in_scan).toEqual([])
  })

  it('contains no NaN or Infinity anywhere in the JSON', () => {
    function finite(value: unknown): boolean {
      if (typeof value === 'number') return Number.isFinite(value)
      if (typeof value === 'object' && value !== null) return Object.values(value).every(finite)
      return true
    }
    expect(finite(data)).toBe(true)
    expect(() => validateStudyData({ ...data, metadata: { ...data.metadata, total_events: Infinity } })).toThrow(/non-finite/)
  })

  it('checks exact signal-day normalization and preserves unavailable forward observations', () => {
    const axis = data.event_study_bands.all_46.t
    expect(axis).toHaveLength(147)
    expect(axis[0]).toBe(-20)
    expect(axis.at(-1)).toBe(126)
    expect(data.events.every(event => event.path_m20_p126[axis.indexOf(0)] === 100)).toBe(true)
    const current = data.events.find(event => !event.is_historical)!
    expect(current.date).toBe(data.current_2026_12_18.event.date)
    expect(current.path_m20_p126.slice(axis.indexOf(0) + 1).every(value => value === null)).toBe(true)
    expect(current.fwd_252d).toBeNull()
    expect(() => validateStudyData({ ...data, events: data.events.slice(1) })).toThrow(/event count/)
  })

  it('checks all published forward, excursion and outcome group structures', () => {
    const stats = data.summary_stats
    const groups = [stats.all_46, stats.deduplicated_episodes_20d, ...Object.values(stats.by_up_days), ...Object.values(stats.by_up_days_dedup), ...Object.values(stats.by_outcome_bucket), ...Object.values(stats.by_era)]
    for (const group of groups) {
      expect(Object.keys(group.horizons)).toHaveLength(8)
      expect(Object.keys(group.mfe_mae)).toHaveLength(16)
      for (const distribution of [...Object.values(group.horizons), ...Object.values(group.mfe_mae)]) {
        expect(distribution.n).toBe(group.count)
        expect(distribution.min).toBeLessThanOrEqual(distribution.q25)
        expect(distribution.q25).toBeLessThanOrEqual(distribution.median)
        expect(distribution.median).toBeLessThanOrEqual(distribution.q75)
        expect(distribution.q75).toBeLessThanOrEqual(distribution.max)
        expect(distribution.hit_rate_pct).toBeGreaterThanOrEqual(0)
        expect(distribution.hit_rate_pct).toBeLessThanOrEqual(100)
      }
    }
    for (const event of historicalEvents(data)) {
      for (const field of [...Object.keys(stats.all_46.horizons), ...Object.keys(stats.all_46.mfe_mae)]) {
        expect(typeof event[field as keyof typeof event]).toBe('number')
      }
    }
  })

  it('loads the validated data from a relative runtime URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetchMock)
    try {
      expect(await loadStudyData()).toBe(data)
      expect(fetchMock).toHaveBeenCalledWith('./data/study_data.json')
    } finally { vi.unstubAllGlobals() }
  })
})

describe('event filters and comparisons', () => {
  it('combines case-insensitive note/date/era search and filters without mutating source', () => {
    const [first] = data.events
    expect(filterEvents(data.events, { query: first.date_display })).toEqual([first])
    expect(filterEvents(data.events, { query: first.mike_notes.toUpperCase() })).toContain(first)
    const results = filterEvents(data.events, { era: first.era, outcome: first.outcome_bucket, upDays: String(first.calc_up_days), episodeFirst: true })
    expect(results).toContain(first)
    expect(results.every(event => event.era === first.era && event.outcome_bucket === first.outcome_bucket && event.calc_up_days === first.calc_up_days && event.is_episode_first)).toBe(true)
    expect(filterEvents(data.events, { episodeFirst: true })).toHaveLength(24)
    expect(filterEvents(data.events, { outcome: 'Non-Bottom Combined' })).toHaveLength(33)
    expect(data.events[0]).toBe(first)
  })

  it('sorts both dates and numeric return columns with nulls last in either direction', () => {
    const dates = sortEvents(data.events, 'date', 'desc')
    expect(dates[0].date).toBe(data.metadata.as_of_date)
    for (const dir of ['asc', 'desc'] as const) {
      const rows = sortEvents(data.events, 'fwd_252d', dir)
      expect(rows.at(-1)?.fwd_252d).toBeNull()
      const values = rows.slice(0, -1).map(row => row.fwd_252d!)
      expect(values).toEqual([...values].sort((a, b) => dir === 'asc' ? a - b : b - a))
    }
    expect(data.events[0].date).toBe('1974-10-11')
  })

  it('selects the actual five nearest neighbors for either stored analog model', () => {
    for (const withVix of [false, true]) {
      const raw = withVix ? data.current_2026_12_18.top_10_analogs_vix_1990plus : data.current_2026_12_18.top_10_analogs_all_46
      expect(topAnalogs(data, withVix)).toEqual([...raw].sort((a, b) => a.distance - b.distance).slice(0, 5))
    }
    expect(topAnalogs(data, false).map(row => row.date)).not.toEqual(topAnalogs(data, true).map(row => row.date))
  })

  it('computes the outcome split from independent events', () => {
    const counts = Object.fromEntries(outcomeCounts(historicalEvents(data, true)))
    expect(counts['Major Bottom']).toBe(7)
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(23)
    expect(pct(null)).toBe('—')
  })

  it('derives deduplicated outcome statistics from the selected event records', () => {
    const rows = filterEvents(historicalEvents(data, true), { outcome: 'Major Bottom' })
    const summary = deriveOutcomeSummary(rows, data.summary_stats.deduplicated_episodes_20d)
    expect(summary.count).toBe(7)
    expect(summary.horizons.fwd_252d.n).toBe(7)
    expect(summary.horizons.fwd_252d.hit_rate_pct).toBe(100)
    expect(summary.undercut_rates.undercut_3d_low_252d_pct).toBe(0)
    expect(summary.undercut_rates.median_days_to_undercut_3d_low).toBeNull()
  })
})
