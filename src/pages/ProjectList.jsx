import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../api.js'
import { Alert, PageHeader } from '../components/ui.jsx'

const when = (v) => (v ? new Date(v).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—')

export default function ProjectList() {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const notice = useLocation().state?.notice

  useEffect(() => {
    api.projects().then((r) => setList(Array.isArray(r) ? r : r?.projects ?? [])).catch((e) => setError(e.message))
  }, [])

  const term = q.trim().toLowerCase()
  const shown = (list ?? []).filter((p) => !term || (p.name || 'Untitled').toLowerCase().includes(term) || (p.owner || '').toLowerCase().includes(term))

  return (
    <>
      <PageHeader title="Projects" subtitle="Select a project to open it.">
        <input type="search" className="field sm:w-64" placeholder="Search projects…" aria-label="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />
        <Link to="/project/new" className="btn">+ New project</Link>
      </PageHeader>

      {notice && <div className="mb-4"><Alert kind="ok">{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {!list && !error && <div className="card p-8 text-center text-slate-500">Loading projects…</div>}
      {list && !shown.length && <div className="card p-8 text-center text-slate-500">{list.length ? 'No projects match your search.' : 'No saved projects yet.'}</div>}

      {!!shown.length && (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {shown.map((p) => (
            <li key={p.id}>
              <Link to={`/project/${p.id}`} className="flex flex-col gap-1 px-4 py-3 hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4">
                <span className="min-w-0 flex-1 break-words font-semibold text-slate-900">{p.name || 'Untitled'}</span>
                {p.mine === false && <span className="break-all text-sm text-slate-500">{p.owner}</span>}
                <span className="shrink-0 text-sm text-slate-500">Updated {when(p.updated)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
