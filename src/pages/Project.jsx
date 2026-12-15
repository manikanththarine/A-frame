import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Alert } from '../components/ui.jsx'
import { buildSfatInput, serialize, sfatFileName } from '../engine/buildSfatInput.js'
import { customLossMm, embedment } from '../engine/derive.js'
import { SCHEMA_VERSION, defaultState, migrate } from '../engine/defaults.js'
import { SECTIONS, TABS } from '../engine/fields.js'
import { sampleState } from '../engine/sample.js'
import { validate } from '../engine/validate.js'
import { ChangeCtx, Derived, IssueCtx, FieldInput, diffLeaves, leafMap } from './project/common.jsx'
import RunDialog from './project/RunDialog.jsx'
import ResultPanel from './project/ResultPanel.jsx'
import { AutoEditor, NodesEditor, PierEditor, PMultEditor, SingleMultiEditor, SoilEditor, TablesEditor, VerticalEditor } from './project/editors.jsx'

// Wide editors shown in the right pane, keyed by the left tab they belong to.
const EDITORS = {
  geo: [['soil', 'Soil profile', SoilEditor], ['pmult', 'P multiplier (inactive)', PMultEditor]],
  loads: [['piers', 'Pier head loads', PierEditor], ['single', 'Single / multiple loads', SingleMultiEditor]],
  sections: [['auto', 'Auto dimensions', AutoEditor], ['tables', 'Section tables', TablesEditor]],
  vert: [['vsoil', 'Vertical soil', VerticalEditor]],
  nodes: [['nodes', 'Node tables', NodesEditor]],
}
const STRIP = { soil: 'geo', pmult: 'geo', piers: 'loads', single: 'loads', auto: 'sections', tables: 'sections', vsoil: 'vert', nodes: 'nodes' }

