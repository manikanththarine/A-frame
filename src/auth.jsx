import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api, getToken, setToken } from './api.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

// Sign out after this long without mouse, keyboard or touch input.
const IDLE_MS = 15 * 60 * 1000
// Kept in localStorage so activity in any tab counts, and it survives closing the browser.
const SEEN = 'aframe_last_activity'
const touch = () => { try { localStorage.setItem(SEEN, String(Date.now())) } catch { /* private mode */ } }
const isIdle = () => {
  try { const t = Number(localStorage.getItem(SEEN)); return t > 0 && Date.now() - t >= IDLE_MS } catch { return false }
}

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
    if (getToken() && isIdle()) signOut()
    if (!getToken()) { setReady(true); return () => window.removeEventListener('auth:expired', expired) }
    api.me().then((d) => setUser(d.email)).catch(() => setToken(null)).finally(() => setReady(true))
    return () => window.removeEventListener('auth:expired', expired)
  }, [])

  useEffect(() => {
    if (!user) return undefined
    let last = 0
    // True if the session is over: idle too long, or signed out in another tab.
    const check = () => {
      if (getToken() && !isIdle()) return false
      signOut(); return true
    }
    // Check before recording, so the first click after the computer sleeps cannot revive an expired session.
    const activity = () => {
      if (Date.now() - last < 5000 || check()) return
      last = Date.now(); touch()
    }
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart']
    const opts = { capture: true, passive: true }
    activity()
    events.forEach((e) => window.addEventListener(e, activity, opts))
    document.addEventListener('visibilitychange', check)
    const timer = setInterval(check, 10000)
    return () => {
      events.forEach((e) => window.removeEventListener(e, activity, opts))
      document.removeEventListener('visibilitychange', check)
      clearInterval(timer)
    }
  }, [user, signOut])

  const signIn = (token, email, spileInfo) => { touch(); setToken(token); setUser(email); setSpile(spileInfo ?? null) }
  return <Ctx.Provider value={{ user, ready, spile, signIn, signOut }}>{children}</Ctx.Provider>
}
