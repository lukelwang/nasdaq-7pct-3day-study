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

  it.each([
    [false, [
      ['2022-03-17', 0.756], ['2015-08-28', 0.901], ['1998-10-16', 0.954],
      ['2022-02-01', 1.046], ['2025-04-24', 1.372],
    ]],
    [true, [
      ['2022-03-17', 0.993], ['2015-08-28', 1.188], ['2022-02-01', 1.218],
      ['2025-04-24', 1.589], ['1998-10-16', 1.657],
    ]],
  ] as const)('selects independently recorded nearest neighbors (with VIX: %s)', (withVix, expected) => {
    expect(topAnalogs(data, withVix).map(row => [row.date, row.distance])).toEqual(expected)
    const reordered = structuredClone(data)
    reordered.current_2026_12_18.top_10_analogs_all_46.reverse()
    reordered.current_2026_12_18.top_10_analogs_vix_1990plus.reverse()
    expect(topAnalogs(reordered, withVix).map(row => [row.date, row.distance])).toEqual(expected)
  })

  it('computes the outcome split from independent events', () => {
    const counts = Object.fromEntries(outcomeCounts(historicalEvents(data, true)))
    expect(counts).toEqual({ 'Major Bottom': 7, 'Tradable Rally then Roll': 5, 'Rollover / Chop': 11 })
    expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(23)
    expect(pct(null)).toBe('—')
  })

  // Expected values were calculated separately from the rounded episode-first
  // records, rather than by reproducing deriveOutcomeSummary in this test.
  it.each([
    { outcome: 'Major Bottom', count: 7,
      returns: { mean: 55.56, median: 59.73, hit_rate_pct: 100, min: 27.38, max: 75.75 },
      monthMedian: 10.43, adverseMedian: -1.41,
      rates: { undercut_signal_low_252d_pct: 28.6, undercut_3d_low_252d_pct: 0, undercut_3d_close_252d_pct: 0, median_days_to_undercut_signal_low: 25, median_days_to_undercut_3d_low: null } },
    { outcome: 'Tradable Rally then Roll', count: 5,
      returns: { mean: -12.57, median: -14.24, hit_rate_pct: 20, min: -40, max: 25.11 },
      monthMedian: 9.29, adverseMedian: -26.96,
      rates: { undercut_signal_low_252d_pct: 100, undercut_3d_low_252d_pct: 80, undercut_3d_close_252d_pct: 80, median_days_to_undercut_signal_low: 21, median_days_to_undercut_3d_low: 97.5 } },
    { outcome: 'Rollover / Chop', count: 11,
      returns: { mean: -2.99, median: 6.63, hit_rate_pct: 54.5, min: -49.21, max: 28.03 },
      monthMedian: -6.44, adverseMedian: -28.86,
      rates: { undercut_signal_low_252d_pct: 100, undercut_3d_low_252d_pct: 90.9, undercut_3d_close_252d_pct: 90.9, median_days_to_undercut_signal_low: 2, median_days_to_undercut_3d_low: 11 } },
  ])('derives independent deduplicated expectations for $outcome', expected => {
    const rows = filterEvents(historicalEvents(data, true), { outcome: expected.outcome })
    const summary = deriveOutcomeSummary(rows, data.summary_stats.deduplicated_episodes_20d)
    expect(summary.count).toBe(expected.count)
    expect(summary.horizons.fwd_252d).toMatchObject({ n: expected.count, ...expected.returns })
    expect(summary.horizons.fwd_21d.median).toBe(expected.monthMedian)
    expect(summary.mfe_mae.mae_intraday_1y.median).toBe(expected.adverseMedian)
    expect(summary.undercut_rates).toEqual(expected.rates)
  })
})

function changed(path: string, value: unknown) {
  const copy: unknown = structuredClone(data)
  const keys = path.split('.')
  let row = copy as Record<string, unknown>
  for (const key of keys.slice(0, -1)) row = row[key] as Record<string, unknown>
  row[keys.at(-1)!] = value
  return copy
}

