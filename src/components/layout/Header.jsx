import { useEffect, useState } from 'react'
import { Menu, Sun, Moon, LogOut, WifiOff } from 'lucide-react'
import { useTheme } from '../../contexts/ThemeContext'
import { useAuth } from '../../contexts/AuthContext'

export default function Header({ onMenuClick, title }) {
  const { isDark, toggleTheme } = useTheme()
  const { currentUser, logout } = useAuth()
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => { const update = () => setOnline(navigator.onLine); addEventListener('online', update); addEventListener('offline', update); return () => { removeEventListener('online', update); removeEventListener('offline', update) } }, [])

  return (
    <header className="header">
      <div className="header__left">
        <button className="header__menu-btn" onClick={onMenuClick} aria-label="Menú">
          <Menu size={22} />
        </button>
        <h1 className="header__title">{title}</h1>
      </div>

      <div className="header__right">
        {!online && <span className="offline-badge"><WifiOff size={15} /> Sin conexión</span>}
        <div className="header__user"><small>Usuario activo</small><strong>{currentUser?.full_name}</strong></div>
        <button className="header__icon-btn" onClick={toggleTheme} aria-label="Cambiar tema">
          {isDark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <button className="header__icon-btn" onClick={logout} aria-label="Cerrar sesión"><LogOut size={20} /></button>
      </div>
    </header>
  )
}
