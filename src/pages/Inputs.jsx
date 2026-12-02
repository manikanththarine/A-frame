import { useRef, useState } from 'react'
import { api } from '../api.js'
import { useWorkbook } from '../components/Layout.jsx'
import { Alert, PageHeader } from '../components/ui.jsx'
import Icon from '../components/Icons.jsx'

const show = (v) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'number' ? String(v) : String(v))

function Stat({ label, value }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 truncate text-lg font-semibold text-slate-900" title={show(value)}>{show(value)}</div>
    </div>
  )
}

function DataTable({ table }) {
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
                {r.values.map((v, j) => <td key={j} className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{show(v)}</td>)}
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
                  <dt className="text-slate-500">{r.label}</dt>
                  <dd className="text-right font-medium tabular-nums">{show(r.values[c - 1])}</dd>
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
  const fileRef = useRef(null)
  const [jsonBusy, setJsonBusy] = useState(false)
  const [jsonError, setJsonError] = useState('')
  const downloadJson = async () => {
    setJsonBusy(true); setJsonError('')
    try { await api.downloadInputJson(wb.excel_id) } catch (e) { setJsonError(e.message) }
    setJsonBusy(false)
  }
  const s = wb?.summary

  return (
    <>
      <PageHeader title="Workbook inputs" subtitle={wb ? `${wb.file} · sheet “${wb.sheet}”` : 'Upload an Excel workbook to view its inputs.'}>
        <input ref={fileRef} type="file" accept=".xlsx" hidden
          onChange={(e) => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = '' }} />
        {wb && (
          <button className="btn-ghost" onClick={downloadJson} disabled={loading || jsonBusy}>
            <Icon name="download" className="h-4 w-4" />{jsonBusy ? 'Generating…' : 'Download JSON'}
          </button>
        )}
        <button className="btn-ghost" onClick={() => fileRef.current.click()} disabled={loading}>
          <Icon name="upload" className="h-4 w-4" />{loading ? 'Reading…' : wb ? 'Use another workbook' : 'Upload workbook'}
        </button>
      </PageHeader>

      {jsonError && <div className="mb-4"><Alert>{jsonError}</Alert></div>}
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
                    <div key={it.label} className="flex justify-between gap-4 px-4 py-2">
                      <dt className="text-slate-500">{it.label}</dt>
                      <dd className="min-w-0 break-words text-right font-medium">
                        {show(it.value)}{it.unit && it.value != null && <span className="ml-1 text-xs font-normal text-slate-400">{it.unit}</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>

          {wb.tables.map((t) => <DataTable key={t.title} table={t} />)}
        </div>
      )}
    </>
  )
}
