import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthContext } from './AuthContext.js'

async function apiRequest(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('The authentication service returned an invalid response.')
  }

  if (!response.ok) {
    throw new Error(payload.error || 'The authentication request failed.')
  }

  return payload
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [googleClientId, setGoogleClientId] = useState('')
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const challengeRequest = useRef(null)

  useEffect(() => {
    let active = true

    apiRequest('/auth/session')
      .then(({ user: sessionUser }) => {
        if (active) setUser(sessionUser)
      })
      .catch((error) => {
        console.error('Unable to load the sign-in session', error)
        if (active) setAuthError(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    apiRequest('/auth/config')
      .then(({ googleClientId: clientId }) => {
        if (active) setGoogleClientId(clientId || '')
      })
      .catch((error) => {
        console.error('Unable to load sign-in configuration', error)
        if (active) setAuthError(error.message)
      })

    return () => {
      active = false
    }
  }, [])

  const createGoogleSignInChallenge = useCallback(() => {
    if (!challengeRequest.current) {
      challengeRequest.current = apiRequest('/auth/csrf').catch((error) => {
        challengeRequest.current = null
        throw error
      })
    }

    return challengeRequest.current
  }, [])

  const signInWithGoogle = useCallback(async (credential, csrfToken) => {
    setAuthError('')
    try {
      const { user: signedInUser } = await apiRequest('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential, csrfToken }),
      })
      setUser(signedInUser)
      challengeRequest.current = null
      return signedInUser
    } catch (error) {
      setAuthError(error.message)
      throw error
    }
  }, [])

  const signInWithAdmin = useCallback(async (phone, password, csrfToken) => {
    setAuthError('')
    try {
      const { user: signedInUser } = await apiRequest('/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ phone, password, csrfToken }),
      })
      setUser(signedInUser)
      challengeRequest.current = null
      return signedInUser
    } catch (error) {
      challengeRequest.current = null
      setAuthError(error.message)
      throw error
    }
  }, [])

  const signOut = useCallback(async () => {
    setAuthError('')
    try {
      const challenge = await createGoogleSignInChallenge()
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ csrfToken: challenge.csrfToken }),
      })
      setUser(null)
      challengeRequest.current = null
    } catch (error) {
      console.error('Unable to sign out', error)
      setAuthError(error.message)
    }
  }, [createGoogleSignInChallenge])

  const value = {
    user,
    googleClientId,
    loading,
    authError,
    setAuthError,
    createGoogleSignInChallenge,
    signInWithGoogle,
    signInWithAdmin,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
