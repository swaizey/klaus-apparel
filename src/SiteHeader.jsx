import { Link } from 'react-router-dom'
import logoImage from './assets/fabrics/logo.png'
import { useAuth } from './contexts/useAuth.js'

export function BagIcon({ heart = false }) {
  if (heart) {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21s-7-4.35-7-10.1A4.4 4.4 0 0112 7.8a4.4 4.4 0 017 3.1C19 16.65 12 21 12 21z" fill="none" stroke="currentColor" strokeWidth="2"/>
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 8h14l-1 12H6L5 8zm4 1V6a3 3 0 016 0v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
    </svg>
  )
}

export default function SiteHeader({ cartCount, activePage }) {
  const { user, signOut, authError } = useAuth()

  return (
    <header className="topbar">
      <Link className="brand" to="/" aria-label="Klaus Apparel home">
        <img src={logoImage} className="brand-logo" alt="Klaus Apparel" />
      </Link>

      <nav className="main-nav" aria-label="Main navigation">
        <Link className={`nav-item${activePage === 'home' ? ' active' : ''}`} to="/">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8v9h-6v-6H9v6H3z" fill="currentColor"/></svg>
          <span>Home</span>
        </Link>
        <Link className={`nav-item${activePage === 'about' ? ' active' : ''}`} to="/about">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M4 21c0-4 3-7 8-7s8 3 8 7" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
          <span>About Klaus</span>
        </Link>
        <Link className={`nav-item store-nav-link${activePage === 'fabrics' ? ' active' : ''}`} to="/fabrics">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM8 4v16m8-16v16M4 9h16m-16 6h16" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>
          <span>Store</span>
        </Link>
        {user && !user.isAdmin && (
          <Link
            className={`nav-item${activePage === 'messages' ? ' active' : ''}`}
            to="/messages"
            aria-current={activePage === 'messages' ? 'page' : undefined}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 016.5 3h11A2.5 2.5 0 0120 5.5v8a2.5 2.5 0 01-2.5 2.5H10l-5 4v-4.5a2.5 2.5 0 01-1-2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="M8 8h8M8 12h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
            <span>Messages</span>
          </Link>
        )}
        {user?.isAdmin && <Link className="nav-item admin-nav-link" to="/admin">Admin Panel</Link>}
        <span className="nav-divider" />
        {user ? (
          <div className="auth-user">
            <span className="auth-user-name" title={user.email}>{user.name || user.email}</span>
            <button type="button" onClick={signOut}>Sign out</button>
            {authError && <span className="auth-header-error" role="status">{authError}</span>}
          </div>
        ) : (
          <Link className="auth-link" to="/signin" aria-current={activePage === 'signin' ? 'page' : undefined}>
            Sign in
          </Link>
        )}
        <Link
          className="cart-button"
          to="/cart"
          aria-label={`Shopping bag with ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
          aria-current={activePage === 'cart' ? 'page' : undefined}
        >
          <BagIcon />
          <b>{cartCount}</b>
        </Link>
      </nav>
    </header>
  )
}
