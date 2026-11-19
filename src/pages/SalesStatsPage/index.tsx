import { useState } from 'react'
import { useGetSalesStatisticsQuery } from '@/features/sales/api/sales.api'
import type { TSalesStatsMode } from '@/features/sales/model/sales.types'
import { useGetStoresQuery } from '@/features/stores/api/stores.api'
import { useAuth } from '@/features/auth/hooks/auth.hooks'
import { IncomeChart } from '@/shared/ui/IncomeChart'
import { Loading } from '@/shared/ui/Loading'

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

const fmt = (n: number | null | undefined, digits = 2) =>
  n == null ? '—' : n.toLocaleString('ru-RU', { maximumFractionDigits: digits })

const MODES: { key: TSalesStatsMode; label: string; labels: [string, string]; description: string; empty: string }[] = [
  {
    key: 'sales',
    label: 'Продажи',
    labels: ['Оплачено сразу', 'В долг'],
    description: 'Все продажи на полную сумму чека: оплаченные сразу и проданные в долг.',
    empty: 'За этот период продаж нет',
  },
  {
    key: 'income',
    label: 'Полученные деньги',
    labels: ['Наличные', 'Оплаты долгов'],
    description: 'Деньги, которые реально получили: наличные за товар и оплаты долгов. Перекупщики не входят.',
    empty: 'За этот период поступлений нет',
  },
]

const selectClass = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800'

const SalesStatsPage = () => {
  const { isAdmin } = useAuth()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState<number>(0) // 0 = whole year
  const [storeId, setStoreId] = useState<number>(0) // 0 = all stores
  const [mode, setMode] = useState<TSalesStatsMode>('sales')

  const { data: stores = [] } = useGetStoresQuery(undefined, { skip: !isAdmin })
  const { data, isLoading, isFetching, isError } = useGetSalesStatisticsQuery(
    { year, month: month || undefined, store_id: storeId || undefined, mode },
    { skip: !isAdmin },
  )

  if (!isAdmin) {
    return <div className="text-center text-slate-500 py-10">Статистика доступна только администратору</div>
  }

  const modeInfo = MODES.find((m) => m.key === mode)!
  const years = Array.from({ length: 4 }, (_, i) => now.getFullYear() - i)
  const storeName = storeId ? stores.find((s) => s.id === storeId)?.name ?? `Магазин #${storeId}` : 'Все магазины'
  const periodTitle = month ? `${MONTHS[month - 1].toLowerCase()} ${year}` : `${year} год`

  const t = data?.totals
  const cards =
    mode === 'sales'
      ? [
          { label: 'Продано', value: fmt(t?.total), hint: `сомони, ${fmt((t?.first_count ?? 0) + (t?.second_count ?? 0), 0)} чеков` },
          { label: 'Оплачено сразу', value: fmt(t?.first), hint: `сомони, ${fmt(t?.first_count, 0)} чеков` },
          { label: 'В долг', value: fmt(t?.second), hint: `сомони, ${fmt(t?.second_count, 0)} чеков` },
          { label: 'Возвраты', value: fmt(data?.returns?.amount), hint: `сомони, ${fmt(data?.returns?.count ?? 0, 0)} шт.`, tone: 'text-red-600' },
          { label: 'Итого за вычетом возвратов', value: fmt(t?.net), hint: 'сомони', tone: 'text-emerald-600' },
        ]
      : [
          { label: 'Получено всего', value: fmt(t?.total), hint: 'сомони', tone: 'text-emerald-600' },
          { label: 'Наличные за товар', value: fmt(t?.first), hint: `сомони, ${fmt(t?.first_count, 0)} чеков` },
          { label: 'Оплаты долгов', value: fmt(t?.second), hint: `сомони, ${fmt(t?.second_count, 0)} оплат` },
        ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg sm:text-xl font-semibold text-slate-800">Статистика продаж</h2>
        <p className="text-sm text-slate-500">
          {storeName} — {periodTitle}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Что показывать">
          {MODES.map((m) => (
            <button
              key={m.key}
              role="tab"
              aria-selected={mode === m.key}
              onClick={() => setMode(m.key)}
              className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                mode === m.key
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:max-w-2xl">
          <label className="flex flex-col gap-1 text-xs text-slate-500">
            Год
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={selectClass}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-500">
            Месяц
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={selectClass}>
              <option value={0}>Весь год (по месяцам)</option>
              {MONTHS.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name} (по дням)
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-slate-500">
            Магазин
            <select value={storeId} onChange={(e) => setStoreId(Number(e.target.value))} className={selectClass}>
              <option value={0}>Все магазины</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {isLoading ? (
        <Loading text="статистики" />
      ) : isError || !data ? (
        <div className="text-center text-red-500 py-10">Не удалось загрузить статистику</div>
      ) : (
        <>
          <div className={`grid grid-cols-2 gap-3 ${mode === 'sales' ? 'lg:grid-cols-5' : 'lg:grid-cols-3'}`}>
            {cards.map((c) => (
              <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">{c.label}</div>
                <div className={`mt-1 text-lg sm:text-xl font-semibold tabular-nums ${c.tone ?? 'text-slate-800'}`}>
                  {c.value}
                </div>
                <div className="text-xs text-slate-400">{c.hint}</div>
              </div>
            ))}
          </div>

          <IncomeChart
            granularity={data.granularity}
            items={data.items.map((i) => ({
              key: i.key,
              cash: i.first,
              debt_payments: i.second,
              total: i.total,
              cash_count: i.first_count,
              payments_count: i.second_count,
            }))}
            periodTitle={periodTitle}
            description={modeInfo.description}
            seriesLabels={modeInfo.labels}
            emptyText={modeInfo.empty}
            isFetching={isFetching}
          />
        </>
      )}
    </div>
  )
}

export default SalesStatsPage
