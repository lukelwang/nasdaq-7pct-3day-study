import type studyJson from '../public/data/study_data.json'

export type StudyData = typeof studyJson
export type EventRecord = StudyData['events'][number]

export const fmt = (value: number | null | undefined, digits = 2) =>
  value == null ? '—' : value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const pct = (value: number | null | undefined, digits = 2) =>
  value == null ? '—' : `${value > 0 ? '+' : ''}${fmt(value, digits)}%`

export const rate = (value: number | null | undefined, digits = 1) =>
  value == null ? '—' : `${fmt(value, digits)}%`

export function historicalEvents(data: StudyData, deduplicated = false) {
  return data.events.filter(event => event.is_historical && (!deduplicated || event.is_episode_first))
}

export interface EventFilters {
  query?: string
  era?: string
  outcome?: string
  upDays?: string
  episodeFirst?: boolean
}

export function filterEvents(events: EventRecord[], filters: EventFilters) {
  const active = (value: string | undefined) => value && value !== 'All'
  const query = filters.query?.trim().toLowerCase()
  return events.filter(event => {
    if (query && ![event.date, event.date_display, event.era, event.mike_notes].some(value => value.toLowerCase().includes(query))) return false
    if (active(filters.era) && event.era !== filters.era) return false
    if (filters.outcome === 'Non-Bottom Combined') {
      if (!event.is_historical || event.outcome_bucket === 'Major Bottom') return false
    } else if (active(filters.outcome) && event.outcome_bucket !== filters.outcome) return false
    if (active(filters.upDays) && event.calc_up_days !== Number(filters.upDays)) return false
    return !filters.episodeFirst || event.is_episode_first
  })
}

export function sortEvents(events: EventRecord[], key: keyof EventRecord, direction: 'asc' | 'desc') {
  return [...events].sort((a, b) => {
    const left = a[key], right = b[key]
    if (left == null) return right == null ? a.date.localeCompare(b.date) : 1
    if (right == null) return -1
    const comparison = typeof left === 'number' && typeof right === 'number'
      ? left - right
      : String(left).localeCompare(String(right))
    return (direction === 'asc' ? comparison : -comparison) || a.date.localeCompare(b.date)
  })
}

export function topAnalogs(data: StudyData, withVix: boolean, limit = 5) {
  const current = data.current_2026_12_18
  const rows = withVix ? current.top_10_analogs_vix_1990plus : current.top_10_analogs_all_46
  return [...rows].sort((a, b) => a.distance - b.distance).slice(0, limit)
}

