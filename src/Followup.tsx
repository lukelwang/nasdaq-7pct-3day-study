import type { ReactNode } from 'react'
import { fmt, pct, rate } from './data'
import type { FollowupData } from './followupData'
import './followup.css'

function TextList({ items }: { items: string[] }) {
  return <ul className="followup-list">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
}

function EvidenceTable({ title, columns, rows }: { title: string; columns: string[]; rows: ReactNode[][] }) {
  return <div className="table-wrap followup-table" tabIndex={0} role="region" aria-label={title}>
    <table aria-label={title}>
      <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{rows.map(([label, ...values], index) => <tr key={index}>
        <th scope="row">{label}</th>
        {values.map((value, cellIndex) => <td key={cellIndex}>{value}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}

function Evidence({ title, children }: { title: string; children: ReactNode }) {
  return <details className="panel followup-evidence"><summary>{title}</summary><div className="followup-evidence-body">{children}</div></details>
}

const featureLabels: Record<string, string> = {
  cr_day1: 'Closing range day 1',
  cr_day2: 'Closing range day 2',
  cr_day3: 'Closing range day 3',
  cr_mean_3d: 'Mean closing range',
  cr_min_3d: 'Lowest closing range',
  gain_day1: 'Gain day 1 (%)',
  gain_day2: 'Gain day 2 (%)',
  gain_day3: 'Gain day 3 (%)',
  gain_day3_minus_day1: 'Day 3 − day 1 gain (pp)',
  calc_3d_pct: '3-day gain (%)',
  day3_share_of_3d_gain_pts: 'Day 3 share of summed daily gains',
  pct_vs_sma50: 'Distance to 50 SMA (%)',
  pct_vs_sma200: 'Distance to 200 SMA (%)',
  drawdown_52w_pct: '52-week drawdown (%)',
  drawdown_cycle_pct: 'Cycle drawdown (%)',
  days_below_sma200: 'Days below 200 SMA',
  rv20_ann_pct: 'RV20 (%)',
  vix_close: 'VIX',
  fwd_5d: '+5d return (%)',
  fwd_10d: '+10d return (%)',
  fwd_21d: '+21d return (%)',
  fwd_63d: '+63d return (%)',
  fwd_126d: '+126d return (%)',
  fwd_252d: '+252d return (%)',
}

const analogLabels = {
  position_yesterday_method: 'Position only',
  position_plus_vix: 'Position + VIX',
  mike_focus_cr_gains: 'Closing range + daily gains',
  mike_focus_plus_position_vix: 'Closing range + gains + position + VIX',
}

const colorTag = (color: string) => <span className={`followup-color followup-color-${color}`}>{color}</span>
const yesNo = (value: boolean | null) => value == null ? '—' : value ? 'Yes' : 'No'
const iqr = (value: { median: number; q25: number; q75: number }, digits = 3) =>
  `${fmt(value.median, digits)} [${fmt(value.q25, digits)}, ${fmt(value.q75, digits)}]`

function FollowupEvidence({ data }: { data: FollowupData }) {
  const { group_comparisons: groups, follow_through_by_color: follow, current_2026_12_18: current, filtered_vs_yesterday: comparison, date_reconciliation: reconciliation } = data
  const horizons = ['fwd_21d', 'fwd_63d', 'fwd_126d', 'fwd_252d'] as const
  const samples = [comparison.yesterday_all_46, comparison.yesterday_dedup_20d, comparison.yesterday_three_up_25, comparison.filtered_21]
  const followCounts = [
    ['Next day up', 'next_day_up_count'],
    ['Held signal-day low 21d', 'held_signal_low_21d_count'],
    ['Undercut signal-day low within 10d', 'undercut_signal_low_10d_count'],
    ['Undercut signal-day low within 252d', 'undercut_signal_low_within_252d_count'],
    ['Closed above 50 SMA within 21d', 'closed_above_sma50_within_21d_count'],
    ['Undercut 3-day low within 252d', 'undercut_3d_low_252d_count'],
  ] as const
  return <div className="followup-support">
    <h3>Supporting evidence</h3>
    <Evidence title="Filtered event table">
      <p className="muted">{data.metadata.definitions.day1_day2_day3} {data.metadata.definitions.closing_range}</p>
      <p className="muted">{data.metadata.definitions.color_groups}</p>
      <EvidenceTable title="Filtered events" columns={['Date', 'Color', 'CR day 1', 'CR day 2', 'CR day 3', 'Gain day 1', 'Gain day 2', 'Gain day 3', 'Day 3 − day 1 (pp)', '3-day return', 'Vs. 50 SMA', 'Vs. 200 SMA', '52w drawdown', 'Cycle drawdown', 'Days below 200 SMA', 'RV20', 'VIX', '+21d', '+63d', '+126d', '+252d', 'Held signal low 21d', "Mike’s notes"]} rows={data.events.map(event => [
        event.date, colorTag(event.color_group), fmt(event.cr_day1, 3), fmt(event.cr_day2, 3), fmt(event.cr_day3, 3),
        pct(event.gain_day1), pct(event.gain_day2), pct(event.gain_day3), fmt(event.gain_day3_minus_day1),
        pct(event.calc_3d_pct), pct(event.pct_vs_sma50), pct(event.pct_vs_sma200), pct(event.drawdown_52w_pct), pct(event.drawdown_cycle_pct),
        event.days_below_sma200, rate(event.rv20_ann_pct, 2), fmt(event.vix_close),
        ...horizons.map(horizon => pct(event[horizon])), yesNo(event.held_signal_low_21d), event.mike_notes,
      ])} />
    </Evidence>
    <Evidence title="Green vs orange comparisons">
      <p className="muted">{groups.note_closing_range}</p><p className="muted">{groups.auc_note}</p>
      {[groups.green_vs_orange_all, groups.green_vs_orange_excl_2001_10_04].map(group => <div className="followup-subtable" key={group.label}>
        <h4>{group.label}</h4>
        <EvidenceTable title={group.label} columns={['Feature', 'Green median [IQR] (n)', 'Orange median [IQR] (n)', 'AUC']} rows={Object.entries(group.features).map(([feature, stats]) => [
          featureLabels[feature] ?? feature, `${iqr(stats.green)} (${stats.green.n})`, `${iqr(stats.orange)} (${stats.orange.n})`, fmt(stats.auc_green_gt_orange, 3),
        ])} />
        <EvidenceTable title={`${group.label}: counts`} columns={['Measure', 'Green', 'Orange']} rows={[
          ['Accelerating (day 3 > day 1)', `${group.green_accelerating_count}/${group.n_green}`, `${group.orange_accelerating_count}/${group.n_orange}`],
          ['Held signal-day low 21d', `${group.green_held_signal_low_21d_count}/${group.n_green}`, `${group.orange_held_signal_low_21d_count}/${group.n_orange}`],
        ]} />
      </div>)}
    </Evidence>
    <Evidence title="Follow-through by color">
      <EvidenceTable title="Forward returns by color" columns={['Horizon', `Green (n=${follow.green.n}) median [IQR], hit rate`, `Orange (n=${follow.orange.n}) median [IQR], hit rate`]} rows={(['fwd_1d', 'fwd_5d', 'fwd_10d', ...horizons] as const).map(horizon => [
        `+${horizon.slice(4)} (%)`, ...[follow.green, follow.orange].map(group => `${iqr(group[horizon], 2)}, ${rate(group[horizon].hit_rate_pct)}`),
      ])} />
      <EvidenceTable title="Follow-through counts" columns={['Measure', 'Green', 'Orange']} rows={followCounts.map(([label, field]) => [
        label, `${follow.green[field]}/${follow.green.n}`, `${follow.orange[field]}/${follow.orange.n}`,
      ])} />
      <p className="muted">{follow.definitions.undercut_signal_low_10d}. {follow.definitions.closed_above_sma50_within_21d}.</p>
    </Evidence>
    <Evidence title="Current signal vs filtered distributions">
      <p className="muted">{current.percentile_definition}</p>
      <EvidenceTable title="Current signal percentile ranks" columns={['Feature', current.event.date, 'Filtered rank', 'Historical n', 'Green rank', 'Orange rank', 'Green median', 'Orange median']} rows={Object.entries(current.readings_vs_filtered_distributions).map(([feature, stats]) => [
        featureLabels[feature] ?? feature, fmt(stats.current, 3), rate(stats.pct_rank_filtered_hist), stats.n_hist, rate(stats.pct_rank_green), rate(stats.pct_rank_orange), fmt(stats.green_median, 3), fmt(stats.orange_median, 3),
      ])} />
      <h4>Closest analogs</h4><p className="muted">{current.analog_method}</p>
      {Object.entries(current.analogs).map(([method, analogs]) => <div className="followup-subtable" key={method}>
        <h4>{analogLabels[method as keyof typeof analogLabels]} · n = {analogs.n_pool}</h4>
        <EvidenceTable title={analogLabels[method as keyof typeof analogLabels]} columns={['Date', 'Color', 'Distance', '+21d', '+63d', '+252d', "Mike’s notes"]} rows={analogs.top.map(event => [
          event.date, colorTag(event.color_group), fmt(event.distance, 3), pct(event.fwd_21d), pct(event.fwd_63d), pct(event.fwd_252d), event.mike_notes,
        ])} />
      </div>)}
    </Evidence>
    <Evidence title="Filtered sample vs yesterday’s headline rates">
      <EvidenceTable title="Sample comparisons" columns={['Sample', 'n', 'Major bottom (yesterday bucket)', ...horizons.map(horizon => `+${horizon.slice(4)} median (hit rate)`), 'Held signal low 21d', 'Undercut 3-day low 252d']} rows={samples.map(sample => [
        sample.label, sample.n, `${sample.yesterday_bucket_counts['Major Bottom']}/${sample.n} (${rate(sample.major_bottom_share_pct)})`,
        ...horizons.map(horizon => `${pct(sample.horizons[horizon].median)} (${rate(sample.horizons[horizon].hit_rate_pct)})`),
        rate(sample.held_signal_low_21d_pct), rate(sample.undercut_3d_low_252d_pct),
      ])} />
    </Evidence>
    <Evidence title="Date reconciliation">
      <EvidenceTable title="Date and transcription checks" columns={['Check', 'Result']} rows={[
        ['Image rows', reconciliation.image_rows],
        ['Transcription rows', reconciliation.csv_rows],
        ['All rows match', yesNo(reconciliation.all_rows_match)],
        ['All three up days in table', yesNo(reconciliation.all_rows_up_days_3_in_table)],
        ['All three up days in prices', yesNo(reconciliation.all_rows_up_days_3_from_prices)],
        ['Yesterday’s signal dates', reconciliation.yesterday_list_count],
        ['Yesterday’s three-up dates', reconciliation.yesterday_three_up_count],
        ['Retained dates (including current)', reconciliation.filtered_count],
        ['Dropped three-up dates match expected', yesNo(reconciliation.dropped_matches_expected)],
        ['Filtered dates absent from three-up list', reconciliation.filtered_not_in_three_up.length],
      ]} />
      <EvidenceTable title="Dropped dates" columns={['Dropped date', 'Prior kept date', 'Trading days after', 'Dropped 3-day return', 'Kept 3-day return', 'Dropped larger?']} rows={reconciliation.dropped_vs_prior_kept.map(row => [
        row.dropped_date, row.prior_kept_3up_date, row.trading_days_between, pct(row.dropped_calc_3d_pct), pct(row.prior_kept_calc_3d_pct), yesNo(row.dropped_is_larger_3d_move),
      ])} />
      <p>{reconciliation.same_move_rule.finding}</p>
      <TextList items={reconciliation.same_move_rule.rejected_alternatives} />
      <p>{reconciliation.same_move_rule.price_context}</p>
      <h4>3-day return differences</h4>
      <EvidenceTable title="Webster vs recalculated returns" columns={['Date', 'Webster', 'Recalculated', 'Difference (pp)']} rows={data.three_day_pct_discrepancies_vs_mike.map(row => [
        row.date, pct(row.mike_3d_pct), pct(row.calc_3d_pct), fmt(row.diff),
      ])} />
    </Evidence>
  </div>
}

export function Followup({ data }: { data: FollowupData }) {
  const { takeaways, current_price_action: current, bottom_confirmation, rollover_warning, caveats } = data.interpretation
  const historical = data.events.filter(event => event.is_historical)
  const green = historical.filter(event => event.color_group === 'green').length
  const orange = historical.filter(event => event.color_group === 'orange').length
  return <div className="followup">
    <article className="panel followup-takeaways">
      <h3>What the filtered study teaches</h3>
      <TextList items={takeaways} />
      <div className="followup-sample" aria-label="Filtered historical sample">
        <span><strong>{historical.length}</strong> historical filtered dates</span>
        <span className="followup-color-green"><strong>{green}</strong> green</span>
        <span className="followup-color-orange"><strong>{orange}</strong> orange</span>
      </div>
    </article>
    <article className="panel followup-current">
      <h3>How to read the price action now ({current.latest_close_in_data})</h3>
      <p>{current.note}</p>
      <div className="followup-move">
        {current.three_day_move.map(day => <div key={day.date}>
          <span>{day.date}</span><strong>{pct(day.pct_gain)}</strong><span>Closing range {fmt(day.closing_range, 3)}</span>
        </div>)}
      </div>
      <p><strong>3-day close-to-close return</strong> {pct(current.calc_3d_pct)} · Webster’s table {pct(current.mike_table_3d_pct)}</p>
      <h4>Closing range</h4><p>{current.closing_range_reading}</p>
      <h4>Daily gains and shape</h4><p>{current.gain_reading}</p>
      <h4>Overall position</h4><p>{current.position_reading}</p>
      <h4>Yesterday’s caution</h4><p>{current.caution_still_holds}</p>
      <h4>Closest analogs</h4><p>{current.closest_analogs.summary}</p>
      <dl className="followup-analog-list">{(Object.keys(analogLabels) as (keyof typeof analogLabels)[]).map(method => <div key={method}>
        <dt>{analogLabels[method]}</dt><dd>{current.closest_analogs[method].join(' · ')}</dd>
      </div>)}</dl>
    </article>
    <div className="followup-watch">
      <article className="panel followup-confirm"><h3>What would confirm a bottom</h3><TextList items={bottom_confirmation} /></article>
      <article className="panel followup-warn"><h3>What would warn of a rollover</h3><TextList items={rollover_warning} /></article>
    </div>
    <article className="panel followup-caveats"><h3>Caveats</h3><TextList items={caveats} /></article>
    <FollowupEvidence data={data} />
  </div>
}
