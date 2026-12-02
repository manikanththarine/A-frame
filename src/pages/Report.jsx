import { useRef, useState } from 'react'
import { api } from '../api.js'
import { Alert, EMPTY_OPTIONS, JobPanel, OptionsForm, PageHeader, optionsComplete } from '../components/ui.jsx'
import Icon from '../components/Icons.jsx'

export default function Report() {
  const [files, setFiles] = useState([])
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [jobId, setJobId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)

  const start = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setJobId(null)
    try { setJobId((await api.runReport(files, options)).id) }
    catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Generate report" subtitle="Rebuild the report from an existing output file (sfatOutput_*.json or *_response.json)." />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <form onSubmit={start} className="card space-y-5 p-4 sm:p-6 xl:col-span-2">
          <div>
            <span className="label">Output file</span>
            <input ref={input} type="file" accept=".json" multiple hidden onChange={(e) => setFiles([...e.target.files])} />
            <button type="button" onClick={() => input.current.click()}
              className="flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500 hover:border-brand-500 hover:text-brand-500">
              <Icon name="upload" className="h-6 w-6" />
              {files.length ? files.map((f) => f.name).join(', ') : 'Choose .json file(s)'}
            </button>
          </div>
          <OptionsForm value={options} onChange={setOptions} />
          {error && <Alert>{error}</Alert>}
          <button className="btn w-full" disabled={busy || !files.length || !optionsComplete(options)}>
            <Icon name="doc" className="h-4 w-4" />{busy ? 'Generating…' : 'Generate report'}
          </button>
        </form>
        <div className="xl:col-span-3"><JobPanel jobId={jobId} onFinish={() => setBusy(false)} /></div>
      </div>
    </>
  )
}
