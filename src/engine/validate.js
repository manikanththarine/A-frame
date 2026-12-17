// validate(state) -> { errors[], warnings[], notes[] }. Errors block Run; warnings and notes do not.
// Rule ids match the spec (section 5). `path` is where the UI should jump to (tab + section id).
import {
  BAD_FILENAME, CROSS_TUBES, CU_LIMIT_HIGH, CU_LIMIT_LOW, CU_LOW_CODES, E50_DEFAULT_CODES, FRAME_VERSIONS, GAMMA_RANGE, HP75_NEW_HEIGHTS,
  KPY_DEFAULT_CODES, LEG_COUNTS, PHI_CODES, PHI_RANGE, SOIL_MODELS, TABULATED_DESIGN_LIVES, soilUses,
} from './constants.js'
import { AFRAME_NODES, aframeKey, embedment, layerBounds, num, pierPrefix } from './derive.js'
import { buildSfatInput, expandPiers } from './buildSfatInput.js'

const blank = (v) => v === '' || v == null
const on = (v) => v === 'Yes' || v === 1

export function validate(s) {
  const errors = [], warnings = [], notes = []
  const E = (id, msg, to, fields) => errors.push({ id, msg, to, fields })
  const W = (id, msg, to, fields) => warnings.push({ id, msg, to, fields })
  const gs = s.gs, loadsRows = expandPiers(s)
  const where = (tab, sec) => ({ tab, sec })

  // E1-E4 frame
  if (!LEG_COUNTS.includes(gs['Leg Count'])) E('E1', 'Leg Count must be Array or Motor.', where('frame', 'frame'), ['gs.Leg Count'])
  if (!CROSS_TUBES.includes(gs.array_cross_tube)) E('E2', 'Array cross tube must be one of the 4 known sections.', where('frame', 'frame'), ['gs.array_cross_tube'])
  if (!FRAME_VERSIONS.includes(gs.frame_version)) E('E3', `Frame version "${gs.frame_version}" is not one of the accepted spellings.`, where('frame', 'frame'), ['gs.frame_version'])
  if (gs.frame_version === 'HP75_NEW' && !HP75_NEW_HEIGHTS.includes(num(gs.frame_height))) E('E4', 'HP75_NEW needs a frame height of exactly 4.5, 5.0, 5.5 or 6.0 ft.', where('frame', 'frame'), ['gs.frame_height'])

  // E5 / E7 soil
  const soil = s.soil ?? []
  if (!soil.length) E('E5', 'Soil profile has no layers.', where('geo', 'soilstrip'))
  soil.forEach((r, i) => {
    const n = i + 1
    if (!SOIL_MODELS.some((m) => m.code === Number(r.code))) E('E7', `Soil layer ${n}: soil model code must be 1–11.`, where('geo', 'soilstrip'))
    if (!(num(r.thick) > 0)) E('E5', `Soil layer ${n}: thickness must be > 0.`, where('geo', 'soilstrip'))
  })
  // E6 loads
  if (!(s.piers ?? []).length) E('E6', 'Add at least one pier load row.', where('loads', 'piers'))
  ;(s.piers ?? []).forEach((p, i) => {
    if (blank(String(p.name ?? '').trim())) E('E6', `Pier row ${i + 1} has no name.`, where('loads', 'piers'))
    if (!p.uls && !p.sls) E('E6', `Pier row ${i + 1}: choose a Load Type.`, where('loads', 'piers'))
  })
  // E8 / E9
  if (!(embedment(gs, gs['Load Application']) > 0)) E('E8', 'Pile Length − Load Application must be positive.', where('geo', 'pile'), ['gs.Pile Length', 'gs.Load Application'])
  if (num(gs['Min Embed']) > num(gs['Max Embed'])) E('E9', 'Min Embed must be ≤ Max Embed.', where('geo', 'sweep'), ['gs.Min Embed', 'gs.Max Embed'])
  if (!(num(gs['Embed Increment']) > 0)) E('E9', 'Embed Increment must be > 0.', where('geo', 'sweep'), ['gs.Embed Increment'])
  // E10
  const pn = String(s.site.projectName ?? '').trim()
  if (!pn) E('E10', 'Project Name is required (it is also the output file name).', where('geo', 'site'), ['site.projectName'])
  else if (BAD_FILENAME.test(pn)) E('E10', 'Project Name must not contain / \\ : * ? " < > |', where('geo', 'site'), ['site.projectName'])
  // E11
  for (const [label, key] of [['Frame', 'autoFrame'], ['Pile', 'autoPile'], ['Head', 'autoHead']]) {
    ;(s[key] ?? []).forEach((r, i) => { if (blank(r.dia) !== blank(r.thick)) E('E11', `Auto dimensions · ${label} row ${i + 1}: Dia and Thick must both be filled.`, where('sections', 'auto')) })
    if (!(s[key] ?? []).length) E('E11', `Auto dimensions · ${label}: add at least one candidate.`, where('sections', 'auto'))
  }
  // E12 (lists are built from paired rows, so only blanks can break the pairing)
  ;(s.pmult?.rows ?? []).forEach((r, i) => { if (blank(r.bottom) !== blank(r.factor)) E('E12', `P Multiplier row ${i + 1}: depth and factor must both be filled.`, where('geo', 'pmult')) })
  if (s.pmult?.consider === 'Yes') (s.pmult.rows ?? []).forEach((r, i) => { if (!blank(r.bottom) && num(r.bottom) < 0.01) E('E12', `P Multiplier row ${i + 1}: Bottom of band must be at least 0.01 ft.`, where('geo', 'pmult')) })
  // E13 (project decision that must not default silently)
  if (s.aframe?.use === 'Yes') {
    const frame = s.aframe[aframeKey(gs.frame_height)]
    for (const [part, label] of [['array', 'Array'], ['motor', 'Motor']]) {
      const bad = AFRAME_NODES[part].filter((name) => {
        const r = (frame[part] ?? []).find((x) => x.node === name)
        return !r || [r.x, r.y, r.z].some((v) => String(v ?? '').trim() === '' || !Number.isFinite(Number(v)))
      })
      if (bad.length) E('E14', `A-Frame · ${label} nodes ${bad.join(', ')} are deleted or incomplete in the frame in use.`, where('aframe', 'aframe'))
      const twice = AFRAME_NODES[part].filter((name) => (frame[part] ?? []).filter((x) => x.node === name).length > 1)
      if (twice.length) E('E14', `A-Frame · ${label} nodes ${twice.join(', ')} appear more than once in the frame in use.`, where('aframe', 'aframe'))
    }
  }
  if (!gs['Above Grade Corrosion']) E('E13', 'Choose Above Grade Corrosion (Corroded / Uncorroded).', where('corr', 'corr'), ['gs.Above Grade Corrosion'])

  // ---- warnings
  const names = (s.piers ?? []).map((p) => String(p.name ?? '').trim()).filter(Boolean)
  const counts = {}
  names.forEach((n) => { const p = pierPrefix(n); counts[p] = (counts[p] ?? 0) + 1 })
  names.forEach((n) => {
    if (!n.includes('_')) W('W1', `Pier "${n}" has no "_": it will be a standalone single-leg pier (use <Group>_<Leg>).`, where('loads', 'piers'))
    else if (counts[pierPrefix(n)] < 2) W('W1', `Pier group "${pierPrefix(n)}" appears only once: it will be a single-leg pier.`, where('loads', 'piers'))
  })
  const life = num(s.calib.design_life_coeff)
  if (on(s.calib.consider_coeff) && Array.isArray(TABULATED_DESIGN_LIVES) && !TABULATED_DESIGN_LIVES.includes(life)) W('W2', `Design life ${life} is not a tabulated value: Cφ falls back to 1.0.`, where('corr', 'calib'), ['calib.design_life_coeff'])
  soil.forEach((r, i) => {
    const n = i + 1, code = Number(r.code), uses = soilUses(code)
    for (const sfx of ['S', 'E']) {
      const g = num(r['gamma' + sfx]), ph = num(r['phi' + sfx]), cu = num(r['cu' + sfx])
      if (g < GAMMA_RANGE[0] || g > GAMMA_RANGE[1]) { W('W3', `Layer ${n}: unit weight ${g} is outside ${GAMMA_RANGE[0]}–${GAMMA_RANGE[1]} lb/ft³.`, where('geo', 'soilstrip')); break }
      if (PHI_CODES.includes(code) && (ph < PHI_RANGE[0] || ph > PHI_RANGE[1])) { W('W3', `Layer ${n}: friction angle ${ph}° is outside ${PHI_RANGE[0]}–${PHI_RANGE[1]}°.`, where('geo', 'soilstrip')); break }
      if (uses.includes('c') && cu > (CU_LOW_CODES.includes(code) ? CU_LIMIT_LOW : CU_LIMIT_HIGH)) { W('W3', `Layer ${n}: Cu ${cu} is above the solver's alert limit.`, where('geo', 'soilstrip')); break }
    }
    if (uses.includes('p') && num(r.phiS) === 0) W('W10', `Layer ${n}: model ${code} needs φ but it is 0.`, where('geo', 'soilstrip'))
    if (uses.includes('c') && num(r.cuS) === 0) W('W10', `Layer ${n}: model ${code} needs Cu but it is 0.`, where('geo', 'soilstrip'))
    if (uses.includes('r') && num(r.rqdS) === 0) W('W10', `Layer ${n}: model ${code} needs RQD but it is 0.`, where('geo', 'soilstrip'))
    const dflt = []
    if (uses.includes('k') && KPY_DEFAULT_CODES.includes(code) && num(r.kpyS) === 0) dflt.push('Kpy')
    if (uses.includes('e') && E50_DEFAULT_CODES.includes(code) && num(r.e50S) === 0) dflt.push('e50')
    if (dflt.length) notes.push({ id: 'D1', msg: `Layer ${n}: ${dflt.join(' & ')} = 0, so the solver substitutes its default and says so in the design notes.`, to: where('geo', 'soilstrip') })
    if (code === 6 && num(r.kpyS) === 0) W('W10', `Layer ${n}: Weak Rock needs Kpy (kN/m³) and Erm in the e50 column.`, where('geo', 'soilstrip'))
  })
  if (on(s.corr['Consider Corrosion']) && Number(s.corr['Corrosion Method']) === 3 && num(s.corr['Custom Loss']) === 0) W('W4', 'Corrosion is on but the custom loss is 0.', where('corr', 'corr'), ['corr.Custom Loss'])
  if (on(s.corr['Consider Corrosion']) && Number(s.corr['Corrosion Method']) !== 3 && num(s.corr['Design Life']) <= 0) W('W4', 'Corrosion is on but the design life is 0.', where('corr', 'corr'), ['corr.Design Life'])
  if (gs.design_code === 'Canada' && on(s.calib.consider_coeff)) W('W5', 'Canada pins the calibration coefficient to 1.0; the setting is ignored.', where('corr', 'calib'), ['calib.consider_coeff'])
  if (gs.design_code !== 'Canada' && gs['Canada Check Mode'] === 'ULS+SLS') W('W6', 'Canada Check Mode ULS+SLS has no effect on the US path.', where('corr', 'checks'), ['gs.Canada Check Mode'])
  const tail = soil.length ? layerBounds(soil).at(-1).end : 0
  if (soil.length && tail < num(gs['Max Embed']) + num(gs['Load Application'])) W('W7', `Soil profile (${tail} ft) is shallower than Max Embed + reveal (${num(gs['Max Embed']) + num(gs['Load Application'])} ft).`, where('geo', 'soilstrip'), ['gs.Max Embed'])
  if (on(gs.shim_status) && num(gs['Shim Offset (mm)']) !== 128.778) W('W8', 'Shim offset is only read when the frame is not shimmed.', where('frame', 'frame'), ['gs.Shim Offset (mm)'])
  if (loadsRows.length && !loadsRows.some((l) => l.loadType === 'ULS')) W('W9', 'No ULS load row: almost certainly a mistake.', where('loads', 'piers'))

  // E-structure: every built list length agrees (guards the mapper itself)
  try {
    const j = buildSfatInput(s)
    for (const blk of ['Soil Parameters', 'Pier Head Loads']) {
      const lens = new Set(Object.entries(j[blk]).filter(([k]) => k !== 'Lateral Neglect').map(([, v]) => v.length))
      if (lens.size > 1) E(blk === 'Soil Parameters' ? 'E5' : 'E6', `${blk}: lists have different lengths.`, where('geo', 'soilstrip'))
    }
  } catch (e) { E('E0', `Could not build the JSON: ${e.message}`, where('geo', 'site')) }

  return { errors, warnings, notes }
}
