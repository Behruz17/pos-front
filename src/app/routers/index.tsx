import { createBrowserRouter, Navigate } from 'react-router'
import AppLayout from '@/widgets/layout/ui/AppLayout'
import { AuthGuard } from '@/features/auth/ui/AuthGuard'
import { paths } from './constants'
import AuthPage from '@/pages/AuthPage'
import ReceiptPage from '@/pages/ReceiptPage'
import ReceiptDetailPage from '@/pages/ReceiptDetailPage'
import UsersPage from '@/pages/UsersPage'
import HistoryStockPage from '@/pages/HistoryStockPage'
import HistoryStockDetailPage from '@/pages/HistoryStockDetailPage'
import CustomersPage from '@/pages/CustomersPage'
import CustomerDetailPage from '@/pages/CustomerDetailPage'
import TransactionPage from '@/pages/TransactionPage'
import SalesPage from '@/pages/SalesPage'
import InventoryPage from '@/pages/InventoryPage'
import { StoresPage } from '@/pages/StoresPage'
import SuppliersPage from '@/pages/SuppliersPage'
import WarehouseStockPage from '@/pages/WarehouseStockPage'
import WarehouseStockMovePage from '@/pages/WarehouseStockMovePage'
import ProductsPage from '@/pages/ProductPage'
import StoreCustomersPage from '@/pages/StoreCustomersPage'
import CustomerSalesPage from '@/pages/CustomerSalesPage'
import MissingProductsPage from '@/pages/MissingProductsPage'
import PurchaseForecastPage from '@/pages/PurchaseForecastPage'
import ExpensesPage from '@/pages/ExpensesPage'
import ProductStatsPage from '@/pages/ProductStatsPage'
import StatisticsPage from '@/pages/StatisticsPage'
import SalesStatsPage from '@/pages/SalesStatsPage'

export const router = createBrowserRouter([
  {
    path: paths.auth(),
    element: <AuthPage />,
  },
  {
    element: (
      <AuthGuard>
        <AppLayout />
      </AuthGuard>
    ),
    children: [
      {
        path: paths.home(),
        element: <InventoryPage />,
      },
      {
        path: paths.stockHistory(),
        element: <HistoryStockPage />,
      },

      {
        path: paths.receipt(),
        element: <ReceiptPage />,
      },
      {
        path: paths.receiptId(':id'),
        element: <ReceiptDetailPage />,
      },
      {
        path: paths.stockHistoryDetails(':id'),
        element: <HistoryStockDetailPage />,
      },
      {
        path: paths.workers(),
        element: <UsersPage />,
      },
      {
        path: paths.customers(),
        element: <CustomersPage />,
      },
      {
        path: paths.warehousesStockMove(),
        element: <WarehouseStockMovePage />,
      },
      {
        path: paths.warehousesStock(),
        element: <WarehouseStockPage />,
      },
      {
        path: paths.products(),
        element: <ProductsPage />,
      },
      {
        path: paths.productStats(),
        element: <ProductStatsPage />,
      },
      {
        path: paths.statistics(),
        element: <StatisticsPage />,
      },
      {
        path: paths.salesStats(),
        element: <SalesStatsPage />,
      },
      {
        path: paths.stores(),
        element: <StoresPage />,
      },
      {
        path: paths.transaction(),
        element: <TransactionPage />,
      },
      {
        path: paths.sales(),
        element: <SalesPage />,
      },
      {
        path: paths.returns(),
        element: <SalesPage />,
      },
      {
        path: paths.expenses(),
        element: <ExpensesPage />,
      },

      {
        path: paths.customerSales(':customerId', ':storeId'),
        element: <CustomerSalesPage />,      },
      {
        path: paths.storeCustomers(':storeId'),
        element: <StoreCustomersPage />,      },
      {
        path: paths.suppliers(),
        element: <SuppliersPage />,      },
      {
        path: paths.customers(':id'),
        element: <CustomerDetailPage />,
      },
      {
        path: paths.missingProducts(),
        element: <MissingProductsPage />,      },
      {
        path: paths.purchaseForecast(),
        element: <PurchaseForecastPage />,
      },

      {
        path: '*',
        element: <Navigate to={paths.home()} replace />,
      },
    ],
  },
])
