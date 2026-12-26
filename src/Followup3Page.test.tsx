import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import followup3 from '../public/data/followup3_data.json'
import { Followup3Page } from './followup3Main'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const response = (payload: unknown) => ({ ok: true, json: async () => payload })

it('renders header with back link and Follow-up 3 content after data loads', async () => {
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url === './data/followup3_data.json') return Promise.resolve(response(followup3))
    throw new Error(`Unexpected fetch: ${url}`)
  }))
  render(<Followup3Page />)
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Follow-up 3')
  expect(screen.getByRole('link', { name: /Nasdaq 7%\+ study/ })).toHaveAttribute('href', 'https://lukelwang.github.io/nasdaq-7pct-3day-study/')
  expect(await screen.findByRole('heading', { name: followup3.insight.heading })).toBeVisible()
  expect(screen.getByRole('heading', { name: followup3.levelsTable.heading })).toBeVisible()
  expect(screen.getAllByRole('img')).toHaveLength(followup3.charts.length)
})

it('shows an error state and retries when data load fails', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce(response(followup3))
  vi.stubGlobal('fetch', fetchMock)
  render(<Followup3Page />)
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('HTTP 503')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: followup3.insight.heading })).toBeVisible()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
