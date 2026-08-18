/**
 * Servicio de ventas y facturación.
 * Genera facturas, descuenta inventario y cierra pedidos.
 */
import { supabase, isSupabaseConfigured, handleSupabaseError } from '../supabase/client'
import {
  getLocalTable,
  insertLocal,
  getLocalData,
  setLocalData,
  nextInvoiceNumber,
  generateId,
} from './localStorage'
import { ORDER_STATUS, PAYMENT_METHOD } from '../utils/constants'
import { calculateChange } from '../utils/formatters'
import { closeTable } from './tablesService'
import { deductInventoryForSale } from './inventoryService'
import { restoreInventoryForSale } from './inventoryService'
import { recordAudit } from './auditService'

/** Procesa el cobro de una mesa y genera factura */
export async function processSale({
  order,
  table,
  paymentMethod,
  cashReceived = 0,
  transferAmount = 0,
  discountAmount = 0,
  tipAmount = 0,
  userId = null,
  isDelivery = false,
  deliveryFee = 0,
}) {
  const items = order.order_items || []
  const subtotal = Number(order.subtotal) || 0
  const appliedDeliveryFee = isDelivery ? Number(deliveryFee || 0) : Number(order.delivery_fee || 0)
  const orderTotal = (Number(order.total) || subtotal) + (isDelivery ? appliedDeliveryFee : 0)
  const total = Math.max(0, orderTotal - Number(discountAmount || 0) + Number(tipAmount || 0))
  const changeAmount =
    [PAYMENT_METHOD.CASH, PAYMENT_METHOD.MIXED].includes(paymentMethod)
      ? calculateChange(paymentMethod === PAYMENT_METHOD.MIXED ? total - transferAmount : total, cashReceived)
      : 0

  const saleRecord = {
    table_id: table?.id || null,
    order_id: order.id,
    payment_method: paymentMethod,
    subtotal,
    total,
    order_type: isDelivery ? 'domicilio' : (order.order_type || 'mesa'),
    customer_name: '',
    delivery_fee: appliedDeliveryFee,
    discount_amount: Number(discountAmount) || 0,
    tip_amount: Number(tipAmount) || 0,
    user_id: userId,
    transfer_amount: paymentMethod === PAYMENT_METHOD.TRANSFER ? total : paymentMethod === PAYMENT_METHOD.MIXED ? transferAmount : 0,
    cash_received: [PAYMENT_METHOD.CASH, PAYMENT_METHOD.MIXED].includes(paymentMethod) ? cashReceived : null,
    change_amount: [PAYMENT_METHOD.CASH, PAYMENT_METHOD.MIXED].includes(paymentMethod) ? changeAmount : null,
    status: 'paid',
    created_at: new Date().toISOString(),
  }

  let sale

  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('sales')
      .insert(saleRecord)
      .select()
      .single()

    if (error) handleSupabaseError(error, 'processSale')
    sale = data

    const saleItems = items.map((item) => ({
      sale_id: sale.id,
      product_id: item.product_id,
      product_name: item.product_name,
      unit_price: item.unit_price,
      quantity: item.quantity,
      subtotal: item.subtotal,
      notes: item.notes,
    }))

    await supabase.from('sale_items').insert(saleItems)

    await supabase
      .from('orders')
      .update({ status: ORDER_STATUS.PAID, closed_at: new Date().toISOString() })
      .eq('id', order.id)
  } else {
    const invoiceNumber = nextInvoiceNumber()
    sale = insertLocal('sales', {
      ...saleRecord,
      id: generateId('sale'),
      invoice_number: invoiceNumber,
    })

    items.forEach((item) => {
      insertLocal('sale_items', {
        id: generateId('si'),
        sale_id: sale.id,
        product_id: item.product_id,
        product_name: item.product_name,
        unit_price: item.unit_price,
        quantity: item.quantity,
        subtotal: item.subtotal,
        notes: item.notes,
      })
    })

    const data = getLocalData()
    const orderIdx = data.orders.findIndex((o) => o.id === order.id)
    if (orderIdx >= 0) {
      data.orders[orderIdx].status = ORDER_STATUS.PAID
      data.orders[orderIdx].closed_at = new Date().toISOString()
    }
    setLocalData(data)
  }

  // Descuenta ingredientes según recetas
  await deductInventoryForSale(items)

  // Libera la mesa
  if (table?.id) await closeTable(table.id)
  await recordAudit('sale.created', 'sale', sale.id, { total, paymentMethod }, userId)

  return { sale, changeAmount }
}

