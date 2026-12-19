import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { EventRecord, StudyData } from './data';
import './charts.css';

type Hover = { index: number; date: string };
type Bands = { median: number[]; p25: number[]; p75: number[] };
const M = { left: 48, right: 22, top: 26, bottom: 46 };
const dayLabel = (day: number) => day > 0 ? `+${day}` : String(day);
const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;

function useChartWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const measured = element.getBoundingClientRect().width || window.innerWidth - 48;
      setWidth(Math.max(320, Math.min(1000, Math.round(measured))));
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  return { ref, width };
}

function chartPoint(svg: SVGSVGElement, clientX: number, clientY: number, width: number, height: number) {
  const bounds = svg.getBoundingClientRect();
  if (bounds.width <= 0 || bounds.height <= 0) return null;
  const scale = Math.min(bounds.width / width, bounds.height / height);
  return {
    x: (clientX - bounds.left - (bounds.width - width * scale) / 2) / scale,
    y: (clientY - bounds.top - (bounds.height - height * scale) / 2) / scale,
  };
}

function quantile(sorted: number[], fraction: number) {
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  return sorted[lower] + (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower);
}

function calculateBands(events: EventRecord[], times: number[]): Bands {
  const columns = times.map((_, index) => events.map(event => event.path_m20_p126[index])
    .filter((value): value is number => typeof value === 'number').sort((a, b) => a - b));
  return {
    median: columns.map(column => quantile(column, 0.5)),
    p25: columns.map(column => quantile(column, 0.25)),
    p75: columns.map(column => quantile(column, 0.75)),
  };
}

function pathD(values: (number | null)[], x: (i: number) => number, y: (value: number) => number) {
  let connected = false;
  return values.map((value, index) => {
    if (value === null || !Number.isFinite(value)) { connected = false; return ''; }
    const command = connected ? 'L' : 'M';
    connected = true;
    return `${command}${x(index).toFixed(2)},${y(value).toFixed(2)}`;
  }).join(' ');
}

function color(event: EventRecord) {
  return event.outcome_bucket === 'Major Bottom' ? 'es-bottom'
    : event.outcome_bucket === 'Tradable Rally then Roll' ? 'es-rally' : 'es-rollover';
}

