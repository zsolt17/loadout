import { MONTHLY_CAP_USD as FUNCTION_CAP, claudeCostUsd } from '../../supabase/functions/garment-intake/config.ts'
import { MONTHLY_CAP_USD, monthStartISO, sumCosts } from './ai-spend'

it('shows the same cap the edge function enforces', () => expect(MONTHLY_CAP_USD).toBe(FUNCTION_CAP))

it('starts the month in UTC', () => {
  expect(monthStartISO(new Date('2027-01-01T00:30:00+02:00'))).toBe('2026-12-01T00:00:00.000Z')
})

it('adds up costs, which Postgres may send as text', () => {
  expect(sumCosts([{ cost_usd: '0.018000' }, { cost_usd: 0.02 }])).toBeCloseTo(0.038)
  expect(sumCosts([])).toBe(0)
})

it('prices Claude by input and output tokens', () => {
  expect(claudeCostUsd({ input_tokens: 2000, output_tokens: 800 })).toBeCloseTo(0.024)
})
