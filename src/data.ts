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

function checkFinite(value: unknown): void {
  if (typeof value === 'number') check(Number.isFinite(value), 'non-finite numeric value')
  else if (Array.isArray(value)) value.forEach(checkFinite)
  else if (object(value)) Object.values(value).forEach(checkFinite)
}

export function validateStudyData(input: unknown): asserts input is StudyData {
  check(object(input), 'expected an object')
  checkFinite(input)
  const sections = ['metadata', 'index_verification', 'scan_discrepancies', 'summary_stats', 'discriminators', 'current_2026_12_18', 'event_study_bands']
  for (const section of sections) check(object(input[section]), `missing ${section}`)
  const data = input as unknown as StudyData
  const { metadata, events, event_study_bands: bands, current_2026_12_18: current, summary_stats: stats } = data
  check(typeof metadata.signal_rule === 'string' && object(metadata.data_sources) && Array.isArray(metadata.data_caveats), 'metadata')
  check(Array.isArray(events) && events.length === metadata.total_events, 'event count')
  check(new Set(events.map(event => event.date)).size === events.length, 'duplicate dates')
  const axis = bands.all_46?.t
  check(Array.isArray(axis) && axis.length > 0 && axis.includes(0), 'path axis')
  for (const event of events) {
    check(typeof event.date === 'string' && typeof event.era === 'string' && typeof event.outcome_bucket === 'string' && typeof event.mike_notes === 'string', 'event labels')
    check(typeof event.is_historical === 'boolean' && typeof event.is_episode_first === 'boolean', `${event.date} episode flags`)
    check([event.close, event.calc_3d_pct, event.calc_up_days, event.sma50, event.sma200, event.signal_day_low, event.pre_3d_low].every(value => typeof value === 'number'), `${event.date} signal metrics`)
    check(Array.isArray(event.path_m20_p126) && event.path_m20_p126.length === axis.length, `${event.date} path length`)
    check(event.path_m20_p126[axis.indexOf(0)] === 100, `${event.date} signal-day normalization`)
    check(event.path_m20_p126.every(value => typeof value === 'number' || (!event.is_historical && value === null)), `${event.date} path values`)
  }
  const historical = historicalEvents(data)
  const dedup = historicalEvents(data, true)
  check(historical.length === metadata.historical_events && historical.length === stats.all_46?.count, 'historical count')
  check(dedup.length === metadata.deduplicated_historical_episodes_20d && dedup.length === stats.deduplicated_episodes_20d?.count, 'episode count')
  check(events.filter(event => !event.is_historical).length === 1 && events.some(event => !event.is_historical && event.date === current.event?.date), 'current signal')
  check(object(current.positioning_vs_history) && Array.isArray(current.top_10_analogs_all_46) && Array.isArray(current.top_10_analogs_vix_1990plus), 'current positioning and analogs')
  for (const band of Object.values(bands)) {
    check([band.median, band.p25, band.p75].every(values => Array.isArray(values) && values.length === axis.length), 'band lengths')
  }
}

export async function loadStudyData(): Promise<StudyData> {
  const response = await fetch('./data/study_data.json')
  if (!response.ok) throw new Error(`Unable to load study data (HTTP ${response.status}).`)
  const data: unknown = await response.json()
  validateStudyData(data)
  return data
}
