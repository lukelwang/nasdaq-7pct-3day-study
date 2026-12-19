import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import data from '../public/data/study_data.json'
import { App, Study } from './App'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const section = (id: string) => within(document.getElementById(id)!)

describe('Webster study app', () => {
  it('loads relative runtime data and renders seven sections and all 47 dates', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('./data/study_data.json')
    expect(document.querySelectorAll('main .study-section')).toHaveLength(7)
    expect(screen.getByRole('navigation', { name: 'Study sections' })).toBeInTheDocument()
    expect(screen.getAllByTestId('event-row')).toHaveLength(47)
    expect(section('explorer').getByRole('button', { name: `Inspect signal ${data.metadata.as_of_date}` })).toBeInTheDocument()
    expect(section('positioning').getAllByRole('meter')).toHaveLength(Object.keys(data.current_2026_12_18.positioning_vs_history).length)
    expect(section('methodology').getByText(data.metadata.data_caveats[0])).toBeInTheDocument()
  })

  it('filters and sorts explorer rows, then opens the current signal with missing forward returns', () => {
    render(<Study data={data} />)
    const explorer = section('explorer')
    const search = explorer.getByRole('searchbox')
    fireEvent.change(search, { target: { value: data.metadata.as_of_date } })
    expect(screen.getAllByTestId('event-row')).toHaveLength(1)
    fireEvent.click(explorer.getByRole('button', { name: `Inspect signal ${data.metadata.as_of_date}` }))
    const drilldown = explorer.getByRole('article', { name: `Episode detail ${data.metadata.as_of_date}` })
    expect(within(drilldown).getByText('“???”')).toBeInTheDocument()
    expect(within(drilldown).getByText('Forward path not yet observed')).toBeInTheDocument()
    expect(within(drilldown).getAllByText('—').length).toBeGreaterThan(0)
    fireEvent.click(within(drilldown).getByRole('button', { name: 'Close episode detail' }))
    fireEvent.click(explorer.getByRole('button', { name: 'Reset filters' }))
    fireEvent.click(explorer.getByRole('button', { name: /Signal date/ }))
    expect(screen.getAllByTestId('event-row')[0]).toHaveTextContent(data.metadata.as_of_date)
    fireEvent.click(explorer.getByRole('checkbox', { name: /Episode-first only/ }))
    expect(screen.getAllByTestId('event-row')).toHaveLength(24)
  })

  it('switches independent sample and breakdown in the matrix, discriminator and analog model', () => {
    render(<Study data={data} />)
    const matrix = section('returns')
    fireEvent.click(matrix.getByRole('button', { name: /Deduplicated 23 episodes/ }))
    expect(matrix.getByText('n = 23')).toBeInTheDocument()
    fireEvent.click(matrix.getByRole('button', { name: 'Outcome bucket' }))
    fireEvent.change(matrix.getByRole('combobox', { name: 'Breakdown' }), { target: { value: 'outcome:Major Bottom' } })
    expect(matrix.getByText('n = 7')).toBeInTheDocument()
    expect(matrix.getByText(/derived from historical episode-first/)).toBeInTheDocument()
    const discriminators = section('discriminators')
    expect(discriminators.getByText('85.7%')).toBeInTheDocument()
    fireEvent.click(discriminators.getByRole('button', { name: /All 46 signals/ }))
    expect(discriminators.getByText('76.9%')).toBeInTheDocument()
    const positioning = section('positioning')
    const table = positioning.getByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(6)
    fireEvent.click(positioning.getByRole('button', { name: /Include VIX/ }))
    expect(within(table).getByText('0.993')).toBeInTheDocument()
  })

  it('shows a recoverable runtime data error', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: false, status: 404 }).mockResolvedValueOnce({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('404')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: data.metadata.title })).toBeInTheDocument()
  })
})
