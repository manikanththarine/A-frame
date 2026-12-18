import { AFRAME_NODES, arrayOpt2Nodes, motorNodes } from './derive.js'
import { FIELDS } from './fields.js'

export const SCHEMA_VERSION = 2

// "New job" column of Appendix C: never the engine's legacy fallbacks.
const NEW_JOB = {
  Algo: 'Newton', 'Leg Count': 'Motor', frame_version: 'HP75', frame_height: 6, array_cross_tube: '140x61x2_67', top_bar: 'Pipe',
  hz_cross_bar: 'No', HZ_BAR_AT_PILE_TOP: 'No', head_to_leg_release: 'No', shim_status: 'Yes', release_both: 0,
  Array_Z_Spring: 'Yes', Motor_Z_Spring: 'Yes', Fix_for_motor: 'No', pile_thick_priority: 'No', dual_check_order: 1, hybrid_pile: 'No',
  design_code: 'US', 'Canada Check Mode': 'Standard', 'SLS Stress Limit': 5, 'HR C_Bar Section Rev': 'Old', 'RISA XLSX Export': 'No',
  'Channel Engine': 'Live', 'H1 Biaxial': 'Sum', 'Pipe D/t Limit Check': 'Yes', 'Above Grade Corrosion': '',
  'Shim Offset (mm)': 128.778, 'Frame Stress Limit': 1.05, 'Pile Stress Limit': 1.05, 'No of Elements': 100,
  'Fy Steel': 60000, 'E Steel': 29000000, 'Corr Loss': 0, 'Lateral Neglect': 0, BHA_offset: 0,
  'Load Case': 'Auto', 'Load Type': 'Lateral', PDelta: 'Yes', Fiber: 'No', 'Compression Swap': 'No', 'Unbrace Option': 'Custom',
  'Consider Corrosion': 'No', 'Corrosion Method': 3, outer_dia_modifier: 1, pilethick_modifier: 1,
  consider_coeff: 'Yes', risk_cat_coeff: 2,
  Consider: 'No', concDia: 200, Yeildsteel: 60000, ElasticMod: 29000000, 'Comp Strength': 4000, 'Ulti Comp Strength': 2900, Branches: 20, 'No of Div': 10, 'No of Sub Div': 5, 'No of Div Steel': 10,
  'Check Vertical': 'No', 'FOS Up': 1.5, 'FOS Down': 1.5, 'Pile Type': 'Blade',
}

export const blankSoilRow = () => ({ code: 4, thick: '', uniform: false, gammaS: '', gammaE: '', phiS: 0, phiE: 0, cuS: '', cuE: '', kpyS: 0, kpyE: 0, e50S: 0, e50E: 0, rqdS: 0, rqdE: 0, pS: 1, pE: 1 })
export const blankPier = () => ({ name: '', kind: 'Array', lateral: '', moment: '', axial: '', z: '', frameFy: 60000, pileFy: 60000, headFy: 60000, postHeight: '', deadLoad: 0, uls: true, sls: true, slsFactor: 0.6, slsLateral: '', slsMoment: '', slsAxial: '', slsZ: '' })
export const blankVSoil = () => ({ type: 'Clay', depth: '', unitWeight: '', value: '', skinDown: '', skinUp: '', endBearing: 0, spt: 0 })

// ---- default section tables (mm) -------------------------------------------------------------------
// Each column is its own list; a shorter column leaves its cells blank.
const sectionRows = (frame, pile, head) => Array.from({ length: Math.max(frame.length, pile.length, head?.length ?? 0) }, (_, i) => {
  const pair = (name, dia, list) => ({ [`${name}Dia`]: i < list.length ? dia : '', [`${name}Thick`]: list[i] ?? '' })
  return { ...pair('frame', 60, frame), ...pair('pile', 76.1, pile), ...(head ? pair('head', 60, head) : { headDia: '', headThick: '' }) }
})
const tenths = (from, to) => Array.from({ length: Math.round((to - from) * 10) + 1 }, (_, i) => (Math.round(from * 10) + i) / 10)

export const defaultTables = () => ({
  tableV1: sectionRows([2, 2.2, 2.5, 3, 3.5, 4, 5], [3, 4, 5]),
  tableV2: sectionRows([1.5, 2, 2.5, 3, 4, 5], [3, 4, 5], [1.5, 2.5, 4]),
  tableCustom: sectionRows(tenths(1, 5), tenths(2, 5), [1.5, 2.5, 4]),
})

