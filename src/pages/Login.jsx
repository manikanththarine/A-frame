import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Alert } from '../components/ui.jsx'
import Icon from '../components/Icons.jsx'

const LEN = 6

function OtpBoxes({ value, onChange, disabled }) {
  const refs = useRef([])
  const digits = Array.from({ length: LEN }, (_, i) => value[i] || '')

  const setAt = (i, d) => {
    const next = digits.slice(); next[i] = d
    onChange(next.join(''))
  }
  const onInput = (i, e) => {
    const d = e.target.value.replace(/\D/g, '')
    if (!d) return setAt(i, '')
    if (d.length > 1) { // browser one-time-code autofill or fast typing
      const merged = (value.slice(0, i) + d).slice(0, LEN)
      onChange(merged); refs.current[Math.min(merged.length, LEN - 1)]?.focus(); return
    }
    setAt(i, d); if (i < LEN - 1) refs.current[i + 1]?.focus()
  }
  const onKey = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < LEN - 1) refs.current[i + 1]?.focus()
  }
  const onPaste = (e) => {
    const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, LEN)
    if (d) { e.preventDefault(); onChange(d); refs.current[Math.min(d.length, LEN - 1)]?.focus() }
  }

  return (
    <div className="flex justify-between gap-2 sm:gap-3" onPaste={onPaste}>
      {digits.map((d, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} value={d} disabled={disabled}
          inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={LEN}
          aria-label={`Digit ${i + 1}`} autoFocus={i === 0}
          onChange={(e) => onInput(i, e)} onKeyDown={(e) => onKey(i, e)} onFocus={(e) => e.target.select()}
          className="h-12 w-full min-w-0 rounded-lg border border-slate-300 bg-white text-center text-xl font-semibold text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 sm:h-14 sm:text-2xl" />
      ))}
    </div>
  )
}

export default function Login() {
  const { user, signIn } = useAuth()
  const nav = useNavigate()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [devOtp, setDevOtp] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const verify = async (c) => {
    setBusy(true); setError('')
    try {
      const d = await api.verifyOtp(email, c)
      signIn(d.token, d.email, { token: d.spile_token, test: d.spile_token_test, error: d.spile_error }); nav('/', { replace: true })
    } catch (e) { setError(e.message); setCode('') } finally { setBusy(false) }
  }

  useEffect(() => { if (step === 'otp' && code.length === LEN && !busy) verify(code) /* auto-submit */ },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [code])

  if (user) return <Navigate to="/" replace />

  const sendCode = async (e) => {
    e?.preventDefault()
    setBusy(true); setError('')
    try {
      const d = await api.requestOtp(email)
      setDevOtp(d.dev_otp || ''); setCooldown(d.resend_in || 30); setCode(''); setStep('otp')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-slate-900 via-slate-800 to-brand-700 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-white">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-500 shadow-lg"><Icon name="logo" className="h-8 w-8" /></span>
          <h1 className="mt-4 text-2xl font-bold">Spile+ A-Frame</h1>
          <p className="mt-1 text-sm text-slate-300">Sign in to continue</p>
        </div>

        <div className="card p-5 sm:p-8">
          {step === 'email' ? (
            <form onSubmit={sendCode} className="space-y-5">
              <div>
                <label htmlFor="email" className="label">Email address</label>
                <input id="email" type="email" required autoFocus autoComplete="email" inputMode="email"
                  className="field" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                <p className="mt-2 text-xs text-slate-500">We'll email you a 6-digit one-time code. No password needed.</p>
              </div>
              {error && <Alert>{error}</Alert>}
              <button className="btn w-full" disabled={busy || !email}>{busy ? 'Sending…' : 'Send code'}</button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="text-center">
                <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand-500"><Icon name="mail" /></span>
                <h2 className="mt-3 text-lg font-semibold text-slate-900">Enter your code</h2>
                <p className="mt-1 break-all text-sm text-slate-500">Sent to <b className="text-slate-700">{email}</b></p>
              </div>
              {devOtp && <Alert kind="warn">Dev mode (no email server configured). Your code is <b className="font-mono tracking-widest">{devOtp}</b></Alert>}
              <OtpBoxes value={code} onChange={setCode} disabled={busy} />
              {error && <Alert>{error}</Alert>}
              <button className="btn w-full" disabled={busy || code.length < LEN} onClick={() => verify(code)}>{busy ? 'Verifying…' : 'Verify & sign in'}</button>
              <div className="flex items-center justify-between text-sm">
                <button className="text-slate-500 hover:text-slate-800" onClick={() => { setStep('email'); setError('') }}>← Change email</button>
                <button className="font-medium text-brand-500 hover:text-brand-700 disabled:text-slate-400" disabled={cooldown > 0 || busy} onClick={() => sendCode()}>
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
