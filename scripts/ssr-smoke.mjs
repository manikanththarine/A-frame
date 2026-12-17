// Renders every editor and the whole Project page on the server to catch runtime errors (no browser needed).
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createServer } from 'vite'
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { AuthProvider } = await vite.ssrLoadModule('/src/auth.jsx')
  const Project = (await vite.ssrLoadModule('/src/pages/Project.jsx')).default
  const ed = await vite.ssrLoadModule('/src/pages/project/editors.jsx')
  const { ChangeCtx } = await vite.ssrLoadModule('/src/pages/project/common.jsx')
  const { sampleState } = await vite.ssrLoadModule('/src/engine/sample.js')
  const { defaultState } = await vite.ssrLoadModule('/src/engine/defaults.js')
  const h = React.createElement
  for (const [label, data] of [['sample', sampleState()], ['empty', defaultState()]]) {
    for (const [n, C] of Object.entries(ed).filter(([k]) => /Editor$/.test(k))) {
      const html = renderToString(h(ChangeCtx.Provider, { value: { saved: sampleState(), data } }, h(C, { data, setKey: () => {} })))
      if (!html.length) throw new Error(`${n} rendered nothing`)
    }
    console.log('  ok  ', label, 'editors render')
  }
  const html = renderToString(h(MemoryRouter, { initialEntries: ['/project/new'] }, h(AuthProvider, null, h(Routes, null, h(Route, { path: '/project/:id', element: h(Project) })))))
  console.log('  ok   Project page renders,', html.length, 'bytes;', /Soil profile/.test(html) ? 'has soil strip' : 'MISSING soil strip')
} finally { await vite.close() }
