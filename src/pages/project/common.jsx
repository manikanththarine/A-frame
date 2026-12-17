import { createContext, useContext } from 'react'
import { fieldOptions } from '../../engine/fields.js'

// ---- change tracking (C7): paths are "section.key" or "table.row.col"; amber = differs from the last saved copy
export const ChangeCtx = createContext({ saved: null, data: null })
export const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o)
export const useChanged = (path) => {
  const { saved, data } = useContext(ChangeCtx)
  if (!saved) return false
  return JSON.stringify(getPath(saved, path) ?? '') !== JSON.stringify(getPath(data, path) ?? '')
}
export function leafMap(o, p = '', out = {}) {
  if (o && typeof o === 'object') for (const k of Object.keys(o)) leafMap(o[k], p ? `${p}.${k}` : k, out)
  else out[p] = o
  return out
}
export function diffLeaves(a, b) {
  const x = leafMap(a), y = leafMap(b), keys = new Set([...Object.keys(x), ...Object.keys(y)])
  return [...keys].filter((k) => JSON.stringify(x[k] ?? '') !== JSON.stringify(y[k] ?? ''))
}

// field path -> [{level, id, msg}] for inline validation under inputs
export const IssueCtx = createContext({})
export const AMBER = 'border-amber-400 bg-amber-50'
export const cellCls = 'w-full min-w-[3.4rem] rounded border border-slate-300 bg-white px-1.5 py-1.5 text-sm tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30'

const YN = ['Yes', 'No']

// One declarative field -> one control. Types follow engine/fields.js.
export function FieldInput({ f, state, value, onChange }) {
  const changed = useChanged(`${f.sec}.${f.k}`)
  const opts = f.t === 'yn' || f.t === 'yn01' ? YN : fieldOptions(f, state)
  const numeric = f.t === 'num' || f.t === 'int' || f.t === 'selnum'
  const issues = useContext(IssueCtx)[`${f.sec}.${f.k}`] ?? []
  const bad = issues.some((x) => x.level === 'error')
  const cls = `field ${changed ? AMBER : ''} ${issues.length ? (bad ? '!border-red-400' : '!border-amber-400') : ''}`
  const set = (v) => onChange(numeric && opts ? Number(v) : v)
  return (
    <label className="block min-w-0">
      <span className="label">{f.l}{f.u && <span className="ml-1 font-normal text-slate-400">({f.u})</span>}</span>
      {opts
        ? (
          <select className={cls} value={value ?? ''} onChange={(e) => set(e.target.value)}>
            {f.blank && <option value="">Select…</option>}
            {!opts.includes(value) && value !== '' && <option value={value}>{String(value)}</option>}
            {opts.map((o) => <option key={o} value={o}>{f.labels?.[o] ?? String(o)}</option>)}
          </select>
        )
        : <input className={cls} type={numeric ? 'number' : 'text'} step={f.t === 'int' ? 1 : 'any'} inputMode={numeric ? 'decimal' : undefined} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />}
      {issues.map((x) => <span key={x.id + x.msg} role="alert" className={`mt-1 block text-xs font-medium leading-snug ${x.level === 'error' ? 'text-red-700' : 'text-amber-700'}`}>{x.id} · {x.msg}</span>)}
    </label>
  )
}

export const Derived = ({ label, value, unit, tone }) => (
  <div className="min-w-0 self-end pb-1">
    <span className="label italic text-slate-500">→ {label}</span>
    <div className={`rounded-lg border border-dashed px-3 py-2.5 text-sm italic tabular-nums ${tone === 'bad' ? 'border-red-300 bg-red-50 text-red-700' : 'border-slate-300 bg-slate-50 text-slate-600'}`}>{value}{unit && ` ${unit}`} <span className="text-xs">derived</span></div>
  </div>
)

