import { useContext } from 'react'
import { CORR_METHODS, SOIL_MODELS, V_SOIL_TYPES, soilUses } from '../../engine/constants.js'
import { blankPier, blankSoilRow, blankVSoil, defaultAframe, defaultTables } from '../../engine/defaults.js'
import { AFRAME_NODES, AFRAMES, aframeKey, layerBounds, num } from '../../engine/derive.js'
import { expandPiers } from '../../engine/buildSfatInput.js'
import { AMBER, ChangeCtx, Table, cellCls, getPath } from './common.jsx'

const fmt = (v) => Math.round(v * 1e4) / 1e4
const modelOpts = SOIL_MODELS.map((m) => m.code)
const modelLabels = Object.fromEntries(SOIL_MODELS.map((m) => [m.code, `${m.code} · ${m.name}`]))

// ---- Soil profile (lateral) -----------------------------------------------------------------------
export function SoilEditor({ data, setKey }) {
  const rows = data.soil
  const bounds = layerBounds(rows)
  const used = (letter) => (r) => !soilUses(r.code).includes(letter)
  const pair = (label, s, e, letter, unit) => [
    { k: s, l: 'Start', num: 1, group: unit ? `${label} (${unit})` : label, readOnly: letter ? used(letter) : undefined },
    { k: e, l: 'End', num: 1, group: unit ? `${label} (${unit})` : label, readOnly: (r) => r.uniform || (letter ? used(letter)(r) : false) },
  ]
  const cols = [
    { k: 'code', l: 'Soil model', opts: modelOpts, labels: modelLabels, num: 1, card: 'full', w: 'min-w-[13rem]' },
    { k: 'thick', l: 'Thickness (ft)', num: 1 },
    { k: 'start', l: 'Start (ft)', derived: (r, i) => fmt(bounds[i].start) },
    { k: 'end', l: 'End (ft)', derived: (r, i) => fmt(bounds[i].end) },
    { k: 'uniform', l: 'Uniform', check: 1 },
    ...pair('γ', 'gammaS', 'gammaE', '', 'lb/ft³'), ...pair('φ', 'phiS', 'phiE', 'p', '°'), ...pair('Cu', 'cuS', 'cuE', 'c', 'lb/ft²'),
    ...pair('Kpy', 'kpyS', 'kpyE', 'k', 'lb/in³'), ...pair('e50', 'e50S', 'e50E', 'e', ''), ...pair('RQD', 'rqdS', 'rqdE', 'r', '%'), ...pair('pMult', 'pS', 'pE', '', ''),
  ]
  // Uniform rows mirror every Start into its End.
  const mirror = (r) => (r.uniform ? { ...r, gammaE: r.gammaS, phiE: r.phiS, cuE: r.cuS, kpyE: r.kpyS, e50E: r.e50S, rqdE: r.rqdS, pE: r.pS } : r)
  const view = rows.map(mirror)
  return (
    <Table id="ed-soil" title="Soil profile - lateral" path="soil" cols={cols} rows={view} hideDisabled onChange={(n) => setKey('soil', n.map(mirror))}
      makeRow={blankSoilRow} move addLabel="+ Add layer"
      note="Top of profile first. Enter thickness; start/end are derived. Only the properties each layer's soil model uses are shown (stored values are still written)."
      extraRow={(r) => (Number(r.code) === 6 ? 'Weak Rock: Kpy must be entered in kN/m³, and the e50 column carries Erm in lb/in² (psi).' : null)} />
  )
}

export function PMultEditor({ data, setKey }) {
  const pm = data.pmult
  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <b>Inactive.</b> This block is written to the JSON but the A-Frame solver does not read it. The p-multiplier that reaches the model is pMult in the soil profile.
      </div>
      {pm.consider === 'Yes'
        ? <Table id="ed-pmult" title="Layer variable P multiplier" path="pmult.rows" cols={[{ k: 'bottom', l: 'Bottom of band (ft)', num: 1, min: 0.01 }, { k: 'factor', l: 'P-Factor', num: 1 }]}
        rows={pm.rows} onChange={(rows) => setKey('pmult', { ...pm, rows })} makeRow={() => ({ bottom: '', factor: 1 })} />
        : <p id="ed-pmult" className="text-sm text-slate-500">Turn on Consider P Factor in Settings to edit the layer variable P multiplier.</p>}
    </div>
  )
}

