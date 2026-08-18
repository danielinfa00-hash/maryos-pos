import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import { NotificationProvider } from './contexts/NotificationContext'
import { TablesProvider } from './contexts/TablesContext'
import MainLayout from './layouts/MainLayout'
import Loading from './components/ui/Loading'
import ProtectedRoute from './components/auth/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import { useAuth } from './contexts/AuthContext'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const TablesPage = lazy(() => import('./pages/TablesPage'))
const TableOrderPage = lazy(() => import('./pages/TableOrderPage'))
const SalesPage = lazy(() => import('./pages/SalesPage'))
const InventoryPage = lazy(() => import('./pages/InventoryPage'))
const RecipesPage = lazy(() => import('./pages/RecipesPage'))
const SalesHistoryPage = lazy(() => import('./pages/SalesHistoryPage'))
const CashPage = lazy(() => import('./pages/CashPage'))
const StatisticsPage = lazy(() => import('./pages/StatisticsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function SuspenseWrapper({ children }) {
  return <Suspense fallback={<Loading />}>{children}</Suspense>
}

function Secured({ permission, children }) {
  return <ProtectedRoute permission={permission}><SuspenseWrapper>{children}</SuspenseWrapper></ProtectedRoute>
}

export default function App() {
  const { currentUser, loading } = useAuth()
  if (loading) return <Loading />
  if (!currentUser) return <LoginPage />
  return (
    <BrowserRouter>
      <ThemeProvider>
        <NotificationProvider>
          <TablesProvider>
            <Routes>
              <Route element={<MainLayout />}>
                <Route index element={<Secured permission="dashboard"><DashboardPage /></Secured>} />
                <Route path="mesas" element={<Secured permission="tables"><TablesPage /></Secured>} />
                <Route path="mesas/:tableId" element={<Secured permission="tables"><TableOrderPage /></Secured>} />
                <Route path="pedidos/:orderId" element={<Secured permission="tables"><TableOrderPage /></Secured>} />
                <Route path="ventas" element={<Secured permission="kitchen"><SalesPage /></Secured>} />
                <Route path="inventario" element={<Secured permission="inventory"><InventoryPage /></Secured>} />
                <Route path="recetas" element={<Secured permission="recipes"><RecipesPage /></Secured>} />
                <Route path="historial" element={<Secured permission="sales_history"><SalesHistoryPage /></Secured>} />
                <Route path="caja" element={<Secured permission="cash"><CashPage /></Secured>} />
                <Route path="estadisticas" element={<Secured permission="statistics"><StatisticsPage /></Secured>} />
                <Route path="configuracion" element={<Secured permission={['products', 'users']}><SettingsPage /></Secured>} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </TablesProvider>
        </NotificationProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
