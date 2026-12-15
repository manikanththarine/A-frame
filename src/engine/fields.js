// Declarative field list. `sec` is the state section, `k` the key inside it (JSON key where one exists).
// t: num | int | str | sel | selnum | yn (emits "Yes"/"No") | yn01 (emits 1.0/0.0)
import { ALGOS, CANADA_MODES, CORR_METHODS, CROSS_TUBES, DESIGN_CODES, FRAME_VERSIONS, HP75_NEW_HEIGHTS, LEG_COUNTS, LOAD_CASES, PILE_TYPES, SWEEP_LOAD_TYPES, TOP_BARS, UNBRACE_OPTIONS } from './constants.js'

const YN = ['Yes', 'No']
const F = (sec, k, l, t, o = {}) => ({ sec, k, l, t, ...o })

export const TABS = [
  { key: 'geo', title: 'Geotechnical' }, { key: 'frame', title: 'Frame' }, { key: 'loads', title: 'Loads' },
  { key: 'sections', title: 'Sections' }, { key: 'corr', title: 'Corrosion & Checks' }, { key: 'conc', title: 'Concrete' },
  { key: 'vert', title: 'Vertical' }, { key: 'nodes', title: 'Nodes' },
]

export const SECTIONS = [
  { id: 'site', tab: 'geo', title: 'Project', fields: [
    F('site', 'projectName', 'Project Name', 'str'),
    F('site', 'projectNumber', 'Project Number', 'str'),
    F('site', 'eor', 'EOR', 'str'),
    F('site', 'email', 'Email', 'str'),
  ] },
  { id: 'pile', tab: 'geo', title: 'Pile & mesh', fields: [
    F('gs', 'Pile Length', 'Pile Length', 'num', { u: 'ft' }),
    F('gs', 'Load Application', 'Load Application / Reveal', 'num', { u: 'ft' }),
    { derived: 'embedment' },
    F('gs', 'No of Elements', 'No of Elements (pile mesh)', 'int'),
    F('gs', 'Pile pipe dia', 'Pile pipe dia', 'num', { u: 'mm' }),
    F('gs', 'Pile pipe thick', 'Pile pipe thick', 'num', { u: 'mm' }),
    F('gs', 'Aframe pipe dia', 'Frame leg dia', 'num', { u: 'mm' }),
    F('gs', 'Aframe pipe thick', 'Frame leg thick', 'num', { u: 'mm' }),
    F('gs', 'Fy Steel', 'Fy Steel', 'num', { u: 'lb/in²' }),
    F('gs', 'E Steel', 'E Steel', 'num', { u: 'lb/in²' }),
    F('gs', 'Lateral Neglect', 'Lateral Neglect', 'num', { u: 'ft' }),
    F('gs', 'Algo', 'Algo', 'sel', { opts: ALGOS }),
  ] },
  { id: 'soilstrip', tab: 'geo', title: 'Soil profile', strip: 'soil' },
  { id: 'sweep', tab: 'geo', title: 'Embed sweep & limits', fields: [
    F('gs', 'Min Embed', 'Min Embed', 'num', { u: 'ft' }),
    F('gs', 'Max Embed', 'Max Embed', 'num', { u: 'ft' }),
    F('gs', 'Embed Increment', 'Embed Increment', 'num', { u: 'ft' }),
    F('gs', 'Top Deflection', 'Top Deflection (ULS)', 'num', { u: 'in' }),
    F('gs', 'Grade Defelction', 'Grade Deflection (ULS)', 'num', { u: 'in' }),
    F('gs', 'Frame Stress Limit', 'Frame Stress Limit', 'num', { u: 'ratio' }),
    F('gs', 'Pile Stress Limit', 'Pile Stress Limit', 'num', { u: 'ratio' }),
  ] },
  { id: 'pmult', tab: 'geo', title: 'P Multiplier block (inactive)', strip: 'pmult' },

  { id: 'frame', tab: 'frame', title: 'Frame configuration', fields: [
    F('gs', 'Leg Count', 'Leg Count', 'sel', { opts: LEG_COUNTS }),
    F('gs', 'frame_version', 'Frame version', 'sel', { opts: FRAME_VERSIONS }),
    F('gs', 'frame_height', 'Frame height', 'num', { u: 'ft', optsWhen: (s) => (s.gs.frame_version === 'HP75_NEW' ? HP75_NEW_HEIGHTS : null) }),
    F('gs', 'array_cross_tube', 'Array cross tube', 'sel', { opts: CROSS_TUBES }),
    F('gs', 'top_bar', 'Top bar', 'sel', { opts: TOP_BARS }),
    F('gs', 'hz_cross_bar', 'HZ cross bar (HR C_Bar)', 'yn01'),
    F('gs', 'HZ_BAR_AT_PILE_TOP', 'HZ bar at pile top', 'yn01'),
    F('gs', 'Head_frame_dia', 'Head frame dia', 'num', { u: 'mm' }),
    F('gs', 'Head_frame_thick', 'Head frame thick', 'num', { u: 'mm' }),
    F('gs', 'head_to_leg_release', 'Head-to-leg release', 'yn01'),
    F('gs', 'shim_status', 'Shimmed', 'yn01'),
    F('gs', 'Shim Offset (mm)', 'Shim Offset', 'num', { u: 'mm' }),
    F('gs', 'release_both', 'Release at shim', 'selnum', { opts: [0, 1, 2] }),
    F('gs', 'BHA_offset', 'BHA offset (Array Pier v1.0)', 'num', { u: 'in' }),
    F('gs', 'Array_Z_Spring', 'Array Z spring', 'yn01'),
    F('gs', 'Motor_Z_Spring', 'Motor Z spring', 'yn01'),
    F('gs', 'Fix_for_motor', 'Fix motor pile (except X, Y, Mz)', 'yn01'),
    F('gs', 'pile_thick_priority', 'Pile thick ≥ frame thick', 'yn01'),
    F('gs', 'dual_check_order', 'Dual check order', 'num'),
  ] },
  { id: 'hybrid', tab: 'frame', title: 'Hybrid pile', fields: [
    F('gs', 'hybrid_pile', 'Hybrid pile', 'yn01'),
    F('gs', 'hybrid_pipe_dia', 'Hybrid pipe dia', 'num', { u: 'mm' }),
    F('gs', 'hybrid_pipe_thick', 'Hybrid pipe thick', 'num', { u: 'mm' }),
    F('gs', 'hybrid_pipe_length', 'Hybrid pipe length', 'num', { u: 'ft' }),
  ] },

  { id: 'lo', tab: 'loads', title: 'Load options', fields: [
    F('lo', 'Load Case', 'Load Case', 'sel', { opts: LOAD_CASES }),
    F('lo', 'Start Load', 'Start Load', 'num'),
    F('lo', 'End Load', 'End Load', 'num'),
    F('lo', 'Load Increment', 'Load Increment', 'num'),
    F('lo', 'Load Type', 'Sweep Load Type', 'sel', { opts: SWEEP_LOAD_TYPES }),
    F('lo', 'PDelta', 'P-Delta', 'yn'),
    F('lo', 'Fiber', 'Check as fiber', 'yn'),
    F('lo', 'Compression Swap', 'Swap compression check', 'yn'),
    F('lo', 'Unbrace Option', 'Unbrace option', 'sel', { opts: UNBRACE_OPTIONS }),
    F('lo', 'Unbrace Length', 'Unbrace length', 'num', { u: 'ft' }),
  ] },
  { id: 'piers', tab: 'loads', title: 'Pier head loads (ULS / SLS)', strip: 'piers' },
  { id: 'single', tab: 'loads', title: 'Single / multiple load cases', strip: 'single' },

  { id: 'auto', tab: 'sections', title: 'Auto dimensions (candidate sweep)', strip: 'auto' },
  { id: 'tables', tab: 'sections', title: 'Section tables', strip: 'tables' },

  { id: 'corr', tab: 'corr', title: 'Corrosion', fields: [
    F('corr', 'Consider Corrosion', 'Consider corrosion', 'yn01'),
    F('corr', 'Corrosion Method', 'Corrosion method', 'selnum', { opts: CORR_METHODS.map((m) => m.v), labels: Object.fromEntries(CORR_METHODS.map((m) => [m.v, m.l])) }),
    F('corr', 'Resistivity', 'Resistivity', 'num', { u: 'ohm-cm' }),
    F('corr', 'Design Life', 'Design life', 'num', { u: 'years' }),
    F('corr', 'Zinc Coating', 'Zinc coating', 'num', { u: 'mils' }),
    F('corr', 'Custom Loss', 'Custom loss', 'num', { u: 'mm' }),
    F('corr', 'outer_dia_modifier', 'Outer dia modifier', 'num'),
    F('corr', 'pilethick_modifier', 'Pile thick modifier', 'num'),
    F('gs', 'Corr Loss', 'Direct corrosion loss override', 'num', { u: 'mm' }),
    F('gs', 'Above Grade Corrosion', 'Above-grade corrosion', 'sel', { opts: ['Corroded', 'Uncorroded'], blank: true }),
  ] },
  { id: 'calib', tab: 'corr', title: 'Calibration coefficient', fields: [
    F('calib', 'consider_coeff', 'Consider calibration coefficient', 'yn01'),
    F('calib', 'risk_cat_coeff', 'Risk category', 'num'),
    F('calib', 'design_life_coeff', 'Design life (tabulated)', 'num', { u: 'years' }),
  ] },
  { id: 'checks', tab: 'corr', title: 'Code checks & revisions', fields: [
    F('gs', 'design_code', 'Design code', 'sel', { opts: DESIGN_CODES }),
    F('gs', 'Channel Engine', 'Channel engine', 'sel', { opts: ['Live', 'Static'] }),
    F('gs', 'H1 Biaxial', 'H1 biaxial', 'sel', { opts: ['Sum', 'LegacyMax'] }),
    F('gs', 'Pipe D/t Limit Check', 'Pipe D/t limit check', 'yn'),
    F('gs', 'HR C_Bar Section Rev', 'HR C_Bar section rev', 'sel', { opts: ['Old', 'New'] }),
    F('gs', 'RISA XLSX Export', 'RISA XLSX export', 'yn'),
  ] },
  { id: 'canada', tab: 'corr', title: 'Canada / SLS', when: (s) => s.gs.design_code === 'Canada', fields: [
    F('gs', 'Canada Check Mode', 'Canada check mode', 'sel', { opts: CANADA_MODES }),
    F('gs', 'SLS Top Deflection', 'SLS top deflection', 'num', { u: 'in' }),
    F('gs', 'SLS Grade Deflection', 'SLS grade deflection', 'num', { u: 'in' }),
    F('gs', 'SLS Stress Limit', 'SLS stress limit', 'num', { u: 'ratio' }),
  ] },

  { id: 'conc', tab: 'conc', title: 'Concrete with pipe', fields: [
    F('conc', 'Consider', 'Consider concrete', 'yn'),
    F('conc', 'concDia', 'Concrete outer dia', 'num', { u: 'mm' }),
    F('conc', 'Yeildsteel', 'Strength of steel', 'num', { u: 'lb/in²' }),
    F('conc', 'ElasticMod', 'Modulus of steel', 'num', { u: 'lb/in²' }),
    F('conc', 'Comp Strength', 'Strength of concrete', 'num', { u: 'lb/in²' }),
    F('conc', 'Ulti Comp Strength', 'Ultimate comp. strength', 'num', { u: 'lb/in²' }),
    F('conc', 'Branches', 'Mesh control', 'num', { u: '10–20' }),
    F('conc', 'No of Div', 'Division concrete (1)', 'int'),
    F('conc', 'No of Sub Div', 'Division concrete (2)', 'int'),
    F('conc', 'No of Div Steel', 'Division steel', 'int'),
  ] },

  { id: 'vert', tab: 'vert', title: 'Vertical check', fields: [
    F('vert', 'Check Vertical', 'Check vertical', 'yn01'),
    F('vert', 'Frost Depth', 'Frost depth', 'num', { u: 'ft' }),
    F('vert', 'Frost Pressure', 'Frost pressure', 'num'),
    F('vert', 'Max Embed', 'Max embed', 'num', { u: 'ft' }),
    F('vert', 'Embed Increment', 'Embed increment', 'num', { u: 'ft' }),
    F('vert', 'FOS Up', 'FOS up', 'num'),
    F('vert', 'FOS Down', 'FOS down', 'num'),
    F('vert', 'Pile Type', 'Pile type', 'sel', { opts: PILE_TYPES }),
  ] },
  { id: 'vsoil', tab: 'vert', title: 'Vertical soil profile & blades', strip: 'vsoil' },

  { id: 'nodes', tab: 'nodes', title: 'A-Frame nodes - options', fields: [
    F('nodes', 'option', 'Node option (Array frame)', 'selnum', { opts: [1, 2] }),
    F('nodes', 'opt2X5', 'N5 X (frame width)', 'num', { u: 'm' }),
    F('nodes', 'opt2Yb', 'Base height (N2 / N5)', 'num', { u: 'm' }),
    F('nodes', 'opt2Y3', 'Apex height (N3)', 'num', { u: 'm' }),
    F('nodes', 'motorZ', 'Motor span (N2 / N4 transverse)', 'num', { u: 'm' }),
    F('nodes', 'dimOffset', 'A-Frame height offset (Motor)', 'num', { u: 'm' }),
    F('nodes', 'jointHtInc', 'Joint height increase', 'num', { u: 'm' }),
    F('nodes', 'loadAppHtInc', 'Load app height increase', 'num', { u: 'm' }),
    F('nodes', 'applyLoadAt', 'Apply load at', 'sel', { opts: ['N16', 'N15'] }),
  ] },
  { id: 'nodetables', tab: 'nodes', title: 'Node tables', strip: 'nodes' },
]

export const FIELDS = SECTIONS.flatMap((s) => s.fields ?? []).filter((f) => f.k)
export const fieldOptions = (f, state) => f.optsWhen?.(state) ?? f.opts
