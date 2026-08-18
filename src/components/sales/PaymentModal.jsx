/**
 * Modal de cobro / facturación.
 * Soporta efectivo (con cambio) y transferencia.
 */
import { useEffect, useState } from 'react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Input from '../ui/Input'
import { PAYMENT_METHOD, PAYMENT_METHOD_LABELS } from '../../utils/constants'
import { formatCurrency, calculateChange } from '../../utils/formatters'
import { useAuth } from '../../contexts/AuthContext'

export default function PaymentModal({ isOpen, onClose, total, onConfirm, loading }) {
  const [method, setMethod] = useState(PAYMENT_METHOD.CASH)
  const [cashReceived, setCashReceived] = useState('')
  const [transferAmount, setTransferAmount] = useState('')
  const [discountAmount, setDiscountAmount] = useState('')
  const [tipAmount, setTipAmount] = useState('')
  const [splitCount, setSplitCount] = useState('1')
  const [isDelivery, setIsDelivery] = useState(false)
  const [deliveryFee, setDeliveryFee] = useState('')
  const { can } = useAuth()

  useEffect(() => {
    if (isOpen) {
      setMethod(PAYMENT_METHOD.CASH)
      setCashReceived('')
      setTransferAmount('')
      setDiscountAmount('')
      setTipAmount('')
      setSplitCount('1')
      setIsDelivery(false)
      setDeliveryFee('')
    }
  }, [isOpen])

  const finalTotal = Math.max(0, Number(total) + (isDelivery ? Number(deliveryFee || 0) : 0) - Number(discountAmount || 0) + Number(tipAmount || 0))
  const transfer = Number(transferAmount) || 0
  const cashDue = method === PAYMENT_METHOD.MIXED ? Math.max(finalTotal - transfer, 0) : finalTotal
  const change = calculateChange(cashDue, cashReceived)
  const canConfirm =
    method === PAYMENT_METHOD.TRANSFER ||
    (method === PAYMENT_METHOD.CASH && Number(cashReceived) >= finalTotal) ||
    (method === PAYMENT_METHOD.MIXED && transfer > 0 && transfer < finalTotal && Number(cashReceived) >= cashDue)

  const handleConfirm = () => {
    if (loading) return
    onConfirm({
      paymentMethod: method,
      transferAmount: method === PAYMENT_METHOD.TRANSFER ? finalTotal : method === PAYMENT_METHOD.MIXED ? transfer : 0,
      cashReceived: [PAYMENT_METHOD.CASH, PAYMENT_METHOD.MIXED].includes(method) ? Number(cashReceived) : 0,
      discountAmount: Number(discountAmount) || 0,
      tipAmount: Number(tipAmount) || 0,
      isDelivery,
      deliveryFee: isDelivery ? Number(deliveryFee) || 0 : 0,
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cobrar mesa"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleConfirm} disabled={!canConfirm || loading}>
            {loading ? 'Procesando...' : 'Confirmar cobro'}
          </Button>
        </>
      }
    >
      <div className="payment-modal">
        <div className="payment-modal__total">
          <span>Total a pagar</span>
          <strong>{formatCurrency(finalTotal)}</strong>
        </div>

        <div className="payment-adjustments">{can('discounts') && <Input label="Descuento / cortesía" type="number" min={0} max={total} value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} />}<Input label="Propina" type="number" min={0} value={tipAmount} onChange={(e) => setTipAmount(e.target.value)} /></div>
        <label className="delivery-payment-option"><input type="checkbox" checked={isDelivery} onChange={(e) => setIsDelivery(e.target.checked)} /><span><strong>Es domicilio</strong><small>Agregar el costo del domicilio a esta venta</small></span></label>
        {isDelivery && <Input label="Costo del domicilio" type="number" min={0} value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} placeholder="0" />}
        <div className="payment-adjustments"><Input label="Dividir cuenta entre" type="number" min={1} max={20} value={splitCount} onChange={(e) => setSplitCount(e.target.value)} /><div className="payment-modal__change"><span>Por persona</span><strong>{formatCurrency(finalTotal / Math.max(1, Number(splitCount) || 1))}</strong></div></div>

        <div className="payment-modal__methods">
          {Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => (
            <button
              key={key}
              className={`payment-method ${method === key ? 'active' : ''}`}
              onClick={() => setMethod(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {method === PAYMENT_METHOD.MIXED && (
          <div className="payment-modal__cash">
            <Input label="Monto por transferencia" type="number" min={0} max={finalTotal} value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} placeholder="0" />
            <div className="payment-modal__change">
              <span>Restante en efectivo</span>
              <strong>{formatCurrency(cashDue)}</strong>
            </div>
          </div>
        )}

        {[PAYMENT_METHOD.CASH, PAYMENT_METHOD.MIXED].includes(method) && (
          <div className="payment-modal__cash">
            <Input
              label={method === PAYMENT_METHOD.MIXED ? 'Efectivo recibido' : 'Valor recibido'}
              type="number"
              min={0}
              value={cashReceived}
              onChange={(e) => setCashReceived(e.target.value)}
              placeholder="0"
            />
            <div className="payment-modal__change">
              <span>Cambio</span>
              <strong>{formatCurrency(change)}</strong>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
