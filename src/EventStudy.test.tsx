import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import data from '../public/data/study_data.json';
import { EventStudy, MiniPath } from './EventStudy';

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
    const expected = data.events.filter(event => event.is_historical && event.is_episode_first
      && event.outcome_bucket === 'Major Bottom' && event.calc_up_days === 1);
    expect(document.querySelectorAll('.es-event').length).toBe(expected.length);
    fireEvent.change(screen.getByLabelText('Outcome bucket'), { target: { value: 'Rollover / Chop' } });
    expect(screen.getByRole('status').textContent).toContain('No historical signals match');
    expect(document.querySelector('.es-chart')).toBeNull();
  });

  it('ignores pointer movement before the SVG has layout bounds', () => {
    render(<EventStudy data={data} onSelect={() => {}} selectedDate={null} />);
    fireEvent(screen.getByRole('group', { name: /Normalized event-study paths/ }),
      new MouseEvent('pointermove', { bubbles: true, clientX: 50, clientY: 50 }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('current-signal mini path', () => {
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
