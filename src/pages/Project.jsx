import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Alert } from '../components/ui.jsx'
import { customLossMm, embedment } from '../engine/derive.js'
import { SCHEMA_VERSION, defaultState, flagsToJson, migrate } from '../engine/defaults.js'
import { SECTIONS, TABS } from '../engine/fields.js'
import { sampleState } from '../engine/sample.js'
import { validate } from '../engine/validate.js'
import { ChangeCtx, Derived, IssueCtx, FieldInput, diffLeaves } from './project/common.jsx'
import RunDialog from './project/RunDialog.jsx'
import ResultPanel from './project/ResultPanel.jsx'
import { AutoEditor, PierEditor, PMultEditor, AFrameEditor, SingleMultiEditor, SoilEditor, TablesEditor, VerticalEditor } from './project/editors.jsx'

// Table editors, keyed by the `strip` name of the section they belong to.
const EDITORS = { soil: SoilEditor, pmult: PMultEditor, piers: PierEditor, single: SingleMultiEditor, auto: AutoEditor, tables: TablesEditor, vsoil: VerticalEditor, aframe: AFrameEditor }

// Three pages: General (project details), Settings (options) and Inputs (everything else, one page per heading).
// Settings tab: every Yes/No option, plus these few choices.
const ALSO_SETTINGS = ['lo.Load Case', 'gs.Algo', 'gs.No of Elements', 'gs.design_code', 'gs.Channel Engine', 'gs.H1 Biaxial', 'gs.HR C_Bar Section Rev']
const isSetting = (f) => f.t === 'yn' || f.t === 'yn01' || ALSO_SETTINGS.includes(`${f.sec}.${f.k}`)
const PAGE_TABS = [{ key: 'general', title: 'General' }, { key: 'settings', title: 'Settings' }, { key: 'inputs', title: 'Inputs' }]
const pageOf = (sec) => (sec === 'site' ? 'general' : sec === 'checks' ? 'settings' : 'inputs')
// Back / Next order: General, Settings, then each Inputs page.
const STEPS = [['general'], ['settings'], ...TABS.map((t) => ['inputs', t.key])]
const EXTRA = { aframe: [{ sec: 'aframe', k: 'use', l: 'Use A-Frame final dimension', t: 'yn' }], pmult: [{ sec: 'pmult', k: 'consider', l: 'Consider P Factor', t: 'yn' }], tables: [{ sec: 'sectionTable', k: 'useCustom', l: 'Use custom section table', t: 'yn' }] }
const SETTINGS = SECTIONS.map((s) => ({ ...s, fields: [...(s.fields ?? []).filter(isSetting), ...(EXTRA[s.id] ?? [])] })).filter((s) => s.fields.length)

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
    <div ref={box} className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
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