// Workbook node tables (m) for each frame height, built from the cells typed in the workbook:
// N5 X, Array N2/N5 height, N3 height, Motor N2 Z, Motor base height.
export function aframeTables({ width, arrayBase, apex, span, motorBase }) {
  const shared = { opt2X5: width, opt2Y3: apex }
  const round = (v) => Math.round(v * 1e6) / 1e6
  const rows = (names, nodes) => names.map((node, i) => ({ node, x: round(nodes[i][0]), y: round(nodes[i][2]), z: round(nodes[i][1]) }))
  return {
    array: rows(AFRAME_NODES.array, arrayOpt2Nodes({ ...shared, opt2Yb: arrayBase })),
    motor: rows(AFRAME_NODES.motor, motorNodes({ ...shared, opt2Yb: motorBase, motorZ: span })),
  }
}
export const defaultAframe = () => ({
  use: 'Yes',
  f45: aframeTables({ width: 0.88163, arrayBase: 0.1, apex: 1.237, span: 0.891, motorBase: 0.001 }),
  f55: aframeTables({ width: 1.10343, arrayBase: 0.001, apex: 1.5414, span: 1.112, motorBase: 0.001 }),
  f65: aframeTables({ width: 1.32531, arrayBase: 0.001, apex: 1.847, span: 1.334, motorBase: 0.001 }),
})

export function defaultState() {
  const s = { schemaVersion: SCHEMA_VERSION, site: { projectName: '', projectNumber: '', eor: '', email: '' }, gs: {}, corr: {}, calib: {}, conc: {}, lo: {}, vert: {},
    // Not edited on screen: the A-Frame page supplies the coordinates, these are the rest of the node inputs.
    nodes: { option: 2, opt2X5: '', opt2Yb: '', opt2Y3: '', motorZ: '', dimOffset: 0, jointHtInc: 0, loadAppHtInc: 0, applyLoadAt: 'N16' } }
  for (const f of FIELDS) {
    const v = NEW_JOB[f.k]
    s[f.sec][f.k] = v !== undefined ? v : f.t === 'sel' ? (f.blank ? '' : f.opts[0]) : (f.t === 'yn' || f.t === 'yn01') ? 'No' : ''
  }
  s.calib.design_life_coeff = ''
  Object.assign(s, {
    nodes: { ...s.nodes, arrayNodes1: Array.from({ length: 5 }, () => ({ x: '', y: '', z: '' })) },
    soil: [], pmult: { consider: 'No', rows: [] }, piers: [], singleLoad: [], multiLoad: [],
    autoFrame: [], autoPile: [], autoHead: [], sectionTable: { useCustom: 'No', version: 'v2.0' }, ...defaultTables(),
    vsoil: [], blades: [], aframe: defaultAframe(),
  })
  return s
}

