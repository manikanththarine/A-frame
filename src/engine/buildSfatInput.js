// state -> sfatInput (the solver's JSON contract). Pure: no React, no network.
// Key names are frozen, typos included ('Grade Defelction', 'Verical Site Data', 'Soil Prameter', ...).
import { LOAD_NODES, soilName } from './constants.js'
import { aframeNodes, arrayOpt2Nodes, layerBounds, motorNodes, num } from './derive.js'

const str = (v) => (v == null ? '' : String(v))
const isBlank = (v) => v === '' || v == null
const on = (v) => v === 'Yes' || v === 1 || v === true || v === '1'
const flag = (v) => (on(v) ? 1 : 0)
const yn = (v) => (on(v) ? 'Yes' : 'No')

/** Same rule as writeInputResults(): round(v, 4) on every number (ints are unaffected). */
export function roundFloats(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Number((v + Math.sign(v) * 1e-10).toFixed(4)) : v // 1e-10 resolves float ties (0.56215) half-up, as Excel does
  if (Array.isArray(v)) return v.map(roundFloats)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, roundFloats(x)]))
  return v
}

/** 4.4  pier rows -> flat ULS rows then SLS rows. SLS = ULS x factor unless that cell was typed. */
export function expandPiers(state) {
  const rows = []
  const mk = (p, type) => {
    const f = type === 'SLS' ? num(p.slsFactor) : 1
    const pick = (uls, sls) => (type === 'SLS' && !isBlank(sls) ? num(sls) : num(uls) * f)
    return {
      name: str(p.name).trim(), kind: p.kind, loadType: type,
      lateral: pick(p.lateral, p.slsLateral), moment: pick(p.moment, p.slsMoment), axial: pick(p.axial, p.slsAxial), z: pick(p.z, p.slsZ),
      frameFy: p.frameFy, pileFy: p.pileFy, headFy: p.headFy, postHeight: p.postHeight, deadLoad: p.deadLoad,
    }
  }
  for (const type of ['ULS', 'SLS']) for (const p of state.piers ?? []) if (type === 'ULS' ? p.uls : p.sls) rows.push(mk(p, type))
  return rows
}

/** Active Array nodes: option 1 = typed, option 2 = derived. */
export function arrayNodes(state) {
  if (state.aframe?.use === 'Yes') return aframeNodes(state).array
  const ns = state.nodes
  return Number(ns.option) === 1 ? ns.arrayNodes1.map((n) => [num(n.x), num(n.y), num(n.z)]) : arrayOpt2Nodes(ns)
}
export function motorNodeBlock(state) {
  const ns = state.nodes
  const nodes = state.aframe?.use === 'Yes' ? aframeNodes(state).motor : motorNodes(ns)
  return [...nodes, num(ns.jointHtInc), num(ns.loadAppHtInc), LOAD_NODES[ns.applyLoadAt] ?? 10016]
}

const pairs = (rows, a) => ({ [a[0]]: rows.map((r) => num(r.dia)), [a[1]]: rows.map((r) => num(r.thick)) })

