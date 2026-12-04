import React, { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { Shield, MessageSquare, Files, LogOut, Sun, Moon, Building2 } from 'lucide-react'
import { IconTile } from '../ui/IconTile'
import { useTheme } from '../ui/useTheme'

function getTimeGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export const Layout: React.FC = () => {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const location = useLocation()
  const isAdmin = Boolean(user?.roles?.includes('admin'))

  useEffect(() => {
    if (location.pathname.startsWith('/documents')) {
      document.title = 'Documents — VaultRAG'
    } else if (location.pathname.startsWith('/admin')) {
      document.title = 'Trust Center — VaultRAG'
    } else {
      document.title = 'Query & Chat — VaultRAG'
    }
  }, [location.pathname])

  const greetingName = user?.email ? user.email.split('@')[0] : ''

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop Sidebar Navigation */}
      <aside className="app-sidebar" aria-label="Workspace Navigation">
        <div className="sidebar-brand-area">
          <Link to="/chat" className="header-brand">
            <IconTile icon={Shield} hue="blue" size={18} boxSize={36} />
            <span className="brand-wordmark">VaultRAG</span>
          </Link>
        </div>

        <nav className="sidebar-nav-list">
          <NavLink
            to="/chat"
            className={({ isActive }) => `sidebar-nav-item nav-hue-blue ${isActive ? 'active' : ''}`}
          >
            <IconTile icon={MessageSquare} hue="blue" size={17} boxSize={34} />
            <span>Query &amp; Chat</span>
          </NavLink>

          <NavLink
            to="/documents"
            className={({ isActive }) => `sidebar-nav-item nav-hue-aqua ${isActive ? 'active' : ''}`}
          >
            <IconTile icon={Files} hue="aqua" size={17} boxSize={34} />
            <span>Documents</span>
          </NavLink>

          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `sidebar-nav-item nav-hue-green ${isActive ? 'active' : ''}`}
              data-testid="nav-link-admin"
            >
              <IconTile icon={Shield} hue="green" size={17} boxSize={34} />
              <span>Trust Center</span>
            </NavLink>
          )}
        </nav>

        {user && (
          <div className="sidebar-user-footer">
            <div className="sidebar-tenant-card">
              <Building2 size={14} className="tenant-card-icon" />
              <div>
                <span className="tenant-card-label">Workspace</span>
                <strong data-testid="user-tenant">{user.tenant_id}</strong>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="app-main-column">
        <header className="app-header">
          <div className="header-left-group">
            <Link to="/chat" className="header-brand mobile-only-brand">
              <IconTile icon={Shield} hue="blue" size={16} boxSize={32} />
              <span className="brand-wordmark">VaultRAG</span>
            </Link>
            <div className="header-greeting">
              <span className="greeting-text">
                {getTimeGreeting()}
                {greetingName ? `, ${greetingName}` : ''}
              </span>
            </div>
          </div>

          <div className="header-user-meta">
            <button
              type="button"
              className="btn-theme-toggle"
              onClick={toggleTheme}
              data-testid="btn-theme-toggle"
              aria-label={theme === 'light' ? 'Switch to dim theme' : 'Switch to light theme'}
              title={theme === 'light' ? 'Switch to soft dim theme' : 'Switch to bright light theme'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span className="theme-toggle-label">{theme === 'light' ? 'Dim' : 'Light'}</span>
            </button>

            {user && (
              <>
                <span className="user-email-text" data-testid="user-email">
                  {user.email}
                </span>

                <div className="roles-badge-container">
                  {user.roles.map((r) => (
                    <span key={r} className="role-badge" data-testid={`role-${r}`}>
                      {r}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={logout}
                  className="btn-logout"
                  title="Sign out of your session"
                  data-testid="btn-logout"
                >
                  <LogOut size={15} />
                  <span>Logout</span>
                </button>
              </>
            )}
          </div>
        </header>

        <main id="main-content" className="main-content route-fade-in" key={location.pathname}>
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< 768px) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <NavLink
          to="/chat"
          className={({ isActive }) => `mobile-nav-item nav-hue-blue ${isActive ? 'active' : ''}`}
        >
          <MessageSquare size={18} />
          <span>Chat</span>
        </NavLink>
        <NavLink
          to="/documents"
          className={({ isActive }) => `mobile-nav-item nav-hue-aqua ${isActive ? 'active' : ''}`}
        >
          <Files size={18} />
          <span>Docs</span>
        </NavLink>
        {isAdmin && (
          <NavLink
            to="/admin"
            className={({ isActive }) => `mobile-nav-item nav-hue-green ${isActive ? 'active' : ''}`}
          >
            <Shield size={18} />
            <span>Trust</span>
          </NavLink>
        )}
      </nav>
    </div>
  )
}
