// Decides whether another run may start this month. Pure, tested in src/engine.
export interface UsageRow {
  kind: string
  cost_usd: number | string
}

export interface Limits {
  runs: number
  budgetUsd: number
  usdPerRun: number
}

export function limitReached(usage: UsageRow[], { runs, budgetUsd, usdPerRun }: Limits): string | null {
  if (usage.filter((u) => u.kind === 'prettify').length >= runs) {
    return `Monthly limit of ${runs} prettified pictures reached. It starts over on the 1st.`
  }
  const spent = usage.reduce((sum, u) => sum + Number(u.cost_usd), 0)
  // A cent of a cent of tolerance, or adding up fractions could refuse the last run.
  if (spent + usdPerRun > budgetUsd + 0.0001) return `Monthly AI budget of $${budgetUsd} reached. It starts over on the 1st.`
  return null
}
