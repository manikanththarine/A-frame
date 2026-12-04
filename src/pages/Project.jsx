import { Fragment, useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { Alert, PageHeader } from '../components/ui.jsx'

// Each section is a list of key/value fields. `opts` renders a dropdown, `num` a numeric input.
const SECTIONS = [
  {
    key: 'report', title: 'Report Data', fields: [
      { k: 'projectName', l: 'Project Name', v: 'HAP-Clenera - Coggon, IA - 128MW' },
      { k: 'projectNumber', l: 'Project Number', v: '25015.653' },
      { k: 'eor', l: 'EOR', v: 'NK' },
      { k: 'email', l: 'Email', v: 'Nikhilk@structurology.com' },
    ]
  },
  {
    key: 'settings', title: 'Settings', fields: [
      { k: 'loadCase', l: 'Load Case', v: 'Auto' },
      { k: 'algo', l: 'Algo', v: 'Newton' },
      { k: 'checkAsFiber', l: 'Check as Fiber', opts: ['Yes', 'No'], v: 'No' },
      { k: 'pileIncrements', l: 'No of Pile Increment', num: 1, v: 100 },
      { k: 'checkCode', l: 'Check Code', opts: ['US', 'Canada'], v: 'US' },
      { k: 'canadaMode', l: 'Canada Check Mode', v: 'Standard' },
      { k: 'minimumEmbed', l: 'Minimum Embed', u: 'ft', num: 1 },
      { k: 'pileLengthIncrement', l: 'Pile length Increment', u: 'ft', num: 1 },
      { k: 'maximumEmbed', l: 'Maximum Embed', u: 'ft', num: 1 },
      { k: 'designMode', l: 'Design Mode', opts: [1, 2], num: 1 },
      { k: 'limitTopDeflection', l: 'Limit Top Deflection at', u: 'in', num: 1 },
      { k: 'limitGradeDeflection', l: 'Limit Grade Deflection at', u: 'in', num: 1 },
      { k: 'limitBottomDeflection', l: 'Limit Bottom Deflection at', u: 'in', num: 1 },
      { k: 'fixityDepth', l: 'Fixity Depth', u: 'ft', num: 1 },
      { k: 'sectionType', l: 'Section Type' , opts: ['W6', 'W8'], v: 'W6'},
      { k: 'swapCompressionCheck', l: 'Swap Compression Check', opts: ['No', 'Yes'], v: 'No' },
      { k: 'pdelta', l: 'PDELTA', opts: ['Yes', 'No'], v: 'Yes' },
      { k: 'arrayZspring', l: 'Array Zspring', opts: ['Yes', 'No'], v: 'Yes' },
      { k: 'motorZspring', l: 'Motor Zspring', opts: ['Yes', 'No'], v: 'Yes' },
      { k: 'fixMotorPile', l: 'Fix for motor pile (Except X,Y,Mz)', opts: ['No', 'Yes'], v: 'No' },
      { k: 'pileThickGeFrameThick', l: 'Pile thick should be ≥ Frame thick', opts: ['No', 'Yes'], v: 'No' },
    ]
  },
  {
    key: 'general', title: 'General', fields: [
      { k: 'lateralNeglect', l: 'Lateral Neglect', u: 'ft', num: 1, v: 0 },
      { k: 'strainNeglect', l: 'Neglect', num: 1, v: 0 },
      { k: 'separatePmulti', l: 'Consider Separate Pmulti', opts: ['Yes', 'No'], v: 'No' },
      { k: 'frameTopHeight', l: 'Frame Top Height', u: 'ft', num: 1, v: '' },
      { k: 'loadApplication', l: 'Load Application', u: 'ft', num: 1, v: '' },
    ]
  },
  // {
  //   key: 'load', title: 'Pier Loads', fields: [
  //     { k: 'pierType', l: 'Pier Type', v: 'HAP_FW' },
  //     { k: 'lateral', l: 'Lateral', u: 'lbs', num: 1, v: '' },
  //     { k: 'moment', l: 'Moment', u: 'lbs-in', num: 1, v: '' },
  //     { k: 'axial', l: 'Axial', u: 'lbs', num: 1, v: '' },
  //     { k: 'zOrDlz', l: 'Z or Dlz', u: 'lbs', num: 1, v: '' },
  //   ]
  // },
  {
    key: 'aframe', title: 'A-Frame', fields: [
      { k: 'type', l: 'Aframe', v: 'Aframe' },
      { k: 'frameVer', l: 'Frame Ver', v: 'HP75' },
      { k: 'frame', l: 'Frame', v: 'Motor' },
      { k: 'frameHeight', l: 'Frame Height', u: 'ft', num: 1, v: 6 },
      { k: 'pipeDiaTop', l: 'Pipe Dia - Top', num: 1, v: 60 },
      { k: 'pipeDiaBottom', l: 'Pipe Dia - Bottom', num: 1, v: 60 },
      { k: 'thickTop', l: 'Thick - Top', num: 1, v: 5 },
      { k: 'thickBottom', l: 'Thick - Bottom', num: 1, v: 1.5 },
      { k: 'portion', l: 'Portion (Leg / Head)', v: 'Leg' },
      { k: 'portionHead', l: 'Portion (Head)', v: 'Head' },
      { k: 'material', l: 'Material', heading: true },
      { k: 'fy', under: 'material', l: 'Fy', u: 'lbs/in2', num: 1, v: 60000 },
      { k: 'e', under: 'material', l: 'E', u: 'lbs/in2', num: 1, v: 29000000 },
    ]
  },
  {
    key: 'pile', title: 'NX-Anchor Pile', fields: [
      { k: 'hybridOn', l: 'Hybrid', opts: ['Yes', 'No'], v: 'No' },
      { k: 'hybridLength', l: 'Hybrid Length', num: 1, v: 4 },
      { k: 'pileDia', l: 'Pile Dia', u: 'mm', num: 1, v: 76.1 },
      { k: 'pileDia2', l: 'Pile Dia (2)', u: 'mm', num: 1, v: 100 },
      { k: 'thick', l: 'Thick', u: 'mm', num: 1, v: 5 },
      { k: 'thick2', l: 'Thick (2)', u: 'mm', num: 1, v: 3 },
      { k: 'agsLength', l: 'AGS Length', u: 'ft', num: 1, v: 1.568 },
      { k: 'fullLength', l: 'Full length', u: 'ft', num: 1, v: 9 },
      { k: 'unbracedLength', l: 'Unbraced Length', v: 'Custom' },
      { k: 'customLength', l: 'Custom length', u: 'ft', num: 1, v: 3 },
      { k: 'shim', l: 'Shim', opts: ['Yes', 'No'], v: 'Yes' },
      { k: 'releaseHeadToLeg', l: 'Release Head to Leg', opts: ['Yes', 'No'], v: 'No' },
      { k: 'dualCheckOrder', l: 'Dual Check', num: 1, v: 1 },
      { k: 'releaseAtShim', l: 'Release at Shim location', num: 1, v: 0 },
    ]
  },

  {
    key: 'auto', title: 'Auto Design Dimensions & Limits', fields: [
      { k: 'minEmbed', l: 'Min Embed', u: 'ft', num: 1, v: 5.5 },
      { k: 'maxEmbed', l: 'Max Embed', u: 'ft', num: 1, v: 7 },
      { k: 'embedIncrement', l: 'Embed Increment', u: 'ft', num: 1, v: 0.5 },
      { k: 'topDeflUls', l: 'Top Deflection Limit (ULS)', num: 1, v: 4 },
      { k: 'topDeflSls', l: 'Top Deflection Limit (SLS)', num: 1, v: 4 },
      { k: 'gradeDeflUls', l: 'Grade Deflection Limit (ULS)', num: 1, v: 1 },
      { k: 'gradeDeflSls', l: 'Grade Deflection Limit (SLS)', num: 1, v: 1 },
      { k: 'frameStressUls', l: 'Frame Stress Limit (ULS)', num: 1, v: 1.05 },
      { k: 'frameStressSls', l: 'Frame Stress Limit (SLS)', num: 1, v: 5 },
      { k: 'pileStress', l: 'Pile Stress Limit', num: 1, v: 1.05 },
      { k: 'bhaOffset', l: 'BHA Offset (Array Pier v1.0)', u: 'inch', num: 1, v: 0 },
      { k: 'topBar', l: 'Top bar', v: 'Pipe' },
      { k: 'arrayPierRectTube', l: 'Array Pier Rect Tube (v2.0)', v: '140x61x2_67' },
      { k: 'hzBar', l: 'Hz Bar', opts: ['Yes', 'No'], v: 'Yes' },
      { k: 'hzBarAtPileTop', l: 'HZ_BAR_AT_PILE_TOP', opts: ['Yes', 'No'], v: 'No' },
    ]
  },
  {
    key: 'corrosion', title: 'Corrosion', fields: [
      { k: 'corrosion', l: 'Corrosion', opts: ['Yes', 'No'], v: 'Yes' },
      { k: 'method', l: 'Corrosion Method', v: 'CustomLoss' },
      { k: 'resistivity', l: 'Resistivity', num: 1, v: 0 },
      { k: 'designLife', l: 'Design Life', u: 'years', num: 1, v: 35 },
      { k: 'zincCoating', l: 'Zinc Coating', num: 1, v: 0.76 },
      { k: 'customLoss', l: 'Custom loss', num: 1, v: 0.062 },
      { k: 'consider', l: 'Consider', opts: ['Yes', 'No'], v: 'Yes' },
      { k: 'riskCat', l: 'Risk Cat', num: 1, v: 2 },
      { k: 'calibDivideBy', l: 'Calibration Coefficient - Divide by', num: 1, v: 1 },
      { k: 'calibOuterDia', l: 'Calibration - Outerdia', num: 1, v: 1 },
      { k: 'calibThick', l: 'Calibration - Thick', num: 1, v: 1 },
    ]
  },
  {
    key: 'concrete_with_Pipe', page: 'concrete', title: 'Concrete with Pipe', fields: [
      { k: 'concrete', l: 'Concrete', heading: true },
      { k: 'consider', under: 'concrete', l: 'Consider', opts: ['Yes', 'No'], v: 'No' },
      { k: 'outerDia', under: 'concrete', l: 'Outer Dia', u: 'mm', num: 1, v: 200 },
      { k: 'otherProps', l: 'Other Properties', heading: true },
      { k: 'fySteel', under: 'otherProps', l: 'Strength of Steel', u: 'lbs/in2', num: 1, v: 60000 },
      { k: 'eSteel', under: 'otherProps', l: 'Modulus of Steel', u: 'lbs/in2', num: 1, v: 29000000 },
      { k: 'fcConcrete', under: 'otherProps', l: 'Strength of concrete', u: 'lbs/in2', num: 1, v: 4000 },
      { k: 'ecConcrete', under: 'otherProps', l: 'Modulus of concrete', u: 'lbs/in2', num: 1, v: 2900 },
      { k: 'meshControl', under: 'otherProps', l: 'Mesh Control', u: '10 to 20', num: 1, v: 20 },
      { k: 'divConcrete1', under: 'otherProps', l: 'Division Concrete (1)', u: 'num', num: 1, v: 10 },
      { k: 'divConcrete2', under: 'otherProps', l: 'Division Concrete (2)', u: 'num', num: 1, v: 5 },
      { k: 'divSteel', under: 'otherProps', l: 'Division Steel', u: 'num', num: 1, v: 10 },
    ]
  },
  {
    key: 'incrementLoad', page: 'loads', title: 'Increment Load case', fields: [
      { k: 'startLoad', l: 'Start Load', num: 1, v: 500 },
      { k: 'endLoad', l: 'End Load', num: 1, v: 5000 },
      { k: 'increment', l: 'Increment', num: 1, v: 500 },
      { k: 'loadCase', l: 'Load Case', opts: ['Axial', 'Lateral'], v: 'Lateral' },
    ]
  },
  {
    key: 'sectionTable', page: 'tables', title: 'Table Selection', fields: [
      { k: 'useCustom', l: 'Use Custom Table', opts: ['Yes', 'No'], v: 'No' },
      { k: 'version', l: 'Version (Geotechnical R7)', opts: ['v1.0', 'v2.0'], v: 'v2.0' },
    ]
  },
  {
    key: 'vertical', page: 'vertical', title: 'Vertical Check', fields: [
      { k: 'checkVertical', l: 'Check Vertical', opts: ['Yes', 'No'], v: 'No' },
      { k: 'frostDepth', l: 'Frost Depth / Neglect Depth', num: 1, v: 0 },
      { k: 'frostPressure', l: 'Frost Pressure', num: 1, v: 0 },
      { k: 'maxEmbed', l: 'Max Embed', u: 'ft', num: 1, v: 5 },
      { k: 'embedIncrement', l: 'Embed Increment', u: 'ft', num: 1, v: 0.5 },
      { k: 'fosUp', l: 'FOS Up', num: 1, v: 1.5 },
      { k: 'fosDown', l: 'FOS Down', num: 1, v: 1.5 },
      { k: 'pileType', l: 'Pile Type', opts: ['Blade', 'Rammed'], v: 'Blade' },
    ]
  },
  {
    key: 'nodeSettings', page: 'nodes', title: 'A Frame Nodes - Options', fields: [
      { k: 'option', l: 'Option (Array Frame)', opts: [1, 2], num: 1, v: 2 },
      { k: 'opt2X5', l: 'Option 2 - N5 X', u: 'm', num: 1, v: '' },
      { k: 'opt2Yb', l: 'Option 2 - N2 / N5 Y', u: 'm', num: 1, v: '' },
      { k: 'opt2Y3', l: 'Option 2 - N3 Y', u: 'm', num: 1, v: '' },
      { k: 'motorZ', l: 'Motor - N2 / N4 Z (top)', u: 'm', num: 1, v: '' },
      { k: 'motorYb', l: 'Motor - base Y (N2, N4, N6, N8)', u: 'm', num: 1, v: '' },
      { k: 'dimOffset', l: 'A-Frame Dimension (Y offset, Motor)', u: 'm', num: 1, v: '' },
      { k: 'jointHtInc', l: 'Joint Ht Increase', u: 'm', num: 1, v: 0 },
      { k: 'loadAppHtInc', l: 'Load App Height Inc', u: 'm', num: 1, v: 0 },
      { k: 'applyLoadAt', l: 'Apply Load at', opts: ['N16', 'N15'], v: 'N16' },
    ]
  },

]

// Top-level pages (tabs). Sections without a `page` belong to Geotechnical.
const PAGES = [
  { key: 'geotechnical', title: 'Geotechnical' },
  { key: 'concrete', title: 'Concrete with Pipe' },
  { key: 'loads', title: 'Loads' },
  { key: 'tables', title: 'Section Tables' },
  { key: 'vertical', title: 'Vertical' },
  // { key: 'nodes', title: 'A Frame Nodes' },
]

const SOIL_TYPES = [
  'API Sand', 'Soft Clay (Matlock)', 'Stiff Clay with Free Water (Reese)', 'Stiff Clay w/o Free Water (Reese)',
  'Cemented Soil', 'Weak Rock (Reese)', 'Liquefied Sand', 'Vuggy Limestone', 'Sand (Reese)', 'Mod Stiff Clay w/o free water',
]
const SOIL_COLS = [
  { k: 'soilType', l: 'Soil Type', w: 'min-w-[14rem]', opts: SOIL_TYPES },
  { k: 'top', l: 'Top (ft)', num: 1 }, { k: 'bottom', l: 'Bottom (ft)', num: 1 },
  { k: 'unitWeight', l: 'Unit Wt (lbs/ft3)', num: 1 }, { k: 'frictionAngle', l: 'Friction Angle (deg)', num: 1 },
  { k: 'cohesion', l: 'Cohesion (lbs/ft2)', num: 1 }, { k: 'kValue', l: 'k (lbs/in3)', num: 1 },
  { k: 'e50', l: 'Strain Factor E50', num: 1 }, { k: 'rqd', l: 'RQD (%)', num: 1 }, { k: 'pMultiplier', l: 'Pmultiplier', num: 1 },
]
const LOAD_TYPES = ['ULS', 'SLS']
const SINGLE_COLS = [
  { k: 'pierType', l: 'Pier Type' }, { k: 'lateral', l: 'Lateral (lbs)', num: 1 }, { k: 'moment', l: 'Moment (lbs-in)', num: 1 },
  { k: 'axial', l: 'Axial (lbs)', num: 1 }, { k: 'zOrDlz', l: 'Z or Dlz (lbs)', num: 1 }, { k: 'pierKind', l: 'Pier Type' },
  { k: 'frameFy', l: 'Frame Fy', num: 1 }, { k: 'pileFy', l: 'Pile Fy', num: 1 }, { k: 'pileAgsLength', l: 'Pile AGS Length (ft)', num: 1 },
  { k: 'deadLoad', l: 'DeadLoad', num: 1 }, { k: 'headFy', l: 'Head Fy', num: 1 }, { k: 'loadType', l: 'Load Type', opts: LOAD_TYPES },
]
const MULTI_COLS = [
  { k: 'load', l: 'Loads', num: 1 }, { k: 'lateral', l: 'Lateral (lbs)', num: 1 },
  { k: 'moment', l: 'Moment (lbs-in)', num: 1 }, { k: 'axial', l: 'Axial (lbs)', num: 1 },
]

// Section tables (from the Excel sheet): V1.0, V2.0 and Custom feed one result table.
const dt = (g) => [{ k: 'frameDia', l: `${g[0]} Dia (mm)`, num: 1 }, { k: 'frameThick', l: `${g[0]} Thick (mm)`, num: 1 }]
const TABLE_V1_COLS = [...dt(['Frame']), { k: 'pileDia', l: 'Pile Dia (mm)', num: 1 }, { k: 'pileThick', l: 'Pile Thick (mm)', num: 1 }]
const TABLE_V2_COLS = [...TABLE_V1_COLS, { k: 'headDia', l: 'Head Dia (mm)', num: 1 }, { k: 'headThick', l: 'Head Thick (mm)', num: 1 }]
const T_KEYS = ['frameDia', 'frameThick', 'pileDia', 'pileThick', 'headDia', 'headThick']

// Same rule as the sheet: IF(UseCustom="Yes", Custom, IF(Version="v2.0", V2.0, V1.0)); blank cells give 0.
function pickTable(d) {
  const st = d.sectionTable ?? {}
  const src = st.useCustom === 'Yes' ? 'custom' : st.version === 'v1.0' ? 'v1' : 'v2'
  const rows = (src === 'custom' ? d.tableCustom : src === 'v1' ? d.tableV1 : d.tableV2) ?? []
  const n = (v) => (v === '' || v == null ? 0 : Number(v))
  return { src, rows: rows.map((r) => Object.fromEntries(T_KEYS.map((k) => [k, n(r[k])]))) }
}
const SRC_LABEL = { v1: 'V1.0', v2: 'V2.0', custom: 'Custom' }

function ResultTable({ data }) {
  const { src, rows } = pickTable(data)
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">Result Table <span className="ml-1 text-xs font-normal text-slate-500">(do not edit — filled from the <b>{SRC_LABEL[src]}</b> table)</span></h2>
      <div className="mt-3 max-h-96 overflow-auto rounded-lg border border-slate-200">
        <table className="w-full text-right text-sm tabular-nums">
          <thead className="sticky top-0 bg-slate-100 text-xs text-slate-600">
            <tr><th colSpan={2} className="border-r border-slate-200 px-2 py-1 text-center">Frame</th><th colSpan={2} className="border-r border-slate-200 px-2 py-1 text-center">Pile</th><th colSpan={2} className="px-2 py-1 text-center">Head</th></tr>
            <tr>{['Dia (mm)', 'Thick (mm)', 'Dia (mm)', 'Thick (mm)', 'Dia (mm)', 'Thick (mm)'].map((h, i) => <th key={i} className="px-2 py-1 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => <tr key={i} className="odd:bg-white even:bg-slate-50">{T_KEYS.map((k) => <td key={k} className="px-2 py-1">{r[k]}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      {!rows.length && <p className="mt-2 text-sm text-slate-500">No rows.</p>}
    </section>
  )
}

const VSOIL_COLS = [
  { k: 'soilType', l: 'Soil Type', opts: ['Clay', 'Sand'] }, { k: 'layerDepth', l: 'Layer Depth', num: 1 }, { k: 'unitWeight', l: 'Unit Weight', num: 1 },
  { k: 'frictionCohesion', l: 'Friction Angle / Cohesion', num: 1 }, { k: 'skinDown', l: 'Skin friction Down', num: 1 },
  { k: 'skinUp', l: 'Skin friction Up', num: 1 }, { k: 'endBearing', l: 'End Bearing', num: 1 }, { k: 'spt', l: 'Equivalent SPT (N)', num: 1 },
]
const VSOIL_KEYS = VSOIL_COLS.map((c) => c.k)
const BLADE_COLS = [{ k: 'bladeSize', l: 'Blade Size', num: 1 }, { k: 'bladeHeight', l: 'Blade Height', num: 1 }]

const PMULTI_COLS = [{ k: 'bottom', l: 'Bottom Of Soil Layer (ft)', num: 1 }, { k: 'pMultiplier', l: 'Pmultiplier', num: 1 }]

// A Frame Nodes: node coordinates (meters), all entered by the user.
// Option 2 formulas (Excel A-Frame block): N3.x = N5.x/2, N4 = N3 + 0.2286 in Y; blanks count as 0.
function arrayOpt2Nodes(ns) {
  const n = (v) => (v === '' || v == null ? 0 : Number(v))
  const x5 = n(ns?.opt2X5), yb = n(ns?.opt2Yb), y3 = n(ns?.opt2Y3)
  return [[0, yb, 0], [x5 / 2, y3, 0], [x5 / 2, y3 + 0.2286, 0], [x5, yb, 0]]
}
// Motor frame formulas (Excel rows 73-84). X (N5 X) and N3 Y are shared with Option 2; the Y offset is added to every Y.
function motorNodes(ns) {
  const n = (v) => (v === '' || v == null ? 0 : Number(v))
  const x5 = n(ns?.opt2X5), y3 = n(ns?.opt2Y3), z = n(ns?.motorZ), yb = n(ns?.motorYb), off = n(ns?.dimOffset)
  const xm = x5 / 2, xa = (x5 - 0.201) * 0.5, zh = (z - 0.178) * 0.5
  return [
    [0, yb, z], [x5, yb, z], [x5, yb, 0], [0, yb, 0],
    [xa, y3 - 0.0805, zh + 0.178], [xm, y3, zh + 0.178], [xa + 0.201, y3 - 0.0805, zh + 0.178],
    [xa + 0.201, y3 - 0.0805, zh], [xm, y3, zh], [xa, y3 - 0.0805, zh],
    [xm, y3, z / 2], [xm, y3 + 0.2286, z / 2],
  ].map(([x, y, zz]) => [x, y + off, zz])
}
const ARRAY_NODE_NAMES = ['N2', 'N3', 'N4', 'N5', 'N6']
const ARRAY_OPT2_NAMES = ['N2', 'N3', 'N4', 'N5']
const MOTOR_NODE_NAMES = ['N2', 'N4', 'N6', 'N8', 'N9', 'N10', 'N11', 'N12', 'N13', 'N14', 'N15', 'N16']

function NodeTable({ title, note, names, rows: rowsIn, onChange, active }) {
  const rows = rowsIn ?? []
  const edit = !!onChange
  const set = (i, k, v) => onChange(names.map((_, j) => (j === i ? { ...(rows[j] ?? {}), [k]: v } : rows[j] ?? {})))
  const val = (r, i, k) => (edit ? r?.[k] ?? '' : Math.round(r[i] * 1e4) / 1e4)
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-slate-900">{title} <span className="ml-1 text-xs font-normal text-slate-500">(Meters)</span></h2>
        {!edit && <span className="text-xs text-slate-500">(do not edit - calculated from the base values above)</span>}
        {active != null && <span className={`rounded px-2 py-0.5 text-xs font-medium ${active ? 'bg-brand-500/10 text-brand-500' : 'bg-slate-100 text-slate-500'}`}>{active ? 'Used' : 'Not used'}</span>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full max-w-xl text-left text-sm">
          <thead><tr className="text-xs text-slate-500"><th className="px-1 pb-2 font-medium">Node</th>{['X', 'Y', 'Z'].map((h) => <th key={h} className="px-1 pb-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {names.map((n, i) => (
              <tr key={n}>
                <td className="p-0.5 pr-2 font-medium text-slate-700">{n}</td>
                {['x', 'y', 'z'].map((k, c) => (
                  <td key={k} className="p-0.5">
                    {edit
                      ? <input className={cell} type="number" step="any" inputMode="decimal" value={val(rows[i], c, k)} onChange={(e) => set(i, k, e.target.value)} aria-label={`${n} ${k.toUpperCase()}`} />
                      : <div className="rounded border border-slate-200 bg-slate-50 px-1.5 py-1.5 tabular-nums">{val(rows[i], c, k)}</div>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="mt-2 text-xs text-slate-500">{note}</p>}
    </section>
  )
}

const blank = (cols) => Object.fromEntries(cols.map((c) => [c.k, c.opts ? c.opts[0] : '']))

// Everything starts empty; dropdowns start on their first option.
const defaults = () => ({
  ...Object.fromEntries(SECTIONS.map((s) => [s.key, Object.fromEntries(s.fields.filter((f) => !f.heading).map((f) => [f.k, f.opts ? f.opts[0] : '']))])),
  soilLayers: [], singleLoads: [], multiLoads: [], verticalSoil: [], blades: [],
  tableV1: [], tableV2: [], tableCustom: [], pMultipliers: [],
  arrayNodes1: ARRAY_NODE_NAMES.map(() => ({ x: '', y: '', z: '' })),
})

// Merge saved data over defaults; arrays/sections missing or null in old saves fall back to defaults.
const merge = (saved) => {
  const d = defaults()
  for (const k of Object.keys(d)) {
    const v = saved?.[k]
    if (Array.isArray(d[k])) { if (Array.isArray(v) && v.length) d[k] = v } else if (v && typeof v === 'object') d[k] = { ...d[k], ...v }
  }
  return d
}

const cell = 'w-full min-w-[4.5rem] rounded border border-slate-300 bg-white px-1.5 py-1.5 text-sm tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30'

function FieldInput({ f, value, onChange }) {
  // Dropdowns marked `num` store a real number, not text.
  const common = { value: value ?? '', onChange: (e) => onChange(f.opts && f.num ? Number(e.target.value) : e.target.value) }
  return (
    <label className="block">
      <span className="label">{f.l}{f.u && <span className="ml-1 font-normal text-slate-400">({f.u})</span>}</span>
      {f.opts
        ? <select className="field" {...common}>{f.opts.map((o) => <option key={o}>{o}</option>)}</select>
        : <input className="field" type={f.num ? 'number' : 'text'} step="any" inputMode={f.num ? 'decimal' : undefined} {...common} />}
    </label>
  )
}

// Editable table on >= md; stacked cards with key/value rows on phones.
function Rows({ title, cols, rows, onChange }) {
  const set = (i, k, v) => onChange((rows ?? []).map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  const del = (i) => onChange((rows ?? []).filter((_, j) => j !== i))
  const add = () => onChange([...(rows ?? []), blank(cols)])
  const input = (c, r, i, cls = cell) => c.opts ? (
    <select className={cls} value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, e.target.value)} aria-label={c.l}>
      {!c.opts.includes(r[c.k]) && <option value={r[c.k] ?? ''}>{r[c.k] || 'Select…'}</option>}
      {c.opts.map((o) => <option key={o}>{o}</option>)}
    </select>
  ) : (
    <input className={cls} type={c.num ? 'number' : 'text'} step="any" inputMode={c.num ? 'decimal' : undefined} value={r[c.k] ?? ''} onChange={(e) => set(i, c.k, e.target.value)} aria-label={c.l} />
  )
  const wide = cols.length > 6 // many columns: table only on >=1280px, cards below
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <button type="button" className="btn-ghost !py-1.5" onClick={add}>+ Add row</button>
      </div>
      <div className={`hidden overflow-x-auto ${wide ? 'xl:block' : 'md:block'}`}>
        <table className={`w-full text-left text-xs `}>
          <thead><tr className="text-slate-500">{cols.map((c) => <th key={c.k} className="px-1 pb-2 align-bottom font-medium leading-tight">{c.l}</th>)}<th /></tr></thead>
          <tbody>
            {(rows ?? []).map((r, i) => (
              <tr key={i}>
                {cols.map((c) => <td key={c.k} className={`p-0.5 ${c.w ?? ''}`}>{input(c, r, i)}</td>)}
                <td className="w-8 p-0.5"><button type="button" onClick={() => del(i)} className="px-1 text-slate-400 hover:text-red-600" aria-label="Delete row">✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={`grid gap-3 sm:grid-cols-2 ${wide ? 'xl:hidden' : 'md:hidden'}`}>
        {(rows ?? []).map((r, i) => (
          <div key={i} className="rounded-lg border border-slate-200 p-3">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">Row {i + 1}
              <button type="button" onClick={() => del(i)} className="text-red-600">Remove</button>
            </div>
            <div className={`grid grid-cols-2 gap-2 ${wide ? 'sm:grid-cols-3' : ''}`}>
              {cols.map((c) => (
                <label key={c.k} className={c.k === 'soilType' ? 'col-span-2' : ''}>
                  <span className="text-xs text-slate-500">{c.l}</span>{input(c, r, i, 'field !py-2')}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!rows?.length && <p className="text-sm text-slate-500">No rows.</p>}
    </section>
  )
}

// Searchable project picker: type to filter, click a result to open it.
function ProjectPicker({ list, id, onPick }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const box = useRef(null)
  useEffect(() => {
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', away); document.addEventListener('touchstart', away)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away) }
  }, [])
  const current = list.find((p) => String(p.id) === String(id))
  const term = q.trim().toLowerCase()
  const shown = list.filter((p) => !term || (p.name || 'Untitled').toLowerCase().includes(term) || (p.mine === false && (p.owner || '').toLowerCase().includes(term)))
  const pick = (pid) => { onPick(pid); setOpen(false); setQ('') }
  return (
    <div ref={box} className="relative w-full sm:w-72">
      <input type="search" className="field" placeholder={current ? (current.name || 'Untitled') : 'Search projects…'} value={q}
        onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' && shown[0]) pick(shown[0].id) }}
        aria-label="Search projects" aria-expanded={open} role="combobox" />
      {open && (
        <ul className="absolute z-40 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg" role="listbox">
          <li><button type="button" className="w-full px-3 py-2 text-left font-medium text-brand-500 hover:bg-slate-50" onClick={() => pick('')}>+ New project</button></li>
          {shown.map((p) => (
            <li key={p.id}><button type="button" role="option" aria-selected={String(p.id) === String(id)}
              className={`w-full px-3 py-2 text-left hover:bg-slate-50 ${String(p.id) === String(id) ? 'bg-slate-100 font-semibold' : ''}`} onClick={() => pick(p.id)}>{p.name || 'Untitled'}{p.mine === false && <span className="block text-xs font-normal text-slate-500">{p.owner}</span>}</button></li>
          ))}
          {!shown.length && <li className="px-3 py-2 text-slate-500">No matches</li>}
        </ul>
      )}
    </div>
  )
}

export default function Project() {
  const [data, setData] = useState(defaults)
  const [id, setId] = useState(null)
  const [list, setList] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [page, setPage] = useState(PAGES[0].key)
  // Only one Save/Update button shows at a time: the top one while it is on screen, otherwise a floating one.
  const topBtn = useRef(null)
  const [topVisible, setTopVisible] = useState(true)
  useEffect(() => {
    const el = topBtn.current
    if (!el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([e]) => setTopVisible(e.isIntersecting), { rootMargin: '-56px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const pageIdx = PAGES.findIndex((p) => p.key === page)
  const goTo = (k) => { setPage(k); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  const refresh = () => api.projects().then((r) => setList(Array.isArray(r) ? r : r?.projects ?? r?.items ?? [])).catch((e) => setMsg({ kind: 'error', text: e.message }))
  useEffect(() => { refresh() }, [])

  const setField = (sec, k, v) => setData((d) => ({ ...d, [sec]: { ...d[sec], [k]: v } }))

  const save = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await api.saveProject(id, { name: data.report.projectName, data })
      setId(r.id); setMsg({ kind: 'ok', text: 'Saved to database.' }); refresh()
    } catch (e) { setMsg({ kind: 'error', text: e.message }) } finally { setBusy(false) }
  }
  const load = async (pid) => {
    if (!pid) { setId(null); setData(defaults()); return }
    try { const r = await api.project(pid); setId(r.id); setData(merge(r.data)); setMsg(null) } catch (e) { setMsg({ kind: 'error', text: e.message }) }
  }
  // Download everything currently on screen (saved or not) as a .json file.
  const downloadJson = () => {
    const name = (data.report?.projectName || 'project').trim()
    const blob = new Blob([JSON.stringify({ name, data }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[^\w.-]+/g, '_') || 'project'}.json` })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const remove = async () => {
    if (!id || !confirm('Delete this saved project?')) return
    try { await api.deleteProject(id); setId(null); setData(defaults()); refresh(); setMsg({ kind: 'ok', text: 'Deleted.' }) } catch (e) { setMsg({ kind: 'error', text: e.message }) }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Project Inputs" subtitle="Key / value inputs from the input sheet. Save them to the database.">
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <ProjectPicker list={list} id={id} onPick={load} />
          {id && <button type="button" className="btn-ghost" onClick={downloadJson}>Download JSON</button>}
          {id && <button type="button" className="btn-ghost" onClick={remove}>Delete</button>}
          <button ref={topBtn} type="button" className="btn flex-1 sm:flex-none" disabled={busy} onClick={save}>{busy ? 'Saving…' : id ? 'Update' : 'Save'}</button>
        </div>
      </PageHeader>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist">
        {PAGES.map((p) => (
          <button key={p.key} type="button" role="tab" aria-selected={p.key === page} onClick={() => goTo(p.key)}
            className={`${p.key === page ? 'btn' : 'btn-ghost'} shrink-0 grow whitespace-nowrap sm:grow-0`}>{p.title}</button>
        ))}
      </div>

      {SECTIONS.filter((s) => (s.page ?? 'geotechnical') === page).map((s) => (
        <Fragment key={s.key}>
        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 text-base font-semibold text-slate-900">{s.title}</h2>
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {s.fields.filter((f) => !f.under).map((f) => {
              const kids = s.fields.filter((c) => c.under === f.k)
              const input = (x) => <FieldInput key={x.k} f={x} value={data[s.key]?.[x.k]} onChange={(v) => setField(s.key, x.k, v)} />
              if (!kids.length) return input(f)
              return (
                <div key={f.k} className="space-y-3 sm:col-span-2">
                  <h3 className="text-sm font-semibold text-slate-900">{f.l}</h3>
                  <div className="grid grid-cols-1 gap-3 border-l-2 border-brand-500/40 pl-3 sm:grid-cols-2">{kids.map(input)}</div>
                </div>
              )
            })}
          </div>
        </section>
        {page === 'geotechnical' && s.key === 'settings' && <>
          <Rows title="Soil Profile" cols={SOIL_COLS} rows={data.soilLayers} onChange={(r) => setData((d) => ({ ...d, soilLayers: r }))} />
          <Rows title="Layer Variable P Multiplier" cols={PMULTI_COLS} rows={data.pMultipliers} onChange={(r) => setData((d) => ({ ...d, pMultipliers: r }))} />
        </>}
        {s.key === 'nodeSettings' && <>
          <NodeTable title="Array Frame - Option 1" names={ARRAY_NODE_NAMES} rows={data.arrayNodes1} active={Number(data.nodeSettings?.option) === 1}
            note="N1 & N7 decided by system" onChange={(r) => setData((d) => ({ ...d, arrayNodes1: r }))} />
          <NodeTable title="Array Frame - Option 2" names={ARRAY_OPT2_NAMES} rows={arrayOpt2Nodes(data.nodeSettings)} active={Number(data.nodeSettings?.option) === 2}
            note="N1 & N6 decided by system" />
          <NodeTable title="Motor Frame" names={MOTOR_NODE_NAMES} rows={motorNodes(data.nodeSettings)} note="Uses N5 X and N3 Y from the Option 2 inputs" />
        </>}
        </Fragment>
      ))}

      {page === 'loads' && <>
        <Rows title="Single / Auto - Enter TOPL loads" cols={SINGLE_COLS} rows={data.singleLoads} onChange={(r) => setData((d) => ({ ...d, singleLoads: r }))} />
        <Rows title="MultiLoad case" cols={MULTI_COLS} rows={data.multiLoads} onChange={(r) => setData((d) => ({ ...d, multiLoads: r }))} />
      </>}

      {page === 'tables' && <>
        <Rows title="V1.0 Table" cols={TABLE_V1_COLS} rows={data.tableV1} onChange={(r) => setData((d) => ({ ...d, tableV1: r }))} />
        <Rows title="V2.0 Table" cols={TABLE_V2_COLS} rows={data.tableV2} onChange={(r) => setData((d) => ({ ...d, tableV2: r }))} />
        <Rows title="Custom Table" cols={TABLE_V2_COLS} rows={data.tableCustom} onChange={(r) => setData((d) => ({ ...d, tableCustom: r }))} />
        <ResultTable data={data} />
      </>}

      {page === 'vertical' && <>
        <Rows title="Vertical Soil Profile" cols={VSOIL_COLS} rows={data.verticalSoil} onChange={(r) => setData((d) => ({ ...d, verticalSoil: r }))} />
        <Rows title="Blade Sizes" cols={BLADE_COLS} rows={data.blades} onChange={(r) => setData((d) => ({ ...d, blades: r }))} />
      </>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <button type="button" className="btn-ghost" disabled={pageIdx <= 0} onClick={() => goTo(PAGES[pageIdx - 1].key)}>← Back</button>
        <button type="button" className="btn" disabled={pageIdx >= PAGES.length - 1} onClick={() => goTo(PAGES[pageIdx + 1].key)}>Next: {PAGES[pageIdx + 1]?.title ?? ''} →</button>
      </div>

      {!topVisible && (
        <div className="sticky bottom-20 flex justify-end lg:bottom-4">
          <button type="button" className="btn shadow-lg" disabled={busy} onClick={save}>{busy ? 'Saving…' : id ? 'Update' : 'Save'}</button>
        </div>
      )}
    </div>
  )
}
