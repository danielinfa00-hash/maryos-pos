import { Navigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import Loading from '../ui/Loading'

export default function ProtectedRoute({ children, permission }) {
  const { loading, currentUser, can } = useAuth()
  if (loading) return <Loading />
  if (!currentUser || !can(permission)) return <Navigate to="/" replace />
  return children
}
