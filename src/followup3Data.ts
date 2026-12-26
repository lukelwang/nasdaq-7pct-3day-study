export type Followup3Table = {
  heading?: string
  source?: string
  columns: string[]
  rows: string[][]
}

export type Followup3Block =
  | { type: 'paragraph'; text: string }
  | { type: 'list' | 'ordered-list'; items: string[] }

export type Followup3Data = {
  source: string
  metadata: {
    last_bar_date: string
    webby_table_post: string
    webby_episode_post: string
    webby_youtube_url: string
    webby_episode_title: string
    webby_episode_duration: string
  }
  insight: { heading: string; blocks: Followup3Block[] }
  levelsTable: Followup3Table & { heading: string }
  charts: { path: string; caption: string; width: number; height: number }[]
  outcomeRangesTable: Followup3Table & { heading: string }
  reconciliationSummary: string[]
  reconciliationTable: Followup3Table & { heading: string }
  caveats: string[]
  evidenceTables: (Followup3Table & { source: string })[]
}

export async function loadFollowup3Data(): Promise<Followup3Data> {
  const response = await fetch('./data/followup3_data.json')
  if (!response.ok) throw new Error(`Unable to load follow-up 3 data (HTTP ${response.status}).`)
  try {
    return await response.json()
  } catch (reason) {
    throw new Error(`Invalid follow-up 3 data: unable to parse JSON (${reason instanceof Error ? reason.message : String(reason)})`)
  }
}
