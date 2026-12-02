import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useWorkbook } from '../components/Layout.jsx'
import { Alert, EMPTY_OPTIONS, JobPanel, OptionsForm, PageHeader, optionsComplete } from '../components/ui.jsx'
import Icon from '../components/Icons.jsx'

export default function Run() {
  const { wb } = useWorkbook()
  const { spile } = useAuth()
  const [token, setToken] = useState(spile?.token ?? '')
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [jobId, setJobId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [engine, setEngine] = useState(null)

  useEffect(() => { api.engine().then(setEngine).catch(() => {}) }, [])

  const start = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setJobId(null)
    try {
      const d = await api.runAnalysis({ excel_id: wb.excel_id, authorization: token, options })
      setJobId(d.id)
    } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Run analysis" subtitle="Builds the input JSON from the workbook, sends it to the Spile+ API and generates the report." />
      {engine && !engine.available && <div className="mb-4"><Alert kind="warn">Analysis engine is not available on the server: {engine.detail}</Alert></div>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <form onSubmit={start} className="card space-y-5 p-4 sm:p-6 xl:col-span-2">
          <div className="rounded-lg bg-brand-50 px-3 py-2.5 text-sm text-brand-700">
            <span className="font-semibold">Workbook:</span> {wb ? `${wb.file} (${wb.summary.project || 'unnamed project'})` : 'none selected'}
            <Link to="/inputs" className="ml-2 underline">{wb ? 'change' : 'upload one'}</Link>
          </div>
          <label className="block">
            <span className="label">Authorization token</span>
            <textarea className="field min-h-[5.5rem] break-all font-mono text-sm" required value={token}
              onChange={(e) => setToken(e.target.value)} placeholder="Paste your authorization token" />
            {spile?.token && !spile.test && <span className="mt-1 block text-xs text-green-700">Filled automatically from your sign-in.</span>}
            {spile?.test && <span className="mt-1 block text-xs text-amber-700">Test token (no Spile+ service account configured) — the real API will reject it.</span>}
            {spile && !spile.token && spile.error && <span className="mt-1 block text-xs text-amber-700">Could not get a Spile+ token at sign-in: {spile.error}</span>}
            <span className="mt-1 block text-xs text-slate-500">Valid 24 h. <Link to="/token" className="text-brand-500 underline">Get a token</Link>
              {' · '}<button type="button" className="text-brand-500 underline" onClick={async () => { try { setToken((await api.testToken()).token) } catch (e) { setError(e.message) } }}>Use test token (dev)</button></span>
          </label>
          <OptionsForm value={options} onChange={setOptions} />
          {error && <Alert>{error}</Alert>}
          <button className="btn w-full" disabled={busy || !wb || !token.trim() || !optionsComplete(options)}>
            <Icon name="play" className="h-4 w-4" />{busy ? 'Working…' : 'Submit'}
          </button>
        </form>

        <div className="xl:col-span-3">
          <JobPanel jobId={jobId} onFinish={() => setBusy(false)} />
        </div>
      </div>
    </>
  )
}