// List of rows, each shown as ordinary labelled fields. `cols`: { k, l, num, opts, labels, derived(row,i), readOnly(row), card, group }
export function Table({ id, title, note, path, cols, rows, onChange, makeRow, addLabel = '+ Add row', fixed = false, extraRow, move, actions, hideDisabled }) {
  const { saved, data } = useContext(ChangeCtx)
  // hideDisabled: a read-only cell is left empty, and it is not shown at all.
  const off = (c, r) => !!(hideDisabled && c.readOnly?.(r))
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  const del = (i) => onChange(rows.filter((_, j) => j !== i))
  const mv = (i, d) => { const j = i + d; if (j < 0 || j >= rows.length) return; const n = [...rows];[n[i], n[j]] = [n[j], n[i]]; onChange(n) }
  const changed = (i, k) => saved && JSON.stringify(getPath(saved, `${path}.${i}.${k}`) ?? '') !== JSON.stringify(getPath(data, `${path}.${i}.${k}`) ?? '')
  const input = (c, r, i, extra = '') => {
    const ro = c.derived || c.readOnly?.(r)
    const low = c.min != null && r[c.k] !== '' && r[c.k] != null && Number(r[c.k]) < c.min
    const cls = `${cellCls} ${extra} ${(c.from ?? [c.k]).some((k) => changed(i, k)) ? AMBER : ''} ${ro ? '!bg-slate-100 text-slate-500' : ''} ${low ? '!border-red-400 !bg-red-50' : ''}`
    if (c.derived && hideDisabled) return <div className="px-1.5 py-1.5 text-sm tabular-nums text-slate-600">{c.derived(r, i)}</div>
    if (c.derived) return <div className={`${cls} border-slate-200`}>{c.derived(r, i)}</div>
    if (c.check) return <input type="checkbox" className="h-5 w-5 accent-brand-500" checked={!!r[c.k]} onChange={(e) => set(i, c.k, e.target.checked)} aria-label={c.l} />
    if (c.opts) return (
      <select className={cls} value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, c.num ? Number(e.target.value) : e.target.value)} aria-label={c.l}>
        {c.blank && !r[c.k] && <option value="">Select…</option>}
        {c.opts.map((o) => <option key={o} value={o}>{c.labels?.[o] ?? String(o)}</option>)}
      </select>
    )
    return <input className={cls} type={c.num ? 'number' : 'text'} step="any" inputMode={c.num ? 'decimal' : undefined} min={c.min} title={low ? `Minimum ${c.min}` : undefined} placeholder={c.ph?.(r, i)} readOnly={ro} value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, e.target.value)} aria-label={c.l} />
  }
  return (
    <section id={id} className="card scroll-mt-20 p-3 sm:p-4">
      <div className="-mx-3 -mt-3 mb-3 rounded-t-xl border-b border-slate-200 bg-white px-3 py-2 sm:-mx-4 sm:-mt-4 sm:px-4 sticky top-[calc(max(0.75rem,env(safe-area-inset-top))+5.5rem)] z-10 lg:top-0 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {note && <p className="mb-2 text-xs text-slate-500">{note}</p>}
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={i} className="rounded-lg border border-slate-200 p-3">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">Row {i + 1}
              <span className="flex gap-3">{!fixed && move && <><button type="button" onClick={() => mv(i, -1)} aria-label="Move up" className="hover:text-brand-500">↑</button><button type="button" onClick={() => mv(i, 1)} aria-label="Move down" className="hover:text-brand-500">↓</button></>}
                {!fixed && <button type="button" onClick={() => del(i)} className="text-red-600">Remove</button>}</span>
            </div>
            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3">
              {cols.filter((c) => !off(c, r)).map((c) => (
                <label key={c.k} className={`block min-w-0 ${c.card === 'full' ? 'col-span-full' : ''}`}>
                  <span className="label">{c.group ? `${c.group} · ` : ''}{c.l}</span>{input(c, r, i)}
                </label>
              ))}
            </div>
            {extraRow?.(r, i) && <p className="mt-2 text-xs italic text-amber-700">{extraRow(r, i)}</p>}
          </div>
        ))}
      </div>
      {!rows.length && <p className="text-sm text-slate-500">No rows yet.</p>}
      {!fixed && <button type="button" className="btn-ghost mt-3 w-full border-dashed" onClick={() => onChange([...rows, makeRow()])}>{addLabel}</button>}
    </section>
  )
}