export function EventStudy({ data, onSelect, selectedDate }: {
  data: StudyData; onSelect: (date: string) => void; selectedDate: string | null;
}) {
  const [cohort, setCohort] = useState('all');
  const [outcome, setOutcome] = useState('All');
  const [upDays, setUpDays] = useState('All');
  const [hover, setHover] = useState<Hover | null>(null);
  const { ref, width: W } = useChartWidth();
  const H = W < 620 ? 320 : 420;
  const times = data.event_study_bands.all_46.t;
  const historical = data.events.filter(event => event.is_historical);
  const episodeCount = historical.filter(event => event.is_episode_first).length;
  const events = useMemo(() => data.events.filter(event => event.is_historical
    && (cohort === 'all' || event.is_episode_first)
    && (upDays === 'All' || event.calc_up_days === Number(upDays))
    && (outcome === 'All' || (outcome === 'Non-Bottom Combined'
      ? event.outcome_bucket !== 'Major Bottom' : event.outcome_bucket === outcome))),
  [data, cohort, outcome, upDays]);
  const bands = useMemo(() => {
    if (!events.length) return null;
    if (upDays === 'All') {
      if (outcome === 'All') return cohort === 'all'
        ? data.event_study_bands.all_46 : data.event_study_bands.deduplicated_episodes_20d;
      if (cohort === 'all') {
        if (outcome === 'Major Bottom') return data.event_study_bands.major_bottom;
        if (outcome === 'Tradable Rally then Roll') return data.event_study_bands.tradable_rally;
        if (outcome === 'Rollover / Chop') return data.event_study_bands.rollover_chop;
        return data.event_study_bands.non_bottom_combined;
      }
    }
    return calculateBands(events, times);
  }, [data, cohort, outcome, upDays, events, times]);
  const values: number[] = [];
  for (const event of events) for (const value of event.path_m20_p126) {
    if (typeof value === 'number') values.push(value);
  }
  const low = Math.floor(Math.min(100, ...values) / 10) * 10 - 5;
  const high = Math.ceil(Math.max(100, ...values) / 10) * 10 + 5;
  const x = (index: number) => M.left + index / (times.length - 1) * (W - M.left - M.right);
  const y = (value: number) => H - M.bottom - (value - low) / (high - low) * (H - M.top - M.bottom);
  const active = hover && events.some(event => event.date === hover.date) ? hover : null;
  const hoveredEvent = events.find(event => event.date === active?.date);
  const selected = events.find(event => event.date === selectedDate);
  const tZero = times.indexOf(0);
  const end = times.length - 1;
  const bandPath = bands ? `${pathD(bands.p75, x, y)} ${bands.p25.map((_, index) =>
    `L${x(end - index).toFixed(2)},${y(bands.p25[end - index]).toFixed(2)}`).join(' ')} Z` : '';
  const tickIndices = times.map((day, index) => ({ day, index }))
    .filter(({ day }) => (W < 620 ? [-20, 0, 63, 126] : [-20, 0, 21, 42, 63, 84, 105, 126]).includes(day));
  const yTicks = Array.from({ length: 5 }, (_, index) => low + (high - low) * index / 4);

  function nearest(event: ReactPointerEvent<SVGSVGElement> | MouseEvent<SVGSVGElement>): Hover | null {
    if (!events.length) return null;
    const point = chartPoint(event.currentTarget, event.clientX, event.clientY, W, H);
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
    const { x: mouseX, y: mouseY } = point;
    if (mouseX < M.left || mouseX > W - M.right || mouseY < M.top || mouseY > H - M.bottom) return null;
    const index = Math.max(0, Math.min(end, Math.round((mouseX - M.left) / (W - M.left - M.right) * end)));
    const closest = events.reduce((best, candidate) => {
      const value = candidate.path_m20_p126[index];
      const bestValue = best.path_m20_p126[index];
      return value !== null && (bestValue === null || Math.abs(y(value) - mouseY) < Math.abs(y(bestValue) - mouseY))
        ? candidate : best;
    });
    return { index, date: closest.date };
  }

  function navigate(event: KeyboardEvent<SVGSVGElement>) {
    if (!events.length) return;
    const current = active ?? { index: tZero, date: selected?.date ?? events[0].date };
    const row = Math.max(0, events.findIndex(item => item.date === current.date));
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      setHover({ ...current, index: Math.max(0, Math.min(end, current.index + (event.key === 'ArrowRight' ? 1 : -1))) });
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (row + (event.key === 'ArrowDown' ? 1 : -1) + events.length) % events.length;
      setHover({ ...current, date: events[next].date });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); onSelect(current.date);
    } else if (event.key === 'Escape') setHover(null);
  }

  return <div className="event-study" ref={ref}>
    <div className="controls es-controls">
      <div className="segmented" aria-label="Event-study cohort">
        <button type="button" aria-pressed={cohort === 'all'} onClick={() => { setCohort('all'); setHover(null); }}>All {historical.length} historical signals</button>
        <button type="button" aria-pressed={cohort === 'episodes'} onClick={() => { setCohort('episodes'); setHover(null); }}>Deduplicated {episodeCount} episodes</button>
      </div>
      <div className="es-selects">
        <label>Outcome bucket<select value={outcome} onChange={event => { setOutcome(event.target.value); setHover(null); }}>
          <option>All</option><option>Major Bottom</option><option value="Tradable Rally then Roll">Tradable Rally</option>
          <option>Rollover / Chop</option><option>Non-Bottom Combined</option>
        </select></label>
        <label>Up-days<select value={upDays} onChange={event => { setUpDays(event.target.value); setHover(null); }}>
          <option>All</option>{[3, 2, 1].map(value => <option value={value} key={value}>{value}/3</option>)}
        </select></label>
      </div>
    </div>
    <div className="es-chart-summary">
      <span><strong>{events.length}</strong> {cohort === 'all' ? 'signals' : 'episodes'} in view</span>
      {bands && <span>At {dayLabel(times[end])}d: <strong>{signed(bands.median[end] - 100)}</strong> median <span className="es-iqr-label">· IQR {signed(bands.p25[end] - 100)} to {signed(bands.p75[end] - 100)}</span></span>}
    </div>
    {!events.length ? <div className="es-empty" role="status">No historical signals match these filters. Choose another outcome or up-day count.</div> : <div className="es-chart-wrap">
      <svg className="es-chart" viewBox={`0 0 ${W} ${H}`} role="group" tabIndex={0}
        aria-label="Normalized event-study paths. Left and right arrows change trading day, up and down arrows change signal, Enter pins the signal."
        onPointerMove={event => setHover(nearest(event))} onPointerLeave={() => setHover(null)}
        onClick={event => { const hit = nearest(event); if (hit) { setHover(hit); onSelect(hit.date); } }}
        onFocus={event => { if (event.target === event.currentTarget && !active) setHover({ index: tZero, date: selected?.date ?? events[0].date }); }}
        onKeyDown={navigate}>
        <title>Historical normalized price paths, indexed to 100 at signal close</title>
        <rect x={M.left} y={M.top} width={W - M.left - M.right} height={H - M.top - M.bottom} className="es-plot-bg" />
        {yTicks.map(value => <g key={value}><line className="es-grid" x1={M.left} x2={W - M.right} y1={y(value)} y2={y(value)} /><text className="es-axis" x={M.left - 10} y={y(value) + 4} textAnchor="end">{value.toFixed(Number.isInteger(value) ? 0 : 1)}</text></g>)}
        <line className="es-baseline" x1={M.left} x2={W - M.right} y1={y(100)} y2={y(100)} />
        <line className="es-zero" x1={x(tZero)} x2={x(tZero)} y1={M.top} y2={H - M.bottom} />
        <text className="es-zero-label" x={x(tZero) + 8} y={M.top - 9}>t = 0 · signal close</text>
        <text className="es-axis" x={W - M.right - 5} y={y(100) - 7} textAnchor="end">100 baseline</text>
        <path d={bandPath} className="es-band" />
        {events.filter(event => event.date !== selectedDate && event.date !== active?.date).map(event =>
          <path key={event.date} d={pathD(event.path_m20_p126, x, y)} className={`es-event ${color(event)}`} />)}
        {bands && <path d={pathD(bands.median, x, y)} className="es-median" />}
        {selected && <path d={pathD(selected.path_m20_p126, x, y)} className="es-pinned" />}
        {hoveredEvent && <path d={pathD(hoveredEvent.path_m20_p126, x, y)} className={`es-event es-hovered ${color(hoveredEvent)}`} />}
        {active && hoveredEvent && <g>
          <line className="es-crosshair" x1={x(active.index)} x2={x(active.index)} y1={M.top} y2={H - M.bottom} />
          <circle className="es-point" cx={x(active.index)} cy={y(hoveredEvent.path_m20_p126[active.index] ?? 100)} r={4} />
        </g>}
        {tickIndices.map(({ day, index }) => <text className="es-axis" x={x(index)} y={H - 24} textAnchor="middle" key={day}>{dayLabel(day)}</text>)}
        <text className="es-axis" x={(W + M.left - M.right) / 2} y={H - 4} textAnchor="middle">Trading days from signal close</text>
      </svg>
      {active && hoveredEvent && bands && <div className="es-tooltip" style={{ left: `${Math.min(71, Math.max(7, x(active.index) / W * 100))}%` }} role="status">
        <strong>{hoveredEvent.date}</strong><span>{hoveredEvent.outcome_bucket}</span>
        <span>Day {dayLabel(times[active.index])} · index <b>{hoveredEvent.path_m20_p126[active.index]?.toFixed(2)}</b></span>
        <span>Median {bands.median[active.index].toFixed(2)} · IQR {bands.p25[active.index].toFixed(2)}–{bands.p75[active.index].toFixed(2)}</span>
        <small>Click or press Enter to pin & inspect</small>
      </div>}
    </div>}
    <div className="es-chart-footer">
      <div className="es-legend"><span className="es-key-median">Median</span><span className="es-key-band">25th–75th percentile</span><span className="es-key-path">Individual paths</span><span className="es-key-pin">Pinned signal</span></div>
      <p>Hover to inspect. Click to pin. Keyboard: ← → day, ↑ ↓ signal, Enter pin.</p>
    </div>
    {selectedDate && <div className="es-selected-note"><span className="es-pin-dot" />Pinned: <strong>{selectedDate}</strong>{!selected && <span>outside these filters</span>}<a href="#explorer" onClick={() => onSelect(selectedDate)}>View episode ↓</a></div>}
    <p className="es-method-note">Historical closes only. Each path equals 100 at its signal close. The band describes cross-sectional dispersion. Outcome buckets use the recorded event labels.</p>
  </div>;
}

