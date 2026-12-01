export interface TSaleItem {
  id: number
  product_id: number
  product_name: string
  product_code: string
  manufacturer?: string
  quantity: number
  unit_price: number
  total_price: number
}

export interface TSale {
  id: number
  customer_id?: number
  customer_name?: string
  /** Current balance of the customer (now, not at the time of the sale); negative = debt */
  customer_balance?: number | string | null
  store_id: number
  payment_status?: 'PAID' | 'DEBT' | 'REFUND'
  items: TSaleItem[]
  created_at: string
  created_by_name: string
  total_amount: number
  store_name?: string
  warehouse_id?: number
  warehouse_name?: string
  type?: 'SALE' | 'PAYMENT' | 'RETURN'
  amount?: number
  transaction_id?: number
  /** GET /sales: RETAIL — розница, CUSTOMER — продажа зарегистрированному клиенту */
  channel?: 'RETAIL' | 'CUSTOMER'
  /** GET /sales: set on payments and returns of a retail debtor, null on retail cash returns */
  retail_debtor_id?: number | null
}

export interface TCreateSale {
  customer_id?: number
  customer_name?: string
  phone?: string
  store_id: number
  payment_status?: 'PAID' | 'DEBT'
  debt_deadline?: string | null
  items: Omit<TSaleItem, 'id' | 'product_name' | 'manufacturer' | 'total_price'>[]
}

export interface TReturnItem {
  id: number
  product_id: number
  product_name: string
  product_code: string
  manufacturer?: string
  quantity: number
  unit_price: number
  total_price: number
}

export interface TReturn {
  id: number
  customer_id?: number
  customer_name?: string
  sale_id?: number
  store_id?: number
  items: TReturnItem[]
  created_at: string
  created_by_name: string
  total_amount: number
}

export interface TCreateReturn {
  customer_id?: number
  sale_id?: number
  store_id?: number
  items: Omit<TReturnItem, 'id' | 'product_name' | 'manufacturer' | 'total_price'>[]
}

export interface TRetailDebtor {
  id: number
  customer_name: string
  phone: string
  created_at: string
  debt_deadline: string | null
  is_overdue: 0 | 1
  is_blacklisted: 0 | 1
  blacklist_reason: string | null
  total_debt: number
  total_paid: number
  remaining_balance: number
}

export interface TRetailDebtorPayment {
  id: number
  retail_debtor_id: number
  amount: number
  type: string
  description?: string
  message: string
}

export interface TRetailDebtorOperation {
  id: number
  type: 'DEBT' | 'PAYMENT' | 'RETURN'
  amount: number
  description: string | null
  created_at: string
  sale_id: number | null
  sale_amount: number | null
}

export interface TRetailDebtorDetail extends TRetailDebtor {
  store_id: number
  operations: TRetailDebtorOperation[]
}

export interface TRetailDebtHistoryClient {
  id: number
  customer_name: string
  phone: string | null
  is_blacklisted: 0 | 1
  period_debt: number
  period_paid: number
  remaining_balance: number
  is_paid_off: boolean
  last_operation_at: string
}

export interface TRetailDebtHistoryOperation {
  id: number
  retail_debtor_id: number
  customer_name: string
  phone: string | null
  type: 'DEBT' | 'PAYMENT' | 'RETURN'
  amount: number
  description: string | null
  created_at: string
  sale_id: number | null
}

export interface TRetailDebtHistory {
  clients: TRetailDebtHistoryClient[]
  operations: TRetailDebtHistoryOperation[]
}

export interface TAddToBlacklistDirect {
  customer_name: string
  phone?: string
  blacklist_reason?: string
  store_id: number
}

// Sale Draft types
export interface TSaleDraftItem {
  product_id: number
  quantity: number
  unit_price: number
}

export interface TSaleDraft {
  id: number
  store_id: number
  warehouse_id: number
  customer_id?: number
  customer_name?: string
  phone?: string
  items: TSaleDraftItem[]
  total_amount: number
  payment_status: 'PAID' | 'DEBT' | 'UNPAID'
  notes?: string
  created_at: string
  updated_at: string
  store_name?: string
  warehouse_name?: string
}

export interface TCreateSaleDraft {
  store_id: number
  warehouse_id: number
  customer_id?: number
  customer_name?: string
  phone?: string
  items: TSaleDraftItem[]
  payment_status?: 'PAID' | 'DEBT' | 'UNPAID'
  notes?: string
}

export interface TSaleDraftResponse {
  id: number
  message: string
  draft: TSaleDraft
}

export type TSaleDraftQueryParams = {
  store_id?: number
  customer_id?: number
}

export type TSaleDraftQueryResult = TSaleDraft | TSaleDraft[] | null

/** Overall sales statistics (GET /sales/statistics), admin only */
export type TSalesStatsMode = 'sales' | 'income'

export type TSalesStatsParams = {
  year: number
  month?: number
  store_id?: number
  mode: TSalesStatsMode
}

/**
 * One column. mode=sales: first = paid at once, second = sold on debt.
 * mode=income: first = cash sales, second = debt payments.
 * key: YYYY-MM-DD for days, YYYY-MM for months.
 */
export type TSalesStatsItem = {
  key: string
  first: number
  second: number
  total: number
  first_count: number
  second_count: number
}

export type TSalesStatistics = {
  mode: TSalesStatsMode
  store_id: number | null
  year: number
  month: number | null
  granularity: 'day' | 'month'
  totals: {
    first: number
    second: number
    total: number
    first_count: number
    second_count: number
    /** total minus returns (mode=sales); equals total for mode=income */
    net: number
  }
  /** Returns of the period, only for mode=sales */
  returns: { amount: number; count: number } | null
  items: TSalesStatsItem[]
}
