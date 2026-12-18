import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import Icon from './Icons.jsx'

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {children}
  </div>
)

export const Alert = ({ kind = 'error', children }) => (
  <div role="alert" className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${kind === 'error' ? 'border-red-200 bg-red-50 text-red-800' : kind === 'ok' ? 'border-green-200 bg-green-50 text-green-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
    <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" /><div className="min-w-0 break-words">{children}</div>
  </div>
)

export const Select = ({ label, value, onChange, options }) => (
  <label className="block">
    <span className="label">{label}</span>
    <select className="field" required value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>Select…</option>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  </label>
)

export const EMPTY_OPTIONS = {
  image_save: 'Yes', table_config: 'Max', disp_table: 'Frame', print_full: 'Yes',
  trace_save: 'No', trace_scope: 'Governing', risa_export: 'No',
}
export const optionsComplete = (o) => Object.values(o).every(Boolean)

export function OptionsForm({ value, onChange }) {
  const set = (k) => (v) => onChange({ ...value, [k]: v })
  const yn = ['Yes', 'No']
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Select label="Image save" value={value.image_save} onChange={set('image_save')} options={yn} />
      <Select label="Table config" value={value.table_config} onChange={set('table_config')} options={['Max', 'All']} />
      <Select label="Disp table" value={value.disp_table} onChange={set('disp_table')} options={['Frame', 'All']} />
      <Select label="Print full report" value={value.print_full} onChange={set('print_full')} options={yn} />
      <Select label="Trace save" value={value.trace_save} onChange={set('trace_save')} options={yn} />
      <Select label="Trace scope" value={value.trace_scope} onChange={set('trace_scope')} options={['Governing', 'Full']} />
      <Select label="RISA export" value={value.risa_export} onChange={set('risa_export')} options={yn} />
    </div>
  )
}

const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

const BADGE = {
  queued: 'bg-slate-100 text-slate-700', running: 'bg-amber-100 text-amber-800',
  done: 'bg-green-100 text-green-800', failed: 'bg-red-100 text-red-800',
}

/** Polls a job and shows its live console plus downloadable results. */
export function JobPanel({ jobId, onFinish }) {
  const [job, setJob] = useState(null)
  const [logs, setLogs] = useState([])
  const [err, setErr] = useState('')
  const box = useRef(null)
  const offset = useRef(0)

  useEffect(() => {
    setJob(null); setLogs([]); setErr(''); offset.current = 0
    if (!jobId) return undefined
    let stop = false
    let timer
    const tick = async () => {
      try {
        const d = await api.job(jobId, offset.current)
        if (stop) return
        offset.current = d.log_total
        setLogs((l) => [...l, ...d.logs])
        setJob(d)
        if (d.status === 'done' || d.status === 'failed') { onFinish?.(d); return }
      } catch (e) { if (!stop) { setErr(e.message); return } }
      timer = setTimeout(tick, 1000)
    }
    tick()
    return () => { stop = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId])

  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [logs])

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="font-semibold text-slate-900">Console</h2>
        {job && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${BADGE[job.status]}`}>{job.status}</span>}
      </div>
      <pre ref={box} className="h-64 overflow-auto whitespace-pre-wrap break-words bg-[#1e1e1e] p-3 font-mono text-xs leading-relaxed text-[#d4d4d4] sm:h-80 sm:text-[13px]">
        {logs.length ? logs.join('\n') : jobId ? 'Starting…' : 'Output appears here once a job is started.'}
      </pre>
      {err && <div className="p-4"><Alert>{err}</Alert></div>}
      {job?.status === 'failed' && job.error && <div className="p-4"><Alert>{job.error}</Alert></div>}
      {job && (job.status === 'done' || job.status === 'failed') && job.files?.length > 0 && (
        <div className="border-t border-slate-200 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Files ({job.files.length})</h3>
            <button className="btn-ghost !px-3 !py-1.5" onClick={() => api.download(job.id)}>
              <Icon name="download" className="h-4 w-4" />All (.zip)
            </button>
          </div>
          <ul className="divide-y divide-slate-100 text-sm">
            {job.files.map((f) => (
              <li key={f.path} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate" title={f.path}>{f.path}</span>
                <span className="flex shrink-0 items-center gap-3 text-slate-500">
                  {fmtSize(f.size)}
                  <button onClick={() => api.download(job.id, f.path)} className="text-brand-500 hover:text-brand-700" aria-label={`Download ${f.path}`}>
                    <Icon name="download" className="h-4 w-4" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