export function buildSfatInput(state) {
  const { site, gs, corr, calib, conc, lo, vert, nodes } = state
  const loads = expandPiers(state)
  const fy = (v) => (isBlank(v) ? num(gs['Fy Steel']) : num(v))
  const reveal = num(gs['Load Application'])

  const reportData = [str(site.projectName).trim(), str(site.projectNumber).trim(), str(site.eor).trim(), num(corr['Corrosion Method']), num(corr.Resistivity), num(corr['Design Life']), num(corr['Zinc Coating'])]

  const auto = { 'Aframe Dia': [], 'Aframe Thick': [], 'Pile Dia': [], 'Pile Thick': [], 'Head Dia': [], 'Head Thick': [] }
  Object.assign(auto, pairs(state.autoFrame ?? [], ['Aframe Dia', 'Aframe Thick']), pairs(state.autoPile ?? [], ['Pile Dia', 'Pile Thick']), pairs(state.autoHead ?? [], ['Head Dia', 'Head Thick']))

  const generalSettings = {
    'App Type': 'Aframe', 'No of Elements': Math.trunc(num(gs['No of Elements'])), 'Pile Length': num(gs['Pile Length']),
    'Pile pipe dia': num(gs['Pile pipe dia']), 'Pile pipe thick': num(gs['Pile pipe thick']),
    'Aframe pipe dia': num(gs['Aframe pipe dia']), 'Aframe pipe thick': num(gs['Aframe pipe thick']),
    'Pier Name': loads.map((l) => l.name), Algo: gs.Algo, 'Leg Count': gs['Leg Count'],
    'Fy Steel': num(gs['Fy Steel']), 'E Steel': num(gs['E Steel']), 'Corr Loss': num(gs['Corr Loss']),
    'Report Data': reportData, 'Auto Dimentions': auto,
    'Min Embed': num(gs['Min Embed']), 'Max Embed': num(gs['Max Embed']), 'Embed Increment': num(gs['Embed Increment']),
    'Top Deflection': num(gs['Top Deflection']), 'Grade Defelction': num(gs['Grade Defelction']),
    'Frame Stress Limit': num(gs['Frame Stress Limit']), 'Pile Stress Limit': num(gs['Pile Stress Limit']),
    BHA_offset: num(gs.BHA_offset), Array_Z_Spring: flag(gs.Array_Z_Spring), Motor_Z_Spring: flag(gs.Motor_Z_Spring), Fix_for_motor: flag(gs.Fix_for_motor),
    frame_version: gs.frame_version, frame_height: num(gs.frame_height), array_cross_tube: gs.array_cross_tube,
    pile_thick_priority: flag(gs.pile_thick_priority), hz_cross_bar: flag(gs.hz_cross_bar), top_bar: gs.top_bar,
    Head_frame_dia: isBlank(gs.Head_frame_dia) ? num(gs['Aframe pipe dia']) : num(gs.Head_frame_dia),
    Head_frame_thick: isBlank(gs.Head_frame_thick) ? num(gs['Aframe pipe thick']) : num(gs.Head_frame_thick),
    head_to_leg_release: flag(gs.head_to_leg_release),
    hybrid_pile: flag(gs.hybrid_pile),
    hybrid_pipe_dia: isBlank(gs.hybrid_pipe_dia) ? num(gs['Pile pipe dia']) : num(gs.hybrid_pipe_dia),
    hybrid_pipe_thick: isBlank(gs.hybrid_pipe_thick) ? num(gs['Pile pipe thick']) : num(gs.hybrid_pipe_thick),
    hybrid_pipe_length: num(gs.hybrid_pipe_length),
    dual_check_order: num(gs.dual_check_order), shim_status: flag(gs.shim_status), release_both: num(gs.release_both),
    design_code: gs.design_code, 'Canada Check Mode': gs['Canada Check Mode'],
    'SLS Top Deflection': num(gs['SLS Top Deflection']), 'SLS Grade Deflection': num(gs['SLS Grade Deflection']), 'SLS Stress Limit': num(gs['SLS Stress Limit']),
    'HR C_Bar Section Rev': gs['HR C_Bar Section Rev'], 'RISA XLSX Export': yn(gs['RISA XLSX Export']),
    'Channel Engine': gs['Channel Engine'], 'H1 Biaxial': gs['H1 Biaxial'], 'Pipe D/t Limit Check': yn(gs['Pipe D/t Limit Check']),
    'Above Grade Corrosion': gs['Above Grade Corrosion'], HZ_BAR_AT_PILE_TOP: flag(gs.HZ_BAR_AT_PILE_TOP),
    'Shim Offset (mm)': num(gs['Shim Offset (mm)']),
  }

  // ---- soil (rows -> parallel lists; uniform rows mirror Start into End)
  const soilRows = state.soil ?? []
  const b = layerBounds(soilRows)
  const col = (fn) => soilRows.map(fn)
  const E = (r, s, e) => (r.uniform ? num(r[s]) : num(r[e]))
  const soil = {
    ...(num(gs['Lateral Neglect']) > 0 ? { 'Lateral Neglect': num(gs['Lateral Neglect']) } : {}),
    'Soil Layer': col((r) => Number(r.code)), 'Soil Name': col((r) => soilName(r.code)),
    'Layer Depth': col((r) => num(r.thick)), 'Layer Start': b.map((x) => x.start), 'Layer End': b.map((x) => x.end),
  }
  for (const [label, s, e] of [['Gamma', 'gammaS', 'gammaE'], ['Phi', 'phiS', 'phiE'], ['Cu', 'cuS', 'cuE'], ['Kpy', 'kpyS', 'kpyE'], ['e50', 'e50S', 'e50E'], ['RQD', 'rqdS', 'rqdE']]) {
    soil[`${label} Start`] = col((r) => num(r[s])); soil[`${label} End`] = col((r) => E(r, s, e))
  }
  soil.pMultiStart = col((r) => num(r.pS)); soil.pMultiEnd = col((r) => E(r, 'pS', 'pE'))

  const pierHeadLoads = {
    'Pier Name': loads.map((l) => l.name), Lateral: loads.map((l) => l.lateral), Moment: loads.map((l) => l.moment), Axial: loads.map((l) => l.axial),
    'Z Load': loads.map((l) => l.z), 'Pier Type': loads.map((l) => l.kind),
    'Frame Fy': loads.map((l) => fy(l.frameFy)), 'Pile Fy': loads.map((l) => fy(l.pileFy)),
    'Post Height': loads.map((l) => (isBlank(l.postHeight) ? reveal : num(l.postHeight))),
    'Dead Load': loads.map((l) => num(l.deadLoad)), 'Head Fy': loads.map((l) => fy(l.headFy)), 'Load Type': loads.map((l) => l.loadType),
  }

  const arr = arrayNodes(state), mot = motorNodeBlock(state)
  const sl = state.singleLoad ?? [], ml = state.multiLoad ?? []
  const vs = state.vsoil ?? [], bl = state.blades ?? [], pm = state.pmult ?? { rows: [] }

  const sfat = {
    'General Settings': generalSettings,
    'Load Application': reveal,
    'Soil Parameters': soil,
    'Pier Head Loads': pierHeadLoads,
    'P Multiplier': { 'Consider P Factor': flag(pm.consider), 'Layer P-Factor': pm.rows.map((r) => num(r.bottom)), 'P-Factor': pm.rows.map((r) => num(r.factor)) },
    Nodes: gs['Leg Count'] === 'Motor' ? mot : arr,
    'Concrete Props': {
      Consider: yn(conc.Consider), concDia: num(conc.concDia), Yeildsteel: num(conc.Yeildsteel), ElasticMod: num(conc.ElasticMod),
      'Comp Strength': num(conc['Comp Strength']), 'Ulti Comp Strength': num(conc['Ulti Comp Strength']), Branches: num(conc.Branches),
      'No of Div': num(conc['No of Div']), 'No of Sub Div': num(conc['No of Sub Div']), 'No of Div Steel': num(conc['No of Div Steel']),
    },
    'Load Options': {
      'Load Case': lo['Load Case'], 'Start Load': num(lo['Start Load']), 'End Load': num(lo['End Load']), 'Load Increment': num(lo['Load Increment']),
      'Load Type': lo['Load Type'], 'Frame Type': num(nodes.option), PDelta: yn(lo.PDelta), Fiber: yn(lo.Fiber), 'Compression Swap': yn(lo['Compression Swap']),
      'Unbrace Option': lo['Unbrace Option'], 'Unbrace Length': num(lo['Unbrace Length']),
    },
    'Multiple Loads': { 'Pier Name': ml.map((r) => str(r.name).trim()), Lateral: ml.map((r) => num(r.lateral)), Moment: ml.map((r) => num(r.moment)), Axial: ml.map((r) => num(r.axial)) },
    'Single Load': { 'Pier Name': sl.map((r) => str(r.name).trim()), Lateral: sl.map((r) => num(r.lateral)), Moment: sl.map((r) => num(r.moment)), Axial: sl.map((r) => num(r.axial)), 'Z Load': sl.map((r) => num(r.z)) },
    'Node Auto': { 'Array Frame': arr, 'Motor Frame': mot },
    'Verical Site Data': {
      'Check Vertical': flag(vert['Check Vertical']), 'Frost Depth': num(vert['Frost Depth']), 'Frost Pressure': num(vert['Frost Pressure']),
      'Max Embed': num(vert['Max Embed']), 'Embed Increment': num(vert['Embed Increment']), 'FOS Up': num(vert['FOS Up']), 'FOS Down': num(vert['FOS Down']),
      'Pile Type': vert['Pile Type'],
      'Soil Prameter': {
        'Soil Type': vs.map((r) => r.type), 'Layer Depth': vs.map((r) => num(r.depth)), 'Unit Weight': vs.map((r) => num(r.unitWeight)), 'Soil Value': vs.map((r) => num(r.value)),
        'Skin friction down': vs.map((r) => num(r.skinDown)), 'Skin friction up': vs.map((r) => num(r.skinUp)),
        'End Bearing': vs.map((r) => num(r.endBearing)), 'Equivalent SPT': vs.map((r) => num(r.spt)),
      },
      'Blade Dimentions': { 'Blade Size': bl.map((r) => num(r.size)), 'Blade Height': bl.map((r) => num(r.height)) },
    },
    'Corrosion Details': {
      'Consider Corrosion': flag(corr['Consider Corrosion']), 'Corrosion Method': num(corr['Corrosion Method']), Resistivity: num(corr.Resistivity),
      'Design Life': num(corr['Design Life']), 'Zinc Coating': num(corr['Zinc Coating']), 'Custom Loss': num(corr['Custom Loss']),
      outer_dia_modifier: num(corr.outer_dia_modifier), pilethick_modifier: num(corr.pilethick_modifier),
    },
    calibration_coeff: { consider_coeff: flag(calib.consider_coeff), risk_cat_coeff: num(calib.risk_cat_coeff), design_life_coeff: num(calib.design_life_coeff) },
    'Site Information': { 'Project Name': reportData[0], 'Project Number': reportData[1], EOR: reportData[2], Email: str(site.email).trim() },
  }
  return roundFloats(sfat)
}

export const sfatFileName = (state) => `sfatInput_${str(state.site.projectName).trim()}.json`
export const serialize = (sfat) => JSON.stringify(sfat, null, 4)
