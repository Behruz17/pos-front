import { useMemo, useState } from 'react'
import { Search, X, Ban } from 'lucide-react'
import { useGetRetailDebtHistoryQuery } from '@/features/sales/api/sales.api'
import type { TRetailDebtHistoryOperation } from '@/features/sales/model/sales.types'

type Props = {
  storeId: number
  // Opens the existing debtor details modal (full list of operations)
  onOpenDebtor: (debtorId: number) => void
}

const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const today = () => toIso(new Date())
const monthStart = () => {
  const d = new Date()
  return toIso(new Date(d.getFullYear(), d.getMonth(), 1))
}

const fmtMoney = (n: number) => Number(n).toFixed(2)
const fmtDate = (s: string) =>
  new Date(s).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
const fmtDateTime = (s: string) =>
  new Date(s).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const OP_LABEL: Record<TRetailDebtHistoryOperation['type'], { text: string; cls: string }> = {
  DEBT: { text: 'В долг', cls: 'bg-red-100 text-red-800' },
  PAYMENT: { text: 'Оплата', cls: 'bg-green-100 text-green-800' },
  RETURN: { text: 'Возврат', cls: 'bg-blue-100 text-blue-800' },
}

export const RetailDebtHistory = ({ storeId, onOpenDebtor }: Props) => {
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(today())
  const [view, setView] = useState<'clients' | 'operations'>('clients')
  const [status, setStatus] = useState<'all' | 'paid' | 'owing'>('all')
  const [search, setSearch] = useState('')

  const { data, isLoading, isFetching, isError } = useGetRetailDebtHistoryQuery({
    store_id: storeId,
    from: from || undefined,
    to: to || undefined,
  })

  const q = search.trim().toLowerCase()

  const clients = useMemo(
    () =>
      (data?.clients ?? []).filter((c) => {
        if (q && !c.customer_name.toLowerCase().includes(q) && !(c.phone || '').toLowerCase().includes(q)) return false
        if (status === 'paid') return c.is_paid_off
        if (status === 'owing') return !c.is_paid_off
        return true
      }),
    [data, q, status],
  )

  const operations = useMemo(
    () =>
      (data?.operations ?? []).filter(
        (o) => !q || o.customer_name.toLowerCase().includes(q) || (o.phone || '').toLowerCase().includes(q),
      ),
    [data, q],
  )

  // Period totals follow the current search (and, for clients, the status filter)
  const totals = useMemo(() => {
    if (view === 'clients') {
      return clients.reduce(
        (t, c) => ({ debt: t.debt + c.period_debt, paid: t.paid + c.period_paid }),
        { debt: 0, paid: 0 },
      )
    }
    return operations.reduce(
      (t, o) => (o.type === 'DEBT' ? { ...t, debt: t.debt + o.amount } : { ...t, paid: t.paid + o.amount }),
      { debt: 0, paid: 0 },
    )
  }, [view, clients, operations])

  const setRange = (f: string, t: string) => {
    setFrom(f)
    setTo(t)
  }

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
    }`

  const isToday = from === today() && to === today()
  const isMonth = from === monthStart() && to === today()
  const isAll = !from && !to

  return (
    <div>
      {/* Period */}
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          С
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:ring-2 focus:ring-blue-500" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          По
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:ring-2 focus:ring-blue-500" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={chip(isToday)} onClick={() => setRange(today(), today())}>Сегодня</button>
          <button className={chip(isMonth)} onClick={() => setRange(monthStart(), today())}>Этот месяц</button>
          <button className={chip(isAll)} onClick={() => setRange('', '')}>Всё время</button>
        </div>
      </div>

      {/* View + filters */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex rounded-xl border border-slate-300 overflow-hidden">
          {([['clients', 'По клиентам'], ['operations', 'Все операции']] as const).map(([v, label]) => (
            <button key={v} onClick={() => setView(v)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                view === v ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}>
              {label}
            </button>
          ))}
        </div>

        {view === 'clients' && (
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500">
            <option value="all">Все клиенты</option>
            <option value="paid">Погашенные</option>
            <option value="owing">Ещё должны</option>
          </select>
        )}

        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по имени или телефону"
            className="w-full rounded-xl border border-slate-300 pl-9 pr-9 py-2 text-sm focus:ring-2 focus:ring-blue-500" />
          {search && (
            <button onClick={() => setSearch('')} aria-label="Очистить поиск"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Period summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="border border-red-200 bg-red-50 rounded-xl p-3">
          <div className="text-xs text-red-700">Взяли в долг за период</div>
          <div className="text-lg font-bold text-red-700">{fmtMoney(totals.debt)}</div>
        </div>
        <div className="border border-green-200 bg-green-50 rounded-xl p-3">
          <div className="text-xs text-green-700">Оплатили / вернули за период</div>
          <div className="text-lg font-bold text-green-700">{fmtMoney(totals.paid)}</div>
        </div>
        <div className="border border-slate-200 bg-slate-50 rounded-xl p-3">
          <div className="text-xs text-slate-600">{view === 'clients' ? 'Клиентов' : 'Операций'}</div>
          <div className="text-lg font-bold text-slate-800">{view === 'clients' ? clients.length : operations.length}</div>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-10 text-slate-500">Загрузка истории…</div>
      ) : isError ? (
        <div className="text-center py-10 text-red-500">Ошибка загрузки истории</div>
      ) : (
        <div className={`overflow-x-auto ${isFetching ? 'opacity-60' : ''}`}>
          {view === 'clients' ? (
            clients.length === 0 ? (
              <div className="text-center py-10 text-slate-500">За этот период ничего нет</div>
            ) : (
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    <th className="px-4 py-3 text-left">Имя клиента</th>
                    <th className="px-4 py-3 text-left">Телефон</th>
                    <th className="px-4 py-3 text-left">В долг за период</th>
                    <th className="px-4 py-3 text-left">Оплачено за период</th>
                    <th className="px-4 py-3 text-left">Остаток сейчас</th>
                    <th className="px-4 py-3 text-left">Статус</th>
                    <th className="px-4 py-3 text-left">Последняя операция</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {clients.map((c) => (
                    <tr key={c.id} onClick={() => onOpenDebtor(c.id)} className="cursor-pointer hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          {!!c.is_blacklisted && <span title="Чёрный список"><Ban size={14} className="text-gray-700" /></span>}
                          {c.customer_name}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">{c.phone || '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-900">{fmtMoney(c.period_debt)}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">{fmtMoney(c.period_paid)}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">{fmtMoney(Math.max(c.remaining_balance, 0))}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          c.is_paid_off ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {c.is_paid_off ? 'Погашен' : 'Должен'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">{fmtDate(c.last_operation_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : operations.length === 0 ? (
            <div className="text-center py-10 text-slate-500">За этот период операций нет</div>
          ) : (
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  <th className="px-4 py-3 text-left">Дата</th>
                  <th className="px-4 py-3 text-left">Клиент</th>
                  <th className="px-4 py-3 text-left">Операция</th>
                  <th className="px-4 py-3 text-left">Сумма</th>
                  <th className="px-4 py-3 text-left">Продажа</th>
                  <th className="px-4 py-3 text-left">Комментарий</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {operations.map((o) => (
                  <tr key={o.id} onClick={() => onOpenDebtor(o.retail_debtor_id)} className="cursor-pointer hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">{fmtDateTime(o.created_at)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                      {o.customer_name}
                      {o.phone && <span className="ml-2 text-xs font-normal text-slate-400">{o.phone}</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${OP_LABEL[o.type].cls}`}>{OP_LABEL[o.type].text}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">{fmtMoney(o.amount)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">{o.sale_id ? `№${o.sale_id}` : '—'}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{o.description || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
