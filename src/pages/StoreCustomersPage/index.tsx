import { useParams, useNavigate } from 'react-router'
import { useGetStoreCustomersQuery } from '@/features/stores/api/stores.api'
import ButtonBack from '@/shared/ui/ButtonBack'
import { paths } from '@/app/routers/constants'
import { Package, Phone, MapPin, Users, Coins, Plus, ShoppingCart, BarChart3, Pencil, User, Wallet, AlertTriangle, X, Building2, History, Search, Ban, CalendarClock } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import { useGetExpensesQuery, useCreateExpenseMutation } from '@/features/expenses/api/expenses.api'
import {
  useGetSalesQuery,
  useGetRetailDebtorsQuery,
  useCreateRetailDebtorPaymentMutation,
  useGetRetailDebtorDetailQuery,
  useToggleRetailDebtorBlacklistMutation,
  useUpdateRetailDebtorDeadlineMutation,
  useAddToBlacklistDirectMutation,
} from '@/features/sales/api/sales.api'
import { useGetStoreFinancialSummaryQuery } from '@/features/stores/api/stores.api'
import { toast } from 'sonner'
import { skipToken } from '@reduxjs/toolkit/query'
import { useCreateSaleMutation, useCreateSaleDraftMutation, useGetSaleDraftsQuery } from '@/features/sales/api/sales.api'
import { useGetProductsQuery } from '@/features/products/api/products.api'
import { QtyInput } from '@/shared/ui/QtyInput'

import { SalesDetailModal } from '@/widgets/modals/SalesDetailModal'
import { ProductCodeSearch } from '@/shared/ui/ProductCodeSearch'
import { Trash2, PackagePlus, Download, Save, FileText, Printer, Share2, Loader2 } from 'lucide-react'
import * as XLSX from 'xlsx'
import { printRows, shareRowsAsImage } from '@/shared/utils/documentActions'
import CustomerFormModal from '@/widgets/modals/CustomerFormModal'
import ResellerFormModal from '@/widgets/modals/ResellerFormModal'
import { useAuth } from '@/features/auth/hooks/auth.hooks'
import CreateRetailReturnModal from '@/widgets/modals/CreateRetailReturnModal'
import { useGetResellersQuery, useDeleteResellerMutation } from '@/features/resellers/api/resellers.api'
import ResellerOperationModal from '@/widgets/modals/ResellerOperationModal'
import ResellerPaymentModal from '@/widgets/modals/ResellerPaymentModal'
import ResellerOperationsHistoryModal from '@/widgets/modals/ResellerOperationsHistoryModal'
import { ResellerStatisticsModal } from '@/widgets/modals/ResellerStatisticsModal'
import { CustomerStatisticsModal } from '@/widgets/modals/CustomerStatisticsModal'
import { StoreIncomeChart } from './StoreIncomeChart'
import { RetailDebtHistory } from './RetailDebtHistory'

