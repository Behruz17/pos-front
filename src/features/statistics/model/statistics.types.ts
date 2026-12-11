export type TStatsSalesChannel = {
  count: number
  amount: number
  returns_count: number
  returns_amount: number
  net: number
}

/** GET /statistics/overview — admin dashboard. Money in somoni unless a currency is given. */
export type TStatsCurrency = 'yuan' | 'dollar' | 'somoni' | 'unknown'

export type TStatisticsOverviewParams = {
  /** 'all' = all time */
  year: number | 'all'
  month?: number
  store_id?: number
}

export type TStatisticsOverview = {
  year: number | null
  month: number | null
  store_id: number | null
  /** Receipts of the period at cost (somoni) */
  receipts: {
    count: number
    amount: number
    lines_without_cost: number
    /** In US dollars; amount_usd_old = part from old receipts at fixed rates. Missing on an older backend */
    amount_usd?: number
    lines_without_cost_usd?: number
    amount_usd_old?: number
    rates_old?: { yuan_per_usd: number; somoni_per_usd: number }
  }
  /** Sales of the period; debt_* = sold on debt (карз), net = amount minus returns */
  sales: {
    count: number
    amount: number
    paid_count: number
    paid_amount: number
    debt_count: number
    debt_amount: number
    returns_count: number
    returns_amount: number
    net: number
    /** Sales to registered customers / retail, each minus its own returns. Missing on an older backend */
    customers?: TStatsSalesChannel
    retail?: TStatsSalesChannel
  }
  /** Payments of the period */
  payments: {
    from_customers: { count: number; amount: number }
    to_suppliers: { currency: TStatsCurrency; count: number; amount: number }[]
    /** USD */
    to_drivers: { count: number; amount: number }
  }
  /** Owed to us right now */
  debts: {
    customers: { count: number; amount: number }
    retail: { count: number; amount: number }
    total: number
  }
  /** What we owe suppliers right now, per supplier currency */
  suppliers: { currency: TStatsCurrency; received: number; paid: number; remaining: number }[]
  /** What we owe delivery drivers right now, USD */
  drivers: { accrued: number; paid: number; remaining: number }
  /** Profit of the period (products with a known cost only) */
  profit: { revenue: number; cost: number; profit: number; percent: number | null; products_without_cost: number }
  /** Expenses of the period, somoni; net_profit = profit − expenses. Missing on an older backend */
  expenses?: { count: number; amount: number; net_profit: number }
  /** Stock right now at cost */
  stock: { value: number; pieces: number; products: number; products_without_cost: number }
}
