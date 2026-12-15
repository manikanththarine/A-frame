import { useEffect, useState } from 'react'
import { api } from '../../api.js'
import { Alert, EMPTY_OPTIONS, JobPanel, OptionsForm, optionsComplete } from '../../components/ui.jsx'

// Runs the SAVED project (server rebuilds + validates the JSON from the stored document).
export default function RunDialog({ id, name, onClose, onSuccess }) {
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [jobId, setJobId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { if (done && jobId) { const t = setTimeout(() => onSuccess?.(jobId), 800); return () => clearTimeout(t) } }, [done, jobId]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setJobId(null); setDone(false)
    try { setJobId((await api.runProject(id, { options })).id) } catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-8" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="card w-full max-w-5xl space-y-4 p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Run analysis{name ? ` · ${name}` : ''}</h2>
          <button type="button" className="px-2 text-slate-400 hover:text-slate-700" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <form onSubmit={start} className="space-y-4">
          <OptionsForm value={options} onChange={setOptions} />
          {error && <Alert>{error}</Alert>}
          <button className="btn w-full" disabled={busy || !optionsComplete(options)}>{busy ? 'Working…' : 'Run'}</button>
        </form>
        {jobId && <JobPanel jobId={jobId} onFinish={(d) => { setBusy(false); setDone(d?.status === 'done') }} />}
        {jobId && done && <div className="flex justify-end"><button type="button" className="btn" onClick={() => onSuccess?.(jobId)}>View result</button></div>}
      </div>
    </div>
  )
}
