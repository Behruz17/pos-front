import { useEffect, useState } from 'react';
import { X, Package, Hash, Calendar, User, Coins, Download, Printer, Share2, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Loading } from '@/shared/ui/Loading';
import { printHtml, shareRowsAsImage } from '@/shared/utils/documentActions';
import { customerDebtLine } from '@/shared/utils/customerDebt';


import { useGetSaleByIdQuery } from '@/features/sales/api/sales.api';

interface SalesDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  saleId: number;
}

export const SalesDetailModal = ({
  isOpen,
  onClose,
  saleId
}: SalesDetailModalProps) => {
  const {
    data: saleData,
    isLoading,
    error,
    refetch
  } = useGetSaleByIdQuery(saleId, {
    skip: !isOpen || !saleId,
    refetchOnMountOrArgChange: true,
  });
  const [sharing, setSharing] = useState(false);

  // Only registered customers have a balance; retail sales have none
  const debt =
    saleData?.customer_id && saleData.customer_balance != null
      ? customerDebtLine(Number(saleData.customer_balance))
      : null;

  useEffect(() => {
    if (isOpen && saleId) {
      refetch();
    }
  }, [isOpen, saleId, refetch]);

  // Close modal when pressing Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  // Build the workbook shared by Excel export and share
  const buildSaleWorkbook = () => {
    if (!saleData) return null;

    const headers = ['Товар', 'Артикул', 'Количество', 'Цена за единицу', 'Общая сумма'];

    const headerData = [
      [`Детали продажи #${saleId}`, '', '', '', ''],
      [`Клиент: ${saleData.customer_name || '—'}`, '', '', '', ''],
      [`Дата: ${new Date(saleData.created_at).toLocaleDateString('ru-RU')}`, '', '', '', ''],
      [`Статус оплаты: ${saleData.payment_status === 'DEBT' ? 'В долг' : 'Оплачено'}`, '', '', '', ''],
      ['', '', '', '', ''],
      headers
    ];

    const itemsData = saleData.items.map(item => [
      item.product_name,
      item.product_code || '',
      item.quantity,
      item.unit_price,
      item.total_price
    ]);

    const summaryData: (string | number)[][] = [
      ['', '', '', 'Итого:', saleData.total_amount]
    ];
    if (debt) summaryData.push(['', '', '', `${debt.label}:`, debt.value]);

    const worksheetData = [...headerData, ...itemsData, ...summaryData];

    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    ws['!cols'] = [
      { wch: 25 }, // Товар
      { wch: 15 }, // Артикул
      { wch: 12 }, // Количество
      { wch: 15 }, // Цена за единицу
      { wch: 15 }  // Общая сумма
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Детали продажи');

    const fileName = `sale_${saleId}_${new Date().toISOString().split('T')[0]}.xlsx`;
    return { workbook: wb, fileName };
  };

  // Export to Excel function
  const exportToExcel = () => {
    const result = buildSaleWorkbook();
    if (!result) return;
    XLSX.writeFile(result.workbook, result.fileName);
  };

  const printSale = () => {
    if (!saleData) return;

    const itemsRows = saleData.items
      .map(
        (item) => `
        <tr>
          <td>${item.product_name}</td>
          <td>${item.product_code || ''}</td>
          <td>${item.quantity}</td>
          <td>${item.unit_price.toLocaleString()}</td>
          <td>${item.total_price.toLocaleString()}</td>
        </tr>`
      )
      .join('');

    const bodyHtml = `
      <h1>Детали продажи #${saleId}</h1>
      <p class="subtitle">
        Клиент: ${saleData.customer_name || '—'} &nbsp;|&nbsp;
        Дата: ${new Date(saleData.created_at).toLocaleDateString('ru-RU')} &nbsp;|&nbsp;
        Статус оплаты: ${saleData.payment_status === 'DEBT' ? 'В долг' : 'Оплачено'}
      </p>
      <table>
        <thead>
          <tr>
            <th>Товар</th>
            <th>Артикул</th>
            <th>Кол-во</th>
            <th>Цена</th>
            <th>Сумма</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
          <tr class="total-row">
            <td></td><td></td><td></td>
            <td>Итого:</td>
            <td>${saleData.total_amount.toLocaleString()}</td>
          </tr>
          ${debt ? `<tr class="total-row"><td></td><td></td><td></td><td>${debt.label}:</td><td>${debt.value.toLocaleString()}</td></tr>` : ''}
        </tbody>
      </table>
    `;

    printHtml(`Детали продажи #${saleId}`, bodyHtml);
  };

  // Caption under the shared photo in the chat: the customer's remaining debt
  const shareCaption = () => {
    if (!saleData?.customer_id || saleData.customer_balance == null) return undefined;
    const balance = Number(saleData.customer_balance);
    if (balance > 0) return `Переплата: ${balance.toLocaleString('ru-RU')} с`;
    return `Остаток долга: ${Math.abs(balance).toLocaleString('ru-RU')} с`;
  };

  const shareSale = async () => {
    if (!saleData) return;

    const rows: Record<string, string | number>[] = saleData.items.map((item) => ({
      'Товар': item.product_name,
      'Артикул': item.product_code || '',
      'Кол-во': item.quantity,
      'Цена': item.unit_price,
      'Сумма': item.total_price,
    }));

    rows.push({
      'Товар': 'ИТОГО',
      'Артикул': '',
      'Кол-во': '',
      'Цена': '',
      'Сумма': saleData.total_amount,
    });

    if (debt) {
      rows.push({
        'Товар': debt.label,
        'Артикул': '',
        'Кол-во': '',
        'Цена': '',
        'Сумма': debt.value,
      });
    }

    setSharing(true);
    try {
      await shareRowsAsImage(
        `Детали продажи #${saleId}`,
        rows,
        `sale_${saleId}_${new Date().toISOString().split('T')[0]}`,
        {
          subtitle: `Клиент: ${saleData.customer_name || '—'} | Дата: ${new Date(saleData.created_at).toLocaleDateString('ru-RU')}`,
          caption: shareCaption(),
        }
      );
    } finally {
      setSharing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header. Below lg the buttons take their own row under the title */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6 border-b">
          <div className="order-1 flex flex-1 min-w-0 items-center gap-3">
            <Package size={24} className="shrink-0 text-blue-600" />
            <h2 className="text-lg sm:text-xl font-semibold text-slate-800">
              Детали продажи #{saleId}
            </h2>
          </div>
          <div className="order-3 lg:order-2 w-full lg:w-auto grid grid-cols-3 lg:flex items-center gap-2">
            <button
              onClick={exportToExcel}
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 text-xs sm:text-base bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
            >
              <Download size={18} />
              <span className="sm:hidden">Excel</span><span className="hidden sm:inline whitespace-nowrap">Экспорт в Excel</span>
            </button>
            <button
              onClick={printSale}
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 text-xs sm:text-base border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg transition-colors"
            >
              <Printer size={18} />
              <span>Печать</span>
            </button>
            <button
              onClick={shareSale}
              disabled={sharing}
              className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 text-xs sm:text-base border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sharing ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />}
              <span>{sharing ? 'Отправка...' : 'Отправить'}</span>
            </button>
          </div>
          <button
            onClick={onClose}
            className="order-2 lg:order-3 shrink-0 p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700"
          >
            <X size={20} />
          </button>
        </div>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loading text="загрузке данных продажи" />
          </div>
        ) : error ? (
          <div className="flex-1 flex items-center justify-center p-6 text-red-500">
            <div className="text-center">
              <p className="font-medium">Ошибка загрузки данных:</p>
              <p className="mt-1">{(error as { data?: { message?: string } })?.data?.message || 'Произошла ошибка при загрузке данных'}</p>
            </div>
          </div>
        ) : saleData ? (
          <div className="flex-1 overflow-y-auto">
            {/* Sale Info */}
            <div className="p-4 sm:p-6 bg-slate-50 border-b">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="flex items-center gap-2 text-slate-600">
                  <Hash size={16} />
                  <span className="text-sm">ID продажи</span>
                </div>
                <div className="font-medium text-slate-800">#{saleData.id}</div>

                <div className="flex items-center gap-2 text-slate-600">
                  <User size={16} />
                  <span className="text-sm">Клиент</span>
                </div>
                <div className="font-medium text-slate-800">{saleData.customer_name || '—'}</div>

                <div className="flex items-center gap-2 text-slate-600">
                  <Calendar size={16} />
                  <span className="text-sm">Дата создания</span>
                </div>
                <div className="font-medium text-slate-800">
                  {new Date(saleData.created_at).toLocaleDateString('ru-RU')}
                </div>

                <div className="flex items-center gap-2 text-slate-600">
                  <Coins size={16} />
                  <span className="text-sm">Статус оплаты</span>
                </div>
                <div>
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    saleData.payment_status === 'DEBT' 
                      ? 'bg-red-100 text-red-800' 
                      : 'bg-green-100 text-green-800'
                  }`}>
                    {saleData.payment_status === 'DEBT' ? 'В долг' : 'Оплачено'}
                  </span>
                </div>
              </div>
            </div>

            {/* Items List */}
            <div className="p-4 sm:p-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Товары в продаже</h3>
              
              <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium text-slate-600">Товар</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-600">Артикул</th>
                      <th className="px-4 py-3 text-right font-medium text-slate-600">Кол-во</th>
                      <th className="px-4 py-3 text-right font-medium text-slate-600">Цена</th>
                      <th className="px-4 py-3 text-right font-medium text-slate-600">Сумма</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {saleData.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 text-slate-800 font-medium">{item.product_name}</td>
                        <td className="px-4 py-3 text-slate-600">{item.product_code}</td>
                        <td className="px-4 py-3 text-right text-slate-800">{item.quantity}</td>
                        <td className="px-4 py-3 text-right text-slate-800">{item.unit_price.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800">
                          {item.total_price.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile view */}
              <div className="md:hidden space-y-4">
                {saleData.items.map((item) => (
                  <div key={item.id} className="border border-slate-200 rounded-xl p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium text-slate-800">{item.product_name}</div>
                        <div className="text-sm text-slate-500">Артикул: {item.product_code}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-slate-800">
                          {(item.quantity * item.unit_price).toLocaleString()}
                        </div>
                        <div className="text-xs text-slate-500">{item.quantity} × {item.unit_price}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Total */}
            <div className="p-4 sm:p-6 bg-slate-50 border-t">
              <div className="flex justify-end">
                <div className="w-full max-w-xs">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-slate-600">Общая сумма:</span>
                    <span className="text-xl font-bold text-slate-800">
                      {saleData.total_amount.toLocaleString()} с
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};