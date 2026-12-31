// The edge function enforces this cap; the app only displays it (kept equal by a test).
export const MONTHLY_CAP_USD = 5

// Start of the current calendar month in UTC, as the edge function counts it.
export function monthStartISO(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
}

export function sumCosts(rows: { cost_usd: number | string }[]): number {
  return rows.reduce((sum, row) => sum + Number(row.cost_usd), 0)
}
