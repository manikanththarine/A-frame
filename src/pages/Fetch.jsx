import { useState } from 'react'
import { api } from '../api.js'
import { Alert, EMPTY_OPTIONS, JobPanel, OptionsForm, PageHeader, optionsComplete } from '../components/ui.jsx'
import Icon from '../components/Icons.jsx'

export default function Fetch() {
  const [runId, setRunId] = useState('')
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [jobId, setJobId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const start = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setJobId(null)
    try { setJobId((await api.runFetch({ run_id: runId.trim(), options })).id) }
    catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Fetch data" subtitle="Download a finished run by its Run ID and build the report." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <form onSubmit={start} className="card space-y-5 p-4 sm:p-6 xl:col-span-2">
          <label className="block">
            <span className="label">Run ID</span>
            <input className="field font-mono" required value={runId} onChange={(e) => setRunId(e.target.value)}
              placeholder="xxxx_xxxx_xxxx_xxxxxxxx" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </label>
          <OptionsForm value={options} onChange={setOptions} />
          {error && <Alert>{error}</Alert>}
          <button className="btn w-full" disabled={busy || !runId.trim() || !optionsComplete(options)}>
            <Icon name="cloud" className="h-4 w-4" />{busy ? 'Fetching…' : 'Fetch data'}
          </button>
        </form>
        <div className="xl:col-span-3"><JobPanel jobId={jobId} onFinish={() => setBusy(false)} /></div>
      </div>
    </>
  )
}