export function MiniPath({ event, data }: { event: EventRecord; data: StudyData }) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { ref, width: W } = useChartWidth();
  const times = data.event_study_bands.all_46.t;
  const values = event.path_m20_p126;
  const observed = values.map((value, index) => ({ value, index })).filter((point): point is { value: number; index: number } => point.value !== null);
  const low = Math.min(100, ...observed.map(point => point.value)) - 3;
  const high = Math.max(100, ...observed.map(point => point.value)) + 3;
  const miniH = 220;
  const x = (index: number) => M.left + index / (times.length - 1) * (W - M.left - M.right);
  const y = (value: number) => miniH - 34 - (value - low) / (high - low) * (miniH - 54);
  const index = hoverIndex !== null && values[hoverIndex] !== null ? hoverIndex : null;
  const final = observed[observed.length - 1];
  return <div className="es-mini" ref={ref}>
    <div className="es-mini-heading"><strong>Normalized price path</strong><span>Signal close = 100</span></div>
    <svg viewBox={`0 0 ${W} ${miniH}`} className="es-mini-chart" role="group" tabIndex={0}
      aria-label={`${event.date} normalized price path. Left and right arrows inspect observed trading days.`}
      onPointerMove={pointer => {
        const point = chartPoint(pointer.currentTarget, pointer.clientX, pointer.clientY, W, miniH);
        if (!point || !Number.isFinite(point.x)) return;
        const guessed = Math.round((point.x - M.left) / (W - M.left - M.right) * (times.length - 1));
        setHoverIndex(Math.max(observed[0].index, Math.min(final.index, guessed)));
      }} onPointerLeave={() => setHoverIndex(null)}
      onFocus={() => setHoverIndex(times.indexOf(0))}
      onKeyDown={key => {
        if (key.key === 'ArrowLeft' || key.key === 'ArrowRight') {
          key.preventDefault(); setHoverIndex(Math.max(observed[0].index, Math.min(final.index, (index ?? times.indexOf(0)) + (key.key === 'ArrowRight' ? 1 : -1))));
        } else if (key.key === 'Escape') setHoverIndex(null);
      }}>
      <title>{event.date}: observed normalized closes</title>
      <line className="es-baseline" x1={M.left} x2={W - M.right} y1={y(100)} y2={y(100)} />
      <text className="es-axis" x={M.left - 8} y={y(100) + 4} textAnchor="end">100</text>
      <line className="es-zero" x1={x(times.indexOf(0))} x2={x(times.indexOf(0))} y1={20} y2={miniH - 34} />
      <path className="es-mini-line" d={pathD(values, x, y)} />
      <circle className="es-point" cx={x(final.index)} cy={y(final.value)} r={4} />
      {index !== null && <g><line className="es-crosshair" x1={x(index)} x2={x(index)} y1={20} y2={miniH - 34} /><circle className="es-point" cx={x(index)} cy={y(values[index] ?? 100)} r={4} /></g>}
      {(W < 620 ? [times[0], 0, 63, times[times.length - 1]] : [times[0], 0, 21, 63, times[times.length - 1]]).map(day => <text className="es-axis" key={day} x={x(times.indexOf(day))} y={miniH - 12} textAnchor="middle">{dayLabel(day)}d</text>)}
      {final.index < times.length - 1 && <text className="es-axis es-unobserved" x={x(Math.round((final.index + times.length - 1) / 2))} y={miniH / 2} textAnchor="middle">{W < 620 ? 'Not yet observed' : 'Remaining path not yet observed'}</text>}
    </svg>
    <p className="es-mini-readout" role="status">{index !== null ? `${event.date} · day ${dayLabel(times[index])} · index ${values[index]?.toFixed(2)}` : `Observed through day ${dayLabel(times[final.index])} · index ${final.value.toFixed(2)}`}</p>
  </div>;
}
