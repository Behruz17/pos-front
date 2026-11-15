import { useState } from 'react'
import { useGetSalesStatisticsQuery } from '@/features/sales/api/sales.api'
import type { TSalesStatsMode } from '@/features/sales/model/sales.types'
import { useGetStatisticsOverviewQuery } from '@/features/statistics/api/statistics.api'
import { useGetStoresQuery } from '@/features/stores/api/stores.api'
import { useAuth } from '@/features/auth/hooks/auth.hooks'
import { IncomeChart } from '@/shared/ui/IncomeChart'
import { Loading } from '@/shared/ui/Loading'
import { OverviewCards } from './OverviewCards'

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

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

const selectClass = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 disabled:bg-slate-100'

/** Sales chart by day/month with a switch between turnover and money received */
const SalesChart = ({ year, month, storeId }: { year: number; month: number; storeId: number }) => {
  const [mode, setMode] = useState<TSalesStatsMode>('sales')
  const { data, isLoading, isFetching, isError } = useGetSalesStatisticsQuery({
    year,
    month: month || undefined,
    store_id: storeId || undefined,
    mode,
  })
  const modeInfo = MODES.find((m) => m.key === mode)!
  const periodTitle = month ? `${MONTHS[month - 1].toLowerCase()} ${year}` : `${year} год`

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Что показывать на графике">
        <span className="text-sm text-slate-500 mr-1">График:</span>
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
      {isLoading ? (
        <Loading text="графика" />
      ) : isError || !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-red-500">
          Не удалось загрузить график
        </div>
      ) : (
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
      )}
    </div>
  )
}

const StatisticsPage = () => {
  const { isAdmin } = useAuth()
  const now = new Date()
  const [year, setYear] = useState<number | 'all'>(now.getFullYear())
  const [month, setMonth] = useState<number>(0) // 0 = whole year
  const [storeId, setStoreId] = useState<number>(0) // 0 = all stores

  const { data: stores = [] } = useGetStoresQuery(undefined, { skip: !isAdmin })
  const { data, isLoading, isFetching, isError } = useGetStatisticsOverviewQuery(
    { year, month: year !== 'all' && month ? month : undefined, store_id: storeId || undefined },
    { skip: !isAdmin },
  )

  if (!isAdmin) {
    return <div className="text-center text-slate-500 py-10">Статистика доступна только администратору</div>
  }

  const years = Array.from({ length: 4 }, (_, i) => now.getFullYear() - i)
  const storeName = storeId ? stores.find((s) => s.id === storeId)?.name ?? `Магазин #${storeId}` : 'Все магазины'
  const periodTitle =
    year === 'all' ? 'всё время' : month ? `${MONTHS[month - 1].toLowerCase()} ${year}` : `${year} год`

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg sm:text-xl font-semibold text-slate-800">Статистика</h2>
        <p className="text-sm text-slate-500">
          {storeName} — {periodTitle}
          {isFetching && <span className="ml-2 text-slate-400">Обновление…</span>}
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:max-w-3xl">
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Год
          <select
            value={year}
            onChange={(e) => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className={selectClass}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
            <option value="all">Всё время</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Месяц
          <select
            value={year === 'all' ? 0 : month}
            disabled={year === 'all'}
            onChange={(e) => setMonth(Number(e.target.value))}
            className={selectClass}
          >
            <option value={0}>Весь год</option>
            {MONTHS.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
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

      {isLoading ? (
        <Loading text="статистики" />
      ) : isError || !data ? (
        <div className="text-center text-red-500 py-10">Не удалось загрузить статистику</div>
      ) : (
        <OverviewCards data={data} storeSelected={storeId > 0} />
      )}

      {year === 'all' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Выберите год, чтобы увидеть график продаж
        </div>
      ) : (
        <SalesChart year={year} month={month} storeId={storeId} />
      )}
    </div>
  )
}

export default StatisticsPage