export function outcomeCounts(events: EventRecord[]) {
  return Object.entries(events.reduce<Record<string, number>>((counts, event) => {
    counts[event.outcome_bucket] = (counts[event.outcome_bucket] ?? 0) + 1
    return counts
  }, {}))
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invalid study data: ${message}`)
}

function record(value: unknown, path: string): Record<string, unknown> {
  check(object(value), `${path}: expected an object`)
  return value
}

function array(value: unknown, path: string, nonEmpty = false): unknown[] {
  check(Array.isArray(value) && (!nonEmpty || value.length > 0), `${path}: expected ${nonEmpty ? 'a non-empty' : 'an'} array`)
  return value
}

function scalar(value: unknown, path: string, type: 'string' | 'number' | 'boolean') {
  check(typeof value === type && (type !== 'number' || Number.isFinite(value)), `${path}: expected ${type === 'number' ? 'a finite number' : `a ${type}`}`)
}

function fields(row: Record<string, unknown>, path: string, names: readonly string[], type: 'string' | 'number' | 'boolean') {
  for (const name of names) scalar(row[name], `${path}.${name}`, type)
}

function count(value: unknown, path: string) {
  scalar(value, path, 'number')
  check(Number.isInteger(value) && (value as number) >= 0, `${path}: expected a non-negative integer`)
}

function percentage(value: unknown, path: string) {
  scalar(value, path, 'number')
  check((value as number) >= 0 && (value as number) <= 100, `${path}: expected a percentage from 0 to 100`)
}

function checkFinite(value: unknown, path = 'root'): void {
  if (typeof value === 'number') check(Number.isFinite(value), `${path}: non-finite numeric value`)
  else if (Array.isArray(value)) value.forEach((item, index) => checkFinite(item, `${path}[${index}]`))
  else if (object(value)) Object.entries(value).forEach(([key, item]) => checkFinite(item, `${path}.${key}`))
}

const horizons = ['fwd_1d', 'fwd_5d', 'fwd_10d', 'fwd_21d', 'fwd_42d', 'fwd_63d', 'fwd_126d', 'fwd_252d']
const excursions = ['1m', '3m', '6m', '1y'].flatMap(window => ['mfe_close', 'mae_close', 'mfe_intraday', 'mae_intraday'].map(metric => `${metric}_${window}`))
const stateFeatures = ['drawdown_cycle_pct', 'drawdown_52w_pct', 'pct_vs_sma200', 'pct_vs_sma50', 'days_below_sma200', 'rv20_ann_pct', 'vix_close', 'calc_3d_pct']
const outcomeBuckets = ['Major Bottom', 'Tradable Rally then Roll', 'Rollover / Chop']
const outcomeFlags = ['undercut_signal_low_252d', 'held_signal_low_21d', 'undercut_3d_low_252d', 'undercut_3d_close_252d']
const undercutDays = ['days_to_undercut_signal_low', 'days_to_undercut_3d_low', 'days_to_undercut_3d_close']

function distribution(value: unknown, path: string) {
  const row = record(value, path)
  count(row.n, `${path}.n`)
  check((row.n as number) > 0, `${path}.n: expected observations`)
  fields(row, path, ['mean', 'median', 'q25', 'q75', 'iqr', 'min', 'max'], 'number')
  percentage(row.hit_rate_pct, `${path}.hit_rate_pct`)
  check((row.min as number) <= (row.q25 as number) && (row.q25 as number) <= (row.median as number)
    && (row.median as number) <= (row.q75 as number) && (row.q75 as number) <= (row.max as number)
    && (row.iqr as number) >= 0, `${path}: invalid distribution bounds`)
}

function summary(value: unknown, path: string) {
  const row = record(value, path)
  count(row.count, `${path}.count`)
  check((row.count as number) > 0, `${path}.count: expected observations`)
  for (const [group, names] of [['horizons', horizons], ['mfe_mae', excursions]] as const) {
    const stats = record(row[group], `${path}.${group}`)
    check(Object.keys(stats).every(name => names.includes(name)), `${path}.${group}: unexpected metric`)
    for (const name of names) {
      distribution(stats[name], `${path}.${group}.${name}`)
      check((stats[name] as Record<string, unknown>).n === row.count, `${path}.${group}.${name}.n: must match summary count`)
    }
  }
  const rates = record(row.undercut_rates, `${path}.undercut_rates`)
  for (const name of ['undercut_signal_low_252d_pct', 'undercut_3d_low_252d_pct', 'undercut_3d_close_252d_pct']) percentage(rates[name], `${path}.undercut_rates.${name}`)
  for (const name of ['median_days_to_undercut_signal_low', 'median_days_to_undercut_3d_low']) {
    if (rates[name] !== null) scalar(rates[name], `${path}.undercut_rates.${name}`, 'number')
  }
}

function eventRecord(value: unknown, path: string, axis?: number[]) {
  const row = record(value, path)
  fields(row, path, ['date', 'date_display', 'era', 'mike_notes', 'outcome_bucket', 'objective_outcome'], 'string')
  fields(row, path, ['is_historical', 'has_intraday_hl', 'under_both_at_t', 'under_both_at_t_minus_3', 'under_both_all_3_days', 'is_episode_first', 'is_episode_first_42d', 'is_episode_first_63d'], 'boolean')
  fields(row, path, ['mike_3d_pct', 'calc_3d_pct', 'diff_3d_pct', 'close', 'open', 'high', 'low', 'sma50', 'sma200', 'pct_vs_sma50', 'pct_vs_sma200', 'drawdown_52w_pct', 'drawdown_cycle_pct', 'rv20_ann_pct', 'signal_day_low', 'pre_3d_low'], 'number')
  for (const name of ['id', 'mike_up_days', 'calc_up_days', 'days_below_sma200', 'episode_id', 'episode_id_42d', 'episode_id_63d']) count(row[name], `${path}.${name}`)
  if (row.vix_close !== null) scalar(row.vix_close, `${path}.vix_close`, 'number')
  for (const name of [...horizons, ...excursions, ...outcomeFlags, ...undercutDays]) {
    if (!row.is_historical) check(row[name] === null, `${path}.${name}: current signal must be null`)
    else if (undercutDays.includes(name)) {
      if (row[name] !== null) count(row[name], `${path}.${name}`)
    } else scalar(row[name], `${path}.${name}`, outcomeFlags.includes(name) ? 'boolean' : 'number')
  }
  if (axis) {
    const values = array(row.path_m20_p126, `${path}.path_m20_p126`, true)
    check(values.length === axis.length, `${path}.path_m20_p126: path length must match band axis`)
    values.forEach((reading, index) => {
      if (!row.is_historical && axis[index] > 0) check(reading === null, `${path}.path_m20_p126[${index}]: current forward path must be null`)
      else scalar(reading, `${path}.path_m20_p126[${index}]`, 'number')
    })
    check(values[axis.indexOf(0)] === 100, `${path}.path_m20_p126: invalid signal-day normalization`)
  }
}

export function validateStudyData(input: unknown): asserts input is StudyData {
  const root = record(input, 'root')
  checkFinite(root)
  const metadata = record(root.metadata, 'metadata')
  fields(metadata, 'metadata', ['title', 'generated_at_utc', 'as_of_date', 'index_symbol', 'index_name', 'signal_rule'], 'string')
  for (const name of ['total_events', 'historical_events', 'deduplicated_historical_episodes_20d']) count(metadata[name], `metadata.${name}`)
  const sources = record(metadata.data_sources, 'metadata.data_sources')
  fields(sources, 'metadata.data_sources', ['price_history', 'vix_history', 'mike_table_image'], 'string')
  Object.entries(sources).forEach(([name, source]) => scalar(source, `metadata.data_sources.${name}`, 'string'))
  array(metadata.data_caveats, 'metadata.data_caveats').forEach((item, index) => scalar(item, `metadata.data_caveats[${index}]`, 'string'))

  const verification = record(root.index_verification, 'index_verification')
  fields(verification, 'index_verification', ['verified_index'], 'string')
  for (const name of ['matched_dates', 'total_mike_dates', 'exact_up_days_matches', 'under_both_at_t_count', 'under_both_at_t_minus_3_count', 'under_both_all_3_days_count']) count(verification[name], `index_verification.${name}`)
  fields(verification, 'index_verification', ['median_abs_diff_3d_pct', 'max_abs_diff_3d_pct'], 'number')
  array(verification.dates_with_diff_gt_0_015pct, 'index_verification.dates_with_diff_gt_0_015pct').forEach((item, index) => {
    const path = `index_verification.dates_with_diff_gt_0_015pct[${index}]`, row = record(item, path)
    fields(row, path, ['date'], 'string')
    fields(row, path, ['mike_3d_pct', 'calc_3d_pct', 'diff_3d_pct'], 'number')
  })
  const audit = record(verification.transcription_audit, 'index_verification.transcription_audit')
  for (const name of ['csv_vs_image_rows_checked', 'date_discrepancies', 'up_days_discrepancies', 'move_3d_pct_discrepancies']) count(audit[name], `index_verification.transcription_audit.${name}`)
  array(audit.notes_discrepancies, 'index_verification.transcription_audit.notes_discrepancies').forEach((item, index) => scalar(item, `index_verification.transcription_audit.notes_discrepancies[${index}]`, 'string'))

  const scan = record(root.scan_discrepancies, 'scan_discrepancies')
  fields(scan, 'scan_discrepancies', ['full_history_range'], 'string')
  for (const name of ['total_scan_hits', 'mike_table_count', 'crossed_above_sma50_or_sma200_on_day_t_count']) count(scan[name], `scan_discrepancies.${name}`)
  for (const name of ['in_scan_not_in_mike', 'in_mike_not_in_scan']) array(scan[name], `scan_discrepancies.${name}`).forEach((item, index) => scalar(item, `scan_discrepancies.${name}[${index}]`, 'string'))
  for (const name of ['near_misses_ret3_6_85_to_7_00_under_both', 'crossed_above_sma50_or_sma200_examples']) {
    array(scan[name], `scan_discrepancies.${name}`).forEach((item, index) => {
      const path = `scan_discrepancies.${name}[${index}]`, row = record(item, path)
      fields(row, path, ['date'], 'string')
      fields(row, path, name === 'crossed_above_sma50_or_sma200_examples' ? ['ret3_pct', 'close', 'sma50', 'sma200'] : ['ret3_pct', 'close'], 'number')
    })
  }

  const stats = record(root.summary_stats, 'summary_stats')
  for (const name of ['all_46', 'deduplicated_episodes_20d']) summary(stats[name], `summary_stats.${name}`)
  for (const name of ['by_up_days', 'by_up_days_dedup', 'by_outcome_bucket', 'by_era']) {
    const groups = record(stats[name], `summary_stats.${name}`)
    check(Object.keys(groups).length > 0, `summary_stats.${name}: expected summary groups`)
    const required = name.startsWith('by_up_days') ? ['1_of_3', '2_of_3', '3_of_3'] : name === 'by_outcome_bucket' ? outcomeBuckets : Object.keys(groups)
    check(Object.keys(groups).every(key => required.includes(key)), `summary_stats.${name}: unexpected subgroup`)
    for (const key of required) summary(groups[key], `summary_stats.${name}.${key}`)
  }
  const cooldowns = record(stats.cooldown_sensitivity, 'summary_stats.cooldown_sensitivity')
  for (const days of [20, 42, 63]) for (const sample of ['hist', 'all47']) count(cooldowns[`cooldown_${days}d_episodes_${sample}`], `summary_stats.cooldown_sensitivity.cooldown_${days}d_episodes_${sample}`)

  const discriminators = record(root.discriminators, 'discriminators')
  const requiredFeatures = [...stateFeatures, 'calc_up_days', 'fwd_5d', 'fwd_10d', 'held_signal_low_21d_pct']
  for (const name of ['all_46', 'deduplicated_episodes_20d']) {
    const path = `discriminators.${name}`, rows = array(discriminators[name], path, true)
    const features = new Set<unknown>()
    rows.forEach((item, index) => {
      const itemPath = `${path}[${index}]`, row = record(item, itemPath)
      fields(row, itemPath, ['feature', 'label'], 'string')
      check(!features.has(row.feature), `${itemPath}.feature: duplicate feature`)
      features.add(row.feature)
      fields(row, itemPath, ['median_diff_bottom_minus_nonbottom'], 'number')
      for (const group of name === 'all_46' ? ['major_bottom', 'non_bottom_combined', 'tradable_rally', 'rollover_chop'] : ['major_bottom', 'non_bottom_combined']) {
        const groupPath = `${itemPath}.${group}`
        if (row.feature === 'held_signal_low_21d_pct') {
          const rate = record(row[group], groupPath)
          count(rate.n, `${groupPath}.n`)
          percentage(rate.rate_pct, `${groupPath}.rate_pct`)
        } else distribution(row[group], groupPath)
      }
    })
    for (const feature of requiredFeatures) check(features.has(feature), `${path}: missing required feature ${feature}`)
  }

  const bands = record(root.event_study_bands, 'event_study_bands')
  let axis: number[] = []
  for (const name of ['all_46', 'deduplicated_episodes_20d', 'major_bottom', 'tradable_rally', 'rollover_chop', 'non_bottom_combined']) {
    const path = `event_study_bands.${name}`, band = record(bands[name], path)
    const times = array(band.t, `${path}.t`, true)
    times.forEach((time, index) => scalar(time, `${path}.t[${index}]`, 'number'))
    check(times[0] === -20 && times.at(-1) === 126 && times.every((time, index) => Number.isInteger(time) && (index === 0 || (time as number) === (times[index - 1] as number) + 1)), `${path}.t: expected consecutive trading days from -20 to +126`)
    if (name === 'all_46') axis = times as number[]
    check(times.length === axis.length && times.every((time, index) => time === axis[index]), `${path}.t: must match all_46 axis`)
    count(band.n, `${path}.n`)
    check((band.n as number) > 0, `${path}.n: expected observations`)
    for (const metric of ['mean', 'median', 'p10', 'p25', 'p75', 'p90']) {
      const values = array(band[metric], `${path}.${metric}`, true)
      check(values.length === axis.length, `${path}.${metric}: band length must match axis`)
      values.forEach((value, index) => scalar(value, `${path}.${metric}[${index}]`, 'number'))
    }
  }

  const events = array(root.events, 'events', true)
  events.forEach((event, index) => eventRecord(event, `events[${index}]`, axis))
  const data = root as unknown as StudyData
  check(events.length === metadata.total_events, 'metadata.total_events: event count does not match events')
  check(new Set(data.events.map(event => event.date)).size === events.length, 'events: duplicate dates')
  const historical = historicalEvents(data), dedup = historicalEvents(data, true)
  for (const outcome of outcomeBuckets) check(dedup.some(event => event.outcome_bucket === outcome), `events: missing historical episode-first outcome group ${outcome}`)
  for (const event of historical) check(object(data.summary_stats.by_era[event.era as keyof typeof data.summary_stats.by_era]), `summary_stats.by_era: missing historical era ${event.era}`)
  check(historical.length === metadata.historical_events && historical.length === data.summary_stats.all_46.count, 'metadata.historical_events / summary_stats.all_46.count: historical count mismatch')
  check(dedup.length === metadata.deduplicated_historical_episodes_20d && dedup.length === data.summary_stats.deduplicated_episodes_20d.count, 'metadata.deduplicated_historical_episodes_20d / summary_stats.deduplicated_episodes_20d.count: episode count mismatch')

  const currentPath = 'current_2026_12_18', current = record(root[currentPath], currentPath)
  eventRecord(current.event, `${currentPath}.event`)
  const currentEvent = record(current.event, `${currentPath}.event`)
  const pending = data.events.filter(event => !event.is_historical)
  check(pending.length === 1 && currentEvent.is_historical === false && pending[0].date === currentEvent.date && pending[0].id === currentEvent.id && currentEvent.date === metadata.as_of_date, `${currentPath}.event: current signal identity must match events and metadata.as_of_date`)
  const positioning = record(current.positioning_vs_history, `${currentPath}.positioning_vs_history`)
  check(Object.keys(positioning).every(name => stateFeatures.includes(name)), `${currentPath}.positioning_vs_history: unexpected metric`)
  for (const name of stateFeatures) {
    const path = `${currentPath}.positioning_vs_history.${name}`, metric = record(positioning[name], path)
    fields(metric, path, ['current_2026_12_18', 'median_major_bottom', 'median_non_bottom'], 'number')
    for (const rank of ['pct_rank_all_46', 'pct_rank_major_bottom', 'pct_rank_non_bottom']) percentage(metric[rank], `${path}.${rank}`)
    for (const group of ['iqr_major_bottom', 'iqr_non_bottom']) {
      const values = array(metric[group], `${path}.${group}`)
      check(values.length === 2, `${path}.${group}: expected two quartiles`)
      values.forEach((value, index) => scalar(value, `${path}.${group}[${index}]`, 'number'))
      check((values[0] as number) <= (values[1] as number), `${path}.${group}: invalid quartile order`)
    }
  }
  fields(current, currentPath, ['analog_method_all_46'], 'string')
  for (const name of ['top_10_analogs_all_46', 'top_10_analogs_vix_1990plus']) {
    const path = `${currentPath}.${name}`, rows = array(current[name], path, true)
    const available = name === 'top_10_analogs_all_46' ? historical : historical.filter(event => event.vix_close !== null)
    check(rows.length === Math.min(10, available.length), `${path}: expected the top ${Math.min(10, available.length)} analogs`)
    check(new Set(rows.map((item, index) => record(item, `${path}[${index}]`).date)).size === rows.length, `${path}: duplicate analog dates`)
    rows.forEach((item, index) => {
      const itemPath = `${path}[${index}]`, row = record(item, itemPath)
      fields(row, itemPath, ['date', 'era', 'outcome_bucket', 'mike_notes'], 'string')
      fields(row, itemPath, ['distance', 'drawdown_cycle_pct', 'pct_vs_sma200', 'days_below_sma200', 'rv20_ann_pct', 'fwd_63d', 'fwd_126d', 'fwd_252d'], 'number')
      check((row.distance as number) >= 0, `${itemPath}.distance: expected a non-negative distance`)
      check(historical.some(event => event.date === row.date), `${itemPath}.date: expected a historical event`)
      if (name === 'top_10_analogs_all_46') {
        fields(row, itemPath, ['pct_vs_sma50', 'fwd_21d'], 'number')
        fields(row, itemPath, ['undercut_3d_low_252d', 'is_episode_first'], 'boolean')
        if (row.vix_close !== null) scalar(row.vix_close, `${itemPath}.vix_close`, 'number')
      } else scalar(row.vix_close, `${itemPath}.vix_close`, 'number')
    })
  }
}

export async function loadStudyData(): Promise<StudyData> {
  const response = await fetch('./data/study_data.json')
  if (!response.ok) throw new Error(`Unable to load study data (HTTP ${response.status}).`)
  let data: unknown
  try { data = await response.json() }
  catch (reason) { throw new Error(`Invalid study data: unable to parse JSON (${reason instanceof Error ? reason.message : String(reason)})`) }
  validateStudyData(data)
  return data
}