function Issues({ result, onJump }) {
  const { errors, warnings, notes } = result
  const row = (x, cls, tag) => (
    <li key={x.id + x.msg}><button type="button" onClick={() => onJump(x.to)} className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-white/60 ${cls}`}>
      <span className="mt-0.5 shrink-0 rounded px-1.5 text-[11px] font-bold uppercase">{x.id}</span><span className="min-w-0 break-words">{x.msg}</span></button></li>
  )
  if (!errors.length && !warnings.length && !notes.length) return <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">✓ No errors or warnings.</div>
  return (
    <div className="space-y-2">
      {!!errors.length && <div className="rounded-lg border border-red-200 bg-red-50 p-2"><div className="px-2 text-xs font-semibold uppercase text-red-800">{errors.length} error{errors.length > 1 ? 's' : ''} - block running</div><ul>{errors.map((x) => row(x, 'text-red-800'))}</ul></div>}
      {!!warnings.length && <div className="rounded-lg border border-amber-200 bg-amber-50 p-2"><div className="px-2 text-xs font-semibold uppercase text-amber-900">{warnings.length} warning{warnings.length > 1 ? 's' : ''}</div><ul>{warnings.map((x) => row(x, 'text-amber-900'))}</ul></div>}
      {!!notes.length && <div className="rounded-lg border border-slate-200 bg-slate-50 p-2"><div className="px-2 text-xs font-semibold uppercase text-slate-600">Notes</div><ul>{notes.map((x) => row(x, 'text-slate-600'))}</ul></div>}
    </div>
  )
}

export default function Project() {
  const { user } = useAuth()
  const [data, setData] = useState(defaultState)
  const [saved, setSaved] = useState(null)
  const [id, setId] = useState(null)
  const [list, setList] = useState([])
  const { id: routeId } = useParams() // 'new' or a saved project's id
  const navigate = useNavigate()
  const opened = useRef('new') // route id whose data is currently in the form
  const wanted = useRef(routeId)
  const [ready, setReady] = useState(routeId === 'new')
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)
  const [runOpen, setRunOpen] = useState(false)
  const [lastRun, setLastRun] = useState(null)
  const runKey = (pid) => `aframe_lastrun_${pid}`
  useEffect(() => { try { setLastRun(id ? localStorage.getItem(runKey(id)) : null) } catch { setLastRun(null) } }, [id])
  const finishRun = (jobId) => { setLastRun(jobId); try { localStorage.setItem(runKey(id), jobId) } catch { /* private mode */ } setRight('run'); setMobile('review'); setRunOpen(false) }
  const [msg, setMsg] = useState(null)
  const [tab, setTab] = useState('general')
  const [group, setGroup] = useState(TABS[0].key) // current page within Inputs
  const pane = useRef(null)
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
    setTab(pageOf(to.sec)); if (pageOf(to.sec) === 'inputs') setGroup(to.tab); setMobile('inputs')
    setTimeout(() => document.getElementById(`sec-${to.sec}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
  }

  const openPage = (page, key) => {
    setTab(page); if (key) setGroup(key)
    pane.current?.scrollTo({ top: 0 }); window.scrollTo({ top: 0 })
  }

  const save = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await api.saveProject(id, { name: data.site.projectName, data: { ...flagsToJson(data), schemaVersion: SCHEMA_VERSION } })
      setId(r.id); setSaved(structuredClone(data)); refresh()
      if (!id) { opened.current = String(r.id); navigate(`/project/${r.id}`, { replace: true }) }
      setMsg(blocked ? { kind: 'warn', text: `Saved, but ${result.errors.length} error(s) must be fixed before the project can run.` } : { kind: 'ok', text: 'Saved to database.' })
      return true
    } catch (e) { setMsg({ kind: 'error', text: e.message }); return false } finally { setBusy(false) }
  }
  const run = async () => {
    if (blocked) { setRight('review'); setMobile('review'); setMsg({ kind: 'error', text: `Fix ${result.errors.length} error(s) before running.` }); return }
    if ((!id || changed > 0) && !(await save())) return
    setRunOpen(true)
  }
  // Fill the form from the URL. Saving a new project changes the URL too, but the form already holds that data.
  useEffect(() => {
    wanted.current = routeId
    setLoadError('')
    if (routeId === opened.current) { setReady(true); return }
    setMsg(null); setRunOpen(false)
    if (routeId === 'new') { opened.current = 'new'; setId(null); quiet.current = true; setData(defaultState()); setSaved(null); setReady(true); return }
    setReady(false)
    api.project(routeId).then((r) => {
      if (wanted.current !== routeId) return
      const d = migrate(r.data); opened.current = routeId; quiet.current = true; setId(r.id); setData(d); setSaved(structuredClone(d)); setReady(true)
    }).catch((e) => { if (wanted.current === routeId) setLoadError(e.message) })
  }, [routeId])
  const go = (path) => { if (changed && !confirm('Leave this project and lose the unsaved changes?')) return; navigate(path) }
  const remove = async () => {
    if (!id || !confirm('Delete this saved project?')) return
    try { await api.deleteProject(id); navigate('/project', { state: { notice: 'Project deleted.' } }) } catch (e) { setMsg({ kind: 'error', text: e.message }) }
  }
  const loadSample = () => { if (!changed && !data.site.projectName || confirm('Replace the current inputs with the sample project?')) { quiet.current = true; setData(sampleState()); setMsg({ kind: 'ok', text: 'Sample project loaded (not saved yet).' }) } }
  const discard = () => { if (saved && confirm('Discard all unsaved changes?')) quiet.current = true; setData(structuredClone(saved)) }

  // ---- resizable divider
  const drag = (e) => {
    e.preventDefault()
    const box = wrap.current.getBoundingClientRect()
    const move = (ev) => { const p = Math.min(70, Math.max((380 / box.width) * 100, ((ev.clientX - box.left) / box.width) * 100)); setSplit(p) }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setSplit((p) => { try { localStorage.setItem('aframe_split', String(Math.round(p))) } catch { /* private mode */ }; return p }) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }

  const reveal = (s) => (s.derived === 'embedment' ? embedment(data.gs, data.gs['Load Application']) : null)
  const applies = (s) => !s.when || s.when(data)
  const visible = tab === 'settings'
    ? SETTINGS.filter(applies)
    : SECTIONS.filter((x) => pageOf(x.id) === tab && (tab !== 'inputs' || x.tab === group) && applies(x))
      .map((x) => (x.fields ? { ...x, fields: x.fields.filter((f) => !isSetting(f)) } : x))
      .filter((x) => x.strip || x.fields.length)
  const lossMm = customLossMm(data.corr)
  const step = STEPS.findIndex(([page, key]) => page === tab && (!key || key === group))

  if (loadError || !ready) {
    return (
      <div className="space-y-3">
        <button type="button" className="btn-ghost" onClick={() => navigate('/project')}>← Projects</button>
        {loadError ? <Alert kind="error">{loadError}</Alert> : <div className="card p-8 text-center text-slate-500">Loading project…</div>}
      </div>
    )
  }

  return (
    <ChangeCtx.Provider value={{ saved, data }}>
      <IssueCtx.Provider value={byField}>
      <Toasts items={toasts} onClose={closeToast} />
      {runOpen && id && <RunDialog id={id} name={data.site.projectName} onClose={() => setRunOpen(false)} onSuccess={finishRun} />}
      <div className="compact space-y-3">
        {/* persistent header */}
        <div className="-mx-4 border-b border-slate-200 bg-slate-100/95 px-4 py-2 sm:-mx-6 sm:px-6 lg:sticky lg:top-0 lg:z-20 lg:-mx-8 lg:px-8 lg:backdrop-blur">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost !py-2" onClick={() => go('/project')}>←</button>
            <h1 className="mr-2 hidden text-lg font-bold text-slate-900 xl:block">Project Inputs</h1>
            <ProjectPicker list={list} id={id} onPick={(pid) => go(`/project/${pid || 'new'}`)} />
            <button type="button" title={result.errors.map((e) => `${e.id}: ${e.msg}`).join('\n') || 'No errors'} onClick={() => { setRight('review'); setMobile('review') }}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${blocked ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
              {blocked ? `${result.errors.length} error${result.errors.length > 1 ? 's' : ''}` : '✓ valid'}{result.warnings.length ? ` · ${result.warnings.length} warn` : ''}
            </button>
            {changed > 0 && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-sm font-medium text-amber-900">{changed} changed</span>}
            <div className="ml-auto flex flex-wrap gap-2">
              <button type="button" className="btn-ghost !py-2" onClick={loadSample}>Load sample</button>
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
          <div className={`${mobile === 'inputs' ? '' : 'hidden'} min-w-0 lg:flex lg:max-h-[calc(100vh-9rem)] lg:flex-col`}>
            <div className="sticky top-[calc(max(0.75rem,env(safe-area-inset-top))+2.5rem)] z-20 -mx-1 flex h-12 items-center gap-1.5 overflow-x-auto bg-slate-100 px-1 lg:static lg:h-auto lg:flex-wrap lg:overflow-visible lg:pb-2" role="tablist">
              {PAGE_TABS.map((t) => <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => openPage(t.key)} className={`${tab === t.key ? 'btn' : 'btn-ghost'} shrink-0 !px-3 !py-2 whitespace-nowrap`}>{t.title}</button>)}
            </div>
            {tab === 'inputs' && (
              <div className="-mx-1 flex shrink-0 gap-1.5 overflow-x-auto px-1 pb-2 lg:flex-wrap lg:overflow-visible" role="tablist" aria-label="Input pages">
                {TABS.map((t) => <button key={t.key} type="button" role="tab" aria-selected={group === t.key} onClick={() => openPage('inputs', t.key)} className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${group === t.key ? 'border-brand-500 bg-brand-500/10 text-brand-500' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-500'}`}>{t.title}</button>)}
              </div>
            )}
            <div ref={pane} className="space-y-3 lg:min-h-0 lg:overflow-y-auto lg:pr-2">
            {visible.map((s) => {
              const Ed = tab === 'settings' ? null : EDITORS[s.strip]
              return (
                <Fragment key={s.id}>
                {Ed ? <div id={`sec-${s.id}`} className="scroll-mt-32"><Ed data={data} setKey={setKey} /></div> : (
                <section id={`sec-${s.id}`} className="card scroll-mt-32 p-3 sm:p-4">
                  <h3 className="-mx-3 -mt-3 mb-3 rounded-t-xl border-b border-slate-200 bg-white px-3 py-2 sm:-mx-4 sm:-mt-4 sm:px-4 sticky top-[calc(max(0.75rem,env(safe-area-inset-top))+5.5rem)] z-10 lg:top-0 text-base font-semibold text-slate-900">{s.title}</h3>
                  <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3">
                    {s.fields.map((f) => f.derived
                      ? <Derived key={f.derived} label="Embedment" value={Math.round(reveal(f) * 1e4) / 1e4} unit="ft" tone={reveal(f) > 0 ? '' : 'bad'} />
                      : <FieldInput key={f.sec + f.k} f={f} state={data} value={data[f.sec][f.k]} onChange={(v) => setField(f.sec, f.k, v)} />)}
                    {s.id === 'corr' && <Derived label="Computed loss" value={lossMm == null ? 'by engine' : lossMm} unit={lossMm == null ? '' : 'mm'} />}
                  </div>
                </section>
                )}
                </Fragment>
              )
            })}
            <div className="flex justify-between gap-2 pb-2">
              <button type="button" className="btn-ghost" disabled={step <= 0} onClick={() => openPage(...STEPS[step - 1])}>← Back</button>
              <button type="button" className="btn" disabled={step >= STEPS.length - 1} onClick={() => openPage(...STEPS[step + 1])}>Next →</button>
            </div>
            </div>
          </div>

          {/* divider */}
          <div onPointerDown={drag} className="mx-auto hidden h-[calc(100vh-9rem)] w-2.5 cursor-col-resize items-center justify-center lg:flex" role="separator" aria-orientation="vertical" aria-label="Resize panes">
            <div className="h-16 w-1 rounded bg-slate-300 hover:bg-brand-500" />
          </div>

          {/* RIGHT: review / result */}
          <div className={`${mobile === 'review' ? '' : 'hidden'} min-w-0 space-y-3 lg:block lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pl-1`}>
            <div className="flex flex-wrap items-center gap-1.5 lg:sticky lg:top-0 lg:z-20 lg:min-h-11 lg:bg-slate-100" role="tablist">
              {[['review', `Input review${changed ? ` · ${changed} changed` : ''}`], ['run', 'Result']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={right === k} onClick={() => setRight(k)} className={`${right === k ? 'btn' : 'btn-ghost'} !px-3 !py-2`}>{l}</button>)}
              {changed > 0 && <button type="button" className="ml-auto text-sm font-medium text-amber-800 hover:underline" onClick={discard}>Discard changes</button>}
            </div>
            {right === 'run'
              ? (lastRun
                ? <ResultPanel jobId={lastRun} />
                : <div className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">No run yet. Press <b>▶ Run</b> to analyse this project; the results appear here.</div>)
              : <Issues result={result} onJump={jump} />}
          </div>
        </div>
      </div>
      </IssueCtx.Provider>
    </ChangeCtx.Provider>
  )
}