export async function voidSale(saleId, reason, userId = null) {
  const detail = await fetchSaleById(saleId)
  if (!detail || detail.status !== 'paid') throw new Error('La venta ya fue anulada o no existe')
  if (isSupabaseConfigured) {
    const { error } = await supabase.from('sales').update({ status: 'cancelled', void_reason: reason, voided_at: new Date().toISOString(), voided_by: userId }).eq('id', saleId)
    if (error) handleSupabaseError(error, 'voidSale')
  } else {
    const data = getLocalData()
    const index = data.sales.findIndex((sale) => sale.id === saleId)
    data.sales[index] = { ...data.sales[index], status: 'cancelled', void_reason: reason, voided_at: new Date().toISOString(), voided_by: userId }
    setLocalData(data)
  }
  await restoreInventoryForSale(detail.sale_items || [])
  await recordAudit('sale.voided', 'sale', saleId, { reason, total: detail.total }, userId)
  return true
}

/** Obtiene ventas con filtros de fecha */
export async function fetchSales({ startDate, endDate, searchInvoice = '', includeCancelled = false } = {}) {
  if (isSupabaseConfigured) {
    let query = supabase
      .from('sales')
      .select('*, restaurant_tables(name)')
      .order('created_at', { ascending: false })

    if (!includeCancelled) query = query.eq('status', 'paid')

    if (startDate) query = query.gte('created_at', startDate)
    if (endDate) query = query.lte('created_at', endDate)

    const { data, error } = await query
    if (error) handleSupabaseError(error, 'fetchSales')

    let result = data || []
    if (includeCancelled && result.some((sale) => sale.voided_by)) {
      const { data: users } = await supabase.from('users').select('id, full_name')
      result = result.map((sale) => ({ ...sale, voided_user: users?.find((user) => user.id === sale.voided_by) }))
    }

    if (searchInvoice) {
      return result.filter((s) =>
        String(s.invoice_number).includes(searchInvoice)
      )
    }
    return result
  }

  let sales = getLocalTable('sales').filter((s) => includeCancelled || s.status === 'paid')

  if (startDate) {
    sales = sales.filter((s) => new Date(s.created_at) >= new Date(startDate))
  }
  if (endDate) {
    sales = sales.filter((s) => new Date(s.created_at) <= new Date(endDate))
  }
  if (searchInvoice) {
    sales = sales.filter((s) =>
      String(s.invoice_number).includes(searchInvoice)
    )
  }

  const users = getLocalTable('users')
  return sales.map((sale) => ({ ...sale, voided_user: users.find((user) => user.id === sale.voided_by) })).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
}

/** Obtiene detalle completo de una factura */
export async function fetchSaleById(saleId) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('sales')
      .select('*, sale_items(*), restaurant_tables(name)')
      .eq('id', saleId)
      .single()

    if (error) handleSupabaseError(error, 'fetchSaleById')
    return data
  }

  const sale = getLocalTable('sales').find((s) => s.id === saleId)
  if (!sale) return null

  const items = getLocalTable('sale_items').filter((i) => i.sale_id === saleId)
  const table = getLocalTable('restaurant_tables').find((t) => t.id === sale.table_id)
  return { ...sale, sale_items: items, restaurant_tables: table }
}

