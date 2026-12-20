import type followupJson from '../public/data/followup_data.json'

export type FollowupData = typeof followupJson

export async function loadFollowupData(): Promise<FollowupData> {
  const response = await fetch('./data/followup_data.json')
  if (!response.ok) throw new Error(`Unable to load follow-up data (HTTP ${response.status}).`)
  try {
    return await response.json()
  } catch (reason) {
    throw new Error(`Invalid follow-up data: unable to parse JSON (${reason instanceof Error ? reason.message : String(reason)})`)
  }
}
