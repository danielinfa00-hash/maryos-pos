/**
 * Constantes globales del sistema Maryos POS.
 * Centralizar valores evita errores de tipeo y facilita mantenimiento.
 */

// Estados de mesa
export const TABLE_STATUS = {
  FREE: 'libre',
  OCCUPIED: 'ocupada',
  BILL_REQUESTED: 'cuenta_solicitada',
}

export const TABLE_STATUS_LABELS = {
  libre: 'Libre',
  ocupada: 'Ocupada',
  cuenta_solicitada: 'Cuenta solicitada',
}

// Estados de pedido / cocina
export const ORDER_STATUS = {
  PENDING: 'pendiente',
  PREPARING: 'preparando',
  DELIVERED: 'entregado',
  PAID: 'cobrado',
}

export const ORDER_STATUS_LABELS = {
  pendiente: 'Pendiente',
  preparando: 'Preparando',
  entregado: 'Entregado',
  cobrado: 'Cobrado',
}

// Métodos de pago
export const PAYMENT_METHOD = {
  CASH: 'efectivo',
  TRANSFER: 'transferencia',
  MIXED: 'mixto',
}

export const PAYMENT_METHOD_LABELS = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  mixto: 'Mixto',
}

export const USER_ROLE = {
  ADMIN: 'administrador',
  GENERAL: 'general',
}

export const ORDER_TYPE = { TABLE: 'mesa', TAKEOUT: 'para_llevar', DELIVERY: 'domicilio' }
export const ORDER_TYPE_LABELS = { mesa: 'Mesa', para_llevar: 'Para llevar', domicilio: 'Domicilio' }

export const PERMISSION_DEFINITIONS = [
  { key: 'dashboard', label: 'Ver dashboard' },
  { key: 'tables', label: 'Gestionar mesas y pedidos' },
  { key: 'kitchen', label: 'Gestionar cocina' },
  { key: 'inventory', label: 'Gestionar inventario' },
  { key: 'recipes', label: 'Gestionar recetas' },
  { key: 'sales_history', label: 'Ver historial de ventas' },
  { key: 'cash', label: 'Gestionar caja' },
  { key: 'statistics', label: 'Ver estadísticas' },
  { key: 'products', label: 'Gestionar productos' },
  { key: 'users', label: 'Gestionar usuarios y permisos' },
  { key: 'discounts', label: 'Aplicar descuentos y cortesías' },
  { key: 'void_sales', label: 'Anular ventas' },
  { key: 'audit', label: 'Ver auditoría' },
]

// Movimientos de inventario
export const INVENTORY_MOVEMENT = {
  ENTRY: 'entrada',
  SALE: 'venta',
  ADJUSTMENT: 'ajuste',
  LOSS: 'perdida',
}

// Movimientos de caja
export const CASH_MOVEMENT = {
  INCOME: 'ingreso',
  EXPENSE: 'egreso',
}

// Rutas de navegación
export const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: 'LayoutDashboard', permission: 'dashboard' },
  { path: '/mesas', label: 'Mesas', icon: 'UtensilsCrossed', permission: 'tables' },
  { path: '/ventas', label: 'Ventas', icon: 'ShoppingCart', permission: 'kitchen' },
  { path: '/inventario', label: 'Inventario', icon: 'Package', permission: 'inventory' },
  { path: '/recetas', label: 'Recetas', icon: 'BookOpen', permission: 'recipes' },
  { path: '/historial', label: 'Historial de Ventas', icon: 'History', permission: 'sales_history' },
  { path: '/caja', label: 'Caja', icon: 'Wallet', permission: 'cash' },
  { path: '/estadisticas', label: 'Estadísticas', icon: 'BarChart3', permission: 'statistics' },
  { path: '/configuracion', label: 'Configuración', icon: 'Settings', permission: ['products', 'users'] },
]

// Ancho de ticket térmico ESC/POS (58mm)
export const TICKET_WIDTH_MM = 58
