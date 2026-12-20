import type { Followup2Data, SourceBlock } from './followup2Data'
import './followup2.css'

function SourceText({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part
  )}</>
}

function SourceTable({ columns, rows, title }: { columns: string[]; rows: string[][]; title: string }) {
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

function SourceBlocks({ blocks, title }: { blocks: SourceBlock[]; title: string }) {
  return <>{blocks.map((block, index) => {
    switch (block.type) {
      case 'paragraph':
        return <p key={index}><SourceText text={block.text} /></p>
      case 'list':
        return <ul key={index}>{block.items.map((item, i) => <li key={i}><SourceText text={item} /></li>)}</ul>
      case 'ordered-list':
        return <ol key={index}>{block.items.map((item, i) => <li key={i}><SourceText text={item} /></li>)}</ol>
      case 'table':
        return <SourceTable key={index} columns={block.columns} rows={block.rows} title={title} />
    }
  })}</>
}

export function Followup2({ data }: { data: Followup2Data }) {
  const { insight, currentPriceAction, charts, caveats, tables, documents } = data
  return <div className="followup followup2">
    <article className="panel followup-takeaways followup2-prose">
      <h3>{insight.heading}</h3>
      <SourceBlocks blocks={insight.blocks} title={insight.heading} />
    </article>
    <article className="panel followup2-prose">
      <h3>{currentPriceAction.heading}</h3>
      <SourceBlocks blocks={currentPriceAction.blocks} title={currentPriceAction.heading} />
    </article>
    <div className="followup2-charts" aria-label="Bar-by-bar study charts">
      {charts.map(chart => <figure className="panel followup2-chart" key={chart.path}>
        <figcaption>{chart.caption}</figcaption>
        <a href={chart.path} target="_blank" rel="noopener noreferrer" aria-label={`Open full-size chart: ${chart.caption}`}>
          <img src={chart.path} alt={chart.caption} width={chart.width} height={chart.height} loading="lazy" />
          <span>Open full-size chart ↗</span>
        </a>
      </figure>)}
    </div>
    <article className="panel followup2-prose followup-caveats">
      <h3>Caveats</h3>
      <ul>{caveats.map(caveat => <li key={caveat}><SourceText text={caveat} /></li>)}</ul>
    </article>
    <div className="followup-support">
      <h3>Supporting evidence</h3>
      {tables.map(table => <details className="panel followup-evidence" key={table.source}>
        <summary>{table.source}</summary>
        <div className="followup-evidence-body"><SourceTable {...table} title={table.source} /></div>
      </details>)}
      {documents.map(document => <details className="panel followup-evidence" key={document.source}>
        <summary>{document.title}</summary>
        <div className="followup-evidence-body followup2-prose">
          {document.sections.map(section => <div className="followup2-prose" key={section.heading}>
            {section.heading && <h4>{section.heading}</h4>}
            <SourceBlocks blocks={section.blocks} title={section.heading || document.title} />
          </div>)}
        </div>
      </details>)}
    </div>
  </div>
}
