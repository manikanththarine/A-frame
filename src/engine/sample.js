// Dummy project = the spec's reference project (HAP-Clenera, Coggon IA). Used for the "Load sample" button and the engine checks.
import { defaultState } from './defaults.js'

const soil = (thick, gamma, cu) => ({ code: 4, thick, uniform: true, gammaS: gamma, gammaE: gamma, phiS: 0, phiE: 0, cuS: cu, cuE: cu, kpyS: 0, kpyE: 0, e50S: 0, e50E: 0, rqdS: 0, rqdE: 0, pS: 1, pE: 1 })
const pier = (name, lateral, moment, axial) => ({ name, kind: 'Array', lateral, moment, axial, z: 50.15, frameFy: 60000, pileFy: 60000, headFy: 60000, postHeight: 1.568, deadLoad: 646, uls: true, sls: true, slsFactor: 0.6, slsLateral: '', slsMoment: '', slsAxial: '', slsZ: '' })

export function sampleState() {
  const s = defaultState()
  Object.assign(s.site, { projectName: 'HAP-Clenera - Coggon, IA - 128MW', projectNumber: '25015.653 ', eor: 'NK', email: 'engineer@example.com' })
  Object.assign(s.gs, {
    'Pile Length': 9, 'Load Application': 1.568, 'No of Elements': 100, 'Pile pipe dia': 76.1, 'Pile pipe thick': 5, 'Aframe pipe dia': 60, 'Aframe pipe thick': 5,
    'Leg Count': 'Motor', frame_version: 'HP75', frame_height: 6, array_cross_tube: '140x61x2_67', top_bar: 'Pipe', hz_cross_bar: 'Yes', HZ_BAR_AT_PILE_TOP: 'No',
    Head_frame_dia: 60, Head_frame_thick: 1.5, hybrid_pipe_dia: 100, hybrid_pipe_thick: 3, hybrid_pipe_length: 4,
    'Min Embed': 5.5, 'Max Embed': 7, 'Embed Increment': 0.5, 'Top Deflection': 4, 'Grade Defelction': 1, 'SLS Top Deflection': 4, 'SLS Grade Deflection': 1,
    'Above Grade Corrosion': 'Uncorroded',
  })
  Object.assign(s.corr, { 'Consider Corrosion': 'Yes', 'Corrosion Method': 3, Resistivity: 0, 'Design Life': 35, 'Zinc Coating': 0.76, 'Custom Loss': 0.062 })
  Object.assign(s.calib, { consider_coeff: 'Yes', risk_cat_coeff: 2, design_life_coeff: 35 })
  Object.assign(s.lo, { 'Start Load': 500, 'End Load': 5000, 'Load Increment': 500, 'Unbrace Length': 3 })
  Object.assign(s.vert, { 'Frost Depth': 0, 'Frost Pressure': 0, 'Max Embed': 5, 'Embed Increment': 0.5 })
  s.aframe.use = 'No' // the reference project types its own node values
  Object.assign(s.nodes, { opt2X5: 1.3253, opt2Yb: 0.001, opt2Y3: 1.847, motorZ: 1.334, dimOffset: 0 })
  s.nodes.arrayNodes1 = [[0, 0, 0.001], [0.6627, 0, 1.847], [0.6627, 0, 2.0756], [1.3253, 0, 0.001], [0, 0, 0]].map(([x, y, z]) => ({ x, y, z }))
  s.soil = [soil(1, 120, 1000), soil(4, 60, 1500), soil(5, 60, 2000)]
  s.pmult = { consider: 'No', rows: [0, 1, 1.51, 6, 9, 20].map((bottom) => ({ bottom, factor: 1 })) }
  s.piers = [pier('HAP_FW', 2959, -16277, -2398), pier('HAP_BW', -1923, 14289, -718)]
  s.singleLoad = [{ name: 'HAP_FW', lateral: 2959, moment: -16277, axial: -2398, z: 50.15 }]
  const dt = (dia, thick) => dia.map((d, i) => ({ dia: d, thick: thick[i] }))
  s.autoFrame = dt([60, 60, 60, 60, 60, 60], [1.5, 2, 2.5, 3, 4, 5])
  s.autoPile = dt([76.1, 76.1, 76.1], [3, 4, 5])
  s.autoHead = dt([60, 60, 60], [1.5, 2.5, 4])
  const vs = [['Clay', 2, 115, 500, 50, 0, 4], ['Clay', 3, 115, 750, 100, 0, 5], ['Clay', 4, 65, 750, 125, 2000, 12], ['Sand', 5, 55, 30, 150, 2500, 15], ['Sand', 10, 65, 30, 175, 4000, 15]]
  s.vsoil = vs.map(([type, depth, unitWeight, value, skin, endBearing, spt]) => ({ type, depth, unitWeight, value, skinDown: skin, skinUp: skin, endBearing, spt }))
  s.blades = [[250, 69], [300, 83], [350, 97], [400, 110], [450, 124], [500, 130]].map(([size, height]) => ({ size, height }))
  return s
}
