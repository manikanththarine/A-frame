import { useState } from 'react'
import { api } from '../api.js'
import { Alert, PageHeader } from '../components/ui.jsx'

export default function Token() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [isTest, setIsTest] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setNote(''); setToken('')
    try {
      const d = await api.spileToken(email, password)
      setToken(d.token); setIsTest(false); setPassword('')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const makeTest = async () => {
    setBusy(true); setError(''); setNote(''); setToken('')
    try { setToken((await api.testToken()).token); setIsTest(true) }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(token); setNote('Copied to clipboard.') } catch { setNote('Select the text and copy it manually.') }
  }

  return (
    <>
      <PageHeader title="Spile+ token" subtitle="Log in to the Spile+ service to get the authorization token used by Run analysis." />
      <div className="mx-auto max-w-xl">
        <form onSubmit={submit} className="card space-y-4 p-4 sm:p-6">
          <label className="block"><span className="label">Spile+ email</span>
            <input type="email" required className="field" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block"><span className="label">Password</span>
            <input type="password" required className="field" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {error && <Alert>{error}</Alert>}
          <button className="btn w-full" disabled={busy}>{busy ? 'Requesting…' : 'Get token'}</button>
          <button type="button" className="btn-ghost w-full" disabled={busy} onClick={makeTest}>Generate test token (dev)</button>
        </form>

        {token && (
          <div className="card mt-5 space-y-3 p-4 sm:p-6">
            {isTest
              ? <Alert kind="warn">Test token — a placeholder for trying the UI. The real Spile+ API will reject it.</Alert>
              : <Alert kind="ok">Token created — valid for 24 hours. Copy it into Run analysis.</Alert>}
            <textarea readOnly className="field min-h-[7rem] break-all font-mono text-xs" value={token} onFocus={(e) => e.target.select()} />
            <div className="flex items-center gap-3">
              <button className="btn-ghost" onClick={copy}>Copy token</button>
              <span className="text-sm text-slate-500">{note}</span>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
