import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import data from '../public/data/study_data.json';
import { EventStudy, MiniPath } from './EventStudy';
import { Discriminators } from './Discriminators';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mockWidth(width: number) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const height = this.classList.contains('es-mini-chart') ? 220 : width < 620 ? 320 : 420;
    return { x: 10, y: 20, left: 10, top: 20, right: 10 + width, bottom: 20 + height, width, height, toJSON: () => ({}) };
  });
}

describe('event-study chart', () => {
  it('uses a phone-sized coordinate system and readable tick density', () => {
    mockWidth(360);
    render(<EventStudy data={data} onSelect={() => {}} selectedDate={null} />);
    const svg = screen.getByRole('group', { name: /Normalized event-study paths/ });
    expect(svg.getAttribute('viewBox')).toBe('0 0 360 320');
    const ticks = [...svg.querySelectorAll('.es-axis')].map(node => node.textContent);
    expect(ticks).toContain('+63');
    expect(ticks).not.toContain('+21');
  });

  it('inspects the nearest real path with the pointer and pins it on click', () => {
    mockWidth(1000);
    const onSelect = vi.fn();
    render(<EventStudy data={data} onSelect={onSelect} selectedDate={null} />);
    const svg = screen.getByRole('group', { name: /Normalized event-study paths/ });
    const firstPath = svg.querySelector('.es-event')!;
    const coordinates = firstPath.getAttribute('d')!.trim().split(' ').at(-1)!.slice(1).split(',').map(Number);
    const pointer = { bubbles: true, clientX: coordinates[0] + 10, clientY: coordinates[1] + 20 };
    fireEvent(svg, new MouseEvent('pointermove', pointer));
    const tooltip = screen.getByRole('status');
    expect(within(tooltip).getByText(data.events[0].date)).toBeTruthy();
    expect(tooltip.textContent).toContain('Day +126');
    expect(tooltip.textContent).toContain(data.events[0].path_m20_p126[146]!.toFixed(2));
    fireEvent.click(svg, pointer);
    expect(onSelect).toHaveBeenCalledWith(data.events[0].date);
  });

  it('applies intersecting filters and reports empty intersections', () => {
    render(<EventStudy data={data} onSelect={() => {}} selectedDate={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Deduplicated/ }));
    fireEvent.change(screen.getByLabelText('Outcome bucket'), { target: { value: 'Major Bottom' } });
    fireEvent.change(screen.getByLabelText('Up-days'), { target: { value: '1' } });
    expect(screen.getByText('1', { selector: '.es-chart-summary strong' })).toBeTruthy();
    expect(screen.getByText('+43.99%', { selector: '.es-chart-summary strong' })).toBeTruthy();
    expect(screen.getByText('· IQR +43.99% to +43.99%')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Outcome bucket'), { target: { value: 'Rollover / Chop' } });
    expect(screen.getByRole('status').textContent).toContain('No historical signals match');
    expect(document.querySelector('.es-chart')).toBeNull();
  });

  // Fixed expectations were independently calculated from episode-first path
  // observations with Python statistics.median / quantiles(method='inclusive').
  it.each([
    ['Major Bottom', '7', '+41.02%', '· IQR +31.22% to +45.06%'],
    ['Tradable Rally then Roll', '5', '-9.31%', '· IQR -15.91% to +11.80%'],
    ['Rollover / Chop', '11', '-8.92%', '· IQR -21.72% to -0.92%'],
  ])('reports independent filtered bands for deduplicated %s', (outcome, count, median, iqr) => {
    render(<EventStudy data={data} onSelect={() => {}} selectedDate={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Deduplicated/ }));
    fireEvent.change(screen.getByLabelText('Outcome bucket'), { target: { value: outcome } });
    expect(screen.getByText(count, { selector: '.es-chart-summary strong' })).toBeTruthy();
    expect(screen.getByText(median, { selector: '.es-chart-summary strong' })).toBeTruthy();
    expect(screen.getByText(iqr)).toBeTruthy();
  });

  it('recalculates median and quartiles when an up-day filter intersects the outcome', () => {
    render(<EventStudy data={data} onSelect={() => {}} selectedDate={null} />);
    fireEvent.change(screen.getByLabelText('Outcome bucket'), { target: { value: 'Major Bottom' } });
    fireEvent.change(screen.getByLabelText('Up-days'), { target: { value: '2' } });
    expect(screen.getByText('6', { selector: '.es-chart-summary strong' })).toBeTruthy();
    expect(screen.getByText('+36.28%', { selector: '.es-chart-summary strong' })).toBeTruthy();
    expect(screen.getByText('· IQR +34.76% to +39.56%')).toBeTruthy();
  });

  it('preserves fractional y-axis tick values', () => {
    render(<EventStudy data={data} onSelect={() => {}} selectedDate={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Deduplicated/ }));
    fireEvent.change(screen.getByLabelText('Outcome bucket'), { target: { value: 'Tradable Rally then Roll' } });
    const chart = screen.getByRole('group', { name: /Normalized event-study paths/ });
    expect(within(chart).getByText('82.5')).toBeTruthy();
    expect(within(chart).getByText('117.5')).toBeTruthy();
    expect(within(chart).queryByText('83')).toBeNull();
    expect(within(chart).queryByText('118')).toBeNull();
  });

  it('ignores pointer movement before the SVG has layout bounds', () => {
    render(<EventStudy data={data} onSelect={() => {}} selectedDate={null} />);
    fireEvent(screen.getByRole('group', { name: /Normalized event-study paths/ }),
      new MouseEvent('pointermove', { bubbles: true, clientX: 50, clientY: 50 }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('discriminator comparisons', () => {
  it('renders every JSON comparison for both cohorts, including the omitted metrics', () => {
    render(<Discriminators data={data} />);
    for (const label of [
      'Cycle Drawdown from ATH (%)', '52-Week Drawdown (%)',
      'Distance vs 200 SMA (%)', 'Distance vs 50 SMA (%)',
      'Consecutive Days Below 200 SMA', '20d Annualized Realized Vol (%)',
      'VIX Close (1990+)', '3-Day Signal Return (%)', 'Up Days out of 3',
      'Early Follow-Through: +5d Return (%)', 'Early Follow-Through: +10d Return (%)',
    ]) expect(screen.getByRole('heading', { name: label })).toBeTruthy();
    expect(screen.getByText('Held Signal-Day Low for First 21d (%)')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(12);
    const sma50 = screen.getByRole('heading', { name: 'Distance vs 50 SMA (%)' }).closest('article')!;
    expect(within(sma50).getByText('-4.52%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'All 46 signals' }));
    expect(screen.getAllByRole('article')).toHaveLength(12);
    expect(within(sma50).getByText('-4.54%')).toBeTruthy();
    for (const item of data.discriminators.all_46) expect(screen.getByText(item.label)).toBeTruthy();
  });

  it('derives the low-hold gap sign from the loaded comparison', () => {
    const altered = structuredClone(data);
    altered.discriminators.deduplicated_episodes_20d.find(item => item.feature === 'held_signal_low_21d_pct')!
      .median_diff_bottom_minus_nonbottom = -3.5;
    render(<Discriminators data={altered} />);
    expect(screen.getByText(/^-3.5 pp/)).toBeTruthy();
    expect(screen.queryByText(/\+-3.5/)).toBeNull();
  });
});

describe('current-signal mini path', () => {
  it('derives pending-path text from missing observations', () => {
    const event = structuredClone(data.events.find(item => !item.is_historical)!);
    event.path_m20_p126 = event.path_m20_p126.map(value => value ?? 100);
    render(<MiniPath event={event} data={data} />);
    expect(screen.queryByText(/not yet observed/i)).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Observed through day +126');
  });

  it('renders only observed points and stops keyboard inspection at t=0', () => {
    mockWidth(360);
    const event = data.events.find(item => !item.is_historical)!;
    render(<MiniPath event={event} data={data} />);
    const svg = screen.getByRole('group', { name: /normalized price path/ });
    expect(svg.getAttribute('viewBox')).toBe('0 0 360 220');
    const commands = svg.querySelector('.es-mini-line')!.getAttribute('d')!.match(/[ML]/g)!;
    expect(commands.length).toBe(event.path_m20_p126.filter(value => value !== null).length);
    expect(screen.getByText('Not yet observed')).toBeTruthy();
    fireEvent.focus(svg);
    fireEvent.keyDown(svg, { key: 'ArrowRight' });
    expect(screen.getByRole('status').textContent).toContain('day 0 · index 100.00');
  });
});
