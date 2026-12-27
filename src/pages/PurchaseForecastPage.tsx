import { useState, useMemo, useEffect, useRef } from 'react';
import { Printer, Share2, Loader2, Search, Download, ChevronDown } from 'lucide-react';
import { useGetNotStockedProductsQuery, useGetProductForecastQuery } from '@/features/products/api/products.api';
import { useGetSuppliersQuery } from '@/features/suppliers/api/suppliers.api';
import { useGetWarehousesQuery } from '@/features/warehouses/api/warehouses.api';
import { Loading } from '@/shared/ui/Loading';
import { ProductImage } from '@/shared/ui/ProductImageю';
import * as XLSX from 'xlsx';
import { printRows, shareRowsAsImage } from '@/shared/utils/documentActions';

const MONTHS_RU = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

// "2025-12-01" -> "дек 2025"
const monthLabel = (iso: string) => {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS_RU[m - 1]} ${y}`;
};

const fmtDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');

const fmtQty = (n: number) => Number(n.toFixed(3)).toLocaleString('ru-RU');

type Mode = 'sales' | 'resellers' | 'notStocked';

// One shape for both modes so filters, export and the table share code
type Row = {
  id: number;
  name: string;
  manufacturer: string | null;
  product_code: string | null;
  image: string | null;
  qty: number; // sold last year, taken from resellers last year, or sold since the period (notStocked)
  total_stock: number;
  shortage: number;
  source: string; // supplier name, or reseller names
  sourceIds: number[];
  addedLater?: string; // notStocked: date the product was added, if after the period
};

type SourceKey = number | 'none';

// Dropdown with checkboxes: pick several suppliers / resellers; nothing picked = all
const SourcePicker = ({
  allLabel,
  options,
  selected,
  selectedNames,
  onChange,
}: {
  allLabel: string;
  options: { id: SourceKey; name: string }[];
  selected: SourceKey[];
  selectedNames: string[];
  onChange: (v: SourceKey[]) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const toggle = (id: SourceKey) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.name.toLowerCase().includes(q)) : options;
  const label =
    selected.length === 0 ? allLabel : selected.length === 1 ? selectedNames[0] : `Выбрано: ${selected.length}`;

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} title={selectedNames.join(', ')}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:ring-2 focus:ring-blue-500">
        <span className="truncate">{label}</span>
        <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full min-w-[240px] rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="p-2 border-b border-slate-100">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск…" autoFocus
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="max-h-64 overflow-y-auto py-1">
            {shown.map((o) => (
              <label key={o.id} className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer">
                <input type="checkbox" checked={selected.includes(o.id)} onChange={() => toggle(o.id)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600" />
                <span className="truncate">{o.name}</span>
              </label>
            ))}
            {shown.length === 0 && <div className="px-3 py-2 text-sm text-slate-400">Не найдено</div>}
          </div>
          {selected.length > 0 && (
            <div className="p-2 border-t border-slate-100">
              <button type="button" onClick={() => onChange([])}
                className="w-full py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg">
                Сбросить ({allLabel.toLowerCase()})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const PurchaseForecastPage = () => {
  const [mode, setMode] = useState<Mode>('sales');
  const [startMonth, setStartMonth] = useState(currentMonth());
  const [months, setMonths] = useState<1 | 2 | 3>(3);
  const [warehouseId, setWarehouseId] = useState<number | undefined>(undefined);
  const [search, setSearch] = useState('');
  // Suppliers (sales mode) or resellers (resellers mode); 'none' = without one; empty = all
  const [sources, setSources] = useState<SourceKey[]>([]);
  const [sharing, setSharing] = useState(false);
  // Show only products with stock 0 (or less); in sales mode also those not sold last year
  const [zeroOnly, setZeroOnly] = useState(false);

  const notStocked = mode === 'notStocked';
  const validMonth = /^\d{4}-\d{2}$/.test(startMonth);
  const forecast = useGetProductForecastQuery(
    { start_month: startMonth, months, warehouse_id: warehouseId, include_zero_stock: zeroOnly ? '1' : undefined },
    { skip: !validMonth || notStocked },
  );
  const notStockedQuery = useGetNotStockedProductsQuery(
    { start_month: startMonth, months, warehouse_id: warehouseId },
    { skip: !validMonth || !notStocked },
  );
  const data = forecast.data;
  const notStockedData = notStockedQuery.data;
  const { isLoading, isFetching, isError } = notStocked ? notStockedQuery : forecast;
  const { data: suppliers = [] } = useGetSuppliersQuery();
  const { data: warehouses = [] } = useGetWarehousesQuery();

  const period = notStocked ? notStockedData?.period : data?.period;
  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s.name])), [suppliers]);

  const rows: Row[] = useMemo(() => {
    if (mode === 'notStocked') {
      return (notStockedData?.items ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        manufacturer: p.manufacturer,
        product_code: p.product_code,
        image: p.image,
        qty: p.sold_after,
        total_stock: p.total_stock,
        shortage: 0,
        source: p.last_supplier_id ? supplierMap.get(p.last_supplier_id) || 'Неизвестный поставщик' : '—',
        sourceIds: p.last_supplier_id ? [p.last_supplier_id] : [],
        addedLater: p.added_later ? p.created_date : undefined,
      }));
    }
    if (!data) return [];
    if (mode === 'sales') {
      return data.items.map((p) => ({
        id: p.id,
        name: p.name,
        manufacturer: p.manufacturer,
        product_code: p.product_code,
        image: p.image,
        qty: p.sold_last_year,
        total_stock: p.total_stock,
        shortage: p.shortage,
        source: p.last_supplier_id ? supplierMap.get(p.last_supplier_id) || 'Неизвестный поставщик' : '—',
        sourceIds: p.last_supplier_id ? [p.last_supplier_id] : [],
      }));
    }
    return data.from_resellers.map((p) => ({
      id: p.id,
      name: p.name,
      manufacturer: p.manufacturer,
      product_code: p.product_code,
      image: p.image,
      qty: p.taken_qty,
      total_stock: p.total_stock,
      shortage: p.shortage,
      source: p.resellers.map((r) => (p.resellers.length > 1 ? `${r.name} (${fmtQty(r.quantity)})` : r.name)).join(', '),
      sourceIds: p.resellers.map((r) => r.id),
    }));
  }, [data, notStockedData, mode, supplierMap]);

  // Options for the supplier / reseller filter: only those present in the list
  const sourceOptions = useMemo(() => {
    const names = new Map<number, string>();
    if (mode !== 'resellers') {
      rows.forEach((r) => r.sourceIds.forEach((id) => names.set(id, supplierMap.get(id) || 'Неизвестный поставщик')));
    } else {
      data?.from_resellers.forEach((p) => p.resellers.forEach((r) => names.set(r.id, r.name)));
    }
    return [...names].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, mode, data, supplierMap]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((p) => {
      if (zeroOnly && p.total_stock > 0) return false;
      if (q && !(
        p.name.toLowerCase().includes(q) ||
        (p.product_code || '').toLowerCase().includes(q) ||
        (p.manufacturer || '').toLowerCase().includes(q)
      )) return false;
      if (sources.length === 0) return true;
      if (p.sourceIds.length === 0) return sources.includes('none');
      return p.sourceIds.some((id) => sources.includes(id));
    });
  }, [rows, search, sources, zeroOnly]);

  const totalShortage = useMemo(() => filteredRows.reduce((sum, p) => sum + p.shortage, 0), [filteredRows]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setSources([]); // supplier and reseller ids are different things
  };

  const qtyLabel = notStocked ? 'Продано после периода' : mode === 'sales' ? 'Продано в прошлом году' : 'Взяли у ресселеров';
  const sourceLabel = mode === 'resellers' ? 'Ресселер' : 'Поставщик';
  const periodText = period ? `${fmtDate(period.from)} – ${fmtDate(period.to)}` : '';
  // Names of the chosen suppliers / resellers, for the button and the exported title
  const sourceNames = sources.map((k) =>
    k === 'none' ? 'Без поставщика' : sourceOptions.find((o) => o.id === k)?.name || supplierMap.get(k) || `#${k}`
  );
  const title = (period
    ? `Прогноз закупки — ${notStocked ? 'не было на складе' : mode === 'sales' ? 'по продажам' : 'взяли у ресселеров'} (${monthLabel(period.from)} – ${monthLabel(period.to)})`
    : 'Прогноз закупки') + (zeroOnly ? ' — остаток 0' : '') + (sourceNames.length ? ` — ${sourceNames.join(', ')}` : '');

  // Reseller data starts later than sales data: warn when the period is before it
  const noResellerData =
    mode === 'resellers' && !!period && (!data?.reseller_data_from || period.to < data.reseller_data_from.slice(0, 10));

  // Stock history starts later than the period: say which part is really covered
  const dataFrom = notStockedData?.data_from;
  const partialHistory = notStocked && !!period && !!dataFrom && period.from < dataFrom;

  const buildExportData = () => filteredRows.map((p) => ({
    'Наименование товара': p.name,
    'Артикул': p.product_code || '—',
    'Производитель': p.manufacturer || '—',
    [qtyLabel]: p.qty,
    'Текущий остаток': p.total_stock,
    ...(notStocked
      ? { 'Появился в базе': p.addedLater ? fmtDate(p.addedLater) : 'до конца периода' }
      : { 'Не хватает': p.shortage }),
    [sourceLabel]: p.source || '—',
  }));

  const fileBase = () => `прогноз-закупки-${notStocked ? 'не-было-на-складе' : mode === 'sales' ? 'продажи' : 'ресселеры'}-${startMonth}-${months}м`;

  const exportToExcel = () => {
    const exportRows = buildExportData();
    const ws = XLSX.utils.json_to_sheet(exportRows);
    ws['!cols'] = Object.keys(exportRows[0] || {}).map(() => ({ wch: 20 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Прогноз закупки');
    XLSX.writeFile(wb, `${fileBase()}.xlsx`);
  };

  const share = async () => {
    setSharing(true);
    try {
      await shareRowsAsImage(title, buildExportData(), fileBase());
    } finally {
      setSharing(false);
    }
  };

  const btn =
    'flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-xl hover:bg-slate-50 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-slate-800">Прогноз закупки</h2>
          <p className="text-sm text-slate-500">
            {notStocked
              ? 'Товары, которых за те же месяцы прошлого года не было на складе, поэтому они не продавались. Проверьте, нужны ли они сейчас'
              : mode === 'sales'
              ? 'Сколько товара продали за те же месяцы прошлого года (за вычетом возвратов) и сколько не хватает на складе сейчас'
              : 'Сколько товара взяли у ресселеров за те же месяцы прошлого года и сколько не хватает на складе сейчас'}
          </p>
          {period && (
            <div className="mt-1 text-sm text-slate-600">
              {notStocked ? 'Не было на складе за' : mode === 'sales' ? 'Продажи за' : 'Приходы от ресселеров за'}: <span className="font-medium">{periodText}</span>
            </div>
          )}
          <div className="mt-1 text-sm font-medium text-blue-600">
            Всего: {filteredRows.length} товаров{!notStocked && ` · не хватает ${fmtQty(totalShortage)} шт`}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button onClick={exportToExcel} disabled={filteredRows.length === 0}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 text-white text-sm font-medium rounded-xl hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors">
            <Download size={16} /> Экспорт
          </button>
          <button onClick={() => printRows(title, buildExportData())} disabled={filteredRows.length === 0} className={btn}>
            <Printer size={16} /> Печать
          </button>
          <button onClick={share} disabled={sharing || filteredRows.length === 0} className={btn}>
            {sharing ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
            {sharing ? 'Отправка...' : 'Отправить'}
          </button>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="inline-flex flex-wrap rounded-xl border border-slate-300 overflow-hidden">
        {([['sales', 'По продажам'], ['resellers', 'Взяли у ресселеров'], ['notStocked', 'Не было на складе']] as const).map(([m, label]) => (
          <button key={m} type="button" onClick={() => switchMode(m)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors ${
              mode === m ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
            }`}>
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-xl p-4">
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          С какого месяца
          <input type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:ring-2 focus:ring-blue-500" />
        </label>

        <div className="flex flex-col gap-1 text-xs text-slate-500">
          Сколько месяцев
          <div className="flex rounded-xl border border-slate-300 overflow-hidden">
            {([1, 2, 3] as const).map((n) => (
              <button key={n} type="button" onClick={() => setMonths(n)}
                className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                  months === n ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}>
                {n}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Склад
          <select value={warehouseId ?? ''} onChange={(e) => setWarehouseId(e.target.value ? Number(e.target.value) : undefined)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:ring-2 focus:ring-blue-500">
            <option value="">Все склады</option>
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </label>

        <div className="flex flex-col gap-1 text-xs text-slate-500">
          {mode === 'resellers' ? 'Ресселеры' : 'Поставщики'}
          <SourcePicker
            allLabel={mode === 'resellers' ? 'Все ресселеры' : 'Все поставщики'}
            options={[
              ...(mode !== 'resellers' ? [{ id: 'none' as const, name: 'Без поставщика' }] : []),
              ...sourceOptions,
            ]}
            selected={sources}
            selectedNames={sourceNames}
            onChange={setSources}
          />
        </div>

        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Поиск
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Товар, артикул…"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 focus:ring-2 focus:ring-blue-500" />
          </div>
        </label>
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
        <input type="checkbox" checked={zeroOnly} onChange={(e) => setZeroOnly(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-blue-600" />
        Только товары с остатком 0
        {mode === 'sales' && <span className="text-xs text-slate-400">(все, даже если в прошлом году не продавались)</span>}
      </label>

      {noResellerData && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Данные о приходах от ресселеров есть только
          {data?.reseller_data_from ? ` с ${fmtDate(data.reseller_data_from)}` : ' с момента первой операции'}.
          За выбранный период прошлого года их нет — выберите более поздний месяц.
        </div>
      )}

      {partialHistory && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Учёт в системе ведётся только с {fmtDate(dataFrom)}.{' '}
          {period.to < dataFrom
            ? 'За выбранный период прошлого года данных нет — выберите более поздний месяц.'
            : `Поэтому проверен только период ${fmtDate(dataFrom)} – ${fmtDate(period.to)}.`}
        </div>
      )}

      {isLoading ? (
        <Loading text="прогноза" />
      ) : isError ? (
        <div className="text-center py-10 text-red-500 font-medium">Ошибка загрузки прогноза</div>
      ) : (
        <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          {/* Mobile cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredRows.map((p) => (
              <div key={p.id} className="border border-slate-200 rounded-2xl p-4 bg-white shadow-sm flex gap-4">
                <ProductImage src={p.image || ''} alt={p.name} size={64} />
                <div className="flex-1 min-w-0 space-y-1 text-sm">
                  <div className="font-semibold text-slate-800 truncate">{p.name}</div>
                  <div className="text-xs text-slate-500">
                    <span className="font-mono">{p.product_code || '—'}</span> · {p.manufacturer || '—'}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    <span><span className="text-slate-500">{notStocked ? 'Продано после' : mode === 'sales' ? 'Продано' : 'Взяли'}:</span> <b className="text-slate-700">{fmtQty(p.qty)}</b></span>
                    <span><span className="text-slate-500">Остаток:</span> <b className="text-slate-700">{fmtQty(p.total_stock)}</b></span>
                    {!notStocked && (
                      <span><span className="text-slate-500">Не хватает:</span> <b className="text-red-600">{fmtQty(p.shortage)}</b></span>
                    )}
                    {p.addedLater && (
                      <span><span className="text-slate-500">Новый, с</span> <b className="text-slate-700">{fmtDate(p.addedLater)}</b></span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">{sourceLabel}: {p.source || '—'}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px]">
                <thead>
                  <tr className="bg-gradient-to-r from-slate-50 to-slate-100/50 border-b border-slate-200 text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    <th className="px-6 py-4 text-left">Товар</th>
                    <th className="px-6 py-4 text-left">Артикул</th>
                    <th className="px-6 py-4 text-left">Производитель</th>
                    <th className="px-6 py-4 text-right">{notStocked ? 'Продано после периода' : mode === 'sales' ? 'Продано (прошлый год)' : 'Взяли (прошлый год)'}</th>
                    <th className="px-6 py-4 text-right">Остаток</th>
                    <th className="px-6 py-4 text-right">{notStocked ? 'Появился в базе' : 'Не хватает'}</th>
                    <th className="px-6 py-4 text-left">{sourceLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <ProductImage src={p.image || ''} alt={p.name} size={40} />
                          <div className="font-medium text-slate-800 truncate max-w-[220px]">{p.name}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm font-mono">{p.product_code || '—'}</td>
                      <td className="px-6 py-4 text-sm text-slate-600">{p.manufacturer || '—'}</td>
                      <td className="px-6 py-4 text-right font-medium text-slate-700">{fmtQty(p.qty)}</td>
                      <td className="px-6 py-4 text-right font-medium text-slate-700">{fmtQty(p.total_stock)}</td>
                      <td className="px-6 py-4 text-right">
                        {notStocked ? (
                          <span className="text-sm text-slate-600">{p.addedLater ? `новый, ${fmtDate(p.addedLater)}` : 'до конца периода'}</span>
                        ) : (
                          <span className="font-semibold text-red-600 bg-red-50 px-2 py-1 rounded-md">{fmtQty(p.shortage)}</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-medium text-slate-600 bg-slate-50 px-2 py-1 rounded-md">{p.source || '—'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {filteredRows.length === 0 && (
            <div className="py-16 text-center bg-white border border-slate-200 rounded-xl md:border-t-0 md:rounded-t-none">
              <div className="text-slate-500">{notStocked ? 'Таких товаров нет' : 'Ничего не нужно докупать'}</div>
              <div className="text-sm text-slate-400 mt-1">
                {rows.length > 0
                  ? 'По выбранным фильтрам товаров нет'
                  : notStocked
                    ? 'За этот период нет товаров, которых не было на складе'
                    : mode === 'sales'
                    ? `За ${periodText || 'этот период'} прошлого года нет продаж, которые превышают текущий остаток`
                    : `За ${periodText || 'этот период'} прошлого года нет приходов от ресселеров, которые превышают текущий остаток`}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PurchaseForecastPage;
