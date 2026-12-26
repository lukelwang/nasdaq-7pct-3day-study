import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Followup3 } from './Followup3'
import { loadFollowup3Data, type Followup3Data } from './followup3Data'
import './styles.css'

export function Followup3Page() {
  const [data, setData] = useState<Followup3Data>()
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadFollowup3Data()
      .then(result => { if (active) setData(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : String(reason)) })
    return () => { active = false }
  }, [attempt])

  function retry() {
    setData(undefined)
    setError(null)
    setAttempt(v => v + 1)
  }

  return <>
    <header className="masthead">
      <div className="masthead-inner">
        <div className="masthead-meta">
          <a href="https://lukelwang.github.io/nasdaq-7pct-3day-study/">← Nasdaq 7%+ study</a>
        </div>
        <h1>Follow-up 3: WRO #103 Precedent Analysis</h1>
      </div>
    </header>
    <main className="study-content">
      {error != null
        ? <div className="panel followup-load-state" role="alert">
            <h3>Follow-up 3 data unavailable</h3>
            <p>{error}</p>
            <button type="button" onClick={retry}>Try again</button>
          </div>
        : data === undefined
        ? <div className="panel" role="status">Loading follow-up 3 data…</div>
        : <Followup3 data={data} />}
    </main>
  </>
}

const rootElement = document.getElementById('root')
if (rootElement) createRoot(rootElement).render(<Followup3Page />)
