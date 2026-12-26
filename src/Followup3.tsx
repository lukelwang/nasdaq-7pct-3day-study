import type { Followup3Block, Followup3Data } from './followup3Data'
import './followup2.css'

function RichText({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part
  )}</>
}

function DataTable({ columns, rows, title }: { columns: string[]; rows: string[][]; title: string }) {
  return <div className="table-wrap followup-table" tabIndex={0} role="region" aria-label={title}>
    <table aria-label={title}>
      <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={index}>
        <th scope="row">{row[0]}</th>
        {row.slice(1).map((value, cell) => <td key={cell}>{value}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}

function Blocks({ blocks }: { blocks: Followup3Block[] }) {
  return <>{blocks.map((block, index) => {
    if (block.type === 'paragraph') return <p key={index}><RichText text={block.text} /></p>
    if (block.type === 'ordered-list') return <ol key={index}>{block.items.map((item, i) => <li key={i}><RichText text={item} /></li>)}</ol>
    return <ul key={index}>{block.items.map((item, i) => <li key={i}><RichText text={item} /></li>)}</ul>
  })}</>
}

export function Followup3({ data }: { data: Followup3Data }) {
  const { metadata, insight, levelsTable, charts, outcomeRangesTable, reconciliationSummary, reconciliationTable, caveats, evidenceTables } = data
  return <div className="followup followup2 followup3">
    <article className="panel followup-takeaways followup2-prose">
      <p className="eyebrow">WRO #103 Precedent Analysis · Data through {metadata.last_bar_date}</p>
      <h3>{insight.heading}</h3>
      <Blocks blocks={insight.blocks} />
      <p className="footnote">
        Sources:{' '}
        <a href={metadata.webby_youtube_url} target="_blank" rel="noopener noreferrer">{metadata.webby_episode_title} ({metadata.webby_episode_duration})</a>
        {' · '}
        <a href={metadata.webby_table_post} target="_blank" rel="noopener noreferrer">Webby Dec 26 table post</a>
        {' · '}
        <a href={metadata.webby_episode_post} target="_blank" rel="noopener noreferrer">Episode announcement</a>
      </p>
    </article>

    <article className="panel followup2-prose">
      <h3>{levelsTable.heading}</h3>
      <DataTable columns={levelsTable.columns} rows={levelsTable.rows} title={levelsTable.heading} />
    </article>

    <div className="followup2-charts" aria-label="Precedent analysis charts">
      {charts.map(chart => <figure className="panel followup2-chart" key={chart.path}>
        <figcaption>{chart.caption}</figcaption>
        <a href={chart.path} target="_blank" rel="noopener noreferrer" aria-label={`Open full-size chart: ${chart.caption}`}>
          <img src={chart.path} alt={chart.caption} width={chart.width} height={chart.height} loading="lazy" />
          <span>Open full-size chart ↗</span>
        </a>
      </figure>)}
    </div>

    <article className="panel followup2-prose">
      <h3>{outcomeRangesTable.heading}</h3>
      <DataTable columns={outcomeRangesTable.columns} rows={outcomeRangesTable.rows} title={outcomeRangesTable.heading} />
    </article>

    <article className="panel followup2-prose">
      <h3>{reconciliationTable.heading}</h3>
      <ul>{reconciliationSummary.map(item => <li key={item}><RichText text={item} /></li>)}</ul>
      <DataTable columns={reconciliationTable.columns} rows={reconciliationTable.rows} title={reconciliationTable.heading} />
    </article>

    <article className="panel followup2-prose followup-caveats">
      <h3>Caveats</h3>
      <ul>{caveats.map(caveat => <li key={caveat}><RichText text={caveat} /></li>)}</ul>
    </article>

    <div className="followup-support">
      <h3>Supporting evidence</h3>
      {evidenceTables.map(table => <details className="panel followup-evidence" key={table.source}>
        <summary>{table.source}</summary>
        <div className="followup-evidence-body"><DataTable columns={table.columns} rows={table.rows} title={table.source} /></div>
      </details>)}
    </div>
  </div>
}