// ---- migration -----------------------------------------------------------------------------------
// v1 = the original UI shape (report / settings / aframe / pile / auto ...). Carry over what maps 1:1; the rest takes new defaults.
const MIGRATIONS = {
  1: (d) => {
    const n = defaultState()
    const yn = (v) => (v === 'Yes' ? 'Yes' : 'No')
    const put = (sec, k, v) => { if (v !== undefined && v !== '' && v !== null) n[sec][k] = v }
    put('site', 'projectName', d.report?.projectName); put('site', 'projectNumber', d.report?.projectNumber)
    put('site', 'eor', d.report?.eor); put('site', 'email', d.report?.email)
    const p = d.pile ?? {}, a = d.auto ?? {}, af = d.aframe ?? {}, c = d.corrosion ?? {}, g = d.general ?? {}
    put('gs', 'Pile Length', p.fullLength); put('gs', 'Load Application', p.agsLength ?? g.loadApplication)
    put('gs', 'Pile pipe dia', p.pileDia); put('gs', 'Pile pipe thick', p.thick)
    put('gs', 'Aframe pipe dia', af.pipeDiaTop); put('gs', 'Aframe pipe thick', af.thickTop)
    put('gs', 'Fy Steel', af.fy); put('gs', 'E Steel', af.e)
    put('gs', 'Min Embed', a.minEmbed); put('gs', 'Max Embed', a.maxEmbed); put('gs', 'Embed Increment', a.embedIncrement)
    put('gs', 'Top Deflection', a.topDeflUls); put('gs', 'Grade Defelction', a.gradeDeflUls)
    put('gs', 'Frame Stress Limit', a.frameStressUls); put('gs', 'Pile Stress Limit', a.pileStress)
    put('gs', 'frame_version', FIELDS.find((f) => f.k === 'frame_version').opts.includes(af.frameVer) ? af.frameVer : undefined)
    put('gs', 'Leg Count', ['Array', 'Motor'].includes(af.frame) ? af.frame : undefined); put('gs', 'frame_height', af.frameHeight)
    put('gs', 'array_cross_tube', a.arrayPierRectTube); put('gs', 'top_bar', ['Pipe', 'Rect'].includes(a.topBar) ? a.topBar : undefined)
    n.gs.hz_cross_bar = yn(a.hzBar); n.gs.HZ_BAR_AT_PILE_TOP = yn(a.hzBarAtPileTop)
    n.gs.shim_status = yn(p.shim); n.gs.hybrid_pile = yn(p.hybridOn); n.gs.head_to_leg_release = yn(p.releaseHeadToLeg)
    put('gs', 'hybrid_pipe_length', p.hybridLength); put('gs', 'Lateral Neglect', g.lateralNeglect)
    put('corr', 'Resistivity', c.resistivity); put('corr', 'Design Life', c.designLife); put('corr', 'Zinc Coating', c.zincCoating); put('corr', 'Custom Loss', c.customLoss)
    n.corr['Consider Corrosion'] = yn(c.corrosion)
    put('calib', 'risk_cat_coeff', c.riskCat)
    put('vert', 'Frost Depth', d.vertical?.frostDepth); put('vert', 'Max Embed', d.vertical?.maxEmbed)
    n.soil = (d.soilLayers ?? []).map((r) => ({ ...blankSoilRow(), uniform: true, thick: (Number(r.bottom) || 0) - (Number(r.top) || 0), gammaS: r.unitWeight, gammaE: r.unitWeight, phiS: r.frictionAngle, phiE: r.frictionAngle, cuS: r.cuS ?? r.cohesion, cuE: r.cohesion, kpyS: r.kValue, kpyE: r.kValue, e50S: r.e50, e50E: r.e50, rqdS: r.rqd, rqdE: r.rqd, pS: r.pMultiplier, pE: r.pMultiplier }))
    return n
  },
}

// Yes/No toggles: "Yes"/"No" in the UI, 1/0 in the saved JSON.
const TOGGLES = [
  ...FIELDS.filter((f) => f.t === 'yn' || f.t === 'yn01').map((f) => [f.sec, f.k]),
  ['pmult', 'consider'], ['aframe', 'use'], ['sectionTable', 'useCustom'],
]
const mapToggles = (doc, fn) => {
  const out = { ...doc }
  for (const [sec, k] of TOGGLES) if (doc[sec] && typeof doc[sec] === 'object' && k in doc[sec]) out[sec] = { ...out[sec], [k]: fn(doc[sec][k]) }
  return out
}
const isYes = (v) => v === 'Yes' || v === 1 || v === '1' || v === true
/** UI state -> JSON for saving: Yes -> 1, No -> 0. */
export const flagsToJson = (doc) => mapToggles(doc, (v) => (isYes(v) ? 1 : 0))
const flagsFromJson = (doc) => mapToggles(doc, (v) => (isYes(v) ? 'Yes' : 'No'))

/** Bring any saved document up to SCHEMA_VERSION and fill gaps with defaults. */
export function migrate(doc) {
  let d = doc && typeof doc === 'object' ? doc : {}
  let v = Number(d.schemaVersion) || 1
  while (v < SCHEMA_VERSION) { d = MIGRATIONS[v](d); v = d.schemaVersion = v + 1 }
  const base = defaultState()
  const out = { ...base, ...d, schemaVersion: SCHEMA_VERSION }
  for (const k of Object.keys(base)) {
    if (base[k] && !Array.isArray(base[k]) && typeof base[k] === 'object') out[k] = { ...base[k], ...(d[k] ?? {}) }
    else if (Array.isArray(base[k]) && !Array.isArray(d[k])) out[k] = base[k]
  }
  if (!Array.isArray(out.nodes.arrayNodes1) || out.nodes.arrayNodes1.length !== 5) out.nodes.arrayNodes1 = base.nodes.arrayNodes1
  // A project saved before the A-Frame page keeps using its own node inputs.
  if (doc?.nodes && !doc.aframe) out.aframe.use = 'No'
  // The first A-Frame page stored five values per frame; turn those into the node tables.
  for (const k of ['f45', 'f55', 'f65']) if (out.aframe[k].width !== undefined) out.aframe[k] = aframeTables(out.aframe[k])
  // Older saves used 'Multi', which the engine does not recognise.
  if (out.lo?.['Load Case'] === 'Multi') out.lo['Load Case'] = 'MultiLoad'
  return flagsFromJson(out)
}
