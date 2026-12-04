import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SiteHeader from '../../SiteHeader.jsx'
import { useAuth } from '../../contexts/useAuth.js'

export default function AdminLogin() {
  const navigate = useNavigate()
  const {
    user,
    loading,
    createGoogleSignInChallenge,
    signInWithAdmin,
  } = useAuth()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!loading && user?.isAdmin) navigate('/admin/dashboard', { replace: true })
  }, [loading, navigate, user?.isAdmin])

  async function submit(event) {
    event.preventDefault()
    if (submitting) return

    setSubmitting(true)
    setError('')
    try {
      const challenge = await createGoogleSignInChallenge()
      await signInWithAdmin(phone, password, challenge.csrfToken)
      navigate('/admin/dashboard', { replace: true })
    } catch (loginError) {
      console.error('Unable to sign in to the admin panel', loginError)
      setError(loginError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="admin-login-page">
      <SiteHeader cartCount={0} />
      <section className="admin-login-card" aria-labelledby="admin-login-heading">
        <span className="admin-login-mark" aria-hidden="true">K</span>
        <p className="admin-login-eyebrow">KLAUS APPAREL</p>
        <h1 id="admin-login-heading">Admin sign in</h1>
        <p className="admin-login-intro">Use the phone number and password created for your administrator account.</p>
        {loading ? (
          <p role="status">Checking your sign-in status…</p>
        ) : (
          <form onSubmit={submit}>
            <label>
              <span>Phone number</span>
              <input
                type="tel"
                name="phone"
                autoComplete="username"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+234 800 000 0000"
                required
              />
            </label>
            <label>
              <span>Password</span>
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {error && <p className="admin-login-error" role="alert">{error}</p>}
            <button type="submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in to admin'}
            </button>
          </form>
        )}
        <small>Admin access is managed separately from customer Google sign-in.</small>
      </section>
    </main>
  )
}