// One "Load Type" choice stands for the stored uls / sls flags.
const LOAD_TYPES = ['ULS & SLS', 'ULS', 'SLS']
const loadTypeOf = (r) => (r.uls && r.sls ? 'ULS & SLS' : r.uls ? 'ULS' : r.sls ? 'SLS' : '')
const withFlags = ({ loadType, ...r }) => (loadType ? { ...r, uls: loadType !== 'SLS', sls: loadType !== 'ULS' } : r)

// ---- Pier head loads ------------------------------------------------------------------------------
export function PierEditor({ data, setKey }) {
  const rows = data.piers
  const pierCols = [
    { k: 'name', l: 'Pier Name (Group_Leg)', w: 'min-w-[7rem]' }, { k: 'kind', l: 'Pier Type', opts: ['Array', 'Motor'] },
    { k: 'lateral', l: 'Lateral (lbs)', num: 1 }, { k: 'moment', l: 'Moment (lbs-in)', num: 1 }, { k: 'axial', l: 'Axial (lbs)', num: 1 }, { k: 'z', l: 'Z Load (lbs)', num: 1 },
    { k: 'frameFy', l: 'Frame Fy', num: 1 }, { k: 'pileFy', l: 'Pile Fy', num: 1 }, { k: 'headFy', l: 'Head Fy', num: 1 },
    { k: 'postHeight', l: 'Post Ht (ft)', num: 1, ph: () => String(data.gs['Load Application'] ?? '') }, { k: 'deadLoad', l: 'Dead Load (lbs)', num: 1 },
    { k: 'loadType', l: 'Load Type', from: ['uls', 'sls'], opts: LOAD_TYPES, blank: true },
  ]
  const auto = (key, src) => (r) => String(fmt(num(r[src]) * num(r.slsFactor)))
  const slsCols = [
    { k: 'name', l: 'Pier', derived: (r) => r.name || '—' },
    { k: 'slsLateral', l: 'SLS Lateral', num: 1, ph: auto('l', 'lateral') }, { k: 'slsMoment', l: 'SLS Moment', num: 1, ph: auto('m', 'moment') },
    { k: 'slsAxial', l: 'SLS Axial', num: 1, ph: auto('a', 'axial') }, { k: 'slsZ', l: 'SLS Z', num: 1, ph: auto('z', 'z') },
  ]
  const exp = expandPiers(data)
  return (
    <div className="space-y-3">
      <Table id="ed-piers" title="Pier head loads (ULS)" path="piers" cols={pierCols} rows={rows.map((r) => ({ ...r, loadType: loadTypeOf(r) }))} onChange={(r) => setKey('piers', r.map(withFlags))} makeRow={blankPier} addLabel="+ Add pier"
        note="Enter each pier once and choose its Load Type. The solver groups piers by the text before the underscore (HAP_FW + HAP_BW = pier HAP). Signs are passed through unchanged; negative axial = compression." />
      <Table id="ed-sls" title="SLS loads (blank = calculated from ULS)" path="piers" cols={slsCols} rows={rows} onChange={(r) => setKey('piers', r)} makeRow={blankPier} fixed
        note="Placeholders show the value that will be written (ULS × 0.6 unless the pier was saved with another factor). Type a number to override it." />
      <div className="card p-3 text-xs text-slate-600 sm:p-4"><b>Will be written:</b> {exp.length} load rows ({exp.filter((x) => x.loadType === 'ULS').length} ULS, {exp.filter((x) => x.loadType === 'SLS').length} SLS) - all ULS first, then SLS.</div>
    </div>
  )
}

