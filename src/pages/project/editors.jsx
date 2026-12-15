import { useContext } from 'react'
import { CORR_METHODS, SOIL_MODELS, V_SOIL_TYPES, soilUses } from '../../engine/constants.js'
import { blankPier, blankSoilRow, blankVSoil } from '../../engine/defaults.js'
import { arrayOpt2Nodes, layerBounds, motorNodes, num } from '../../engine/derive.js'
import { expandPiers } from '../../engine/buildSfatInput.js'
import { AMBER, ChangeCtx, FieldInput, Table, cellCls, getPath } from './common.jsx'

const YN = ['Yes', 'No']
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
    <Table id="ed-soil" title="Soil profile - lateral" path="soil" cols={cols} rows={view} onChange={(n) => setKey('soil', n.map(mirror))}
      makeRow={blankSoilRow} move addLabel="+ Add layer"
      note="Top of profile first. Enter thickness; start/end are derived. Properties a model does not use are greyed (stored values are still written). Grey = derived or unused."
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
      <label className="block max-w-xs"><span className="label">Consider P Factor</span>
        <select className="field" value={pm.consider} onChange={(e) => setKey('pmult', { ...pm, consider: e.target.value })}>{YN.map((o) => <option key={o}>{o}</option>)}</select></label>
      {pm.consider === 'Yes'
        ? <Table id="ed-pmult" title="Layer variable P multiplier" path="pmult.rows" cols={[{ k: 'bottom', l: 'Bottom of band (ft)', num: 1, min: 0.01 }, { k: 'factor', l: 'P-Factor', num: 1 }]}
        rows={pm.rows} onChange={(rows) => setKey('pmult', { ...pm, rows })} makeRow={() => ({ bottom: '', factor: 1 })} />
        : <p id="ed-pmult" className="text-sm text-slate-500">Set Consider P Factor to Yes to edit the layer variable P multiplier table.</p>}
    </div>
  )
}

// ---- Pier head loads ------------------------------------------------------------------------------
export function PierEditor({ data, setKey }) {
  const rows = data.piers
  const pierCols = [
    { k: 'name', l: 'Pier Name (Group_Leg)', w: 'min-w-[7rem]' }, { k: 'kind', l: 'Pier Kind', opts: ['Array', 'Motor'] },
    { k: 'lateral', l: 'Lateral (lbs)', num: 1 }, { k: 'moment', l: 'Moment (lbs-in)', num: 1 }, { k: 'axial', l: 'Axial (lbs)', num: 1 }, { k: 'z', l: 'Z Load (lbs)', num: 1 },
    { k: 'frameFy', l: 'Frame Fy', num: 1 }, { k: 'pileFy', l: 'Pile Fy', num: 1 }, { k: 'headFy', l: 'Head Fy', num: 1 },
    { k: 'postHeight', l: 'Post Ht (ft)', num: 1, ph: () => String(data.gs['Load Application'] ?? '') }, { k: 'deadLoad', l: 'Dead Load (lbs)', num: 1 },
    { k: 'uls', l: 'ULS', check: 1 }, { k: 'sls', l: 'SLS', check: 1 }, { k: 'slsFactor', l: 'SLS ×', num: 1 },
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
      <Table id="ed-piers" title="Pier head loads (ULS)" path="piers" cols={pierCols} rows={rows} onChange={(r) => setKey('piers', r)} makeRow={blankPier} addLabel="+ Add pier"
        note="Enter each pier once and tick the load types. The solver groups piers by the text before the underscore (HAP_FW + HAP_BW = pier HAP). Signs are passed through unchanged; negative axial = compression." />
      <Table id="ed-sls" title="SLS loads (blank = ULS × factor)" path="piers" cols={slsCols} rows={rows} onChange={(r) => setKey('piers', r)} makeRow={blankPier} fixed wide={false}
        note="Placeholders show the value that will be written. Type a number to override it." />
      <div className="card p-3 text-xs text-slate-600 sm:p-4"><b>Will be written:</b> {exp.length} load rows ({exp.filter((x) => x.loadType === 'ULS').length} ULS, {exp.filter((x) => x.loadType === 'SLS').length} SLS) - all ULS first, then SLS.</div>
    </div>
  )
}

