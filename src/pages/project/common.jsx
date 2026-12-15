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

// Editable table on wide screens, stacked cards on phones. `cols`: { k, l, num, opts, labels, derived(row,i), readOnly(row), w, group }
export function Table({ id, title, note, path, cols, rows, onChange, makeRow, addLabel = '+ Add row', fixed = false, wide, extraRow, move, actions }) {
  const { saved, data } = useContext(ChangeCtx)
  const isWide = wide ?? cols.length > 6
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  const del = (i) => onChange(rows.filter((_, j) => j !== i))
  const mv = (i, d) => { const j = i + d; if (j < 0 || j >= rows.length) return; const n = [...rows];[n[i], n[j]] = [n[j], n[i]]; onChange(n) }
  const changed = (i, k) => saved && JSON.stringify(getPath(saved, `${path}.${i}.${k}`) ?? '') !== JSON.stringify(getPath(data, `${path}.${i}.${k}`) ?? '')
  const input = (c, r, i, extra = '') => {
    const ro = c.derived || c.readOnly?.(r)
    const low = c.min != null && r[c.k] !== '' && r[c.k] != null && Number(r[c.k]) < c.min
    const cls = `${cellCls} ${extra} ${changed(i, c.k) ? AMBER : ''} ${ro ? '!bg-slate-100 text-slate-500' : ''} ${low ? '!border-red-400 !bg-red-50' : ''}`
    if (c.derived) return <div className={`${cls} border-slate-200`}>{c.derived(r, i)}</div>
    if (c.check) return <input type="checkbox" className="h-5 w-5 accent-brand-500" checked={!!r[c.k]} onChange={(e) => set(i, c.k, e.target.checked)} aria-label={c.l} />
    if (c.opts) return (
      <select className={cls} value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, c.num ? Number(e.target.value) : e.target.value)} aria-label={c.l}>
        {c.opts.map((o) => <option key={o} value={o}>{c.labels?.[o] ?? String(o)}</option>)}
      </select>
    )
    return <input className={cls} type={c.num ? 'number' : 'text'} step="any" inputMode={c.num ? 'decimal' : undefined} min={c.min} title={low ? `Minimum ${c.min}` : undefined} placeholder={c.ph?.(r, i)} readOnly={ro} value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, e.target.value)} aria-label={c.l} />
  }
  const groups = []
  cols.forEach((c) => { const g = c.group ?? ''; const last = groups.at(-1); last && last.g === g ? last.n++ : groups.push({ g, n: 1 }) })
  const hasGroups = groups.some((g) => g.g)
  return (
    <section id={id} className="card scroll-mt-20 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <div className="flex flex-wrap gap-2">{actions}{!fixed && <button type="button" className="btn-ghost !py-1.5" onClick={() => onChange([...rows, makeRow()])}>{addLabel}</button>}</div>
      </div>
      {note && <p className="mb-2 text-xs text-slate-500">{note}</p>}
      <div className={`hidden overflow-x-auto ${isWide ? 'xl:block' : 'md:block'}`}>
        <table className="w-full text-left text-xs">
          <thead>
            {hasGroups && <tr>{groups.map((g, i) => <th key={i} colSpan={g.n} className="px-1 pb-1 text-center text-[11px] font-semibold text-slate-700">{g.g}</th>)}{!fixed && <th colSpan={move ? 2 : 1} />}</tr>}
            <tr className="text-slate-500">{cols.map((c) => <th key={c.k} className="px-1 pb-2 align-bottom font-medium leading-tight">{c.l}</th>)}{!fixed && <th />}{!fixed && move && <th />}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <Rowwrap key={i} extra={extraRow?.(r, i)} span={cols.length + 2}>
                {cols.map((c) => <td key={c.k} className={`p-0.5 ${c.w ?? ''}`}>{input(c, r, i)}</td>)}
                {!fixed && <td className="w-8 p-0.5"><button type="button" onClick={() => del(i)} className="px-1 text-slate-400 hover:text-red-600" aria-label={`Delete row ${i + 1}`}>✕</button></td>}
                {!fixed && move && <td className="w-12 whitespace-nowrap p-0.5 text-slate-400"><button type="button" onClick={() => mv(i, -1)} aria-label="Move up" className="px-1 hover:text-brand-500">↑</button><button type="button" onClick={() => mv(i, 1)} aria-label="Move down" className="px-1 hover:text-brand-500">↓</button></td>}
              </Rowwrap>
            ))}
          </tbody>
        </table>
      </div>
      <div className={`grid gap-3 sm:grid-cols-2 ${isWide ? 'xl:hidden' : 'md:hidden'}`}>
        {rows.map((r, i) => (
          <div key={i} className="rounded-lg border border-slate-200 p-3">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">Row {i + 1}
              <span className="flex gap-3">{!fixed && move && <><button type="button" onClick={() => mv(i, -1)} aria-label="Move up">↑</button><button type="button" onClick={() => mv(i, 1)} aria-label="Move down">↓</button></>}
                {!fixed && <button type="button" onClick={() => del(i)} className="text-red-600">Remove</button>}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {cols.map((c) => (
                <label key={c.k} className={`block ${c.card === 'full' ? 'col-span-2' : ''}`}>
                  <span className="text-xs text-slate-500">{c.group ? `${c.group} · ` : ''}{c.l}</span>{input(c, r, i, '!py-2')}
                </label>
              ))}
            </div>
            {extraRow?.(r, i, true)}
          </div>
        ))}
      </div>
      {!rows.length && <p className="text-sm text-slate-500">No rows yet.</p>}
    </section>
  )
}
function Rowwrap({ children, extra, span }) {
  return <><tr>{children}</tr>{extra && <tr><td colSpan={span} className="px-1 pb-1 text-[11px] italic text-amber-700">{extra}</td></tr>}</>
}
