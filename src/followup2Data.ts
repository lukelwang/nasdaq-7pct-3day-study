type Table = { columns: string[]; rows: string[][] }

export type SourceBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list' | 'ordered-list'; items: string[] }
  | ({ type: 'table' } & Table)

type SourceSection = { heading: string; blocks: SourceBlock[] }

export type Followup2Data = {
  source: string
  insight: SourceSection
  currentPriceAction: SourceSection
  charts: { path: string; caption: string; width: number; height: number }[]
  caveats: string[]
  tables: (Table & { source: string })[]
  documents: { source: string; title: string; sections: SourceSection[] }[]
}

export async function loadFollowup2Data(): Promise<Followup2Data> {
  const response = await fetch('./data/followup2_data.json')
  if (!response.ok) throw new Error(`Unable to load follow-up 2 data (HTTP ${response.status}).`)
  try {
    return await response.json()
  } catch (reason) {
    throw new Error(`Invalid follow-up 2 data: unable to parse JSON (${reason instanceof Error ? reason.message : String(reason)})`)
  }
}
