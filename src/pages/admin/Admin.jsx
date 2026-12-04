import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import logoImage from '../../assets/fabrics/logo.png'
import { useAuth } from '../../contexts/useAuth.js'
import { adminRequest } from './api.js'

const sections = [
  { id: 'dashboard', label: 'Dashboard', icon: '⌂' },
  { id: 'orders', label: 'Orders', icon: '▣' },
  { id: 'fabrics', label: 'Fabrics', icon: '▧' },
  { id: 'users', label: 'Users', icon: '♙' },
  { id: 'sales', label: 'Sales Overview', icon: '▥' },
  { id: 'messages', label: 'Messages', icon: '▤' },
  { id: 'settings', label: 'Settings', icon: '⚙' },
]

function AdminSidebar({ activeSection, user, onSignOut, isOpen, onClose, messagesUnread }) {
  return (
    <aside id="admin-sidebar" className={`admin-sidebar${isOpen ? ' is-open' : ''}`}>
      <Link to="/" className="admin-brand" aria-label="Klaus Apparel home">
        <img src={logoImage} alt="Klaus Apparel" />
      </Link>
      <button type="button" className="admin-sidebar-close" aria-label="Close admin navigation" onClick={onClose}>×</button>

      <div className="admin-profile">
        <div className="admin-avatar" aria-hidden="true">{(user.name || 'A').slice(0, 1).toUpperCase()}</div>
        <div>
          <strong>{user.name || 'Admin'}</strong>
          <span>{user.phone || 'Administrator'}</span>
        </div>
      </div>

      <nav className="admin-navigation" aria-label="Admin navigation">
        {sections.map((section) => (
          <NavLink
            to={`/admin/${section.id}`}
            end
            className={`admin-nav-item${activeSection === section.id ? ' active' : ''}`}
            key={section.id}
            onClick={onClose}
          >
            <span className="admin-nav-icon" aria-hidden="true">{section.icon}</span>
            <span>{section.label}</span>
            {section.id === 'messages' && messagesUnread > 0 && (
              <span className="admin-nav-badge">{messagesUnread > 99 ? '99+' : messagesUnread}</span>
            )}
          </NavLink>
        ))}
        <button type="button" className="admin-nav-item admin-logout" onClick={onSignOut}>
          <span className="admin-nav-icon" aria-hidden="true">⇥</span>
          <span>Logout</span>
        </button>
      </nav>

      <div className="admin-sidebar-pattern" aria-hidden="true" />
    </aside>
  )
}

export default function Admin() {
  const { user, loading: authLoading, signOut } = useAuth()
  const { pathname } = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [messagesUnread, setMessagesUnread] = useState(0)
  const activeSection = sections.find((section) => pathname === `/admin/${section.id}`)?.id || 'dashboard'
  const pageTitle = sections.find((section) => section.id === activeSection)?.label || 'Dashboard'

  useEffect(() => {
    if (!user?.isAdmin) return undefined

    let active = true
    async function refreshUnreadCount() {
      try {
        const payload = await adminRequest('/admin/messages')
        if (active) setMessagesUnread(payload.stats?.unread || 0)
      } catch (error) {
        console.error('Unable to refresh admin message count', error)
      }
    }

    refreshUnreadCount()
    const intervalId = window.setInterval(refreshUnreadCount, 30000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [user?.id, user?.isAdmin])

  useEffect(() => {
    if (!sidebarOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [sidebarOpen])

  if (authLoading) {
    return <main className="admin-gate"><p role="status">Checking admin access…</p></main>
  }

  if (!user) {
    return (
      <main className="admin-gate">
        <h1>Admin sign-in required</h1>
        <p>Sign in with the phone number and password created for an administrator account.</p>
        <Link to="/admin/login">Go to admin sign in</Link>
        <Link to="/signin">Sign in with an authorized Google account</Link>
      </main>
    )
  }

  if (!user.isAdmin) {
    return (
      <main className="admin-gate">
        <h1>Admin access required</h1>
        <p>This account does not have administrator access.</p>
        <Link to="/">Return to the store</Link>
      </main>
    )
  }

  if (pathname === '/admin' || pathname === '/admin/') {
    return <Navigate to="/admin/dashboard" replace />
  }

  return (
    <main className="admin-shell">
      <AdminSidebar
        activeSection={activeSection}
        user={user}
        messagesUnread={messagesUnread}
        onSignOut={() => { setSidebarOpen(false); signOut() }}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label="Close admin navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <section className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-heading-group">
            <button
              type="button"
              className="admin-menu-toggle"
              aria-label={sidebarOpen ? 'Close admin navigation' : 'Open admin navigation'}
              aria-expanded={sidebarOpen}
              aria-controls="admin-sidebar"
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <span aria-hidden="true">{sidebarOpen ? '×' : '☰'}</span>
            </button>
            <div>
              <h1>{activeSection === 'dashboard' ? 'Admin Panel' : pageTitle}</h1>
              <p>{activeSection === 'dashboard' ? `Welcome back, ${user.name || 'Admin'}!` : 'Manage Klaus Apparel store data.'}</p>
            </div>
          </div>
          <div className="admin-topbar-tools">
            <button type="button" className="admin-refresh-button" onClick={() => setRefreshKey((key) => key + 1)}>
              Refresh
            </button>
            <span className="admin-topbar-divider" />
            <time dateTime={new Date().toISOString()}>{new Date().toLocaleDateString('en-NG', { month: 'short', day: 'numeric', year: 'numeric' })}</time>
          </div>
        </header>

        <div className="admin-content">
          <Outlet context={{ refreshKey, onUnreadCountChange: setMessagesUnread }} />
        </div>
      </section>
    </main>
  )
}
