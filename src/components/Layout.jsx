import { createContext, useContext, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { api } from '../api.js'
import Icon from './Icons.jsx'

const NAV = [
  { to: '/project', label: 'Project', icon: 'doc' },
   { to: '/inputs', label: 'Inputs', icon: 'table' },
  // { to: '/run', label: 'Run', icon: 'play' },
  // { to: '/fetch', label: 'Fetch', icon: 'cloud' },
  // { to: '/report', label: 'Report', icon: 'doc' },
  // { to: '/token', label: 'Token', icon: 'key' },
]

const WorkbookCtx = createContext(null)
export const useWorkbook = () => useContext(WorkbookCtx)

export default function Layout() {
  const { user, signOut } = useAuth()
  const [open, setOpen] = useState(() => { try { return localStorage.getItem('aframe_sidebar') !== '0' } catch { return true } })
  const toggle = () => setOpen((o) => { try { localStorage.setItem('aframe_sidebar', o ? '0' : '1') } catch { /* private mode */ } return !o })
  const wide = useLocation().pathname.startsWith('/project/')
  const [wb, setWb] = useState(null)
  const [wbError, setWbError] = useState('')
  const [loading, setLoading] = useState(false)

  const upload = async (file) => {
    setLoading(true); setWbError('')
    try { setWb(await api.uploadExcel(file)) } catch (e) { setWbError(e.message) } finally { setLoading(false) }
  }

  return (
    <WorkbookCtx.Provider value={{ wb, wbError, loading, upload }}>
      <div className={`min-h-screen transition-[padding] ${open ? 'lg:pl-60' : 'lg:pl-0'}`}>
        {/* Desktop sidebar */}
        <aside className={`fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-slate-900 text-slate-200 ${open ? 'lg:flex' : ''}`}>
          <div className="flex items-center gap-3 px-5 py-5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500 text-white"><Icon name="logo" /></span>
            <div className="leading-tight">
              <div className="font-semibold text-white">A-Frame</div>
            </div>
            <button type="button" onClick={toggle} aria-label="Hide sidebar" title="Hide sidebar" className="ml-auto rounded-md px-2 py-1 text-lg leading-none text-slate-400 hover:bg-slate-800 hover:text-white">«</button>
          </div>
          <nav className="flex-1 space-y-1 px-3 py-2">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to}
                className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand-500 text-white' : 'hover:bg-slate-800'}`}>
                <Icon name={n.icon} />{n.label}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-slate-800 p-4">
            <div className="truncate text-xs text-slate-400" title={user}>{user}</div>
            <button onClick={signOut} className="mt-2 flex items-center gap-2 text-sm text-slate-300 hover:text-white">
              <Icon name="logout" className="h-4 w-4" />Sign out
            </button>
          </div>
        </aside>

        {!open && (
          <button type="button" onClick={toggle} aria-label="Show sidebar" title="Show sidebar"
            className="fixed left-3 top-3 z-30 hidden h-9 w-9 place-items-center rounded-lg bg-slate-900 text-lg text-white shadow-lg hover:bg-slate-700 lg:grid">☰</button>
        )}

        {/* Mobile / tablet top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between bg-brand-500 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] min-h-[calc(max(0.75rem,env(safe-area-inset-top))+2.5rem)] text-white lg:hidden">
          <div className="flex items-center gap-2 font-semibold"><Icon name="logo" />Spile+ A-Frame</div>
          <button onClick={signOut} className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm hover:bg-white/10" aria-label="Sign out">
            <Icon name="logout" className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span>
          </button>
        </header>

        <main className={`mx-auto w-full ${wide ? 'max-w-none' : 'max-w-7xl'} px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-8 ${open ? '' : 'lg:pl-16'}`}>
          <Outlet />
        </main>

        {/* Mobile / tablet bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to}
              className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-brand-500' : 'text-slate-500'}`}>
              <Icon name={n.icon} className="h-6 w-6" />{n.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </WorkbookCtx.Provider>
  )
}
