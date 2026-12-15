import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api.js'
import { Alert } from '../../components/ui.jsx'

const LEG = ['#2563eb', '#dc2626', '#16a34a', '#9333ea']
const QTY = [['deflection', 'Deflection (in)'], ['moment', 'Moment'], ['shear', 'Shear force'], ['reaction', 'Reaction']]
const fmt = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? v : Number(v.toFixed(3))) : v ?? '—')
const ok = (s) => /ok|pass/i.test(String(s)) && !/not|fail/i.test(String(s))
const Badge = ({ v }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${ok(v) ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{String(v)}</span>
const isStatus = (k) => /status/i.test(k)

function rows(obj) { // { col: [v...] } -> [{col: v}]
  const cols = Object.keys(obj ?? {}), n = Math.max(0, ...cols.map((c) => (Array.isArray(obj[c]) ? obj[c].length : 0)))
  return { cols, data: Array.from({ length: n }, (_, i) => Object.fromEntries(cols.map((c) => [c, obj[c]?.[i]]))) }
}

function DataTable({ obj }) {
  const { cols, data } = rows(obj)
  if (!data.length) return <p className="text-sm text-slate-500">No rows.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead><tr className="text-slate-500">{cols.map((c) => <th key={c} className="whitespace-nowrap px-2 pb-2 font-medium">{c}</th>)}</tr></thead>
        <tbody>{data.map((r, i) => <tr key={i} className="border-t border-slate-100">{cols.map((c) => <td key={c} className="whitespace-nowrap px-2 py-1.5">{isStatus(c) ? <Badge v={r[c]} /> : fmt(r[c])}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function Chart({ depth, series, label }) {
  const W = 380, H = 320, L = 46, R = 12, T = 12, B = 34
  const all = series.flat().filter((v) => Number.isFinite(v))
  if (!depth?.length || !all.length) return <p className="text-sm text-slate-500">No data.</p>
  let lo = Math.min(...all, 0), hi = Math.max(...all, 0); if (lo === hi) hi = lo + 1
  const d0 = Math.min(...depth), d1 = Math.max(...depth)
  const x = (v) => L + ((v - lo) / (hi - lo)) * (W - L - R)
  const y = (d) => T + ((d - d0) / (d1 - d0 || 1)) * (H - T - B) // depth increases downward
  const ticks = (a, b) => Array.from({ length: 5 }, (_, i) => a + ((b - a) * i) / 4)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-md" role="img" aria-label={label}>
      {ticks(lo, hi).map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={T} y2={H - B} stroke="#e2e8f0" /><text x={x(t)} y={H - B + 14} fontSize="9" textAnchor="middle" fill="#64748b">{fmt(Number(t.toPrecision(3)))}</text></g>)}
      {ticks(d0, d1).map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e2e8f0" /><text x={L - 4} y={y(t) + 3} fontSize="9" textAnchor="end" fill="#64748b">{fmt(Number(t.toFixed(1)))}</text></g>)}
      {lo < 0 && hi > 0 && <line x1={x(0)} x2={x(0)} y1={T} y2={H - B} stroke="#94a3b8" />}
      {series.map((s, i) => <polyline key={i} fill="none" stroke={LEG[i % 4]} strokeWidth="1.6" points={s.map((v, k) => `${x(v).toFixed(1)},${y(depth[k]).toFixed(1)}`).join(' ')} />)}
      <text x={(L + W - R) / 2} y={H - 4} fontSize="10" textAnchor="middle" fill="#334155">{label}</text>
      <text x="10" y={(T + H - B) / 2} fontSize="10" textAnchor="middle" fill="#334155" transform={`rotate(-90 10 ${(T + H - B) / 2})`}>Depth (ft)</text>
    </svg>
  )
}

export default function ResultPanel({ jobId }) {
  const [res, setRes] = useState(null)
  const [err, setErr] = useState('')
  const [pier, setPier] = useState('')
  const [qty, setQty] = useState('deflection')
  useEffect(() => {
    setRes(null); setErr('')
    api.jobResult(jobId).then((r) => { setRes(r); setPier(Object.keys(r.plots ?? {})[0] ?? '') }).catch((e) => setErr(e.message))
  }, [jobId])
  const piers = useMemo(() => Object.keys(res?.plots ?? {}), [res])
  if (err) return <Alert>{err}</Alert>
  if (!res) return <p className="text-sm text-slate-500">Loading results…</p>
  if (!res.available) return <Alert kind="warn">{res.message}{res.detail ? ` — ${typeof res.detail === 'string' ? res.detail : JSON.stringify(res.detail)}` : ''}</Alert>

  const { data: sum } = rows(res.summary)
  const failing = sum.filter((r) => !ok(r['Check Status'])).length
  const p = res.plots[pier]
  const series = p?.[qty] ?? []
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-base font-semibold text-slate-900">Results{res.project ? ` · ${res.project}` : ''}</h3>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${failing ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>{failing ? `${failing} of ${sum.length} piers failing` : `All ${sum.length} piers OK`}</span>
      </div>
      <section><h4 className="mb-1 text-sm font-semibold text-slate-700">Pile check summary</h4><DataTable obj={res.summary} /></section>
      {Object.entries(res.cases).map(([name, o]) => <section key={name}><h4 className="mb-1 text-sm font-semibold text-slate-700">Load cases · {name}</h4><DataTable obj={o} /></section>)}
      {piers.length > 0 && (
        <section>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-slate-700">Pile response</h4>
            <select className="field !w-auto !py-1" value={pier} onChange={(e) => setPier(e.target.value)} aria-label="Pier">{piers.map((n) => <option key={n}>{n}</option>)}</select>
            <select className="field !w-auto !py-1" value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Quantity">{QTY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <span className="flex gap-2 text-xs text-slate-600">{series.map((_, i) => <span key={i} className="flex items-center gap-1"><i className="inline-block h-2 w-3 rounded" style={{ background: LEG[i % 4] }} />Leg {i + 1}</span>)}</span>
          </div>
          <Chart depth={p?.depth} series={series} label={QTY.find(([k]) => k === qty)[1]} />
        </section>
      )}
    </div>
  )
}