export const StoreCustomersPage = () => {
  const { storeId } = useParams<{ storeId: string }>()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'customers' | 'expenses' | 'sales' | 'statistics' | 'retailDebts' | 'resellers'>(
    'customers'
  )
  const [showExpenseForm, setShowExpenseForm] = useState(false)
  const [showSalesForm, setShowSalesForm] = useState(false)
  const [showRetailReturnModal, setShowRetailReturnModal] = useState(false)
  const [sharingSales, setSharingSales] = useState(false)
  const [editingCustomerId, setEditingCustomerId] = useState<number | null>(null)
  const [showCreateCustomerModal, setShowCreateCustomerModal] = useState(false)
  const [editingResellerId, setEditingResellerId] = useState<number | null>(null)
  const [showCreateResellerModal, setShowCreateResellerModal] = useState(false)
  const [operationResellerId, setOperationResellerId] = useState<number | null>(null)
  const [paymentResellerId, setPaymentResellerId] = useState<number | null>(null)
  const [historyResellerId, setHistoryResellerId] = useState<number | null>(null)
  const [showStatisticsModal, setShowStatisticsModal] = useState(false)
  const [statsCustomer, setStatsCustomer] = useState<{ id: number; name: string } | null>(null)
  const [retailDebtorSearch, setRetailDebtorSearch] = useState('')
  const [retailDebtSubTab, setRetailDebtSubTab] = useState<'all' | 'overdue' | 'blacklist' | 'history'>('all')
  // Sales tab: all / retail only / registered customers only
  const [salesChannel, setSalesChannel] = useState<'all' | 'RETAIL' | 'CUSTOMER'>('all')

  const [amount, setAmount] = useState('')
  const [comment, setComment] = useState('')
  const [selectedDay, setSelectedDay] = useState<number | undefined>(new Date().getDate())
  const [selectedMonth, setSelectedMonth] = useState<number | undefined>(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState<number | undefined>(new Date().getFullYear())
  const { me, isAdmin } = useAuth()

  const { data, isLoading, isError } = useGetStoreCustomersQuery(Number(storeId))
  const {
    data: expenses = [],
    isLoading: isExpensesLoading,
    refetch: refetchExpenses,
  } = useGetExpensesQuery({
    store_id: Number(storeId),
    month: selectedMonth,
    year: selectedYear,
  })
  const salesQueryParams = {
    store_id: Number(storeId),
    day: selectedDay,
    month: selectedMonth,
    year: selectedYear,
    include_customers: true,
  }

  const { data: allStoreSales = [], isLoading: isSalesLoading, refetch: refetchSales } = useGetSalesQuery(salesQueryParams)
  const { data: retailDebtors = [], isLoading: isRetailDebtorsLoading } = useGetRetailDebtorsQuery({
    store_id: Number(storeId),
  })
  const { data: resellers = [], isLoading: isResellersLoading, refetch: refetchResellers } = useGetResellersQuery({
    store_id: Number(storeId),
  })
  const [deleteReseller] = useDeleteResellerMutation()
  const [createRetailDebtorPayment, { isLoading: isCreatingRetailPayment }] = useCreateRetailDebtorPaymentMutation()
  const [toggleBlacklist, { isLoading: isTogglingBlacklist }] = useToggleRetailDebtorBlacklistMutation()
  const [updateDeadline, { isLoading: isUpdatingDeadline }] = useUpdateRetailDebtorDeadlineMutation()
  const [addToBlacklistDirect, { isLoading: isAddingToBlacklist }] = useAddToBlacklistDirectMutation()

  // State for add-to-blacklist-direct modal
  const [showAddBlacklistModal, setShowAddBlacklistModal] = useState(false)
  const [newBlacklistName, setNewBlacklistName] = useState('')
  const [newBlacklistPhone, setNewBlacklistPhone] = useState('')
  const [newBlacklistReason, setNewBlacklistReason] = useState('')

  // State for blacklist modal
  const [showBlacklistModal, setShowBlacklistModal] = useState(false)
  const [blacklistDebtorId, setBlacklistDebtorId] = useState<number | null>(null)
  const [blacklistAction, setBlacklistAction] = useState<'add' | 'remove'>('add')
  const [blacklistReason, setBlacklistReason] = useState('')

  // State for extend deadline modal
  const [showDeadlineModal, setShowDeadlineModal] = useState(false)
  const [deadlineDebtorId, setDeadlineDebtorId] = useState<number | null>(null)
  const [newDeadline, setNewDeadline] = useState('')

  // State for payment modal
  const [selectedDebtorId, setSelectedDebtorId] = useState<number | null>(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDescription, setPaymentDescription] = useState('')
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  // Payment above the remaining debt needs a second click (the warning is shown first)
  const [overpaymentConfirmed, setOverpaymentConfirmed] = useState(false)

  // State for debtor details
  const [selectedDebtorDetailsId, setSelectedDebtorDetailsId] = useState<number | null>(null)
  const { data: debtorDetail, isLoading: isDebtorDetailLoading } = useGetRetailDebtorDetailQuery(
    selectedDebtorDetailsId || skipToken
  )

  // State for sale details
  const [selectedSaleId, setSelectedSaleId] = useState<number | null>(null)

  const [createExpense, { isLoading: isCreating }] = useCreateExpenseMutation()

  // Fetch financial summary data
  const { data: financialSummary, isLoading: isFinancialSummaryLoading } = useGetStoreFinancialSummaryQuery({
    storeId: Number(storeId),
    month: selectedMonth,
    year: selectedYear,
  })

  if (isLoading || isExpensesLoading || isSalesLoading || isFinancialSummaryLoading || isRetailDebtorsLoading || isResellersLoading) {
    return <div className="flex justify-center py-20 text-slate-500">Загрузка данных…</div>
  }

  if (isError || !data) {
    return <div className="flex justify-center py-20 text-red-500">Ошибка загрузки данных клиентов</div>
  }

  const { store, customers } = data
  const retailDebtorSearchValue = retailDebtorSearch.trim().toLowerCase()
  // Blacklisted clients who paid everything off are shown only in the blacklist sub-tab
  const debtorsWithBalance = retailDebtors.filter((d) => Number(d.remaining_balance) > 0)
  // Payment modal: the debtor's remaining debt and whether the entered amount is above it
  const payDebtor = selectedDebtorId ? retailDebtors.find((d) => d.id === selectedDebtorId) : undefined
  const payDebtorRemaining = payDebtor ? Number(payDebtor.remaining_balance || 0) : null
  const payAmountNum = parseFloat(paymentAmount)
  const isOverpayment =
    payDebtorRemaining !== null && !isNaN(payAmountNum) && payAmountNum > 0 && payAmountNum > payDebtorRemaining + 0.001
  const overdueDebtors = debtorsWithBalance.filter((d) => !!d.is_overdue)
  const blacklistedDebtors = retailDebtors.filter((d) => !!d.is_blacklisted)
  const baseDebtors = retailDebtSubTab === 'overdue' ? overdueDebtors : retailDebtSubTab === 'blacklist' ? blacklistedDebtors : debtorsWithBalance
  const filteredRetailDebtors = retailDebtorSearchValue
    ? baseDebtors.filter((debtor) => debtor.customer_name.toLowerCase().includes(retailDebtorSearchValue))
    : baseDebtors

  const storeSales = salesChannel === 'all' ? allStoreSales : allStoreSales.filter((t) => t.channel === salesChannel)
  // Sales minus returns for one channel (used for the switch labels)
  const channelSalesSum = (channel: 'RETAIL' | 'CUSTOMER') =>
    allStoreSales
      .filter((t) => t.channel === channel && (t.type === 'SALE' || t.type === 'RETURN'))
      .reduce((total, t) => total + (t.type === 'RETURN' ? -1 : 1) * Number(t.amount || 0), 0)
  const retailSalesSum = channelSalesSum('RETAIL')
  const customerSalesSum = channelSalesSum('CUSTOMER')

  // Compute sales/returns totals and counts. Treat RETURN as a payment.
  const salesCount = storeSales.filter((t) => t.type === 'SALE').length
  const paymentsAndReturnsCount = storeSales.filter((t) => t.type === 'PAYMENT' || t.type === 'RETURN').length

  const totalSalesSum =
    storeSales.filter((t) => t.type === 'SALE').reduce((total, t) => total + Number(t.amount || 0), 0) -
    storeSales.filter((t) => t.type === 'RETURN').reduce((total, t) => total + Number(t.amount || 0), 0)

  // Money received: sales paid at once + debt payments − retail cash returns (money given back).
  // Returns of debtors and customers only reduce their debt, so they don't change it.
  const isCashReturn = (t: (typeof storeSales)[number]) =>
    t.type === 'RETURN' && t.channel === 'RETAIL' && !t.retail_debtor_id
  const paidSum = storeSales
    .filter((t) => (t.type === 'SALE' && t.payment_status === 'PAID') || t.type === 'PAYMENT' || isCashReturn(t))
    .reduce((total, t) => total + (t.type === 'RETURN' ? -1 : 1) * Number(t.amount || 0), 0)

  const debtSum = storeSales
    .filter((t) => t.type === 'SALE' && t.payment_status === 'DEBT')
    .reduce((total, t) => total + Number(t.amount || 0), 0)

  const paidCount = storeSales.filter((t) => t.type === 'SALE' && t.payment_status === 'PAID').length
  const debtCount = storeSales.filter((t) => t.type === 'SALE' && t.payment_status === 'DEBT').length

  // Filter sales by store_id (already done server-side, but keeping for safety)
  // const storeSales = allSales.filter(sale => sale.store_id === Number(storeId))

  const salesTitle =
    salesChannel === 'RETAIL'
      ? 'Продажи в розницу'
      : salesChannel === 'CUSTOMER'
        ? 'Продажи клиентам'
        : 'Продажи магазина'

  // Build the export rows shared by Excel export, print and share
  const buildStoreSalesExportData = () => {
    // Same rows and order as the table on screen. These are operations (sale / payment / return),
    // and their sum is in `amount` — `total_amount` does not exist here (it gave NaN before).
    const exportData = [...storeSales]
      .filter((t) => t.type === 'SALE' || t.type === 'PAYMENT' || t.type === 'RETURN')
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((t, index) => ({
        '#': (index + 1).toString(),
        Дата: new Date(t.created_at).toLocaleDateString('ru-RU'),
        Кому: t.channel === 'CUSTOMER' ? 'Клиенту' : 'Розница',
        Клиент: t.customer_name || '—',
        Тип: t.type === 'SALE' ? 'Продажа' : t.type === 'RETURN' ? 'Возврат' : 'Оплата',
        Сумма: Number(t.amount || 0).toFixed(2),
        'Статус оплаты':
          t.payment_status === 'REFUND'
            ? 'Возврат'
            : t.type === 'SALE' && t.payment_status === 'DEBT'
              ? 'В долг'
              : 'Оплачено',
        Создал: t.created_by_name || '—',
      }))

    // Total = sales minus returns (same as "Сумма продаж" on screen); payments are not sales
    exportData.push({
      '#': 'ИТОГО',
      Дата: '',
      Кому: '',
      Клиент: '',
      Тип: 'Продажи − возвраты',
      Сумма: totalSalesSum.toFixed(2),
      'Статус оплаты': '',
      Создал: '',
    })

    return exportData
  }

  const buildStoreSalesWorkbook = () => {
    const worksheet = XLSX.utils.json_to_sheet(buildStoreSalesExportData())
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Продажи')
    const fileName = `sales_${store.name.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`
    return { workbook, fileName }
  }

  // Handle sales export to Excel
  const handleExportSales = () => {
    if (storeSales.length === 0) {
      toast.error('Нет данных для экспорта')
      return
    }

    try {
      const { workbook, fileName } = buildStoreSalesWorkbook()
      XLSX.writeFile(workbook, fileName)

      toast.success('Файл успешно экспортирован')
    } catch (error) {
      console.error('Error exporting sales:', error)
      toast.error('Произошла ошибка при экспорте в Excel')
    }
  }

  const handlePrintSales = () => {
    if (storeSales.length === 0) {
      toast.error('Нет данных для печати')
      return
    }
    printRows(`${salesTitle} — ${store.name}`, buildStoreSalesExportData())
  }

  const handleShareSales = async () => {
    if (storeSales.length === 0) {
      toast.error('Нет данных для отправки')
      return
    }
    setSharingSales(true)
    try {
      await shareRowsAsImage(
        `${salesTitle} — ${store.name}`,
        buildStoreSalesExportData(),
        `sales_${store.name.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}`
      )
    } finally {
      setSharingSales(false)
    }
  }

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!amount) {
      toast.error('Пожалуйста, введите сумму')
      return
    }

    try {
      await createExpense({
        amount: parseFloat(amount),
        store_id: Number(storeId),
        comment: comment || undefined,
      }).unwrap()

      toast.success('Расход успешно создан')
      setAmount('')
      setComment('')
      setShowExpenseForm(false)
      refetchExpenses() // Refresh expenses list
    } catch (error) {
      toast.error('Ошибка при создании расхода')
      console.error(error)
    }
  }

  const handleRecordPayment = async (debtorId: number) => {
    if (!paymentAmount.trim()) {
      toast.error('Пожалуйста, введите сумму оплаты')
      return
    }

    const amount = parseFloat(paymentAmount)
    if (isNaN(amount) || amount <= 0) {
      toast.error('Пожалуйста, введите корректную сумму оплаты')
      return
    }

    const debtor = retailDebtors.find((d) => d.id === debtorId)
    const remaining = debtor ? Number(debtor.remaining_balance || 0) : null
    if (remaining !== null && amount > remaining + 0.001 && !overpaymentConfirmed) {
      setOverpaymentConfirmed(true)
      toast.error(`Долг клиента ${remaining.toFixed(2)}, а не ${amount.toFixed(2)}. Проверьте сумму`)
      return
    }

    try {
      await createRetailDebtorPayment({
        id: debtorId,
        amount: amount,
        description: paymentDescription || undefined,
      }).unwrap()

      toast.success('Оплата успешно записана')
      setShowPaymentModal(false)
      setOverpaymentConfirmed(false)
      setPaymentAmount('')
      setPaymentDescription('')
      setSelectedDebtorId(null)
    } catch (error) {
      toast.error('Ошибка при записи оплаты')
      console.error(error)
    }
  }

  const handleToggleBlacklist = async () => {
    if (!blacklistDebtorId) return
    try {
      await toggleBlacklist({
        id: blacklistDebtorId,
        is_blacklisted: blacklistAction === 'add',
        blacklist_reason: blacklistAction === 'add' ? blacklistReason || undefined : undefined,
      }).unwrap()
      toast.success(blacklistAction === 'add' ? 'Должник добавлен в чёрный список' : 'Должник удалён из чёрного списка')
      setShowBlacklistModal(false)
      setBlacklistReason('')
      setBlacklistDebtorId(null)
    } catch {
      toast.error('Ошибка при изменении статуса чёрного списка')
    }
  }

  const handleAddToBlacklistDirect = async () => {
    if (!newBlacklistName.trim()) {
      toast.error('Введите имя клиента')
      return
    }
    try {
      await addToBlacklistDirect({
        customer_name: newBlacklistName.trim(),
        phone: newBlacklistPhone.trim() || undefined,
        blacklist_reason: newBlacklistReason.trim() || undefined,
        store_id: Number(storeId),
      }).unwrap()
      toast.success('Клиент добавлен в чёрный список')
      setShowAddBlacklistModal(false)
      setNewBlacklistName('')
      setNewBlacklistPhone('')
      setNewBlacklistReason('')
    } catch {
      toast.error('Ошибка при добавлении в чёрный список')
    }
  }

  const handleExtendDeadline = async () => {
    if (!deadlineDebtorId || !newDeadline) return
    try {
      await updateDeadline({ id: deadlineDebtorId, debt_deadline: newDeadline }).unwrap()
      toast.success('Дедлайн успешно продлён')
      setShowDeadlineModal(false)
      setNewDeadline('')
      setDeadlineDebtorId(null)
    } catch {
      toast.error('Ошибка при продлении дедлайна')
    }
  }

  const handleDeleteReseller = async (resellerId: number, resellerName: string) => {
    if (!window.confirm(`Вы уверены, что хотите удалить реселлера "${resellerName}"?`)) {
      return
    }

    try {
      await deleteReseller(resellerId).unwrap()
      toast.success('Реселлер успешно удален')
      refetchResellers()
    } catch (error) {
      toast.error('Ошибка при удалении реселлера')
      console.error(error)
    }
  }

  return (
    <div className="space-y-6">
      <ButtonBack onBack={() => navigate(-1)} />

      <div>
        <h1 className="text-xl font-semibold text-slate-800">{store.name}</h1>
        <p className="text-sm text-slate-500">Управление магазином</p>
      </div>

      {/* Tabs: scroll sideways on phones instead of squeezing */}
      <div className="flex overflow-x-auto border-b border-slate-200">
        <button
          onClick={() => setActiveTab('customers')}
          className={`flex shrink-0 items-center gap-2 px-3 sm:px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${activeTab === 'customers' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <Users size={18} />
          Клиенты
        </button>
        <button
          onClick={() => setActiveTab('expenses')}
          className={`flex shrink-0 items-center gap-2 px-3 sm:px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${activeTab === 'expenses' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <Coins size={18} />
          Расходы
        </button>
        <button
          onClick={() => setActiveTab('sales')}
          className={`flex shrink-0 items-center gap-2 px-3 sm:px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${activeTab === 'sales' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <ShoppingCart size={18} />
          Продажи
        </button>
        <button
          onClick={() => setActiveTab('statistics')}
          className={`flex shrink-0 items-center gap-2 px-3 sm:px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${activeTab === 'statistics' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <BarChart3 size={18} />
          Статистика
        </button>
        <button
          onClick={() => setActiveTab('retailDebts')}
          className={`flex shrink-0 items-center gap-2 px-3 sm:px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${activeTab === 'retailDebts' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <User size={18} />
          Долги в розницу
        </button>
        <button
          onClick={() => setActiveTab('resellers')}
          className={`flex shrink-0 items-center gap-2 px-3 sm:px-4 py-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors ${activeTab === 'resellers' ? 'border-blue-500 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <Building2 size={18} />
          Ресселеры
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-6 shadow-sm">
        {activeTab === 'customers' ? (
          <>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Клиенты магазина</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowCreateCustomerModal(true)}
                  disabled={!isAdmin && me?.store_id !== Number(storeId)}
                  className={`flex flex-1 sm:flex-none justify-center items-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg ${isAdmin || me?.store_id === Number(storeId)
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  title={
                    !isAdmin && me?.store_id !== Number(storeId)
                      ? 'Вы можете добавлять клиентов только в свой магазин'
                      : ''
                  }
                >
                  <Plus size={16} />
                  Добавить клиента
                </button>
              </div>
            </div>

            {customers.length === 0 ? (
              <div className="text-center py-10 text-slate-500">В этом магазине пока нет клиентов</div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {customers.map((customer) => (
                  <div
                    key={customer.id}
                    className="border border-slate-200 rounded-xl p-4 hover:bg-slate-50 transition-colors cursor-pointer relative"
                    onClick={() => storeId && navigate(paths.customerSales(customer.id.toString(), storeId))}
                  >
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-slate-100 rounded-lg shrink-0">
                            <Package size={18} className="text-slate-600" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-medium text-slate-800 break-words">{customer.full_name}</h3>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-slate-600">
                              <div className="flex items-center gap-1">
                                <Phone size={14} />
                                <span>{customer.phone}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <MapPin size={14} />
                                <span>{customer.city}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Phone: balance on the left, buttons on the right, under the name */}
                      <div className="flex items-center sm:items-start gap-2 border-t border-slate-100 pt-3 sm:border-0 sm:pt-0">
                        <div className="mr-auto sm:mr-0 sm:text-right">
                          <div
                            className={`text-base sm:text-sm font-medium ${Number(customer.balance) < 0 ? 'text-red-600' : 'text-green-600'}`}
                          >
                            {Number(customer.balance).toLocaleString()}
                          </div>
                          <div className="text-xs text-slate-500">Баланс</div>
                        </div>

                        {/* Statistics Icon - Always Visible */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setStatsCustomer({ id: customer.id, name: customer.full_name })
                          }}
                          className="
                          p-2.5 sm:p-1.5 rounded-lg
                          bg-white border border-slate-200
                          text-slate-400 hover:text-purple-600 hover:border-purple-500
                          transition-all duration-200
                          focus:outline-none focus:ring-2 focus:ring-purple-500
                          sm:self-start sm:mt-1
                        "
                          title="Статистика клиента"
                        >
                          <BarChart3 size={14} />
                        </button>

                        {/* Edit Icon - Always Visible */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setEditingCustomerId(customer.id)
                          }}
                          className="
                          p-2.5 sm:p-1.5 rounded-lg
                          bg-white border border-slate-200
                          text-slate-400 hover:text-blue-600 hover:border-blue-500
                          transition-all duration-200
                          focus:outline-none focus:ring-2 focus:ring-blue-500
                          sm:self-start sm:mt-1
                        "
                          title="Редактировать клиента"
                        >
                          <Pencil size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : activeTab === 'expenses' ? (
          /* Expenses Tab Content */
          <div>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Расходы магазина</h3>
              <button
                onClick={() => setShowExpenseForm(!showExpenseForm)}
                disabled={!isAdmin && me?.store_id !== Number(storeId)}
                className={`flex justify-center items-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg ${isAdmin || me?.store_id === Number(storeId)
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                title={
                  !isAdmin && me?.store_id !== Number(storeId)
                    ? 'Вы можете добавлять расходы только в свой магазин'
                    : ''
                }
              >
                <Plus size={16} />
                Добавить расход
              </button>
            </div>

            {/* Filters */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
              <div className="flex flex-wrap gap-4 items-center">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Месяц</label>
                  <select
                    value={selectedMonth ?? ''}
                    onChange={(e) => setSelectedMonth(e.target.value ? parseInt(e.target.value) : undefined)}
                    className="border border-slate-300 rounded-lg px-3 py-2"
                  >
                    <option value="">Все месяцы</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => (
                      <option key={month} value={month}>
                        {new Date(2023, month - 1, 1).toLocaleString('ru-RU', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Год</label>
                  <select
                    value={selectedYear ?? ''}
                    onChange={(e) => setSelectedYear(e.target.value ? parseInt(e.target.value) : undefined)}
                    className="border border-slate-300 rounded-lg px-3 py-2"
                  >
                    <option value="">Все годы</option>
                    {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 5 + i).map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => {
                    setSelectedMonth(undefined)
                    setSelectedYear(undefined)
                  }}
                  className="mt-6 text-sm text-slate-600 hover:text-slate-800"
                >
                  Сбросить фильтры
                </button>
              </div>
            </div>

            {/* Total Expenses Summary */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
              <div className="flex justify-between items-center">
                <div className="text-blue-800">
                  <span className="font-semibold">Итого расходов: </span>
                  <span className="text-xl font-bold">
                    {expenses
                      .reduce((total, expense) => {
                        return total + Number(expense.amount || 0)
                      }, 0)
                      .toFixed(2)}
                  </span>
                </div>
                <div className="text-sm text-blue-600">{expenses.length} операций</div>
              </div>
            </div>

            {/* Expense Creation Form */}
            {showExpenseForm && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 mb-6">
                <h4 className="text-md font-semibold text-slate-800 mb-4">Создать новый расход</h4>
                <form onSubmit={handleCreateExpense} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Сумма *</label>
                      <input
                        type="number"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                        placeholder="0.00"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Комментарий</label>
                      <input
                        type="text"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                        placeholder="Введите комментарий"
                      />
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={isCreating}
                      className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg disabled:bg-slate-400"
                    >
                      <Plus size={16} />
                      Создать расход
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowExpenseForm(false)
                        setAmount('')
                        setComment('')
                      }}
                      className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              </div>
            )}

            {expenses.length === 0 ? (
              <div className="text-center py-10 text-slate-500">
                У этого магазина нет расходов по выбранным фильтрам
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Дата
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Сумма
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Комментарий
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {[...expenses]
                      .sort((a, b) => new Date(b.expense_date).getTime() - new Date(a.expense_date).getTime())
                      .slice(0, 10)
                      .map((expense) => (
                        <tr key={expense.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                            {new Date(expense.expense_date).toLocaleDateString('ru-RU', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                            {Number(expense.amount).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-500">{expense.comment || '—'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === 'statistics' ? (
          /* Statistics Tab Content */
          <div>
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Статистика магазина</h3>

            {/* Filters */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6">
              <div className="flex flex-wrap gap-4 items-center">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Месяц</label>
                  <select
                    value={selectedMonth ?? ''}
                    onChange={(e) => setSelectedMonth(e.target.value ? parseInt(e.target.value) : undefined)}
                    className="border border-slate-300 rounded-lg px-3 py-2"
                  >
                    <option value="">Все месяцы</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => (
                      <option key={month} value={month}>
                        {new Date(2023, month - 1, 1).toLocaleString('ru-RU', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Год</label>
                  <select
                    value={selectedYear ?? ''}
                    onChange={(e) => setSelectedYear(e.target.value ? parseInt(e.target.value) : undefined)}
                    className="border border-slate-300 rounded-lg px-3 py-2"
                  >
                    <option value="">Все годы</option>
                    {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 5 + i).map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => {
                    setSelectedMonth(undefined)
                    setSelectedYear(undefined)
                  }}
                  className="mt-6 text-sm text-slate-600 hover:text-slate-800"
                >
                  Сбросить фильтры
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <ShoppingCart className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm text-blue-600">Поступило денег</p>
                    <p className="text-2xl font-bold text-slate-800">
                      {financialSummary ? Number(financialSummary.total_sales).toFixed(2) : '0.00'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 border border-green-200 rounded-xl p-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <Coins className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm text-green-600">Общие расходы</p>
                    <p className="text-2xl font-bold text-slate-800">
                      {financialSummary ? Number(financialSummary.total_expenses).toFixed(2) : '0.00'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-purple-50 border border-purple-200 rounded-xl p-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-purple-100 rounded-lg">
                    <Users className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-sm text-purple-600">Общая сумма долгов</p>
                    <p className="text-2xl font-bold text-slate-800">
                      {financialSummary ? Number(financialSummary.total_debts).toFixed(2) : '0.00'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <StoreIncomeChart storeId={Number(storeId)} month={selectedMonth} year={selectedYear} />
            </div>
          </div>
        ) : activeTab === 'retailDebts' ? (
          /* Retail Debts Tab Content */
          <div>
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Долги в розницу</h3>

            {/* Sub-tabs */}
            <div className="flex gap-1 sm:gap-2 mb-4 border-b border-slate-200 overflow-x-auto">
              <button
                onClick={() => setRetailDebtSubTab('all')}
                className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-3 sm:px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  retailDebtSubTab === 'all'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Все
                <span className="px-1.5 py-0.5 rounded-full text-xs bg-slate-100 text-slate-600">
                  {debtorsWithBalance.length}
                </span>
              </button>
              <button
                onClick={() => setRetailDebtSubTab('overdue')}
                className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-3 sm:px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  retailDebtSubTab === 'overdue'
                    ? 'border-red-500 text-red-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <AlertTriangle size={14} />
                Просроченные
                {overdueDebtors.length > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-xs ${
                    retailDebtSubTab === 'overdue' ? 'bg-red-100 text-red-700' : 'bg-red-100 text-red-600'
                  }`}>
                    {overdueDebtors.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setRetailDebtSubTab('blacklist')}
                className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-3 sm:px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  retailDebtSubTab === 'blacklist'
                    ? 'border-gray-800 text-gray-900'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Ban size={14} />
                Чёрный список
                {blacklistedDebtors.length > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-xs ${
                    retailDebtSubTab === 'blacklist' ? 'bg-gray-200 text-gray-800' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {blacklistedDebtors.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setRetailDebtSubTab('history')}
                className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-3 sm:px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  retailDebtSubTab === 'history'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <History size={14} />
                История
              </button>
            </div>

            {retailDebtSubTab === 'history' ? (
              <RetailDebtHistory storeId={Number(storeId)} onOpenDebtor={setSelectedDebtorDetailsId} />
            ) : (
            <>
            <div className="flex items-center gap-2 sm:gap-3 mb-4">
              <div className="relative flex-1 min-w-0 max-w-sm">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={retailDebtorSearch}
                  onChange={(e) => setRetailDebtorSearch(e.target.value)}
                  placeholder="Поиск по имени должника"
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-9 py-2.5 text-sm focus:ring-2 focus:ring-blue-500"
                />
                {retailDebtorSearch && (
                  <button
                    onClick={() => setRetailDebtorSearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Очистить поиск"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowAddBlacklistModal(true)}
                className="flex shrink-0 items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 transition-colors whitespace-nowrap"
              >
                <Ban size={14} />
                <span className="sm:hidden">В ЧС</span>
                <span className="hidden sm:inline">Добавить в ЧС</span>
              </button>
            </div>

            {/* Total Remaining Balance Summary */}
            <div className={`border rounded-xl p-4 mb-6 ${retailDebtSubTab === 'overdue' ? 'bg-red-100 border-red-300' : retailDebtSubTab === 'blacklist' ? 'bg-gray-100 border-gray-300' : 'bg-red-50 border-red-200'}`}>
              <div className="flex justify-between items-center flex-wrap gap-3">
                <div className={retailDebtSubTab === 'blacklist' ? 'text-gray-800' : 'text-red-800'}>
                  <span className="font-semibold">
                    {retailDebtSubTab === 'overdue' ? 'Остаток просроченных: ' : retailDebtSubTab === 'blacklist' ? 'Остаток по чёрному списку: ' : 'Итоговый остаток всех должников: '}
                  </span>
                  <span className="text-xl font-bold">
                    {filteredRetailDebtors
                      .reduce((total, debtor) => total + Number(debtor.remaining_balance || 0), 0)
                      .toFixed(2)}
                  </span>
                </div>
                <div className={`text-sm ${retailDebtSubTab === 'blacklist' ? 'text-gray-600' : 'text-red-600'}`}>
                  {retailDebtorSearchValue
                    ? `${filteredRetailDebtors.length} из ${baseDebtors.length}`
                    : `${baseDebtors.length}`} должник(ов)
                </div>
              </div>
            </div>

            {(retailDebtSubTab === 'all' ? debtorsWithBalance : retailDebtors).length === 0 ? (
              <div className="text-center py-10 text-slate-500">Нет розничных должников</div>
            ) : retailDebtSubTab === 'overdue' && overdueDebtors.length === 0 ? (
              <div className="text-center py-10 text-green-600 font-medium">Просроченных должников нет</div>
            ) : retailDebtSubTab === 'blacklist' && blacklistedDebtors.length === 0 ? (
              <div className="text-center py-10 text-slate-500">Чёрный список пуст</div>
            ) : filteredRetailDebtors.length === 0 ? (
              <div className="text-center py-10 text-slate-500">Должники не найдены</div>
            ) : (
              <>
              {/* Phone: one card per debtor, debt and actions visible without scrolling sideways */}
              <div className="sm:hidden space-y-2">
                {filteredRetailDebtors.map((debtor) => (
                  <div
                    key={`m-${debtor.id}`}
                    className={`border rounded-xl p-3 cursor-pointer ${debtor.is_blacklisted ? 'bg-gray-100 border-gray-300' : debtor.is_overdue ? 'bg-red-50 border-red-200' : 'border-slate-200'}`}
                    onClick={() => setSelectedDebtorDetailsId(debtor.id)}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                          {!!debtor.is_blacklisted && <Ban size={14} className="text-gray-700 shrink-0" />}
                          {!!debtor.is_overdue && <AlertTriangle size={14} className="text-red-500 shrink-0" />}
                          <span className="break-words">{debtor.customer_name}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{debtor.phone}</div>
                      </div>
                      {retailDebtSubTab !== 'blacklist' && (
                        <div className="text-right shrink-0">
                          <div className={`text-base font-semibold ${Number(debtor.remaining_balance) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {Number(debtor.remaining_balance).toFixed(2)}
                          </div>
                          <div className="text-xs text-slate-500">из {Number(debtor.total_debt).toFixed(2)}</div>
                        </div>
                      )}
                    </div>
                    {retailDebtSubTab !== 'blacklist' && debtor.debt_deadline && (
                      <div className="mt-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${debtor.is_overdue ? 'bg-red-200 text-red-900' : 'bg-yellow-100 text-yellow-800'}`}>
                          Срок: {new Date(debtor.debt_deadline).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                          {!!debtor.is_overdue && ' ⚠ Просрочен'}
                        </span>
                      </div>
                    )}
                    <div className="flex gap-2 mt-3">
                      {retailDebtSubTab !== 'blacklist' && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedDebtorId(debtor.id)
                              setOverpaymentConfirmed(false)
                              setShowPaymentModal(true)
                            }}
                            disabled={isCreatingRetailPayment}
                            className="flex flex-1 justify-center items-center gap-2 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700"
                          >
                            <Wallet size={16} />
                            Оплатить
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeadlineDebtorId(debtor.id)
                              setNewDeadline(debtor.debt_deadline ? debtor.debt_deadline.slice(0, 10) : '')
                              setShowDeadlineModal(true)
                            }}
                            disabled={isUpdatingDeadline}
                            className="flex justify-center items-center gap-2 px-3 py-2 rounded-lg border border-orange-300 text-orange-600 text-sm bg-white"
                          >
                            <CalendarClock size={16} />
                            Срок
                          </button>
                        </>
                      )}
                      {(retailDebtSubTab === 'overdue' || retailDebtSubTab === 'blacklist') && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setBlacklistDebtorId(debtor.id)
                            setBlacklistAction(debtor.is_blacklisted ? 'remove' : 'add')
                            setBlacklistReason('')
                            setShowBlacklistModal(true)
                          }}
                          disabled={isTogglingBlacklist}
                          className="flex justify-center items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm bg-white"
                        >
                          <Ban size={16} />
                          {debtor.is_blacklisted ? 'Убрать из ЧС' : 'В ЧС'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Имя клиента
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Телефон
                      </th>
                      {retailDebtSubTab !== 'blacklist' && (
                        <>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Общая задолженность
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Оплачено
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Остаток
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Дедлайн
                          </th>
                        </>
                      )}
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Дата создания
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {filteredRetailDebtors
                      .map((debtor) => (
                        <tr
                          key={debtor.id}
                          className={`cursor-pointer transition-colors ${!!debtor.is_blacklisted ? 'bg-gray-100 hover:bg-gray-200' : !!debtor.is_overdue ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-slate-50'}`}
                          onClick={() => {
                            setSelectedDebtorDetailsId(debtor.id)
                          }}
                        >
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                            <div className="flex items-center gap-2">
                              {!!debtor.is_blacklisted && (
                                <span title="Чёрный список" className="flex-shrink-0"><Ban size={14} className="text-gray-700" /></span>
                              )}
                              {!!debtor.is_overdue && (
                                <span title="Просрочен" className="flex-shrink-0"><AlertTriangle size={14} className="text-red-500" /></span>
                              )}
                              {debtor.customer_name}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">{debtor.phone}</td>
                          {retailDebtSubTab !== 'blacklist' && (
                            <>
                              <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                                {Number(debtor.total_debt).toFixed(2)}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                                {Number(debtor.total_paid).toFixed(2)}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                                <span
                                  className={`px-2 py-1 rounded-full text-xs ${Number(debtor.remaining_balance) > 0 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}
                                >
                                  {Number(debtor.remaining_balance).toFixed(2)}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm">
                                {debtor.debt_deadline ? (
                                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${!!debtor.is_overdue ? 'bg-red-200 text-red-900' : 'bg-yellow-100 text-yellow-800'}`}>
                                    {new Date(debtor.debt_deadline).toLocaleDateString('ru-RU', {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: 'numeric',
                                    })}
                                    {!!debtor.is_overdue && ' ⚠ Просрочен'}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-xs">—</span>
                                )}
                              </td>
                            </>
                          )}
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                            {new Date(debtor.created_at).toLocaleDateString('ru-RU', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                            <div className="flex items-center gap-3">
                              {retailDebtSubTab !== 'blacklist' && (
                                <>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setSelectedDebtorId(debtor.id)
                                      setOverpaymentConfirmed(false)
                                      setShowPaymentModal(true)
                                    }}
                                    className="text-blue-600 hover:text-blue-800"
                                    disabled={isCreatingRetailPayment}
                                    title="Оплатить"
                                  >
                                    <Wallet size={16} />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setDeadlineDebtorId(debtor.id)
                                      setNewDeadline(debtor.debt_deadline ? debtor.debt_deadline.slice(0, 10) : '')
                                      setShowDeadlineModal(true)
                                    }}
                                    className="text-orange-500 hover:text-orange-700"
                                    disabled={isUpdatingDeadline}
                                    title="Изменить дедлайн"
                                  >
                                    <CalendarClock size={16} />
                                  </button>
                                </>
                              )}
                              {(retailDebtSubTab === 'overdue' || retailDebtSubTab === 'blacklist') && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setBlacklistDebtorId(debtor.id)
                                    setBlacklistAction(!!debtor.is_blacklisted ? 'remove' : 'add')
                                    setBlacklistReason('')
                                    setShowBlacklistModal(true)
                                  }}
                                  className={!!debtor.is_blacklisted ? 'text-gray-500 hover:text-gray-800' : 'text-gray-400 hover:text-gray-700'}
                                  disabled={isTogglingBlacklist}
                                  title={!!debtor.is_blacklisted ? 'Убрать из чёрного списка' : 'Добавить в чёрный список'}
                                >
                                  <Ban size={16} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
            </>
            )}
          </div>
        ) : activeTab === 'resellers' ? (
          /* Resellers Tab Content */
          <div>
            <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3 mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Ресселеры</h3>
              <div className="grid grid-cols-2 sm:flex gap-2">
                <button
                  onClick={() => setShowStatisticsModal(true)}
                  className="flex justify-center items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  <BarChart3 size={16} />
                  Статистика
                </button>
                <button
                  onClick={() => setShowCreateResellerModal(true)}
                  disabled={!isAdmin && me?.store_id !== Number(storeId)}
                  className={`flex justify-center items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-2 rounded-lg text-sm sm:text-base whitespace-nowrap ${isAdmin || me?.store_id === Number(storeId)
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  title={
                    !isAdmin && me?.store_id !== Number(storeId)
                      ? 'Вы можете добавлять реселлеров только в свой магазин'
                      : ''
                  }
                >
                  <Plus size={16} />
                  <span className="sm:hidden">Добавить</span>
                  <span className="hidden sm:inline">Добавить реселлера</span>
                </button>
              </div>
            </div>

            {/* Total Resellers Summary */}
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-6">
              <div className="flex justify-between items-center">
                <div className="text-green-800">
                  <span className="font-semibold">Всего реселлеров: </span>
                  <span className="text-xl font-bold">{resellers.length}</span>
                  <div className="text-sm mt-1">
                    <span className="text-green-600">Общий баланс: {resellers.reduce((sum, r) => sum + Number(r.balance || 0), 0).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>
            </div>

            {resellers.length === 0 ? (
              <div className="text-center py-10 text-slate-500">В этом магазине пока нет реселлеров</div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {resellers.map((reseller) => (
                  <div
                    key={reseller.id}
                    className="border border-slate-200 rounded-xl p-4 hover:bg-slate-50 transition-colors relative"
                  >
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-slate-100 rounded-lg shrink-0">
                            <Building2 size={18} className="text-slate-600" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-medium text-slate-800 break-words">{reseller.name}</h3>
                              <span
                                className={`px-2 py-1 rounded-full text-xs ${reseller.status === 1 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}
                              >
                                {reseller.status === 1 ? 'Активен' : 'Неактивен'}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 mt-1 text-sm text-slate-600">
                              <div className="flex items-center gap-1">
                                <Phone size={14} />
                                <span>{reseller.phone}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Phone: balance on its own line, the five buttons in a row under it */}
                      <div className="flex flex-wrap sm:flex-nowrap justify-end items-center sm:items-start gap-2 border-t border-slate-100 pt-3 sm:border-0 sm:pt-0">
                        <div className="w-full sm:w-auto flex flex-row-reverse justify-between items-baseline sm:block sm:text-right">
                          <div
                            className={`text-base sm:text-sm font-medium ${Number(reseller.balance) < 0 ? 'text-red-600' : 'text-green-600'}`}
                          >
                            {Number(reseller.balance).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          <div className="text-xs text-slate-500">Баланс</div>
                        </div>

                        {/* Edit Icon - Always Visible */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setEditingResellerId(reseller.id)
                          }}
                          className="
                          p-2.5 sm:p-1.5 rounded-lg
                          bg-white border border-slate-200
                          text-slate-400 hover:text-blue-600 hover:border-blue-500
                          transition-all duration-200
                          focus:outline-none focus:ring-2 focus:ring-blue-500
                          sm:self-start sm:mt-1
                        "
                          title="Редактировать реселлера"
                        >
                          <Pencil size={14} />
                        </button>

                        {/* Delete Icon - Always Visible */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteReseller(reseller.id, reseller.name)
                          }}
                          className="
                          p-2.5 sm:p-1.5 rounded-lg
                          bg-white border border-slate-200
                          text-slate-400 hover:text-red-600 hover:border-red-500
                          transition-all duration-200
                          focus:outline-none focus:ring-2 focus:ring-red-500
                          sm:self-start sm:mt-1
                        "
                          title="Удалить реселлера"
                        >
                          <Trash2 size={14} />
                        </button>

                        {/* Operation Icon - Always Visible */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setOperationResellerId(reseller.id)
                          }}
                          className="
                          p-2.5 sm:p-1.5 rounded-lg
                          bg-white border border-slate-200
                          text-slate-400 hover:text-blue-600 hover:border-blue-500
                          transition-all duration-200
                          focus:outline-none focus:ring-2 focus:ring-blue-500
                          sm:self-start sm:mt-1
                        "
                          title="Операции с реселлером"
                        >
                          <PackagePlus size={14} />
                        </button>

                        {/* Payment Icon - Always Visible */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setPaymentResellerId(reseller.id)
                          }}
                          className="
                          p-2.5 sm:p-1.5 rounded-lg
                          bg-white border border-slate-200
                          text-slate-400 hover:text-green-600 hover:border-green-500
                          transition-all duration-200
                          focus:outline-none focus:ring-2 focus:ring-green-500
                          sm:self-start sm:mt-1
                        "
                          title="Оплата реселлеру"
                        >
                          <Wallet size={14} />
                        </button>

                        {/* History Icon - Always Visible */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setHistoryResellerId(reseller.id)
                          }}
                          className="
                          p-2.5 sm:p-1.5 rounded-lg
                          bg-white border border-slate-200
                          text-slate-400 hover:text-purple-600 hover:border-purple-500
                          transition-all duration-200
                          focus:outline-none focus:ring-2 focus:ring-purple-500
                          sm:self-start sm:mt-1
                        "
                          title="История операций"
                        >
                          <History size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Sales Tab Content */
          <div>
            <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-3 mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Продажи магазина</h3>
              {/* Phone: main actions (sale, return) first and large, then export / print / send in one row */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2 order-2 sm:order-1">
                <button
                  onClick={handleExportSales}
                  className="flex flex-col sm:flex-row justify-center items-center gap-1 sm:gap-2 bg-green-600 text-white px-2 sm:px-3 lg:px-4 py-2 rounded-lg hover:bg-green-700 text-xs sm:text-sm lg:text-base whitespace-nowrap"
                >
                  <Download size={16} />
                  <span className="sm:hidden">Excel</span>
                  <span className="hidden sm:inline">Экспорт в Excel</span>
                </button>
                <button
                  onClick={handlePrintSales}
                  className="flex flex-col sm:flex-row justify-center items-center gap-1 sm:gap-2 bg-white border border-slate-300 text-slate-700 px-2 sm:px-3 lg:px-4 py-2 rounded-lg hover:bg-slate-50 text-xs sm:text-sm lg:text-base whitespace-nowrap"
                >
                  <Printer size={16} />
                  Печать
                </button>
                <button
                  onClick={handleShareSales}
                  disabled={sharingSales}
                  className="flex flex-col sm:flex-row justify-center items-center gap-1 sm:gap-2 bg-white border border-slate-300 text-slate-700 px-2 sm:px-3 lg:px-4 py-2 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm lg:text-base whitespace-nowrap"
                >
                  {sharingSales ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={16} />}
                  {sharingSales ? 'Отправка...' : 'Отправить'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:flex gap-2 order-1 sm:order-2">
                <button
                  onClick={() => setShowRetailReturnModal(true)}
                  disabled={!isAdmin && me?.store_id !== Number(storeId)}
                  className={`flex justify-center items-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg ${isAdmin || me?.store_id === Number(storeId)
                      ? 'bg-orange-600 text-white hover:bg-orange-700'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  title={
                    !isAdmin && me?.store_id !== Number(storeId)
                      ? 'Вы можете создавать возвраты только в свой магазин'
                      : ''
                  }
                >
                  <Plus size={16} />
                  Возврат
                </button>
                <button
                  onClick={() => setShowSalesForm(!showSalesForm)}
                  disabled={!isAdmin && me?.store_id !== Number(storeId)}
                  className={`flex justify-center items-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg ${isAdmin || me?.store_id === Number(storeId)
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  title={
                    !isAdmin && me?.store_id !== Number(storeId)
                      ? 'Вы можете создавать продажи только в свой магазин'
                      : ''
                  }
                >
                  <Plus size={16} />
                  <span className="sm:hidden">Продажа</span>
                  <span className="hidden sm:inline">Создать продажу</span>
                </button>
              </div>
              </div>
            </div>

            {/* Filters: three selects in one row on phones */}
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 mb-4">
              <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-4 sm:items-center">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">День</label>
                  <select
                    value={selectedDay ?? ''}
                    onChange={(e) => setSelectedDay(e.target.value ? parseInt(e.target.value) : undefined)}
                    className="w-full sm:w-auto border border-slate-300 rounded-lg px-2 sm:px-3 py-2 text-sm sm:text-base"
                  >
                    <option value="">Все дни</option>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">Месяц</label>
                  <select
                    value={selectedMonth ?? ''}
                    onChange={(e) => setSelectedMonth(e.target.value ? parseInt(e.target.value) : undefined)}
                    className="w-full sm:w-auto border border-slate-300 rounded-lg px-2 sm:px-3 py-2 text-sm sm:text-base"
                  >
                    <option value="">Все месяцы</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((month) => (
                      <option key={month} value={month}>
                        {new Date(2023, month - 1, 1).toLocaleString('ru-RU', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-slate-700 mb-1">Год</label>
                  <select
                    value={selectedYear ?? ''}
                    onChange={(e) => setSelectedYear(e.target.value ? parseInt(e.target.value) : undefined)}
                    className="w-full sm:w-auto border border-slate-300 rounded-lg px-2 sm:px-3 py-2 text-sm sm:text-base"
                  >
                    <option value="">Все годы</option>
                    {Array.from({ length: 10 }, (_, i) => new Date().getFullYear() - 5 + i).map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => {
                    setSelectedDay(undefined)
                    setSelectedMonth(undefined)
                    setSelectedYear(undefined)
                  }}
                  className="col-span-3 text-left sm:mt-6 text-sm text-blue-600 sm:text-slate-600 hover:text-slate-800"
                >
                  Сбросить фильтры
                </button>
              </div>
            </div>

            {/* Sales Form */}
            {showSalesForm && (
              <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-6 shadow-sm mb-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-slate-800">Создать продажу</h2>
                  <button
                    onClick={() => {
                      setShowSalesForm(false)
                    }}
                    className="text-slate-500 hover:text-slate-700"
                  >
                    Закрыть
                  </button>
                </div>
                <StoreSalesForm
                  initialStoreId={Number(storeId)}
                  initialWarehouseId={store.warehouse_id}
                  onClose={() => {
                    setShowSalesForm(false)
                  }}
                />
              </div>
            )}

            {/* Retail / customers switch */}
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2 mb-4" role="tablist" aria-label="Какие продажи показать">
              {(
                [
                  { key: 'all', label: 'Все', sum: retailSalesSum + customerSalesSum },
                  { key: 'RETAIL', label: 'Розница', sum: retailSalesSum },
                  { key: 'CUSTOMER', label: 'Клиентам', sum: customerSalesSum },
                ] as const
              ).map((c) => (
                <button
                  key={c.key}
                  role="tab"
                  aria-selected={salesChannel === c.key}
                  onClick={() => setSalesChannel(c.key)}
                  className={`px-2 sm:px-4 py-2 rounded-lg text-sm border transition-colors ${
                    salesChannel === c.key
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {c.label}
                  <span className={`block sm:inline sm:ml-2 font-semibold ${salesChannel === c.key ? 'text-white' : 'text-slate-900'}`}>
                    {c.sum.toFixed(2)}
                  </span>
                </button>
              ))}
            </div>

            {/* Total Sales Summary */}
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 sm:p-4 mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                <div className="text-green-800">
                  <span className="font-semibold">
                    {salesChannel === 'RETAIL' ? 'Итого в розницу: ' : salesChannel === 'CUSTOMER' ? 'Итого клиентам: ' : 'Итого продаж: '}
                  </span>
                  <span className="text-xl font-bold">{totalSalesSum.toFixed(2)}</span>
                  <div className="text-sm mt-1">
                    <span className="text-green-600">Оплачено: {paidSum.toFixed(2)}</span>
                    <span className="mx-2 text-slate-400">|</span>
                    <span className="text-red-600">В долг: {debtSum.toFixed(2)}</span>
                  </div>
                </div>
                <div className="text-sm text-green-600">
                  {salesCount} продаж
                  <div className="text-xs text-slate-500 mt-1">
                    Оплачено: {paidCount} | В долг: {debtCount} | Оплат: {paymentsAndReturnsCount}
                  </div>
                </div>
              </div>
            </div>

            {storeSales.length === 0 ? (
              <div className="text-center py-10 text-slate-500">
                {selectedDay || selectedMonth || selectedYear || salesChannel !== 'all'
                  ? 'Нет продаж, соответствующих выбранным фильтрам'
                  : 'У этого магазина нет продаж'}
              </div>
            ) : (
              <>
              {/* Phone: one card per operation instead of an 8-column table */}
              <div className="sm:hidden space-y-2">
                {[...storeSales]
                  .filter((t) => t.type === 'SALE' || t.type === 'PAYMENT' || t.type === 'RETURN')
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                  .map((t) => {
                    const saleId = t.id || t.transaction_id
                    const isSale = t.type === 'SALE'
                    return (
                      <div
                        key={`m-${t.channel}-${t.type}-${t.transaction_id}`}
                        className={`border border-slate-200 rounded-xl p-3 ${isSale ? 'active:bg-slate-50 cursor-pointer' : ''}`}
                        onClick={() => {
                          if (isSale && saleId) setSelectedSaleId(saleId)
                        }}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 break-words">
                              {t.customer_name || (t.channel === 'CUSTOMER' ? 'Клиент' : 'Розница')}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {new Date(t.created_at).toLocaleDateString('ru-RU', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })}
                              {t.created_by_name ? ` · ${t.created_by_name}` : ''}
                            </div>
                          </div>
                          <div
                            className={`text-base font-semibold whitespace-nowrap ${t.type === 'RETURN' ? 'text-yellow-700' : 'text-slate-900'}`}
                          >
                            {t.type === 'RETURN' ? '−' : ''}
                            {Number(t.amount || 0).toFixed(2)}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {t.channel === 'CUSTOMER' ? (
                            <span className="px-2 py-0.5 rounded-full text-xs bg-indigo-100 text-indigo-800">Клиенту</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700">Розница</span>
                          )}
                          {isSale ? (
                            <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800">Продажа</span>
                          ) : t.type === 'RETURN' ? (
                            <span className="px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-800">Возврат</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-xs bg-purple-100 text-purple-800">Оплата</span>
                          )}
                          {isSale && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs ${t.payment_status === 'DEBT' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}
                            >
                              {t.payment_status === 'DEBT' ? 'В долг' : 'Оплачено'}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Дата
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Кому
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Клиент
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Тип
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Сумма
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Статус
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Склад
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                        Создал
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {[...storeSales]
                      .filter(
                        (transaction) =>
                          transaction.type === 'SALE' || transaction.type === 'PAYMENT' || transaction.type === 'RETURN'
                      )
                      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                      .map((transaction) => (
                        <tr
                          key={`${transaction.channel}-${transaction.type}-${transaction.transaction_id}`}
                          className="hover:bg-slate-50 cursor-pointer"
                          onClick={() => {
                            // Try to find the sale ID in different possible fields
                            const saleId = transaction.id || (transaction as any).sale_id || transaction.transaction_id
                            if (transaction.type === 'SALE' && saleId) {
                              setSelectedSaleId(saleId)
                            }
                          }}
                        >
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                            {new Date(transaction.created_at).toLocaleDateString('ru-RU', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            {transaction.channel === 'CUSTOMER' ? (
                              <span className="px-2 py-1 rounded-full text-xs bg-indigo-100 text-indigo-800">Клиенту</span>
                            ) : (
                              <span className="px-2 py-1 rounded-full text-xs bg-slate-100 text-slate-700">Розница</span>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-900">
                            {transaction.customer_name || '—'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            {transaction.type === 'SALE' ? (
                              <span className="px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800">Продажа</span>
                            ) : transaction.type === 'RETURN' ? (
                              <span className="px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-800">
                                Возврат
                              </span>
                            ) : (
                              <span className="px-2 py-1 rounded-full text-xs bg-purple-100 text-purple-800">
                                Оплата
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                            {Number(transaction.amount || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            {transaction.payment_status === 'REFUND' ? (
                              <span className="px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-800">
                                Возврат
                              </span>
                            ) : transaction.type === 'SALE' ? (
                              <span
                                className={`px-2 py-1 rounded-full text-xs ${transaction.payment_status === 'DEBT' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}
                              >
                                {transaction.payment_status === 'DEBT' ? 'В долг' : 'Оплачено'}
                              </span>
                            ) : (
                              <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-800">
                                Оплачено
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-500">
                            {transaction.warehouse_name ||
                              (transaction.warehouse_id ? `Склад #${transaction.warehouse_id}` : '—')}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-500">{transaction.created_by_name || '—'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Payment Modal */}
      {showPaymentModal && selectedDebtorId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Оплата по долгам</h3>
              <button
                onClick={() => {
                  setShowPaymentModal(false)
                  setPaymentAmount('')
                  setPaymentDescription('')
                  setSelectedDebtorId(null)
                }}
                className="text-slate-500 hover:text-slate-700"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              {payDebtorRemaining !== null && (
                <div className="text-sm text-slate-600">
                  Текущий долг клиента:{' '}
                  <span className={`font-semibold ${payDebtorRemaining > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {payDebtorRemaining.toFixed(2)}
                  </span>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Сумма оплаты *</label>
                <input
                  type="number"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => {
                    setPaymentAmount(e.target.value)
                    setOverpaymentConfirmed(false)
                  }}
                  className={`w-full border rounded-lg px-3 py-2 ${isOverpayment ? 'border-red-500' : 'border-slate-300'}`}
                  placeholder="0.00"
                  min="0"
                  required
                />
                {isOverpayment && payDebtorRemaining !== null && (
                  <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                    Долг клиента {payDebtorRemaining.toFixed(2)}, а не {payAmountNum.toFixed(2)}.
                    {payDebtorRemaining > 0
                      ? ` Переплата: ${(payAmountNum - payDebtorRemaining).toFixed(2)}.`
                      : ' Клиент ничего не должен.'}
                    {' '}Возможно, эта оплата уже записана.
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Описание</label>
                <input
                  type="text"
                  value={paymentDescription}
                  onChange={(e) => setPaymentDescription(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  placeholder="Введите описание оплаты"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => handleRecordPayment(selectedDebtorId)}
                  disabled={isCreatingRetailPayment}
                  className={`flex-1 text-white px-4 py-2 rounded-lg disabled:bg-slate-400 ${
                    isOverpayment && overpaymentConfirmed ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {isCreatingRetailPayment
                    ? 'Обработка...'
                    : isOverpayment && overpaymentConfirmed
                      ? 'Всё равно записать'
                      : 'Записать оплату'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPaymentModal(false)
                    setPaymentAmount('')
                    setPaymentDescription('')
                    setSelectedDebtorId(null)
                  }}
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Blacklist Modal */}
      {showBlacklistModal && blacklistDebtorId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                <Ban size={20} className="text-gray-700" />
                {blacklistAction === 'add' ? 'Добавить в чёрный список' : 'Убрать из чёрного списка'}
              </h3>
              <button
                onClick={() => { setShowBlacklistModal(false); setBlacklistReason('') }}
                className="text-slate-500 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {blacklistAction === 'add' ? (
                <p className="text-sm text-slate-600">Должник будет помечен как нежелательный. Вы уверены?</p>
              ) : (
                <p className="text-sm text-slate-600">Должник будет убран из чёрного списка. Вы уверены?</p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleToggleBlacklist}
                  disabled={isTogglingBlacklist}
                  className={`flex-1 px-4 py-2 rounded-lg text-white disabled:bg-slate-400 ${blacklistAction === 'add' ? 'bg-gray-800 hover:bg-gray-900' : 'bg-green-600 hover:bg-green-700'}`}
                >
                  {isTogglingBlacklist ? 'Обработка...' : blacklistAction === 'add' ? 'Добавить в ЧС' : 'Убрать из ЧС'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowBlacklistModal(false); setBlacklistReason('') }}
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Extend Deadline Modal */}
      {showDeadlineModal && deadlineDebtorId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                <CalendarClock size={20} className="text-orange-500" />
                Продлить дедлайн
              </h3>
              <button
                onClick={() => { setShowDeadlineModal(false); setNewDeadline(''); setDeadlineDebtorId(null) }}
                className="text-slate-500 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Новый дедлайн *</label>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  min={new Date().toISOString().slice(0, 10)}
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleExtendDeadline}
                  disabled={isUpdatingDeadline || !newDeadline}
                  className="flex-1 bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 disabled:bg-slate-400"
                >
                  {isUpdatingDeadline ? 'Сохранение...' : 'Продлить'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowDeadlineModal(false); setNewDeadline(''); setDeadlineDebtorId(null) }}
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add to Blacklist Direct Modal */}
      {showAddBlacklistModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                <Ban size={20} className="text-gray-800" />
                Добавить в чёрный список
              </h3>
              <button
                onClick={() => {
                  setShowAddBlacklistModal(false)
                  setNewBlacklistName('')
                  setNewBlacklistPhone('')
                  setNewBlacklistReason('')
                }}
                className="text-slate-500 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Имя клиента *</label>
                <input
                  type="text"
                  value={newBlacklistName}
                  onChange={(e) => setNewBlacklistName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  placeholder="Введите имя клиента"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Телефон</label>
                <input
                  type="text"
                  value={newBlacklistPhone}
                  onChange={(e) => setNewBlacklistPhone(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  placeholder="Введите номер телефона"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Причина</label>
                <input
                  type="text"
                  value={newBlacklistReason}
                  onChange={(e) => setNewBlacklistReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  placeholder="Укажите причину (необязательно)"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleAddToBlacklistDirect}
                  disabled={isAddingToBlacklist || !newBlacklistName.trim()}
                  className="flex-1 bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-800 disabled:bg-slate-400"
                >
                  {isAddingToBlacklist ? 'Сохранение...' : 'Добавить в ЧС'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddBlacklistModal(false)
                    setNewBlacklistName('')
                    setNewBlacklistPhone('')
                    setNewBlacklistReason('')
                  }}
                  className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Debtor Details Modal */}
      {selectedDebtorDetailsId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-slate-800">Детали должника</h3>
              <button
                onClick={() => {
                  setSelectedDebtorDetailsId(null)
                }}
                className="text-slate-500 hover:text-slate-700"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {isDebtorDetailLoading ? (
              <div className="flex justify-center py-10 text-slate-500">Загрузка информации...</div>
            ) : debtorDetail ? (
              <div className="space-y-6">
                {/* Debtor Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-lg">
                  <div className="text-center">
                    <div className="text-sm text-slate-500">Общая задолженность</div>
                    <div className="text-xl font-bold text-red-600">{Number(debtorDetail.total_debt).toFixed(2)}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm text-slate-500">Оплачено</div>
                    <div className="text-xl font-bold text-green-600">{Number(debtorDetail.total_paid).toFixed(2)}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm text-slate-500">Остаток</div>
                    <div
                      className={`text-xl font-bold ${Number(debtorDetail.remaining_balance) > 0 ? 'text-red-600' : 'text-green-600'}`}
                    >
                      {Number(debtorDetail.remaining_balance).toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Blacklist banner */}
                {!!debtorDetail.is_blacklisted && (
                  <div className="flex items-center gap-3 px-4 py-3 rounded-xl border bg-gray-100 border-gray-400 text-gray-800">
                    <Ban size={18} className="flex-shrink-0" />
                    <div>
                      <span className="font-semibold">Чёрный список</span>
                      {debtorDetail.blacklist_reason && (
                        <span className="ml-2 text-gray-600">— {debtorDetail.blacklist_reason}</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Deadline banner */}
                {debtorDetail.debt_deadline && (
                  <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${!!debtorDetail.is_overdue ? 'bg-red-50 border-red-300 text-red-800' : 'bg-yellow-50 border-yellow-300 text-yellow-800'}`}>
                    <AlertTriangle size={18} className="flex-shrink-0" />
                    <div>
                      <span className="font-semibold">Дедлайн долга: </span>
                      {new Date(debtorDetail.debt_deadline).toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' })}
                      {!!debtorDetail.is_overdue && <span className="ml-2 font-bold">— Просрочен!</span>}
                    </div>
                  </div>
                )}

                {/* Operations History */}
                <div>
                  <h4 className="text-md font-semibold text-slate-800 mb-3">История операций</h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Тип
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Сумма
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Описание
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Дата
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Товары
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-200">
                        {debtorDetail.operations.map((operation) => {
                          const hasSale = operation.type !== 'PAYMENT' && !!operation.sale_id
                          return (
                            <tr
                              key={operation.id}
                              className={`transition-colors ${hasSale ? 'cursor-pointer hover:bg-blue-50' : 'hover:bg-slate-50'}`}
                              onClick={() => {
                                if (hasSale && operation.sale_id) {
                                  setSelectedSaleId(operation.sale_id)
                                }
                              }}
                              title={hasSale ? 'Нажмите, чтобы увидеть товары' : undefined}
                            >
                              <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                                <span
                                  className={`px-2 py-1 rounded-full text-xs ${operation.type === 'DEBT' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}
                                >
                                  {operation.type === 'DEBT' ? 'Долг' : 'Оплата'}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900">
                                {Number(operation.amount).toFixed(2)}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                                {operation.description || '—'}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                                {new Date(operation.created_at).toLocaleDateString('ru-RU', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                })}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm">
                                {hasSale ? (
                                  <span className="flex items-center gap-1 text-blue-600 text-xs font-medium">
                                    <ShoppingCart size={14} />
                                    Посмотреть
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>

                  {debtorDetail.operations.length === 0 && (
                    <div className="text-center py-10 text-slate-500">Нет операций для этого должника</div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-10 text-slate-500">Ошибка загрузки информации</div>
            )}
          </div>
        </div>
      )}

      {/* Sales Detail Modal */}
      <SalesDetailModal
        isOpen={!!selectedSaleId}
        onClose={() => setSelectedSaleId(null)}
        saleId={selectedSaleId || 0}
      />

      {/* Customer Edit Modal */}
      {editingCustomerId && (
        <CustomerFormModal
          customerId={editingCustomerId}
          storeId={Number(storeId)}
          onClose={() => {
            setEditingCustomerId(null)
            // Refresh customer data after editing
            window.location.reload()
          }}
        />
      )}

      {/* Customer Create Modal */}
      {showCreateCustomerModal && (
        <CustomerFormModal
          customerId={null}
          storeId={Number(storeId)}
          onClose={() => {
            setShowCreateCustomerModal(false)
            // Refresh customer data after creating
            window.location.reload()
          }}
        />
      )}

      {/* Reseller Edit Modal */}
      {editingResellerId && (
        <ResellerFormModal
          resellerId={editingResellerId}
          storeId={Number(storeId)}
          onClose={() => {
            setEditingResellerId(null)
            // Refresh reseller data after editing
            refetchResellers()
          }}
        />
      )}

      {/* Reseller Create Modal */}
      {showCreateResellerModal && (
        <ResellerFormModal
          resellerId={null}
          storeId={Number(storeId)}
          onClose={() => {
            setShowCreateResellerModal(false)
            // Refresh reseller data after creating
            refetchResellers()
          }}
        />
      )}

      <CreateRetailReturnModal
        open={showRetailReturnModal}
        onClose={() => setShowRetailReturnModal(false)}
        onSuccess={() => {
          refetchSales()
        }}
        storeId={Number(storeId)}
      />

      {/* Reseller Operation Modal */}
      {operationResellerId && (
        <ResellerOperationModal
          resellerId={operationResellerId}
          resellerName={resellers.find(r => r.id === operationResellerId)?.name || ''}
          storeId={Number(storeId)}
          onClose={() => {
            setOperationResellerId(null)
            refetchResellers()
          }}
        />
      )}

      {/* Reseller Payment Modal */}
      {paymentResellerId && (
        <ResellerPaymentModal
          resellerId={paymentResellerId}
          resellerName={resellers.find(r => r.id === paymentResellerId)?.name || ''}
          storeId={Number(storeId)}
          onClose={() => {
            setPaymentResellerId(null)
            refetchResellers()
          }}
        />
      )}

      {/* Reseller Operations History Modal */}
      {historyResellerId && (
        <ResellerOperationsHistoryModal
          resellerId={historyResellerId}
          resellerName={resellers.find(r => r.id === historyResellerId)?.name || ''}
          storeId={Number(storeId)}
          onClose={() => {
            setHistoryResellerId(null)
          }}
        />
      )}

      {/* Reseller Statistics Modal */}
      <ResellerStatisticsModal
        isOpen={showStatisticsModal}
        onClose={() => setShowStatisticsModal(false)}
        storeId={Number(storeId)}
      />

      {/* Customer Statistics Modal (per customer) */}
      <CustomerStatisticsModal
        isOpen={!!statsCustomer}
        onClose={() => setStatsCustomer(null)}
        storeId={Number(storeId)}
        customerId={statsCustomer?.id}
        customerName={statsCustomer?.name}
      />
    </div>
  )
}

// StoreSalesForm component - similar to CustomerSalesForm but with optional customer ID
interface StoreSaleItem {
  product_id: number
  product_name: string
  product_code: string | null
  quantity: number
  unit_price: number
}

const emptyItem: StoreSaleItem = {
  product_id: 0,
  product_name: '',
  product_code: null,
  quantity: 1,
  unit_price: 0,
}

interface StoreSalesFormProps {
  initialStoreId: number
  initialWarehouseId: number
  onClose?: () => void
}

interface StockError {
  productId: number
  productName: string
  requested: number
  available: number
}

const StoreSalesForm = ({ initialStoreId, initialWarehouseId, onClose }: StoreSalesFormProps) => {
  const [payment_status, setPaymentStatus] = useState<'PAID' | 'DEBT'>('PAID')
  const [items, setItems] = useState<StoreSaleItem[]>([emptyItem])
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [debtDeadline, setDebtDeadline] = useState('')
  const [stockErrors, setStockErrors] = useState<StockError[]>([])
  const [createSale, { isLoading }] = useCreateSaleMutation()
  const [createSaleDraft, { isLoading: isSavingDraft }] = useCreateSaleDraftMutation()
  const { data: draftData, isLoading: isLoadingDraft } = useGetSaleDraftsQuery({ store_id: initialStoreId })
  const draft = Array.isArray(draftData) ? draftData[0] ?? null : draftData
  const { data: products = [] } = useGetProductsQuery()

  // States for customer autocomplete
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false)
  
  // Get retail debtors for autocomplete
  const { storeId } = useParams<{ storeId: string }>()
  const { data: retailDebtors = [] } = useGetRetailDebtorsQuery({
    store_id: Number(storeId) || initialStoreId,
  })

  // Filter debtors based on customer name input
  const getFilteredDebtors = (searchTerm?: string) => {
    const term = searchTerm !== undefined ? searchTerm : customerName
    if (!term.trim()) return []
    const lowerSearchTerm = term.toLowerCase()
    return retailDebtors.filter(debtor =>
      debtor.customer_name.toLowerCase().includes(lowerSearchTerm)
    )
  }

  // Handle customer selection from suggestions
  const handleCustomerSelect = (debtor: any) => {
    setCustomerName(debtor.customer_name)
    setPhone(debtor.phone || '')
    setShowCustomerSuggestions(false)
  }

  // Handle customer input changes
  const handleCustomerInputChange = (value: string) => {
    setCustomerName(value)
    setShowCustomerSuggestions(value.trim().length > 0 && getFilteredDebtors(value).length > 0)
  }

  // Refs for keyboard navigation
  const refs = useRef<
    {
      productInputRef: React.MutableRefObject<HTMLInputElement | null>
      productDropdownRef: React.MutableRefObject<HTMLDivElement | null>
      quantityRef: React.MutableRefObject<HTMLInputElement | null>
      priceRef: React.MutableRefObject<HTMLInputElement | null>
      removeButtonRef: React.MutableRefObject<HTMLButtonElement | null>
    }[]
  >([])

  // Initialize refs array
  useEffect(() => {
    // Make sure refs array has the same length as items array
    if (refs.current.length < items.length) {
      // Add new refs for new items
      for (let i = refs.current.length; i < items.length; i++) {
        refs.current[i] = {
          productInputRef: { current: null },
          productDropdownRef: { current: null },
          quantityRef: { current: null },
          priceRef: { current: null },
          removeButtonRef: { current: null },
        }
      }
    } else if (refs.current.length > items.length) {
      // Trim refs array if items were removed
      refs.current = refs.current.slice(0, items.length)
    }
  }, [items])

  const updateItem = (index: number, patch: Partial<StoreSaleItem>) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item

        return {
          ...item,
          ...patch,
        }
      })
    )
  }

  const addItem = () => setItems((p) => [...p, emptyItem])
  const removeItem = (i: number) => setItems((p) => p.filter((_, idx) => idx !== i))

  const isInvalid = items.some((i) => !i.product_id || i.quantity <= 0 || i.unit_price <= 0)

  const handleLoadDraft = () => {
    if (!draft) {
      toast.error('Нет сохраненных черновиков')
      return
    }

    setPaymentStatus(draft.payment_status === 'PAID' ? 'PAID' : 'DEBT')
    setItems(
      draft.items.map((item) => {
        const product = products.find((p) => p.id === item.product_id)
        return {
          product_id: item.product_id,
          product_name: product?.name || '',
          product_code: product?.product_code || null,
          quantity: item.quantity,
          unit_price: item.unit_price,
        }
      })
    )
    toast.success('Черновик загружен')
  }

  const handleSaveDraft = async () => {
    try {
      await createSaleDraft({
        store_id: initialStoreId,
        warehouse_id: initialWarehouseId || 1,
        items: items
          .filter((item) => item.product_id > 0)
          .map((item) => ({
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: item.unit_price,
          })),
        payment_status: payment_status === 'DEBT' ? 'UNPAID' : 'PAID',
      }).unwrap()
      toast.success('Черновик сохранен')
    } catch (error) {
      toast.error('Ошибка при сохранении черновика')
    }
  }

  const handleSubmit = async () => {
    if (isInvalid) return

    try {
      // Validate customer fields for DEBT payments
      if (payment_status === 'DEBT') {
        if (!customerName.trim()) {
          toast.error('Пожалуйста, введите имя клиента для продажи в долг')
          return
        }
        if (!phone.trim()) {
          toast.error('Пожалуйста, введите телефон клиента для продажи в долг')
          return
        }
      }

      await createSale({
        store_id: initialStoreId,
        payment_status,
        customer_name: payment_status === 'DEBT' ? customerName : undefined,
        phone: payment_status === 'DEBT' ? phone : undefined,
        debt_deadline: payment_status === 'DEBT' && debtDeadline ? debtDeadline : null,
        items: items.map((item) => {
          const product = products.find((p) => p.id === item.product_id)
          return {
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: item.unit_price,
            product_code: product?.product_code || '',
          }
        }),
      }).unwrap()

      toast.success('Продажа успешно создана')
      // Reset form
      setItems([emptyItem])
      setCustomerName('')
      setPhone('')
      setDebtDeadline('')
      setStockErrors([])

      // Close the form if onClose is provided
      if (onClose) {
        onClose()
      }
    } catch (error: any) {
      console.error(error)
      
      // Check if it's a stock error
      if (error?.data?.error && error.data.error.includes('Not enough stock')) {
        // Parse the error message to extract product information
        const fullMatch = error.data.error.match(/product ID: (\d+).*?Requested: ([\d.]+).*?Available: (-?[\d.]+)/)
        const partialMatch = error.data.error.match(/product ID: (\d+)/)
        
        if (fullMatch) {
          // Case 1: Full error with requested and available quantities
          const productId = parseInt(fullMatch[1])
          const requested = Number(fullMatch[2])
          const available = Number(fullMatch[3])
          
          // Find the product name
          const product = products.find((p) => p.id === productId)
          const productName = product?.name || `Товар #${productId}`
          
          setStockErrors([{
            productId,
            productName,
            requested,
            available
          }])
          
          toast.error('Недостаточно товара на складе')
        } else if (partialMatch) {
          // Case 2: Partial error without quantities (show generic stock error)
          const productId = parseInt(partialMatch[1])
          const product = products.find((p) => p.id === productId)
          const productName = product?.name || `Товар #${productId}`
          
          setStockErrors([{
            productId,
            productName,
            requested: 0, // Unknown
            available: 0  // Unknown
          }])
          
          toast.error('Недостаточно товара на складе')
        } else {
          toast.error('Ошибка при создании продажи')
        }
      } else {
        toast.error('Ошибка при создании продажи')
      }
    }
  }

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, fieldType: 'product' | 'quantity' | 'price') => {
    if (e.key === 'Tab') {
      // Allow default Tab behavior
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()

      if (fieldType === 'product') {
        // Move to quantity field in the same row
        refs.current[rowIndex]?.quantityRef.current?.focus()
      } else if (fieldType === 'quantity') {
        // Move to price field in the same row
        refs.current[rowIndex]?.priceRef.current?.focus()
      } else if (fieldType === 'price') {
        // Move to next row's product field or add a new row
        if (rowIndex < items.length - 1) {
          refs.current[rowIndex + 1]?.productInputRef.current?.focus()
        } else {
          // Add a new row and focus on the new row's product field
          setTimeout(() => {
            addItem()
            setTimeout(() => {
              if (refs.current[rowIndex + 1]) {
                refs.current[rowIndex + 1].productInputRef.current?.focus()
              }
            }, 0)
          }, 0)
        }
      }
    }
  }

  // Filter products based on input (search by name or code)
  const getFilteredProducts = (searchTerm: string) => {
    if (!searchTerm) return products
    const lowerSearchTerm = searchTerm.toLowerCase()
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(lowerSearchTerm) ||
        (p.product_code && p.product_code.toLowerCase().includes(lowerSearchTerm))
    )
  }

  // Handle product selection
  const handleProductSelect = (
    productId: number,
    productName: string,
    productCode: string | null,
    rowIndex: number
  ) => {
    // Find the selected product to get its sales price
    const selectedProduct = products.find((p) => p.id === productId)

    // Set the selected product with auto-populated sales price
    updateItem(rowIndex, {
      product_id: productId,
      product_name: productName,
      product_code: productCode || undefined,
      unit_price: selectedProduct ? Number(selectedProduct.selling_price) : 0,
    })
    setTimeout(() => {
      refs.current[rowIndex]?.quantityRef.current?.focus()
    }, 0)
  }
  // const totalQuantity = items.reduce((sum, item) => sum + (item.quantity || 0), 0)

  const totalAmount = items.reduce((sum, item) => sum + (item.quantity * item.unit_price || 0), 0)

  const blacklistedMatch = payment_status === 'DEBT'
    ? retailDebtors.find((d) => {
        if (!d.is_blacklisted) return false
        const normalize = (p: string) => p.replace(/\D/g, '')
        const nameMatch = customerName.trim() &&
          d.customer_name.trim().toLowerCase() === customerName.trim().toLowerCase()
        const phoneMatch = phone.trim() && d.phone &&
          normalize(d.phone) === normalize(phone.trim())
        return !!(nameMatch || phoneMatch)
      }) ?? null
    : null
  return (
    <div className="bg-gray-50 border rounded-2xl p-6 space-y-6">
      <div className="mb-4">
        <label className="text-sm font-medium">Статус оплаты</label>
        <select
          value={payment_status}
          onChange={(e) => setPaymentStatus(e.target.value as 'PAID' | 'DEBT')}
          className="w-full border rounded-lg px-3 py-2.5 mt-1"
        >
          <option value="PAID">Оплачено</option>
          <option value="DEBT">В долг</option>
        </select>
      </div>

      {/* Customer fields for DEBT payments */}
      {payment_status === 'DEBT' && (
        <>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Имя клиента *</label>
            <div className="relative">
              <input
                type="text"
                value={customerName}
                onChange={(e) => handleCustomerInputChange(e.target.value)}
                onFocus={() => {
                  if (customerName.trim() && getFilteredDebtors().length > 0) {
                    setShowCustomerSuggestions(true)
                  }
                }}
                onBlur={() => {
                  setTimeout(() => setShowCustomerSuggestions(false), 200)
                }}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="Введите имя клиента"
              />
              {showCustomerSuggestions && getFilteredDebtors().length > 0 && (
                <div className="absolute z-10 w-full bg-white border border-gray-300 rounded-lg shadow-lg mt-1 max-h-60 overflow-y-auto">
                  {getFilteredDebtors().map((debtor) => (
                    <div
                      key={debtor.id}
                      className={`p-3 cursor-pointer border-b last:border-b-0 ${!!debtor.is_blacklisted ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-blue-50'}`}
                      onClick={() => handleCustomerSelect(debtor)}
                    >
                      <div className="font-medium text-slate-800 flex items-center gap-1.5">
                        {!!debtor.is_blacklisted && <Ban size={14} className="text-red-600 flex-shrink-0" />}
                        {debtor.customer_name}
                        {!!debtor.is_blacklisted && (
                          <span className="ml-1 text-xs font-semibold text-red-600 bg-red-100 px-1.5 py-0.5 rounded">ЧС</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        Телефон: {debtor.phone || 'Не указан'}
                      </div>
                      <div className="text-xs text-red-600">
                        Долг: {Number(debtor.remaining_balance || 0).toFixed(2)} с
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Телефон клиента *</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="Введите телефон клиента"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Дедлайн долга</label>
            <input
              type="date"
              value={debtDeadline}
              onChange={(e) => setDebtDeadline(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
            />
            <p className="text-xs text-slate-500 mt-1">Необязательно — дата погашения долга</p>
          </div>
        </div>
        {blacklistedMatch && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl border bg-gray-900 border-gray-700 text-white">
            <Ban size={16} className="flex-shrink-0" />
            <span className="text-sm font-medium">
              Внимание: клиент «{blacklistedMatch.customer_name}» находится в чёрном списке
            </span>
          </div>
        )}
        </>
      )}

      <div className="space-y-4">
        <div className="grid grid-cols-12 gap-4 bg-gray-100 border p-3 rounded-lg font-semibold text-sm hidden lg:grid">
          <div className="col-span-3">Товар</div>
          <div className="col-span-2">Артикул</div>
          <div className="col-span-2">Количество</div>
          <div className="col-span-2">Цена за единицу</div>
          <div className="col-span-1">Сумма</div>
          <div className="col-span-2">Действия</div>
        </div>

        {items.map((item, i) => {
          const filteredProducts = getFilteredProducts(item.product_name)
          return (
            <div key={i} className="grid grid-cols-12 gap-4 bg-white border p-3 rounded-xl relative">
              <div className="col-span-12 lg:col-span-3 relative">
                <label className="text-xs text-gray-500 lg:hidden">Товар</label>
                <input
                  ref={(el) => {
                    if (refs.current[i]) {
                      refs.current[i].productInputRef.current = el
                    }
                  }}
                  type="text"
                  value={item.product_name}
                  onChange={(e) => updateItem(i, { product_name: e.target.value, product_id: 0, product_code: '' })}
                  onKeyDown={(e) => handleKeyDown(e, i, 'product')}
                  placeholder="Поиск товара..."
                  className="w-full border rounded-lg px-3 py-2.5"
                />

                {/* Dropdown for product suggestions */}
                {!item.product_id && item.product_name && filteredProducts.length > 0 && (
                  <div
                    ref={(el) => {
                      if (refs.current[i]) {
                        refs.current[i].productDropdownRef.current = el
                      }
                    }}
                    className="absolute z-10 w-full bg-white border border-gray-300 rounded-lg shadow-lg mt-1 max-h-60 overflow-y-auto"
                  >
                    {filteredProducts.map((product) => (
                      <div
                        key={product.id}
                        className="p-2 hover:bg-blue-100 cursor-pointer border-b last:border-b-0"
                        onClick={() => handleProductSelect(product.id, product.name, product.product_code, i)}
                      >
                        <div className="font-medium">{product.name}</div>
                        <div className="text-xs text-gray-500">Артикул: {product.product_code}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="col-span-6 lg:col-span-2">
                <label className="text-xs text-gray-500 lg:hidden">Артикул</label>
                <ProductCodeSearch
                  value={item.product_code || ''}
                  selected={!!item.product_id}
                  products={products}
                  onType={(code) => updateItem(i, { product_code: code, product_id: 0, product_name: '' })}
                  onSelect={(p) => handleProductSelect(p.id, p.name, p.product_code, i)}
                />
              </div>

              <div className="col-span-6 lg:col-span-2">
                <label className="text-xs text-gray-500 lg:hidden">Количество</label>
                <QtyInput
                  ref={(el) => {
                    if (refs.current[i]) {
                      refs.current[i].quantityRef.current = el
                    }
                  }}
                  value={item.quantity}
                  onValueChange={(quantity) => updateItem(i, { quantity })}
                  onKeyDown={(e) => handleKeyDown(e, i, 'quantity')}
                  className="w-full border rounded-lg px-3 py-2.5"
                />
              </div>

              <div className="col-span-6 lg:col-span-2">
                <label className="text-xs text-gray-500 lg:hidden">Цена за единицу</label>
                <input
                  ref={(el) => {
                    if (refs.current[i]) {
                      refs.current[i].priceRef.current = el
                    }
                  }}
                  type="text"
                  pattern="[0-9]*(.[0-9]+)?"
                  value={item.unit_price === 0 ? '' : item.unit_price}
                  onChange={(e) => {
                    const value = e.target.value.replace(/^0+(?=\d)/, '')
                    const numValue = value as any
                    if (!isNaN(numValue) && numValue >= 0) {
                      updateItem(i, { unit_price: numValue })
                    }
                  }}
                  onKeyDown={(e) => handleKeyDown(e, i, 'price')}
                  onFocus={() => {
                    // Add a new row when this input gets focus in the last row
                    if (i === items.length - 1) {
                      addItem()
                    }
                  }}
                  className="w-full border rounded-lg px-3 py-2.5"
                />
              </div>

              <div className="col-span-6 lg:col-span-1 flex items-end">
                <div className="w-full text-center font-semibold py-2.5">
                  {(item.quantity * item.unit_price).toLocaleString()}
                </div>
              </div>

              <div className="col-span-12 lg:col-span-2 flex items-end">
                {items.length > 1 && (
                  <button
                    ref={(el) => {
                      if (refs.current[i]) {
                        refs.current[i].removeButtonRef.current = el
                      }
                    }}
                    onClick={() => removeItem(i)}
                    className="w-full flex items-center justify-center gap-2 text-red-600 border border-red-600 rounded-lg py-2.5"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          )
        })}
        <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div className="flex justify-between items-center">
            <div className="text-blue-800">
              <span className="font-semibold">Итого : </span>
              <span className="text-xl font-bold">
                {totalAmount.toLocaleString()} с
              </span>
            </div>
            <div className="text-sm text-blue-600">
              {items.length} товар{items.length !== 1 ? 'ов' : ''}
            </div>
          </div>
        </div>

        {/* Stock Error Display */}
        {stockErrors.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 mb-6">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold text-red-800">
                    Недостаточно товара на складе
                  </h3>
                  <button
                    onClick={() => setStockErrors([])}
                    className="text-red-600 hover:text-red-800 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
                
                <div className="space-y-3">
                  {stockErrors.map((error, index) => (
                    <div key={index} className="bg-white rounded-lg p-4 border border-red-100">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-gray-900">{error.productName}</span>
                        <span className="text-sm text-gray-500">ID: {error.productId}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Запрошено:</span>
                          <span className="ml-2 font-semibold text-red-600">
                            {error.requested > 0 ? `${error.requested} шт.` : 'Неизвестно'}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">Доступно:</span>
                          <span className="ml-2 font-semibold text-green-600">
                            {error.available > 0 ? `${error.available} шт.` : 'Неизвестно'}
                          </span>
                        </div>
                      </div>
                      {error.requested === 0 && error.available === 0 && (
                        <div className="mt-2 text-xs text-red-600 font-medium">
                          Недостаточно товара на складе. Проверьте доступное количество.
                        </div>
                      )}
                      {error.available === 0 && (
                        <div className="mt-2 text-xs text-red-600 font-medium">
                          Товар полностью отсутствует на складе
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                
                <div className="mt-4 p-3 bg-red-100 rounded-lg">
                  <p className="text-sm text-red-800">
                    <strong>Рекомендация:</strong> Уменьшите количество товара или выберите другой товар для продолжения продажи.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Phone: "Создать продажу" on top, full width; the two draft buttons side by side under it */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3">
        <button
          type="button"
          onClick={handleSaveDraft}
          disabled={isSavingDraft}
          className="flex justify-center items-center gap-2 bg-gray-100 text-gray-700 px-3 sm:px-6 py-3 rounded-xl hover:bg-gray-200 disabled:bg-gray-300 text-sm sm:text-base order-2 sm:order-none"
        >
          <Save size={16} /> {isSavingDraft ? 'Сохранение...' : 'Сохранить черновик'}
        </button>
        <button
          type="button"
          onClick={handleLoadDraft}
          disabled={isLoadingDraft}
          className="flex justify-center items-center gap-2 bg-white border border-gray-300 text-gray-700 px-3 sm:px-6 py-3 rounded-xl hover:bg-gray-50 disabled:bg-gray-100 text-sm sm:text-base order-3 sm:order-none"
        >
          <FileText size={16} /> {isLoadingDraft ? 'Загрузка...' : 'Загрузить черновик'}
        </button>
        <button
          type="button"
          disabled={isInvalid || isLoading}
          onClick={handleSubmit}
          className="col-span-2 flex justify-center items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-xl disabled:bg-gray-400 sm:ml-auto order-1 sm:order-none"
        >
          <PackagePlus size={16} /> Создать продажу
        </button>
      </div>
    </div>
  )
}

export default StoreCustomersPage