export function SingleMultiEditor({ data, setKey }) {
  const c = [{ k: 'name', l: 'Pier Name' }, { k: 'lateral', l: 'Lateral (lbs)', num: 1 }, { k: 'moment', l: 'Moment (lbs-in)', num: 1 }, { k: 'axial', l: 'Axial (lbs)', num: 1 }]
  return (
    <div className="space-y-3">
      <Table id="ed-single" title="Single load case" path="singleLoad" cols={[...c, { k: 'z', l: 'Z Load (lbs)', num: 1 }]} rows={data.singleLoad} onChange={(r) => setKey('singleLoad', r)} makeRow={() => ({ name: '', lateral: '', moment: '', axial: '', z: '' })} note="Used when Load Case = Single. May stay empty (written as [])." />
      <Table id="ed-multi" title="Multiple load case" path="multiLoad" cols={c} rows={data.multiLoad} onChange={(r) => setKey('multiLoad', r)} makeRow={() => ({ name: '', lateral: '', moment: '', axial: '' })} note="Used when Load Case = MultiLoad. No Z Load column." />
    </div>
  )
}

// ---- Auto dimensions: three independent candidate lists --------------------------------------------
const DT = [{ k: 'dia', l: 'Dia (mm)', num: 1 }, { k: 'thick', l: 'Thick (mm)', num: 1 }]
export function AutoEditor({ data, setKey }) {
  return (
    <div id="ed-auto" className="scroll-mt-20 space-y-2">
      <p className="text-xs text-slate-500">Three independent candidate lists - they may have different lengths. Dia and Thick pair up row by row within a list.</p>
      <div className="space-y-3">
        {[['Frame', 'autoFrame', 'tableV1', 'frameDia', 'frameThick'], ['Pile', 'autoPile', 'tableV1', 'pileDia', 'pileThick'], ['Head', 'autoHead', 'tableV2', 'headDia', 'headThick']].map(([t, key]) => (
          <Table key={key} title={`${t} candidates (${data[key].length})`} path={key} cols={DT} rows={data[key]} onChange={(r) => setKey(key, r)} makeRow={() => ({ dia: '', thick: '' })} />
        ))}
      </div>
    </div>
  )
}

