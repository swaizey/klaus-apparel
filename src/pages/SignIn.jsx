import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import SiteHeader from '../SiteHeader'
import { useAuth } from '../contexts/useAuth.js'

const GOOGLE_IDENTITY_SCRIPT = 'https://accounts.google.com/gsi/client'
let googleScriptLoad

function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve()

  if (!googleScriptLoad) {
    googleScriptLoad = new Promise((resolve, reject) => {
      let script = document.querySelector(`script[src="${GOOGLE_IDENTITY_SCRIPT}"]`)
      if (!script) {
        script = document.createElement('script')
        script.src = GOOGLE_IDENTITY_SCRIPT
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }

      script.addEventListener('load', resolve, { once: true })
      script.addEventListener('error', () => reject(new Error('Google sign-in could not be loaded.')), { once: true })
    }).catch((error) => {
      googleScriptLoad = null
      throw error
    })
  }

  return googleScriptLoad
}

export default function SignIn({ cartCount = 0 }) {
  const buttonRef = useRef(null)
  const navigate = useNavigate()
  const {
    user,
    googleClientId,
    loading,
    authError,
    setAuthError,
    createGoogleSignInChallenge,
    signInWithGoogle,
    signOut,
  } = useAuth()
  const [error, setError] = useState('')

  useEffect(() => {
    if (!googleClientId || user) return undefined

    let active = true

    async function initializeGoogleSignIn() {
      try {
        const challenge = await createGoogleSignInChallenge()
        await loadGoogleIdentity()
        if (!active || !buttonRef.current) return

        buttonRef.current.replaceChildren()
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          nonce: challenge.nonce,
          callback: async ({ credential }) => {
            if (!credential) {
              setError('Google did not return a sign-in credential. Please try again.')
              return
            }

            try {
              await signInWithGoogle(credential, challenge.csrfToken)
              navigate('/')
            } catch (signInError) {
              setError(signInError.message)
            }
          },
        })
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'rectangular',
          width: 320,
        })
      } catch (loadError) {
        if (active) setError(loadError.message)
      }
    }

    initializeGoogleSignIn()
    return () => {
      active = false
    }
  }, [googleClientId, user, createGoogleSignInChallenge, signInWithGoogle, navigate])

  function clearError() {
    setError('')
    setAuthError('')
  }

  return (
    <main className="signin-page">
      <SiteHeader cartCount={cartCount} activePage="signin" />
      <section className="signin-content" aria-labelledby="signin-title">
        <h1 id="signin-title">Welcome to Klaus Apparel</h1>
        <p>Sign in with Google to securely access your Klaus Apparel account.</p>

        {loading ? (
          <p role="status">Checking your sign-in status…</p>
        ) : user ? (
          <div className="signin-success" role="status">
            Signed in as <strong>{user.name || user.email}</strong>.{' '}
            <Link to="/">Continue shopping</Link>
            <button type="button" className="signin-signout" onClick={signOut}>Sign out</button>
          </div>
        ) : googleClientId ? (
          <div ref={buttonRef} className="google-signin-button" onClick={clearError} />
        ) : (
          <p className="signin-config-notice">
            Google sign-in needs a Web OAuth Client ID. Add it to the <code>GOOGLE_CLIENT_ID</code> variable
            in <code>server/wrangler.jsonc</code> and configure this site as an authorized JavaScript origin in Google Cloud.
          </p>
        )}

        {(error || authError) && <p className="signin-error" role="alert">{error || authError}</p>}
      </section>
    </main>
  )
}
