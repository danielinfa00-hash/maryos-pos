import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Download, Upload, ShieldCheck } from 'lucide-react'
import * as productsService from '../services/productsService'
import * as authService from '../services/authService'
import { isSupabaseConfigured } from '../supabase/client'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Modal from '../components/ui/Modal'
import Input from '../components/ui/Input'
import Loading from '../components/ui/Loading'
import { useNotification } from '../contexts/NotificationContext'
import { useAuth } from '../contexts/AuthContext'
import { PERMISSION_DEFINITIONS, USER_ROLE } from '../utils/constants'
import { formatCurrency, formatDateTime } from '../utils/formatters'
import * as backupService from '../services/backupService'
import { fetchAuditLogs } from '../services/auditService'

export default function SettingsPage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { notify } = useNotification()
  const { users, currentUser, refreshUsers, can } = useAuth()

  const [productModal, setProductModal] = useState({ open: false, product: null, name: '', price: '', category_id: '', is_available: true })
  const [userModal, setUserModal] = useState({ open: false, user: null, full_name: '', email: '', role: USER_ROLE.GENERAL, permissions: {} })
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [auditLogs, setAuditLogs] = useState(null)

  useEffect(() => {
    async function load() {
      const [prods, cats] = await Promise.all([
        productsService.fetchProducts(),
        productsService.fetchCategories(),
      ])
      setProducts(prods)
      setCategories(cats)
      setLoading(false)
    }
    load()
  }, [])

  const toggleAvailability = async (product) => {
    await productsService.toggleProductAvailability(product.id, !product.is_available)
    notify.success(product.is_available ? 'Producto marcado como agotado' : 'Producto disponible')
    const prods = await productsService.fetchProducts()
    setProducts(prods)
  }

  const openNewProduct = () => {
    setProductModal({
      open: true,
      product: null,
      name: '',
      price: '',
      category_id: categories[0]?.id || '',
      is_available: true,
    })
  }

  const openEditProduct = (product) => {
    setProductModal({
      open: true,
      product,
      name: product.name,
      price: String(product.price),
      category_id: product.category_id,
      is_available: product.is_available,
    })
  }

  const saveProduct = async () => {
    if (!productModal.name.trim() || !productModal.price || !productModal.category_id) {
      return notify.error('Completa todos los campos')
    }
    setSaving(true)
    try {
      const data = {
        name: productModal.name.trim(),
        price: Number(productModal.price),
        category_id: productModal.category_id,
        is_available: productModal.is_available,
      }
      if (productModal.product) {
        await productsService.updateProduct(productModal.product.id, data)
        notify.success('Producto actualizado')
      } else {
        await productsService.createProduct({ ...data, sort_order: Math.floor(Date.now() / 1000) })
        notify.success('Producto creado')
      }
      setProductModal({ open: false, product: null, name: '', price: '', category_id: '', is_available: true })
      const prods = await productsService.fetchProducts()
      setProducts(prods)
    } catch (err) {
      notify.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const removeProduct = async () => {
    if (!deleteTarget) return
    setSaving(true)
    try {
      await productsService.deleteProduct(deleteTarget.id)
      setProducts((items) => items.filter((item) => item.id !== deleteTarget.id))
      setDeleteTarget(null)
      notify.success('Producto eliminado')
    } catch (err) {
      notify.error(err.message.includes('foreign key') ? 'No se puede eliminar porque el producto está en pedidos. Márcalo como agotado.' : err.message)
    } finally { setSaving(false) }
  }

  const openUser = (user = null) => setUserModal({
    open: true,
    user,
    full_name: user?.full_name || '',
    email: user?.email || '',
    role: user?.role || USER_ROLE.GENERAL,
    permissions: user?.permissions || {},
  })

  const saveUser = async () => {
    if (!userModal.full_name.trim()) return notify.error('Completa el nombre')
    if (userModal.user?.id === currentUser?.id && userModal.role !== USER_ROLE.ADMIN) return notify.error('No puedes quitarte tu propio rol de administrador')
    if (!userModal.user) return notify.error('Crea la cuenta desde Supabase Auth antes de asignarle permisos.')
    setSaving(true)
    try {
      await authService.updateUser(userModal.user.id, {
        full_name: userModal.full_name.trim(),
        role: userModal.role,
        permissions: userModal.permissions,
        is_active: userModal.user.is_active,
      })
      await refreshUsers()
      setUserModal((prev) => ({ ...prev, open: false }))
      notify.success('Usuario actualizado')
    } catch (err) { notify.error(err.message) } finally { setSaving(false) }
  }

  const toggleUser = async (user) => {
    if (user.id === currentUser?.id) return notify.error('No puedes desactivar el usuario activo')
    await authService.updateUser(user.id, { is_active: !user.is_active })
    await refreshUsers()
    notify.success('Estado del usuario actualizado')
  }

  const restoreBackup = async (event) => {
    try { await backupService.restoreBackup(event.target.files[0]); notify.success('Respaldo restaurado'); location.reload() } catch (err) { notify.error(err.message) }
  }

  if (loading) return <Loading />

  return (
    <div className="settings-page">
      <div className="page-header page-header--actions">
        <div>
          <h2>Configuración</h2>
          <p>Usuarios y gestión de productos</p>
        </div>
      </div>

      <div className="settings-grid">
        <Card><div className="settings-card-header"><h3>Seguridad y respaldo</h3></div><div className="cash-actions"><Button variant="secondary" onClick={backupService.downloadBackup}><Download size={16} /> Descargar respaldo</Button><label className="btn btn--secondary"><Upload size={16} /> Restaurar<input type="file" accept="application/json" hidden onChange={restoreBackup} /></label>{can('audit') && <Button variant="secondary" onClick={async () => setAuditLogs(await fetchAuditLogs())}><ShieldCheck size={16} /> Auditoría</Button>}</div><p className="text-muted settings-hint">El modo local sigue operativo sin internet y puede respaldarse en un archivo.</p></Card>
        {can('products') && <Card>
          <div className="settings-card-header">
            <h3>Productos</h3>
            <Button size="sm" onClick={openNewProduct}><Plus size={16} /> Nuevo</Button>
          </div>
          <div className="settings-products">
            {products.map((p) => (
              <div key={p.id} className="settings-product-row">
                <div className="settings-product-info">
                  <span className={!p.is_available ? 'text-muted' : ''}>{p.name}</span>
                  <small>{formatCurrency(p.price)} · {p.categories?.name || categories.find((c) => c.id === p.category_id)?.name || 'Sin categoría'}</small>
                </div>
                <div className="settings-product-actions">
                  <Button size="sm" variant="ghost" onClick={() => openEditProduct(p)}><Pencil size={14} /></Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(p)} title="Eliminar producto"><Trash2 size={14} /></Button>
                  <Button
                    size="sm"
                    variant={p.is_available ? 'secondary' : 'primary'}
                    onClick={() => toggleAvailability(p)}
                  >
                    {p.is_available ? 'Agotado' : 'Disponible'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>}

        {can('users') && <Card>
          <div className="settings-card-header">
            <h3>Usuarios y permisos</h3>
            {!isSupabaseConfigured && <Button size="sm" onClick={() => openUser()}><Plus size={16} /> Nuevo</Button>}
          </div>
          <div className="settings-products">
            {users.map((user) => (
              <div key={user.id} className="settings-product-row">
                <div className="settings-product-info">
                  <span className={!user.is_active ? 'text-muted' : ''}>{user.full_name}</span>
                  <small>{user.email} · {user.role === USER_ROLE.ADMIN ? 'Administrador' : 'Usuario general'}</small>
                </div>
                <div className="settings-product-actions">
                  <Button size="sm" variant="ghost" onClick={() => openUser(user)}><Pencil size={14} /></Button>
                  <Button size="sm" variant={user.is_active ? 'secondary' : 'primary'} onClick={() => toggleUser(user)}>{user.is_active ? 'Desactivar' : 'Activar'}</Button>
                </div>
              </div>
            ))}
          </div>
        </Card>}
      </div>

      <Modal
        isOpen={productModal.open}
        onClose={() => setProductModal({ open: false, product: null, name: '', price: '', category_id: '', is_available: true })}
        title={productModal.product ? 'Editar producto' : 'Nuevo producto'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setProductModal({ open: false, product: null, name: '', price: '', category_id: '', is_available: true })}>Cancelar</Button>
            <Button onClick={saveProduct} loading={saving}>{productModal.product ? 'Guardar' : 'Crear'}</Button>
          </>
        }
      >
        <Input label="Nombre" value={productModal.name} onChange={(e) => setProductModal((p) => ({ ...p, name: e.target.value }))} placeholder="Nombre del producto" />
        <Input label="Precio (COP)" type="number" value={productModal.price} onChange={(e) => setProductModal((p) => ({ ...p, price: e.target.value }))} placeholder="10000" />
        <div className="form-field">
          <label className="form-label">Categoría</label>
          <select value={productModal.category_id} onChange={(e) => setProductModal((p) => ({ ...p, category_id: e.target.value }))} className="form-input">
            {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
        </div>
      </Modal>

      <Modal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Eliminar producto" footer={<><Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" onClick={removeProduct} disabled={saving}>{saving ? 'Eliminando...' : 'Eliminar'}</Button></>}>
        <p>¿Eliminar <strong>{deleteTarget?.name}</strong> del catálogo? Esta acción no afecta las facturas ya registradas.</p>
      </Modal>

      <Modal isOpen={userModal.open} onClose={() => setUserModal((prev) => ({ ...prev, open: false }))} title={userModal.user ? 'Editar usuario' : 'Nuevo usuario'} footer={<><Button variant="secondary" onClick={() => setUserModal((prev) => ({ ...prev, open: false }))}>Cancelar</Button><Button onClick={saveUser} disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button></>}>
        <Input label="Nombre" value={userModal.full_name} onChange={(e) => setUserModal((prev) => ({ ...prev, full_name: e.target.value }))} />
        {!isSupabaseConfigured && <Input label="Correo" type="email" value={userModal.email} onChange={(e) => setUserModal((prev) => ({ ...prev, email: e.target.value }))} />}
        <div className="form-field"><label className="form-label">Rol</label><select className="form-input" value={userModal.role} onChange={(e) => setUserModal((prev) => ({ ...prev, role: e.target.value }))}><option value={USER_ROLE.ADMIN}>Administrador</option><option value={USER_ROLE.GENERAL}>Usuario general</option></select></div>
        {userModal.role === USER_ROLE.GENERAL && <div className="permissions-grid">
          {PERMISSION_DEFINITIONS.map((permission) => <label key={permission.key} className="permission-option"><input type="checkbox" checked={Boolean(userModal.permissions[permission.key])} onChange={(e) => setUserModal((prev) => ({ ...prev, permissions: { ...prev.permissions, [permission.key]: e.target.checked } }))} /><span>{permission.label}</span></label>)}
        </div>}
        {userModal.role === USER_ROLE.ADMIN && <p className="text-muted">El administrador tiene acceso completo a todos los módulos.</p>}
      </Modal>
      <Modal isOpen={Boolean(auditLogs)} onClose={() => setAuditLogs(null)} title="Auditoría reciente"><div className="audit-list">{auditLogs?.length ? auditLogs.map((log) => <div key={log.id} className="settings-product-row"><div className="settings-product-info"><strong>{log.action}</strong><small>{log.entity_type} · {log.users?.full_name || 'Sistema'}</small></div><small>{formatDateTime(log.created_at)}</small></div>) : <p className="text-muted">Aún no hay eventos registrados.</p>}</div></Modal>
    </div>
  )
}