export function SingleMultiEditor({ data, setKey }) {
  const c = [{ k: 'name', l: 'Pier Name' }, { k: 'lateral', l: 'Lateral (lbs)', num: 1 }, { k: 'moment', l: 'Moment (lbs-in)', num: 1 }, { k: 'axial', l: 'Axial (lbs)', num: 1 }]
  return (
    <div className="space-y-3">
      <Table id="ed-single" title="Single load case" path="singleLoad" cols={[...c, { k: 'z', l: 'Z Load (lbs)', num: 1 }]} rows={data.singleLoad} onChange={(r) => setKey('singleLoad', r)} makeRow={() => ({ name: '', lateral: '', moment: '', axial: '', z: '' })} note="Used when Load Case = Single. May stay empty (written as [])." />
      <Table id="ed-multi" title="Multiple load case" path="multiLoad" cols={c} rows={data.multiLoad} onChange={(r) => setKey('multiLoad', r)} makeRow={() => ({ name: '', lateral: '', moment: '', axial: '' })} note="Used when Load Case = Multi. No Z Load column." />
    </div>
  )
}

// ---- Auto dimensions: three independent candidate lists --------------------------------------------
const DT = [{ k: 'dia', l: 'Dia (mm)', num: 1 }, { k: 'thick', l: 'Thick (mm)', num: 1 }]
export function AutoEditor({ data, setKey }) {
  return (
    <div id="ed-auto" className="scroll-mt-20 space-y-2">
      <p className="text-xs text-slate-500">Three independent candidate lists - they may have different lengths. Dia and Thick pair up row by row within a list.</p>
      <div className="grid gap-3 lg:grid-cols-1 2xl:grid-cols-3">
        {[['Frame', 'autoFrame', 'tableV1', 'frameDia', 'frameThick'], ['Pile', 'autoPile', 'tableV1', 'pileDia', 'pileThick'], ['Head', 'autoHead', 'tableV2', 'headDia', 'headThick']].map(([t, key]) => (
          <Table key={key} title={`${t} candidates (${data[key].length})`} path={key} cols={DT} rows={data[key]} onChange={(r) => setKey(key, r)} makeRow={() => ({ dia: '', thick: '' })} wide={false} />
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
  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-end gap-3 p-3 sm:p-4">
        <label><span className="label">Use custom table</span><select className="field" value={st.useCustom} onChange={(e) => setKey('sectionTable', { ...st, useCustom: e.target.value })}>{YN.map((o) => <option key={o}>{o}</option>)}</select></label>
        <label><span className="label">Version</span><select className="field" value={st.version} onChange={(e) => setKey('sectionTable', { ...st, version: e.target.value })}>{['v1.0', 'v2.0'].map((o) => <option key={o}>{o}</option>)}</select></label>
        <button type="button" className="btn" onClick={apply}>Copy {src === 'tableCustom' ? 'Custom' : st.version} table into candidate lists</button>
      </div>
      <Table id="ed-tables" title="V1.0 table" path="tableV1" cols={V1} rows={data.tableV1} onChange={(r) => setKey('tableV1', r)} makeRow={blank6} wide={false} />
      <Table title="V2.0 table" path="tableV2" cols={V2} rows={data.tableV2} onChange={(r) => setKey('tableV2', r)} makeRow={blank6} />
      <Table title="Custom table" path="tableCustom" cols={V2} rows={data.tableCustom} onChange={(r) => setKey('tableCustom', r)} makeRow={blank6} />
      <section className="card p-3 sm:p-4">
        <h3 className="text-base font-semibold text-slate-900">Result table <span className="text-xs font-normal text-slate-500">(do not edit - from the {src === 'tableCustom' ? 'Custom' : st.version} table; blanks = 0)</span></h3>
        <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-slate-200"><table className="w-full text-right text-sm tabular-nums"><tbody>
          {result.map((r, i) => <tr key={i} className="odd:bg-white even:bg-slate-50">{T_KEYS.map((k) => <td key={k} className="px-2 py-1">{r[k]}</td>)}</tr>)}
        </tbody></table></div>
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

// ---- Nodes ------------------------------------------------------------------------------------------
function NodeView({ title, names, rows, active, note, edit, onChange }) {
  const { saved, data } = useContext(ChangeCtx)
  return (
    <section className="card p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-slate-900">{title} <span className="text-xs font-normal text-slate-500">(m · X, transverse Y, vertical Z)</span></h3>
        {!edit && <span className="text-xs text-slate-500">calculated - do not edit</span>}
        {active != null && <span className={`rounded px-2 py-0.5 text-xs font-medium ${active ? 'bg-brand-500/10 text-brand-500' : 'bg-slate-100 text-slate-500'}`}>{active ? 'Used' : 'Not used'}</span>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full max-w-md text-left text-sm">
          <thead><tr className="text-xs text-slate-500"><th className="px-1 pb-1 font-medium">Node</th>{['X', 'Y', 'Z'].map((h) => <th key={h} className="px-1 pb-1 font-medium">{h}</th>)}</tr></thead>
          <tbody>{names.map((n, i) => (
            <tr key={n}><td className="p-0.5 pr-2 font-medium text-slate-700">{n}</td>
              {['x', 'y', 'z'].map((k, c) => {
                const ch = edit && saved && JSON.stringify(getPath(saved, `nodes.arrayNodes1.${i}.${k}`) ?? '') !== JSON.stringify(getPath(data, `nodes.arrayNodes1.${i}.${k}`) ?? '')
                return <td key={k} className="p-0.5">{edit
                  ? <input className={`${cellCls} ${ch ? AMBER : ''}`} type="number" step="any" value={rows[i][k]} onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)))} aria-label={`${n} ${k.toUpperCase()}`} />
                  : <div className="rounded border border-slate-200 bg-slate-50 px-1.5 py-1.5 tabular-nums">{fmt(rows[i][c])}</div>}</td>
              })}</tr>))}
          </tbody>
        </table>
      </div>
      {note && <p className="mt-2 text-xs text-slate-500">{note}</p>}
    </section>
  )
}
const ARR = ['N2', 'N3', 'N4', 'N5', 'N6']
const MOT = ['N2', 'N4', 'N6', 'N8', 'N9', 'N10', 'N11', 'N12', 'N13', 'N14', 'N15', 'N16']
export function NodesEditor({ data, setKey }) {
  const opt = Number(data.nodes.option)
  return (
    <div id="ed-nodes" className="scroll-mt-20 space-y-3">
      <NodeView edit title="Array frame - option 1 (direct entry)" names={ARR} rows={data.nodes.arrayNodes1} active={opt === 1} note="N1 and N7 are decided by the system." onChange={(r) => setKey('nodes', { ...data.nodes, arrayNodes1: r })} />
      <NodeView title="Array frame - option 2 (derived)" names={ARR} rows={arrayOpt2Nodes(data.nodes)} active={opt === 2} note="N3.x = N5.x / 2; the apex pair is 0.2286 m apart; N6 is the origin." />
      <NodeView title="Motor frame (derived)" names={MOT} rows={motorNodes(data.nodes)} note="Uses N5 X, base height and apex height from the Array option 2 inputs, plus the motor span. Written with [joint ht inc, load ht inc, load node tag]." />
    </div>
  )
}

export const corrLabel = (m) => CORR_METHODS.find((x) => x.v === Number(m))?.l