describe('runtime schema validation', () => {
  it.each([
    ['metadata', undefined],
    ['metadata.title', null],
    ['metadata.data_sources', []],
    ['metadata.data_sources.price_history', undefined],
    ['metadata.data_caveats', undefined],
    ['metadata.data_caveats.0', {}],
    ['metadata.total_events', '47'],
    ['metadata.historical_events', 1.5],
    ['index_verification', null],
    ['index_verification.matched_dates', undefined],
    ['index_verification.dates_with_diff_gt_0_015pct', {}],
    ['index_verification.dates_with_diff_gt_0_015pct.0.diff_3d_pct', null],
    ['index_verification.transcription_audit', undefined],
    ['index_verification.transcription_audit.notes_discrepancies', null],
    ['scan_discrepancies', []],
    ['scan_discrepancies.in_scan_not_in_mike', undefined],
    ['scan_discrepancies.in_mike_not_in_scan', {}],
    ['scan_discrepancies.near_misses_ret3_6_85_to_7_00_under_both.0.ret3_pct', '6.99'],
    ['scan_discrepancies.crossed_above_sma50_or_sma200_examples.0.sma200', null],
    ['summary_stats', undefined],
    ['summary_stats.all_46.horizons', undefined],
    ['summary_stats.all_46.horizons.fwd_42d', undefined],
    ['summary_stats.all_46.horizons.fwd_1d.median', '0.33'],
    ['summary_stats.all_46.horizons.fwd_1d.n', 0],
    ['summary_stats.all_46.horizons.fwd_1d.hit_rate_pct', 101],
    ['summary_stats.deduplicated_episodes_20d', null],
    ['summary_stats.deduplicated_episodes_20d.mfe_mae', {}],
    ['summary_stats.deduplicated_episodes_20d.undercut_rates', null],
    ['summary_stats.by_up_days', {}],
    ['summary_stats.by_up_days_dedup.2_of_3', undefined],
    ['summary_stats.by_outcome_bucket.Major Bottom.horizons.fwd_252d.q75', null],
    ['summary_stats.by_era', {}],
    ['summary_stats.cooldown_sensitivity.cooldown_42d_episodes_hist', undefined],
    ['discriminators', undefined],
    ['discriminators.deduplicated_episodes_20d', []],
    ['discriminators.all_46.0.major_bottom', null],
    ['discriminators.deduplicated_episodes_20d.0.non_bottom_combined.median', undefined],
    ['discriminators.deduplicated_episodes_20d.11.major_bottom.rate_pct', null],
    ['event_study_bands', null],
    ['event_study_bands.major_bottom', undefined],
    ['event_study_bands.non_bottom_combined', {}],
    ['event_study_bands.all_46.t', []],
    ['event_study_bands.tradable_rally.median', []],
    ['event_study_bands.rollover_chop.p25.0', null],
    ['event_study_bands.deduplicated_episodes_20d.p75.0', '100'],
    ['current_2026_12_18', undefined],
    ['current_2026_12_18.event', null],
    ['current_2026_12_18.event.signal_day_low', undefined],
    ['current_2026_12_18.positioning_vs_history', []],
    ['current_2026_12_18.positioning_vs_history.vix_close', undefined],
    ['current_2026_12_18.positioning_vs_history.vix_close.pct_rank_all_46', null],
    ['current_2026_12_18.positioning_vs_history.drawdown_cycle_pct.iqr_major_bottom', [-20]],
    ['current_2026_12_18.top_10_analogs_all_46', []],
    ['current_2026_12_18.top_10_analogs_vix_1990plus', undefined],
    ['current_2026_12_18.top_10_analogs_all_46.0.distance', '0.756'],
    ['current_2026_12_18.top_10_analogs_vix_1990plus.0.fwd_63d', null],
    ['events', []],
    ['events.0.date_display', null],
    ['events.0.is_historical', 1],
    ['events.0.is_episode_first', 'true'],
    ['events.0.is_episode_first_42d', undefined],
    ['events.0.has_intraday_hl', undefined],
    ['events.0.under_both_at_t', null],
    ['events.0.held_signal_low_21d', 1],
    ['events.0.undercut_3d_low_252d', null],
    ['events.0.days_to_undercut_signal_low', '37'],
    ['events.0.path_m20_p126', []],
    ['events.0.path_m20_p126.1', null],
    ['events.46.path_m20_p126.1', null],
    ['events.46.path_m20_p126.21', 101],
  ])('rejects malformed %s with the failing field path', (path, value) => {
    // Array paths are rendered with [index] in descriptive validation errors.
    const errorPath = path.replace(/\.(\d+)(?=\.|$)/g, '[$1]')
    expect(() => validateStudyData(changed(path, value))).toThrow(errorPath)
  })

  const forwardFields = [
    'fwd_1d', 'fwd_5d', 'fwd_10d', 'fwd_21d', 'fwd_42d', 'fwd_63d', 'fwd_126d', 'fwd_252d',
    ...['1m', '3m', '6m', '1y'].flatMap(window => ['mfe_close', 'mae_close', 'mfe_intraday', 'mae_intraday'].map(metric => `${metric}_${window}`)),
  ]

  it.each(forwardFields)('requires null current and numeric historical %s in both current representations', field => {
    for (const prefix of ['events.46', 'current_2026_12_18.event']) {
      expect(() => validateStudyData(changed(`${prefix}.${field}`, 0))).toThrow(`${field}: current signal must be null`)
      expect(() => validateStudyData(changed(`${prefix}.${field}`, undefined))).toThrow(`${field}: current signal must be null`)
    }
    expect(() => validateStudyData(changed(`events.0.${field}`, null))).toThrow(field)
  })

  it.each(['undercut_signal_low_252d', 'held_signal_low_21d', 'undercut_3d_low_252d', 'undercut_3d_close_252d', 'days_to_undercut_signal_low', 'days_to_undercut_3d_low', 'days_to_undercut_3d_close'])('requires pending current outcome field %s', field => {
    for (const prefix of ['events.46', 'current_2026_12_18.event']) expect(() => validateStudyData(changed(`${prefix}.${field}`, false))).toThrow(field)
  })

  it('rejects missing discriminator features even when the remaining rows are valid', () => {
    const copy = structuredClone(data)
    copy.discriminators.deduplicated_episodes_20d = copy.discriminators.deduplicated_episodes_20d.filter(row => row.feature !== 'pct_vs_sma50')
    expect(() => validateStudyData(copy)).toThrow('missing required feature pct_vs_sma50')
  })

  it('rejects unexpected keys that component iteration would otherwise render unchecked', () => {
    for (const path of ['summary_stats.all_46.horizons.extra', 'summary_stats.by_up_days.extra', 'summary_stats.by_up_days_dedup.extra', 'summary_stats.by_outcome_bucket.extra', 'current_2026_12_18.positioning_vs_history.extra']) {
      expect(() => validateStudyData(changed(path, {}))).toThrow(/unexpected/)
    }
  })

  it('rejects truncated band axes even when all data arrays are truncated together', () => {
    const copy = structuredClone(data)
    for (const band of Object.values(copy.event_study_bands)) {
      for (const key of ['t', 'mean', 'median', 'p10', 'p25', 'p75', 'p90'] as const) band[key] = band[key].slice(1)
    }
    for (const event of copy.events) event.path_m20_p126 = event.path_m20_p126.slice(1)
    expect(() => validateStudyData(copy)).toThrow('event_study_bands.all_46.t')
  })

  it('checks current identity and historical episode outcome availability', () => {
    expect(() => validateStudyData(changed('current_2026_12_18.event.date', '2026-12-17'))).toThrow(/current signal identity/)
    expect(() => validateStudyData(changed('current_2026_12_18.event.is_historical', true))).toThrow(/fwd_1d/)
    const copy = structuredClone(data)
    for (const event of copy.events) if (event.outcome_bucket === 'Rollover / Chop') event.outcome_bucket = 'Major Bottom'
    expect(() => validateStudyData(copy)).toThrow(/missing historical episode-first outcome group Rollover/)
  })

  it('accepts realistic changed analytical values and replication discrepancies', () => {
    const copy = structuredClone(data)
    copy.index_verification.matched_dates = 45
    copy.scan_discrepancies.in_scan_not_in_mike = ['2026-12-17'] as never[]
    copy.scan_discrepancies.in_mike_not_in_scan = ['2026-12-16'] as never[]
    copy.metadata.data_caveats = []
    copy.current_2026_12_18.positioning_vs_history.vix_close.pct_rank_all_46 = 88
    copy.current_2026_12_18.positioning_vs_history.drawdown_cycle_pct.pct_rank_all_46 = 12
    copy.current_2026_12_18.event.vix_close = 45
    copy.current_2026_12_18.event.drawdown_cycle_pct = -40
    expect(() => validateStudyData(copy)).not.toThrow()
  })

  it.each(['top_10_analogs_all_46', 'top_10_analogs_vix_1990plus'] as const)('rejects truncated or duplicate %s analog rankings', model => {
    const copy = structuredClone(data)
    copy.current_2026_12_18[model].pop()
    expect(() => validateStudyData(copy)).toThrow(`current_2026_12_18.${model}: expected the top 10 analogs`)
    const duplicate = structuredClone(data)
    duplicate.current_2026_12_18[model][1].date = duplicate.current_2026_12_18[model][0].date
    expect(() => validateStudyData(duplicate)).toThrow(`current_2026_12_18.${model}: duplicate analog dates`)
  })

  it('reports a descriptive error when a truncated JSON response cannot be parsed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new SyntaxError('Unexpected end of JSON input') } }))
    try { await expect(loadStudyData()).rejects.toThrow('Invalid study data: unable to parse JSON (Unexpected end of JSON input)') }
    finally { vi.unstubAllGlobals() }
  })

  it('rejects malformed fetch payloads before returning them to the UI', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => changed('discriminators.deduplicated_episodes_20d', []) }))
    try { await expect(loadStudyData()).rejects.toThrow('discriminators.deduplicated_episodes_20d') }
    finally { vi.unstubAllGlobals() }
  })
})