/** Estadísticas de ventas por rango */
export async function fetchSalesStats(startDate, endDate) {
  const sales = await fetchSales({ startDate, endDate })

  const stats = {
    totalSales: sales.length,
    totalAmount: sales.reduce((sum, s) => sum + Number(s.total), 0),
    cashAmount: sales
      .reduce((sum, s) => sum + (s.payment_method === PAYMENT_METHOD.CASH ? Number(s.total) : s.payment_method === PAYMENT_METHOD.MIXED ? Number(s.total) - Number(s.transfer_amount || 0) : 0), 0),
    transferAmount: sales
      .reduce((sum, s) => sum + (s.payment_method === PAYMENT_METHOD.TRANSFER ? Number(s.total) : s.payment_method === PAYMENT_METHOD.MIXED ? Number(s.transfer_amount || 0) : 0), 0),
  }

  return stats
}

/** Top productos más vendidos */
export async function fetchTopProducts(startDate, endDate, limit = 10) {
  const sales = await fetchSales({ startDate, endDate })
  const saleIds = sales.map((s) => s.id)

  let allItems = []

  if (isSupabaseConfigured) {
    if (saleIds.length === 0) return []
    const { data } = await supabase
      .from('sale_items')
      .select('*')
      .in('sale_id', saleIds)

    allItems = data || []
  } else {
    allItems = getLocalTable('sale_items').filter((i) => saleIds.includes(i.sale_id))
  }

  const productMap = {}
  allItems.forEach((item) => {
    const key = item.product_name
    if (!productMap[key]) {
      productMap[key] = { name: key, quantity: 0, total: 0 }
    }
    productMap[key].quantity += item.quantity
    productMap[key].total += Number(item.subtotal)
  })

  return Object.values(productMap)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, limit)
}

/** Ventas agrupadas por día para gráficas */
export async function fetchSalesByDay(startDate, endDate) {
  const sales = await fetchSales({ startDate, endDate })
  const dayMap = {}

  sales.forEach((sale) => {
    const day = new Date(sale.created_at).toLocaleDateString('es-CO')
    if (!dayMap[day]) dayMap[day] = { date: day, total: 0, count: 0 }
    dayMap[day].total += Number(sale.total)
    dayMap[day].count += 1
  })

  return Object.values(dayMap)
}

export async function fetchSalesByHour(startDate, endDate) {
  const sales = await fetchSales({ startDate, endDate })
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour: `${String(hour).padStart(2, '0')}:00`, total: 0, count: 0 }))
  sales.forEach((sale) => { const item = hours[new Date(sale.created_at).getHours()]; item.total += Number(sale.total); item.count += 1 })
  return hours.filter((item) => item.count > 0)
}

export async function fetchProfitability(startDate, endDate) {
  const [top, recipesResult, recipeItemsResult, inventoryResult] = await Promise.all([
    fetchTopProducts(startDate, endDate, 100),
    isSupabaseConfigured ? supabase.from('recipes').select('*') : Promise.resolve({ data: getLocalTable('recipes') }),
    isSupabaseConfigured ? supabase.from('recipe_items').select('*') : Promise.resolve({ data: getLocalTable('recipe_items') }),
    isSupabaseConfigured ? supabase.from('inventory_items').select('*') : Promise.resolve({ data: getLocalTable('inventory_items') }),
  ])
  const products = await import('./productsService').then((service) => service.fetchProducts())
  const recipes = recipesResult.data || [], recipeItems = recipeItemsResult.data || [], inventory = inventoryResult.data || []
  const rows = top.map((row) => {
    const product = products.find((item) => item.name === row.name)
    const recipe = recipes.find((item) => item.product_id === product?.id)
    const unitCost = recipeItems.filter((item) => item.recipe_id === recipe?.id).reduce((sum, item) => sum + Number(item.quantity) * Number(inventory.find((inv) => inv.id === item.inventory_item_id)?.cost_per_unit || 0), 0)
    const cost = unitCost * row.quantity
    return { ...row, cost, profit: row.total - cost }
  })
  return { rows: rows.sort((a, b) => b.profit - a.profit).slice(0, 10), totalCost: rows.reduce((sum, row) => sum + row.cost, 0), totalProfit: rows.reduce((sum, row) => sum + row.profit, 0) }
}