const T_KEYS = ['frameDia', 'frameThick', 'pileDia', 'pileThick', 'headDia', 'headThick']
const V1 = [{ k: 'frameDia', l: 'Frame Dia', num: 1 }, { k: 'frameThick', l: 'Frame Thick', num: 1 }, { k: 'pileDia', l: 'Pile Dia', num: 1 }, { k: 'pileThick', l: 'Pile Thick', num: 1 }]
const V2 = [...V1, { k: 'headDia', l: 'Head Dia', num: 1 }, { k: 'headThick', l: 'Head Thick', num: 1 }]
const blank6 = () => Object.fromEntries(T_KEYS.map((k) => [k, '']))
// Section tables are presets: pick one and push it into the three candidate lists above.
export function TablesEditor({ data, setKey }) {
  const st = data.sectionTable
  const src = st.useCustom === 'Yes' ? 'tableCustom' : st.version === 'v1.0' ? 'tableV1' : 'tableV2'
  const filled = (a, b) => (r) => String(r[a] ?? '') !== '' && String(r[b] ?? '') !== ''
  const apply = () => {
    const rs = data[src]
    setKey('autoFrame', rs.filter(filled('frameDia', 'frameThick')).map((r) => ({ dia: r.frameDia, thick: r.frameThick })))
    setKey('autoPile', rs.filter(filled('pileDia', 'pileThick')).map((r) => ({ dia: r.pileDia, thick: r.pileThick })))
    if (src !== 'tableV1') setKey('autoHead', rs.filter(filled('headDia', 'headThick')).map((r) => ({ dia: r.headDia, thick: r.headThick })))
  }
  const result = data[src].map((r) => Object.fromEntries(T_KEYS.map((k) => [k, r[k] === '' || r[k] == null ? 0 : Number(r[k])])))
  const reset = (key) => (
    <button type="button" className="btn-ghost !py-1.5" onClick={() => { if (confirm('Replace this table with the default values?')) setKey(key, defaultTables()[key]) }}>Reset to default</button>
  )
  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-end gap-3 p-3 sm:p-4">
        <label><span className="label">Version</span><select className="field" value={st.version} onChange={(e) => setKey('sectionTable', { ...st, version: e.target.value })}>{['v1.0', 'v2.0'].map((o) => <option key={o}>{o}</option>)}</select></label>
        <button type="button" className="btn" onClick={apply}>Copy {src === 'tableCustom' ? 'Custom' : st.version} table into candidate lists</button>
      </div>
      <Table id="ed-tables" title="V1.0 table" actions={reset('tableV1')} path="tableV1" cols={V1} rows={data.tableV1} onChange={(r) => setKey('tableV1', r)} makeRow={blank6} />
      <Table title="V2.0 table" actions={reset('tableV2')} path="tableV2" cols={V2} rows={data.tableV2} onChange={(r) => setKey('tableV2', r)} makeRow={blank6} />
      <Table title="Custom table" actions={reset('tableCustom')} path="tableCustom" cols={V2} rows={data.tableCustom} onChange={(r) => setKey('tableCustom', r)} makeRow={blank6} />
      <section className="card p-3 sm:p-4">
        <h3 className="text-base font-semibold text-slate-900">Result table <span className="text-xs font-normal text-slate-500">(do not edit - from the {src === 'tableCustom' ? 'Custom' : st.version} table; blanks = 0)</span></h3>
        {/* every row at full height; columns share the width so it fits a phone */}
        <div className="mt-2 rounded-lg border border-slate-200">
          <table className="w-full table-fixed text-center text-sm tabular-nums">
            <thead className="bg-slate-100 text-slate-700">
              <tr>{['Frame', 'Pile', 'Head'].map((g) => <th key={g} colSpan={2} className="border-b border-slate-200 px-1 py-1 font-semibold">{g}</th>)}</tr>
              <tr className="text-xs">{T_KEYS.map((k) => <th key={k} className="border-b border-slate-200 px-1 py-1 font-medium">{k.endsWith('Dia') ? 'Dia' : 'Thick'} (mm)</th>)}</tr>
            </thead>
            <tbody>
              {result.map((r, i) => <tr key={i} className="odd:bg-white even:bg-slate-50">{T_KEYS.map((k) => <td key={k} className="px-1 py-1">{r[k]}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        {!result.length && <p className="mt-2 text-sm text-slate-500">No rows.</p>}
      </section>
    </div>
  )
}

// ---- Vertical ------------------------------------------------------------------------------------------
export function VerticalEditor({ data, setKey }) {
  const cols = [
    { k: 'type', l: 'Soil Type', opts: V_SOIL_TYPES }, { k: 'depth', l: 'Layer thickness (ft)', num: 1 }, { k: 'unitWeight', l: 'Unit Weight (lb/ft³)', num: 1 },
    { k: 'value', l: 'Cohesion (lb/ft²) / Friction angle (°)', num: 1, ph: (r) => (r.type === 'Sand' ? '° (Sand)' : 'lb/ft² (Clay)') },
    { k: 'skinDown', l: 'Skin friction down', num: 1 }, { k: 'skinUp', l: 'Skin friction up', num: 1 }, { k: 'endBearing', l: 'End bearing', num: 1 }, { k: 'spt', l: 'Equivalent SPT (N)', num: 1 },
  ]
  return (
    <div className="space-y-3">
      <Table id="ed-vsoil" title="Vertical soil profile" path="vsoil" cols={cols} rows={data.vsoil} onChange={(r) => setKey('vsoil', r)} makeRow={blankVSoil}
        note="Independent of the lateral profile (different layers and properties). Soil Value is cohesion for Clay, friction angle for Sand." />
      <Table title="Blade sizes" path="blades" cols={[{ k: 'size', l: 'Blade size (mm)', num: 1 }, { k: 'height', l: 'Blade height (mm)', num: 1 }]} rows={data.blades} onChange={(r) => setKey('blades', r)} makeRow={() => ({ size: '', height: '' })} />
    </div>
  )
}

// ---- A-Frame: dimensions for each frame height, and the final set for the chosen height --------------
// Tables use the workbook's column order: X, Y = height, Z = transverse.
const XYZ = ['x', 'y', 'z']

// With `onChange` every cell is editable and rows can be added or deleted; without it the table is read-only.
// Added rows also have an editable node name, so a deleted node can be typed back in.
function NodeTable({ label, rows, path, onChange }) {
  const { saved } = useContext(ChangeCtx)
  const changed = (r, k) => {
    const before = saved && getPath(saved, path)?.find((x) => x.node === r.node)
    return before && String(before[k]) !== String(r[k])
  }
  const set = (i, k, v) => onChange(rows.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  return (
    <div>
    <table className="w-full table-fixed rounded-lg border border-slate-200 text-center text-sm tabular-nums">
      <thead className="bg-slate-100 text-xs text-slate-700">
        <tr>{['NODE', 'X', 'Y', 'Z'].map((h) => <th key={h} className="px-1 py-1 font-semibold">{h}</th>)}{onChange && <th className="w-7" />}</tr>
      </thead>
      <tbody>{rows.map((r, i) => (
        <tr key={i} className="odd:bg-white even:bg-slate-50">
          <td className="px-0.5 py-1 font-medium">{onChange && r.added
            ? <input type="text" aria-label={`${label} new node name`} placeholder="N…" value={r.node} className={`${cellCls} !min-w-0 text-center`} onChange={(e) => set(i, 'node', e.target.value.toUpperCase().trim())} />
            : r.node}</td>
          {XYZ.map((k) => (
            <td key={k} className="px-0.5 py-0.5">{onChange
              ? <input type="number" step="any" inputMode="decimal" aria-label={`${label} ${r.node} ${k.toUpperCase()}`} value={r[k]} className={`${cellCls} !min-w-0 text-center ${changed(r, k) ? AMBER : ''}`}
                  onChange={(e) => set(i, k, e.target.value)} />
              : <span className="block py-1">{r[k]}</span>}</td>
          ))}
          {onChange && <td><button type="button" className="text-slate-400 hover:text-red-600" aria-label={`Delete ${label} ${r.node}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>✕</button></td>}
        </tr>
      ))}</tbody>
    </table>
    {onChange && <button type="button" className="btn-ghost mt-2 w-full border-dashed !py-1.5" onClick={() => onChange([...rows, { node: '', x: '', y: '', z: '', added: true }])}>+ Add row</button>}
    </div>
  )
}

function FrameBlock({ title, badge, action, children }) {
  return (
    <section className="card space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-900">{title}{badge && <span className="ml-2 rounded bg-brand-500/10 px-2 py-0.5 text-xs font-medium text-brand-500">{badge}</span>}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

export function AFrameEditor({ data, setKey }) {
  const af = data.aframe, key = aframeKey(data.gs.frame_height), used = af[key]
  const off = num(data.nodes.dimOffset)
  const save = (frame, value) => setKey('aframe', { ...af, [frame]: value })
  const reset = (frame) => { if (confirm('Replace both tables of this frame with the default values?')) save(frame, defaultAframe()[frame]) }
  // Final dimension: the frame-height block copied cell by cell (plus the height offset on motor Y).
  // Only the nodes the solver reads, in its order.
  const pick = (part) => AFRAME_NODES[part].map((n) => used[part].find((r) => r.node === n)).filter(Boolean)
  const finalMotor = off ? pick('motor').map((r) => ({ ...r, y: r.y === '' ? '' : Math.round((num(r.y) + off) * 1e6) / 1e6 })) : pick('motor')
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">The solver reads array nodes N2–N5 and motor nodes N2, N4, N6 and N8–N16. Rows with other names are saved but not used.</p>
      {AFRAMES.map((f) => (
        <FrameBlock key={f.key} title={f.title} badge={f.key === key ? 'in use' : ''} action={<button type="button" className="btn-ghost !py-1.5" onClick={() => reset(f.key)}>Reset to default</button>}>
          {['array', 'motor'].map((part) => (
            <NodeTable key={part} label={`${f.title} ${part}`} path={`aframe.${f.key}.${part}`} rows={af[f.key][part]} onChange={(rows) => save(f.key, { ...af[f.key], [part]: rows })} />
          ))}
        </FrameBlock>
      ))}
      <FrameBlock title="FINAL A-FRAME DIMENSION" badge={`Frame height: ${data.gs.frame_height ? `${data.gs.frame_height} FT` : '—'} · uses ${AFRAMES.find((f) => f.key === key).title}`}>
        {af.use !== 'Yes' && <p className="text-xs text-amber-800">Not sent to the solver: turn on “Use A-Frame final dimension” in Settings.</p>}
        <NodeTable label="Final array" rows={pick('array')} />
        <NodeTable label="Final motor" rows={finalMotor} />
      </FrameBlock>
    </div>
  )
}

export const corrLabel = (m) => CORR_METHODS.find((x) => x.v === Number(m))?.l
