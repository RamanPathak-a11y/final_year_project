import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as api from './api.js'

// Who is signed in. user: undefined while loading, null when signed out.
const AuthContext = createContext({ user: null, ready: true, signIn: async () => {}, signUp: async () => {}, signOut: async () => {} })

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    let live = true
    api
      .getMe()
      .then((b) => live && setUser(b.user || null))
      .catch(() => live && setUser(null))
    return () => {
      live = false
    }
  }, [])

  const signIn = useCallback(async (email, password) => {
    const b = await api.login({ email, password })
    setUser(b.user)
    return b.user
  }, [])

  const signUp = useCallback(async (data) => {
    const b = await api.register(data)
    setUser(b.user)
    return b.user
  }, [])

  const signOut = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      setUser(null)
    }
  }, [])

  const value = useMemo(() => ({ user: user ?? null, ready: user !== undefined, signIn, signUp, signOut }), [user, signIn, signUp, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
