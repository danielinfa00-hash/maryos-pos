import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Loading from '../components/ui/Loading'

export default function LoginPage() {
  const { login, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  if (loading) return <Loading />
  const submit = async (event) => {
    event.preventDefault(); setSubmitting(true); setError('')
    try { await login(email.trim(), password) } catch (err) { setError(err.message) } finally { setSubmitting(false) }
  }
  return <div className="login-page"><div className="login-card"><div className="login-card__brand"><img src="/logo.png" alt="Maryos POS" width="72" /><h1>Maryos POS</h1><p className="text-muted">Ingresa con tu correo y contraseña</p></div><form className="login-form" onSubmit={submit}><Input label="Correo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /><Input label="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />{error && <p className="form-error">{error}</p>}<Button type="submit" loading={submitting}>Ingresar</Button></form></div></div>
}
