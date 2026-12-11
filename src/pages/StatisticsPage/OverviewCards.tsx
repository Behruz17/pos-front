import type { ReactNode } from 'react'
import type { TStatisticsOverview, TStatsCurrency } from '@/features/statistics/model/statistics.types'

const fmt = (n: number | null | undefined, digits = 2) =>
  n == null ? '—' : n.toLocaleString('ru-RU', { maximumFractionDigits: digits })

const CURRENCY: Record<TStatsCurrency, string> = {
  yuan: '¥',
  dollar: '$',
  somoni: 'смн',
  unknown: '(без валюты)',
}
const money = (n: number, currency: TStatsCurrency = 'somoni') => `${fmt(n)} ${CURRENCY[currency]}`

type Line = { label: string; value: string; tone?: string }

type CardProps = {
  title: string
  /** "за период" or "сейчас" — the two kinds of figures must not be confused */
  when: 'period' | 'now'
  value: ReactNode
  tone?: string
  lines?: Line[]
  note?: string
}

const Card = ({ title, when, value, tone, lines = [], note }: CardProps) => (
  <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="text-sm font-medium text-slate-600">{title}</div>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${
          when === 'now' ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-700'
        }`}
      >
        {when === 'now' ? 'сейчас' : 'за период'}
      </span>
    </div>
    <div className={`mt-1 text-xl sm:text-2xl font-semibold tabular-nums ${tone ?? 'text-slate-800'}`}>{value}</div>
    {lines.length > 0 && (
      <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs">
        {lines.map((l, i) => (
          <div key={i} className="contents">
            <dt className="text-slate-500">{l.label}</dt>
            <dd className={`text-right tabular-nums ${l.tone ?? 'text-slate-700'}`}>{l.value}</dd>
          </div>
        ))}
      </dl>
    )}
    {note && <div className="mt-2 text-[11px] text-amber-700">{note}</div>}
  </div>
)

/** Several amounts in different currencies, one per line */
const CurrencyList = ({ items }: { items: { currency: TStatsCurrency; amount: number }[] }) =>
  items.length === 0 ? (
    <>0</>
  ) : (
    <div className="flex flex-col">
      {items.map((i) => (
        <span key={i.currency}>{money(i.amount, i.currency)}</span>
      ))}
    </div>
  )

type Props = { data: TStatisticsOverview; storeSelected: boolean }

export const OverviewCards = ({ data, storeSelected }: Props) => {
  const { receipts, sales, debts, suppliers, drivers, profit, expenses, stock } = data
  const companyWide = storeSelected ? 'По всей компании, не по магазину.' : undefined

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      <Card
        title="Продали"
        when="period"
        value={money(sales.net)}
        tone="text-emerald-600"
        lines={[
          ...(sales.customers && sales.retail
            ? [
                { label: `Клиентам (${fmt(sales.customers.count, 0)} чеков)`, value: money(sales.customers.net) },
                { label: `Розница (${fmt(sales.retail.count, 0)} чеков)`, value: money(sales.retail.net) },
              ]
            : []),
          { label: 'Все продажи', value: money(sales.amount) },
          { label: `Возвраты (${fmt(sales.returns_count, 0)})`, value: `−${money(sales.returns_amount)}`, tone: 'text-red-600' },
        ]}
      />
      <Card
        title="Прибыль"
        when="period"
        value={money(profit.profit)}
        tone={profit.profit >= 0 ? 'text-emerald-600' : 'text-red-600'}
        lines={[
          { label: 'Себестоимость проданного', value: money(profit.cost) },
          { label: 'Прибыль от себестоимости', value: profit.percent == null ? '—' : `${fmt(profit.percent, 1)}%` },
        ]}
        note={
          profit.products_without_cost > 0
            ? `У ${profit.products_without_cost} проданных товаров нет цены закупки — они не входят в прибыль.`
            : undefined
        }
      />
      {expenses && (
        <Card
          title="Расходы"
          when="period"
          value={money(expenses.amount)}
          tone="text-red-600"
          lines={[
            { label: 'Записей расходов', value: fmt(expenses.count, 0) },
            {
              label: 'Прибыль минус расходы',
              value: money(expenses.net_profit),
              tone: expenses.net_profit >= 0 ? 'text-emerald-600' : 'text-red-600',
            },
          ]}
        />
      )}
      <Card
        title="Сумма приходов"
        when="period"
        value={receipts.amount_usd != null ? money(receipts.amount_usd, 'dollar') : money(receipts.amount)}
        lines={[
          { label: 'Приходов', value: fmt(receipts.count, 0) },
          ...(receipts.amount_usd_old && receipts.rates_old
            ? [{
                label: `Из них старые приходы по курсу $1 = ${fmt(receipts.rates_old.yuan_per_usd)} ¥ / ${fmt(receipts.rates_old.somoni_per_usd)} смн`,
                value: money(receipts.amount_usd_old, 'dollar'),
              }]
            : []),
        ]}
        note={
          receipts.amount_usd != null
            ? [
                (receipts.lines_without_cost_usd ?? 0) > 0
                  ? `${receipts.lines_without_cost_usd} строк прихода без цены закупки не вошли в сумму.`
                  : '',
                'Новые приходы — с доставкой, старые — без доставки.',
              ].filter(Boolean).join(' ')
            : receipts.lines_without_cost > 0
              ? `${receipts.lines_without_cost} строк прихода без цены закупки не вошли в сумму.`
              : 'По себестоимости с доставкой.'
        }
      />
      <Card
        title="Долги — нам должны"
        when="now"
        value={money(debts.total)}
        tone="text-orange-600"
        lines={[
          { label: `Клиенты (${fmt(debts.customers.count, 0)})`, value: money(debts.customers.amount) },
          { label: `Розничные должники (${fmt(debts.retail.count, 0)})`, value: money(debts.retail.amount) },
        ]}
      />
      <Card
        title="Поставщики — мы должны"
        when="now"
        value={<CurrencyList items={suppliers.map((s) => ({ currency: s.currency, amount: s.remaining }))} />}
        tone="text-red-600"
        lines={suppliers.flatMap((s) => [
          { label: `Приходы, ${CURRENCY[s.currency]}`, value: fmt(s.received) },
          { label: `Оплачено, ${CURRENCY[s.currency]}`, value: fmt(s.paid) },
        ])}
        note={companyWide}
      />
      <Card
        title="Доставщики — мы должны"
        when="now"
        value={money(drivers.remaining, 'dollar')}
        tone="text-red-600"
        lines={[
          { label: 'Начислено за доставку', value: money(drivers.accrued, 'dollar') },
          { label: 'Оплачено', value: money(drivers.paid, 'dollar') },
        ]}
        note={companyWide}
      />
      <Card
        title="Сумма товаров на складе"
        when="now"
        value={money(stock.value)}
        lines={[
          { label: 'Товаров', value: fmt(stock.products, 0) },
          { label: 'Штук', value: fmt(stock.pieces, 3) },
        ]}
        note={
          stock.products_without_cost > 0
            ? `${stock.products_without_cost} товаров без цены закупки не вошли в сумму.`
            : 'По себестоимости.'
        }
      />
    </div>
  )
}
