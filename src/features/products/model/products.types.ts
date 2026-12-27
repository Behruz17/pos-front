import type z from 'zod'
import { productDtoSchema } from './products.schemas'
import type { TId } from '@/shared/types'

export type TProductDto = z.infer<typeof productDtoSchema>
export type TSaleItemForm = {
  product_id: string
  quantity: string
  last_unit_price: string
  purchase_cost: string
  selling_price: string
}
export type TPostProductCredentials = {
  name: string
  manufacturer: string | null
  product_code: string
  notification_threshold?: number
  image: File | null
}
export type TPutProductCredentials = {
  id: TId
  body: FormData
}
export type TPostProductResponseSuccess = {
  id: number
  name: string
  manufacturer?: string
  message: string
}

export type TMissingProduct = {
  id: number
  name: string
  manufacturer: string | null
  product_code: string | null
  image: string | null
  notification_threshold: number
  total_stock: number
  last_supplier_id: number | null
}

export type TForecastParams = {
  start_month: string // YYYY-MM
  months: 1 | 2 | 3
  warehouse_id?: number
  /** '1' → also every product with stock 0 or less, even if not sold */
  include_zero_stock?: '1'
}

export type TForecastItem = {
  id: number
  name: string
  manufacturer: string | null
  product_code: string | null
  image: string | null
  sold_last_year: number
  total_stock: number
  shortage: number
  last_supplier_id: number | null
}

export type TForecastResellerItem = {
  id: number
  name: string
  manufacturer: string | null
  product_code: string | null
  image: string | null
  taken_qty: number
  total_stock: number
  shortage: number
  resellers: { id: number; name: string; quantity: number }[]
}

export type TForecastResponse = {
  period: { from: string; to: string }
  items: TForecastItem[]
  // Taken from resellers in the same period last year, now short
  from_resellers: TForecastResellerItem[]
  // First reseller receipt in the system (null if none)
  reseller_data_from: string | null
}

// Products out of stock for the whole period last year
export type TNotStockedItem = {
  id: number
  name: string
  manufacturer: string | null
  product_code: string | null
  image: string | null
  created_date: string // YYYY-MM-DD
  /** The product was added to the system after the period */
  added_later: boolean
  total_stock: number
  /** Sold (minus returns) since the end of the period */
  sold_after: number
  last_supplier_id: number | null
}

export type TNotStockedResponse = {
  period: { from: string; to: string }
  // First receipt in the system, YYYY-MM-DD (null if none)
  data_from: string | null
  items: TNotStockedItem[]
}

export type TProductStatsItem = {
  product_id: number
  name: string
  product_code: string | null
  image: string | null
  deleted: boolean
  stock: number
  received: number
  sold_qty: number
  returned_qty: number
  revenue: number
  unit_cost: number | null
  cost: number | null
  profit: number | null
  profit_percent: number | null
}

export type TProductStatsResponse = {
  from: string | null
  to: string | null
  totals: {
    stock: number
    received: number
    sold_qty: number
    revenue: number
    cost: number
    profit: number
    profit_percent: number | null
    products_without_cost: number
  }
  items: TProductStatsItem[]
}

export type TProductStatsParams = {
  from?: string
  to?: string
}
