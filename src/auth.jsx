import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api, getToken, setToken } from './api.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  // Spile+ token issued at sign-in, kept for this browser tab only (cleared on sign-out).
  const [spile, setSpileState] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('spile_login') || 'null') } catch { return null }
  })
  const setSpile = (v) => {
    setSpileState(v)
    try { v ? sessionStorage.setItem('spile_login', JSON.stringify(v)) : sessionStorage.removeItem('spile_login') } catch { /* private mode */ }
  }

  const signOut = useCallback(() => { setToken(null); setUser(null); setSpile(null) }, [])

  useEffect(() => {
    const expired = () => setUser(null)
    window.addEventListener('auth:expired', expired)
    if (!getToken()) { setReady(true); return () => window.removeEventListener('auth:expired', expired) }
    api.me().then((d) => setUser(d.email)).catch(() => setToken(null)).finally(() => setReady(true))
    return () => window.removeEventListener('auth:expired', expired)
  }, [])

  const signIn = (token, email, spileInfo) => { setToken(token); setUser(email); setSpile(spileInfo ?? null) }
  return <Ctx.Provider value={{ user, ready, spile, signIn, signOut }}>{children}</Ctx.Provider>
}