function Toasts({ items, onClose }) {
  return (
    <div className="pointer-events-none fixed inset-x-3 top-16 z-50 flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:top-4 sm:w-96 lg:top-4" aria-live="assertive">
      {items.map((t) => (
        <button key={t.key} type="button" role="alert" onClick={() => onClose(t.key)}
          className={`pointer-events-auto flex items-start gap-2 rounded-lg border px-3 py-2.5 text-left text-sm shadow-lg ${t.level === 'error' ? 'border-red-300 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
          <span className="mt-0.5 shrink-0 rounded bg-white/70 px-1.5 text-[11px] font-bold">{t.id}</span>
          <span className="min-w-0 break-words">{t.msg}</span><span className="ml-auto pl-2 opacity-60">✕</span>
        </button>
      ))}
    </div>
  )
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name.replace(/[\\/:*?"<>|]+/g, '_') })
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ProjectPicker({ list, id, onPick }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState('')
  const box = useRef(null)
  useEffect(() => {
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', away); document.addEventListener('touchstart', away)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away) }
  }, [])
  const current = list.find((p) => String(p.id) === String(id)), term = q.trim().toLowerCase()
  const shown = list.filter((p) => !term || (p.name || 'Untitled').toLowerCase().includes(term) || (p.mine === false && (p.owner || '').toLowerCase().includes(term)))
  const pick = (pid) => { onPick(pid); setOpen(false); setQ('') }
  return (
    <div ref={box} className="relative w-full sm:w-64">
      <input type="search" className="field" placeholder={current ? current.name || 'Untitled' : 'Search projects…'} value={q} onFocus={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' && shown[0]) pick(shown[0].id) }} aria-label="Search projects" role="combobox" aria-expanded={open} />
      {open && (
        <ul className="absolute z-40 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg" role="listbox">
          <li><button type="button" className="w-full px-3 py-2 text-left font-medium text-brand-500 hover:bg-slate-50" onClick={() => pick('')}>+ New project</button></li>
          {shown.map((p) => <li key={p.id}><button type="button" role="option" className={`w-full px-3 py-2 text-left hover:bg-slate-50 ${String(p.id) === String(id) ? 'bg-slate-100 font-semibold' : ''}`} onClick={() => pick(p.id)}>{p.name || 'Untitled'}{p.mine === false && <span className="block text-xs font-normal text-slate-500">{p.owner}</span>}</button></li>)}
          {!shown.length && <li className="px-3 py-2 text-slate-500">No matches</li>}
        </ul>
      )}
    </div>
  )
}

function Strip({ title, summary, onOpen }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 sm:col-span-2 lg:col-span-3">
      <span className="text-sm text-slate-700"><b>{title}</b> · {summary}</span>
      <button type="button" className="text-sm font-medium text-brand-500 hover:underline" onClick={onOpen}>Edit in review pane →</button>
    </div>
  )
}

function stripSummary(id, d) {
  const n = (a) => `${a.length} ${a.length === 1 ? 'row' : 'rows'}`
  switch (id) {
    case 'soil': return `${d.soil.length} ${d.soil.length === 1 ? 'layer' : 'layers'}`
    case 'pmult': return `${n(d.pmult.rows)} (not read by the solver)`
    case 'piers': return `${d.piers.length} ${d.piers.length === 1 ? 'pier' : 'piers'} → ${d.piers.reduce((a, p) => a + (p.uls ? 1 : 0) + (p.sls ? 1 : 0), 0)} load rows`
    case 'single': return `single ${d.singleLoad.length}, multi ${d.multiLoad.length}`
    case 'auto': return `frame ${d.autoFrame.length} · pile ${d.autoPile.length} · head ${d.autoHead.length} candidates`
    case 'tables': return `V1 ${d.tableV1.length} · V2 ${d.tableV2.length} · custom ${d.tableCustom.length}`
    case 'vsoil': return `${d.vsoil.length} soil layers, ${d.blades.length} blades`
    default: return `Array opt ${d.nodes.option}, Motor derived`
  }
}

function Issues({ result, onJump }) {
  const { errors, warnings, notes } = result
  const row = (x, cls, tag) => (
    <li key={x.id + x.msg}><button type="button" onClick={() => onJump(x.to)} className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-white/60 ${cls}`}>
      <span className="mt-0.5 shrink-0 rounded px-1.5 text-[11px] font-bold uppercase">{x.id}</span><span className="min-w-0 break-words">{x.msg}</span></button></li>
  )
  if (!errors.length && !warnings.length && !notes.length) return <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">✓ No errors or warnings.</div>
  return (
    <div className="space-y-2">
      {!!errors.length && <div className="rounded-lg border border-red-200 bg-red-50 p-2"><div className="px-2 text-xs font-semibold uppercase text-red-800">{errors.length} error{errors.length > 1 ? 's' : ''} - block saving a runnable JSON</div><ul>{errors.map((x) => row(x, 'text-red-800'))}</ul></div>}
      {!!warnings.length && <div className="rounded-lg border border-amber-200 bg-amber-50 p-2"><div className="px-2 text-xs font-semibold uppercase text-amber-900">{warnings.length} warning{warnings.length > 1 ? 's' : ''}</div><ul>{warnings.map((x) => row(x, 'text-amber-900'))}</ul></div>}
      {!!notes.length && <div className="rounded-lg border border-slate-200 bg-slate-50 p-2"><div className="px-2 text-xs font-semibold uppercase text-slate-600">Notes</div><ul>{notes.map((x) => row(x, 'text-slate-600'))}</ul></div>}
    </div>
  )
}

function JsonPane({ data, saved, json, text }) {
  const [copied, setCopied] = useState(false)
  const diff = useMemo(() => {
    if (!saved) return null
    const a = leafMap(buildSfatInput(saved)), b = leafMap(json)
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ({ k, from: a[k], to: b[k] }))
  }, [saved, json])
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={async () => { await navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied ✓' : 'Copy'}</button>
        <button type="button" className="btn" onClick={() => download(sfatFileName(data), text)}>Download {sfatFileName(data).slice(0, 36)}</button>
      </div>
      {diff && (
        <details className="card p-3 text-sm" open={!!diff.length}>
          <summary className="cursor-pointer font-semibold text-slate-800">Changes since last save · {diff.length} {diff.length === 1 ? 'key' : 'keys'}</summary>
          <ul className="mt-2 max-h-56 space-y-1 overflow-auto font-mono text-xs">
            {diff.map((d) => <li key={d.k} className="break-all"><span className="text-slate-500">{d.k}</span>: <span className="text-red-700 line-through">{JSON.stringify(d.from) ?? '∅'}</span> → <span className="text-green-700">{JSON.stringify(d.to) ?? '∅'}</span></li>)}
            {!diff.length && <li className="font-sans text-slate-500">No key differs from the saved version.</li>}
          </ul>
        </details>
      )}
      <pre className="max-h-[70vh] overflow-auto rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">{text}</pre>
    </div>
  )
}

export default function Project() {
  const { user } = useAuth()
  const [data, setData] = useState(defaultState)
  const [saved, setSaved] = useState(null)
  const [id, setId] = useState(null)
  const [list, setList] = useState([])
  const [busy, setBusy] = useState(false)
  const [runOpen, setRunOpen] = useState(false)
  const [lastRun, setLastRun] = useState(null)
  const runKey = (pid) => `aframe_lastrun_${pid}`
  useEffect(() => { try { setLastRun(id ? localStorage.getItem(runKey(id)) : null) } catch { setLastRun(null) } }, [id])
  const finishRun = (jobId) => { setLastRun(jobId); try { localStorage.setItem(runKey(id), jobId) } catch { /* private mode */ } setRight('run'); setMobile('review'); setRunOpen(false) }
  const [msg, setMsg] = useState(null)
  const [tab, setTab] = useState('geo')
  const [right, setRight] = useState('review')
  const [mobile, setMobile] = useState('inputs')
  const [split, setSplit] = useState(() => { try { return Number(localStorage.getItem('aframe_split')) || 42 } catch { return 42 } })
  const wrap = useRef(null)

  const refresh = () => api.projects().then((r) => setList(Array.isArray(r) ? r : r?.projects ?? [])).catch((e) => setMsg({ kind: 'error', text: e.message }))
  useEffect(() => { refresh() }, [])
  // New projects take EOR / email from the signed-in user.
  useEffect(() => { if (user && !id) setData((d) => (d.site.email ? d : { ...d, site: { ...d.site, email: String(user) } })) }, [user, id])

  const setField = (sec, k, v) => setData((d) => ({ ...d, [sec]: { ...d[sec], [k]: v } }))
  const setKey = (k, v) => setData((d) => ({ ...d, [k]: v }))

  const result = useMemo(() => validate(data), [data])
  const json = useMemo(() => buildSfatInput(data), [data])
  const text = useMemo(() => serialize(json), [json])
  const changed = useMemo(() => (saved ? diffLeaves(saved, data).length : 0), [saved, data])
  const byField = useMemo(() => {
    const m = {}
    for (const [level, arr] of [['error', result.errors], ['warning', result.warnings]]) for (const x of arr) for (const f of x.fields ?? []) (m[f] ??= []).push({ ...x, level })
    return m
  }, [result])
  // Toast only for problems an edit has just created (not for ones already showing, nor after load / sample / discard).
  const [toasts, setToasts] = useState([])
  const seen = useRef(null)
  const quiet = useRef(true)
  const closeToast = (key) => setToasts((t) => t.filter((x) => x.key !== key))
  useEffect(() => {
    const all = [...result.errors.map((x) => ({ ...x, level: 'error' })), ...result.warnings.map((x) => ({ ...x, level: 'warning' }))]
    const keys = new Set(all.map((x) => x.id + x.msg))
    const timer = setTimeout(() => {
      if (!quiet.current && seen.current) {
        const fresh = all.filter((x) => !seen.current.has(x.id + x.msg)).slice(0, 3)
        if (fresh.length) {
          const add = fresh.map((x) => ({ ...x, key: x.id + x.msg + Date.now() }))
          setToasts((t) => [...t, ...add].slice(-4))
          add.forEach((x) => setTimeout(() => closeToast(x.key), 6000))
        }
      }
      quiet.current = false; seen.current = keys
    }, 700) // wait until the user pauses typing
    return () => clearTimeout(timer)
  }, [result])
  const blocked = result.errors.length > 0

  const jump = (to) => {
    if (!to) return
    setTab(to.tab); setMobile('inputs')
    setTimeout(() => document.getElementById(`sec-${to.sec}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
  }
  const openEditor = (strip) => { setTab(STRIP[strip]); setRight('review'); setMobile('review'); setTimeout(() => document.getElementById(`ed-${strip}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80) }

  const save = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await api.saveProject(id, { name: data.site.projectName, data: { ...data, schemaVersion: SCHEMA_VERSION } })
      setId(r.id); setSaved(structuredClone(data)); refresh()
      setMsg(blocked ? { kind: 'warn', text: `Saved, but ${result.errors.length} error(s) must be fixed before the JSON is runnable.` } : { kind: 'ok', text: 'Saved to database.' })
      return true
    } catch (e) { setMsg({ kind: 'error', text: e.message }); return false } finally { setBusy(false) }
  }
  const run = async () => {
    if (blocked) { setRight('review'); setMobile('review'); setMsg({ kind: 'error', text: `Fix ${result.errors.length} error(s) before running.` }); return }
    if ((!id || changed > 0) && !(await save())) return
    setRunOpen(true)
  }
  const load = async (pid) => {
    if (!pid) { setId(null); quiet.current = true; setData(defaultState()); setSaved(null); setMsg(null); return }
    try { const r = await api.project(pid); const d = migrate(r.data); quiet.current = true; setId(r.id); setData(d); setSaved(structuredClone(d)); setMsg(null) } catch (e) { setMsg({ kind: 'error', text: e.message }) }
  }
  const remove = async () => {
    if (!id || !confirm('Delete this saved project?')) return
    try { await api.deleteProject(id); await load(''); refresh(); setMsg({ kind: 'ok', text: 'Deleted.' }) } catch (e) { setMsg({ kind: 'error', text: e.message }) }
  }
  const loadSample = () => { if (!changed && !data.site.projectName || confirm('Replace the current inputs with the sample project?')) { quiet.current = true; setData(sampleState()); setMsg({ kind: 'ok', text: 'Sample project loaded (not saved yet).' }) } }
  const discard = () => { if (saved && confirm('Discard all unsaved changes?')) quiet.current = true; setData(structuredClone(saved)) }
  const dlJson = () => { if (blocked && !confirm(`${result.errors.length} error(s) remain; this JSON would not run. Download anyway?`)) return; download(sfatFileName(data), text) }

  // ---- resizable divider
  const drag = (e) => {
    e.preventDefault()
    const box = wrap.current.getBoundingClientRect()
    const move = (ev) => { const p = Math.min(70, Math.max((380 / box.width) * 100, ((ev.clientX - box.left) / box.width) * 100)); setSplit(p) }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setSplit((p) => { try { localStorage.setItem('aframe_split', String(Math.round(p))) } catch { /* private mode */ }; return p }) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }

  const reveal = (s) => (s.derived === 'embedment' ? embedment(data.gs, data.gs['Load Application']) : null)
  const visible = SECTIONS.filter((s) => s.tab === tab && (!s.when || s.when(data)))
  const lossMm = customLossMm(data.corr)
  const editors = EDITORS[tab] ?? []

  return (
    <ChangeCtx.Provider value={{ saved, data }}>
      <IssueCtx.Provider value={byField}>
      <Toasts items={toasts} onClose={closeToast} />
      {runOpen && id && <RunDialog id={id} name={data.site.projectName} onClose={() => setRunOpen(false)} onSuccess={finishRun} />}
      <div className="compact space-y-3">
        {/* persistent header */}
        <div className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-slate-100/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="mr-2 hidden text-lg font-bold text-slate-900 xl:block">Project Inputs</h1>
            <ProjectPicker list={list} id={id} onPick={load} />
            <button type="button" title={result.errors.map((e) => `${e.id}: ${e.msg}`).join('\n') || 'No errors'} onClick={() => { setRight('review'); setMobile('review') }}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${blocked ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
              {blocked ? `${result.errors.length} error${result.errors.length > 1 ? 's' : ''}` : '✓ valid'}{result.warnings.length ? ` · ${result.warnings.length} warn` : ''}
            </button>
            {changed > 0 && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900">{changed} changed</span>}
            <div className="ml-auto flex flex-wrap gap-2">
              <button type="button" className="btn-ghost !py-2" onClick={loadSample}>Load sample</button>
              <button type="button" className="btn-ghost !py-2" disabled={blocked && false} onClick={dlJson} title={blocked ? 'Errors remain' : 'Download sfatInput JSON'}>Download JSON</button>
              <button type="button" className="btn !py-2" disabled={busy} onClick={run} title={blocked ? 'Fix the errors first' : 'Save, then send to the solver'}>▶ Run</button>
              {id && <button type="button" className="btn-ghost !py-2" onClick={remove}>Delete</button>}
              <button type="button" className="btn !py-2" disabled={busy} onClick={save}>{busy ? 'Saving…' : id ? 'Update' : 'Save'}</button>
            </div>
          </div>
          {/* tablet/phone pane switch */}
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-slate-200 p-1 lg:hidden" role="tablist">
            {[['inputs', 'Inputs'], ['review', `Review${blocked ? ` (${result.errors.length})` : ''}`]].map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={mobile === k} onClick={() => setMobile(k)} className={`rounded-md py-1.5 text-sm font-medium ${mobile === k ? 'bg-white shadow' : 'text-slate-600'}`}>{l}</button>
            ))}
          </div>
        </div>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

        <div ref={wrap} className="lg:grid lg:items-start" style={{ gridTemplateColumns: `minmax(380px, ${split}fr) 10px minmax(0, ${100 - split}fr)` }}>
          {/* LEFT: inputs */}
          <div className={`${mobile === 'inputs' ? '' : 'hidden'} min-w-0 space-y-3 lg:block lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pr-2`}>
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist">
              {TABS.map((t) => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`${tab === t.key ? 'btn' : 'btn-ghost'} shrink-0 !px-3 !py-2 whitespace-nowrap`}>{t.title}</button>)}
            </div>
            {visible.map((s) => (
              <section key={s.id} id={`sec-${s.id}`} className="card scroll-mt-32 p-3 sm:p-4">
                <h2 className="mb-3 text-base font-semibold text-slate-900">{s.title}</h2>
                {s.strip
                  ? <Strip title={s.title} summary={stripSummary(s.strip, data)} onOpen={() => openEditor(s.strip)} />
                  : <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3">
                    {s.fields.map((f, i) => f.derived
                      ? <Derived key={f.derived} label="Embedment" value={Math.round(reveal(f) * 1e4) / 1e4} unit="ft" tone={reveal(f) > 0 ? '' : 'bad'} />
                      : <FieldInput key={f.sec + f.k} f={f} state={data} value={data[f.sec][f.k]} onChange={(v) => setField(f.sec, f.k, v)} />)}
                    {s.id === 'corr' && <Derived label="Computed loss" value={lossMm == null ? 'by engine' : lossMm} unit={lossMm == null ? '' : 'mm'} />}
                  </div>}
              </section>
            ))}
            <div className="flex justify-between gap-2 pb-2">
              <button type="button" className="btn-ghost" disabled={tab === TABS[0].key} onClick={() => setTab(TABS[TABS.findIndex((t) => t.key === tab) - 1].key)}>← Back</button>
              <button type="button" className="btn" disabled={tab === TABS.at(-1).key} onClick={() => setTab(TABS[TABS.findIndex((t) => t.key === tab) + 1].key)}>Next →</button>
            </div>
          </div>

          {/* divider */}
          <div onPointerDown={drag} className="mx-auto hidden h-[calc(100vh-9rem)] w-2.5 cursor-col-resize items-center justify-center lg:flex" role="separator" aria-orientation="vertical" aria-label="Resize panes">
            <div className="h-16 w-1 rounded bg-slate-300 hover:bg-brand-500" />
          </div>

          {/* RIGHT: review / JSON */}
          <div className={`${mobile === 'review' ? '' : 'hidden'} min-w-0 space-y-3 lg:block lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pl-1`}>
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              {[['review', `Input review${changed ? ` · ${changed} changed` : ''}`], ['json', 'JSON'], ['run', 'Result']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={right === k} onClick={() => setRight(k)} className={`${right === k ? 'btn' : 'btn-ghost'} !px-3 !py-2`}>{l}</button>)}
              {changed > 0 && <button type="button" className="ml-auto text-sm font-medium text-amber-800 hover:underline" onClick={discard}>Discard changes</button>}
            </div>
            {right === 'run'
              ? (lastRun
                ? <ResultPanel jobId={lastRun} />
                : <div className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">No run yet. Press <b>▶ Run</b> to analyse this project; the results appear here.</div>)
              : right === 'json'
              ? <JsonPane data={data} saved={saved} json={json} text={text} />
              : <>
                <Issues result={result} onJump={jump} />
                {editors.map(([key, title, Ed]) => <div key={key}><Ed data={data} setKey={setKey} /></div>)}
                {!editors.length && <div className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">This tab has no wide editors. Everything is on the left; validation shows above.</div>}
              </>}
          </div>
        </div>
      </div>
      </IssueCtx.Provider>
    </ChangeCtx.Provider>
  )
}
