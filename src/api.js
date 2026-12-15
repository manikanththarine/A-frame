const KEY = 'aframe_token'
// Dev: '' (Vite proxies /api). Production: set VITE_API_URL, defaults to the deployed backend.
const BASE = (import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? 'https://a-frame-backend.vercel.app' : '')).replace(/\/$/, '')
export const apiUrl = (path) => `${BASE}/api${path}`

export const getToken = () => {
  try { return localStorage.getItem(KEY) } catch { return null }
}
export const setToken = (t) => {
  try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY) } catch { /* private mode */ }
}

async function request(path, { method = 'GET', json, form } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let body
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  if (form) body = form

  const res = await fetch(apiUrl(path), { method, headers, body, cache: 'no-store' })
  if (res.status === 401 && token) {
    setToken(null)
    window.dispatchEvent(new Event('auth:expired'))
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`
    try {
      const d = await res.json()
      msg = typeof d.detail === 'string' ? d.detail : JSON.stringify(d.detail) || msg
    } catch { /* not json */ }
    throw new Error(msg)
  }
  return res
}

const j = async (...a) => (await request(...a)).json()

export const api = {
  requestOtp: (email) => j('/auth/request-otp', { method: 'POST', json: { email } }),
  verifyOtp: (email, code) => j('/auth/verify-otp', { method: 'POST', json: { email, code } }),
  me: () => j('/auth/me'),
  engine: () => j('/engine'),
  excel: (id) => j(`/excel/${id}`),
  exportInputs: async (id, edits, fallback = 'inputs.xlsx') => {
    const res = await request(`/excel/${id}/export`, { method: 'POST', json: { edits } })
    const name = /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') || '')?.[1] || fallback
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url; a.download = decodeURIComponent(name)
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  },
  uploadExcel: (file) => { const f = new FormData(); f.append('file', file); return j('/excel/upload', { method: 'POST', form: f }) },
  spileToken: (email, password) => j('/spile-token', { method: 'POST', json: { email, password } }),
  testToken: () => j('/spile-token/test'),
  runAnalysis: (body) => j('/jobs/analysis', { method: 'POST', json: body }),
  runFetch: (body) => j('/jobs/fetch', { method: 'POST', json: body }),
  runReport: (files, options) => {
    const f = new FormData()
    files.forEach((x) => f.append('files', x))
    f.append('options', JSON.stringify(options))
    return j('/jobs/report', { method: 'POST', form: f })
  },
  projects: () => j('/project-inputs'),
  project: (id) => j(`/project-inputs/${id}`),
  saveProject: (id, body) => j(id ? `/project-inputs/${id}` : '/project-inputs', { method: id ? 'PUT' : 'POST', json: body }),
  deleteProject: (id) => j(`/project-inputs/${id}`, { method: 'DELETE' }),
  runProject: (id, body) => j(`/project-inputs/${id}/run`, { method: 'POST', json: body }),
  jobResult: (id) => j(`/jobs/${id}/result`),
  jobs: () => j('/jobs'),
  job: (id, since = 0) => j(`/jobs/${id}?since=${since}`),
  download: async (id, path) => {
    const res = await request(path ? `/jobs/${id}/file?path=${encodeURIComponent(path)}` : `/jobs/${id}/zip`)
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = path ? path.split('/').pop() : `aframe_${id}.zip`
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  },
}
