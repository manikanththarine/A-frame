import { useRef, useState } from 'react'
import { api } from '../api.js'
import { useWorkbook } from '../components/Layout.jsx'
import { Alert, PageHeader } from '../components/ui.jsx'
import Icon from '../components/Icons.jsx'

const show = (v) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'number' ? String(v) : String(v))

const key = (r, c) => `${r},${c}`
const raw = (v) => (v === null || v === undefined ? '' : String(v))

// Editable input bound to the shared `edits` map; highlights changed cells.
function Field({ r, c, value, ed, align = 'left', width = 'w-full', unit }) {
  const k = key(r, c)
  const changed = k in ed.map
  const input = (
    <input
      value={changed ? ed.map[k].value : raw(value)}
      onChange={(e) => ed.set(r, c, e.target.value, raw(value))}
      className={`${unit ? 'w-full pr-12' : width} rounded border px-2 py-1 text-sm tabular-nums ${align === 'right' ? 'text-right' : ''} ${changed ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-white'} focus:border-brand-500 focus:outline-none`}
    />
  )
  if (!unit) return input
  return (
    <span className={`relative inline-block ${width}`}>
      {input}
      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-slate-400">{unit}</span>
    </span>
  )
}

function Stat({ label, value }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 truncate text-lg font-semibold text-slate-900" title={show(value)}>{show(value)}</div>
    </div>
  )
}

function DataTable({ table, ed }) {
  const cols = Array.from({ length: table.count }, (_, i) => i + 1)
  return (
    <section className="card overflow-hidden">
      <div className="flex items-baseline justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold text-slate-900">{table.title}</h2>
        <span className="text-xs text-slate-500">{table.count} column{table.count === 1 ? '' : 's'}</span>
      </div>

      {/* md+: real table, scrolls sideways with a sticky label column */}
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="sticky left-0 bg-slate-50 px-4 py-2 font-medium">Parameter</th>
              {cols.map((c) => <th key={c} className="px-4 py-2 text-right font-medium">#{c}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.rows.map((r, i) => (
              <tr key={i} className="hover:bg-slate-50">
                <td className="sticky left-0 whitespace-nowrap bg-white px-4 py-2 font-medium text-slate-700">{r.label}</td>
                {r.values.map((v, j) => <td key={j} className="px-2 py-1.5"><Field r={r.r} c={j + 1} value={v} ed={ed} align="right" width="w-28" /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* mobile: one card per layer / pier */}
      <div className="space-y-3 p-3 md:hidden">
        {cols.map((c) => (
          <div key={c} className="rounded-lg border border-slate-200">
            <div className="rounded-t-lg bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">#{c}</div>
            <dl className="divide-y divide-slate-100 text-sm">
              {table.rows.map((r, i) => (
                <div key={i} className="flex justify-between gap-4 px-3 py-1.5">
                  <dt className="min-w-0 flex-1 break-words text-slate-500">{r.label}</dt>
                  <dd className="w-32 max-w-[50%] shrink-0"><Field r={r.r} c={c} value={r.values[c - 1]} ed={ed} align="right" width="w-full" /></dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Inputs() {
  const { wb, wbError, loading, upload } = useWorkbook()
  const [editMap, setEditMap] = useState({})
  const ed = {
    map: editMap,
    // Setting a value back to the original removes the edit.
    set: (r, c, value, original) => setEditMap((m) => {
      const n = { ...m }
      if (value === original) delete n[key(r, c)]; else n[key(r, c)] = { r, c, value }
      return n
    }),
  }
  const editCount = Object.keys(editMap).length
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const exportXlsx = async () => {
    setBusy(true); setError('')
    try {
      const edits = Object.values(editMap).map((e) => ({ r: e.r, c: e.c, value: e.value.trim() === '' ? null : e.value }))
      await api.exportInputs(wb.excel_id, edits)
    } catch (e) { setError(e.message) }
    setBusy(false)
  }
  const s = wb?.summary

  return (
    <>
      <PageHeader title="Workbook inputs" subtitle={wb ? `${wb.file} · sheet “${wb.sheet}”` : 'Upload an Excel workbook to view its inputs.'}>
        <input ref={fileRef} type="file" accept=".xlsx" hidden
          onChange={(e) => { if (e.target.files[0]) { setEditMap({}); upload(e.target.files[0]) } e.target.value = '' }} />
        {wb && (
          <>
            <button className="btn" onClick={exportXlsx} disabled={busy || loading}>
              <Icon name="download" className="h-4 w-4" />{busy ? 'Creating…' : `Export to Excel${editCount ? ` (${editCount} changed)` : ''}`}
            </button>
            {editCount > 0 && <button className="btn-ghost" onClick={() => setEditMap({})}>Discard changes</button>}
          </>
        )}
        <button className="btn-ghost" onClick={() => fileRef.current.click()} disabled={loading}>
          <Icon name="upload" className="h-4 w-4" />{loading ? 'Reading…' : wb ? 'Use another workbook' : 'Upload workbook'}
        </button>
      </PageHeader>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {wbError && <div className="mb-4"><Alert>{wbError}</Alert></div>}
      {loading && !wb && <div className="card p-8 text-center text-slate-500">Reading workbook…</div>}
      {!loading && !wb && !wbError && (
        <button onClick={() => fileRef.current.click()}
          className="card flex w-full flex-col items-center gap-2 border-2 border-dashed px-4 py-14 text-slate-500 hover:border-brand-500 hover:text-brand-500">
          <Icon name="upload" className="h-8 w-8" />
          <span className="font-medium">Choose an .xlsx workbook</span>
        </button>
      )}

      {wb && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Project" value={s.project} />
            <Stat label="Design code" value={s.design_code} />
            <Stat label="Soil layers" value={s.layers} />
            <Stat label="Piers" value={s.piers} />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {wb.sections.map((sec) => (
              <section key={sec.title} className="card">
                <h2 className="border-b border-slate-200 px-4 py-3 font-semibold text-slate-900">{sec.title}</h2>
                <dl className="divide-y divide-slate-100 text-sm">
                  {sec.items.map((it) => (
                    <div key={it.label} className="flex items-center justify-between gap-3 px-3 py-2 sm:gap-4 sm:px-4">
                      <dt className="min-w-0 flex-1 break-words text-slate-500">{it.label}</dt>
                      <dd className="w-40 max-w-[50%] shrink-0 sm:w-44">
                        <Field r={it.r} c={it.c} value={it.value} ed={ed} align="right" width="w-full" unit={it.unit} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>

          {wb.tables.map((t) => <DataTable key={t.title} table={t} ed={ed} />)}
        </div>
      )}
    </>
  )
}
