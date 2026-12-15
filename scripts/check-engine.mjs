// node scripts/check-engine.mjs  - checks the mapper/derivations/validation against the spec's reference project.
import assert from 'node:assert/strict'
import { buildSfatInput, expandPiers } from '../src/engine/buildSfatInput.js'
import { defaultState, migrate } from '../src/engine/defaults.js'
import { arrayOpt2Nodes, layerBounds, motorNodes } from '../src/engine/derive.js'
import { sampleState } from '../src/engine/sample.js'
import { validate } from '../src/engine/validate.js'

let pass = 0
const t = (name, fn) => { try { fn(); pass++; console.log('  ok  ', name) } catch (e) { console.error('  FAIL', name, '\n       ', e.message.split('\n').slice(0, 6).join('\n        ')); process.exitCode = 1 } }
const r4 = (a) => a.map((x) => (Array.isArray(x) ? r4(x) : Math.round(x * 1e4) / 1e4))
const S = sampleState()
const J = buildSfatInput(S)

t('15 top-level keys in order', () => assert.deepEqual(Object.keys(J), ['General Settings', 'Load Application', 'Soil Parameters', 'Pier Head Loads', 'P Multiplier', 'Nodes', 'Concrete Props', 'Load Options', 'Multiple Loads', 'Single Load', 'Node Auto', 'Verical Site Data', 'Corrosion Details', 'calibration_coeff', 'Site Information']))
t('General Settings has 55 keys', () => assert.equal(Object.keys(J['General Settings']).length, 55))
t('Soil Parameters has 19 keys, no Lateral Neglect when 0', () => assert.equal(Object.keys(J['Soil Parameters']).length, 19))
t('Lateral Neglect is first key only when > 0', () => { const s = sampleState(); s.gs['Lateral Neglect'] = 2; assert.equal(Object.keys(buildSfatInput(s)['Soil Parameters'])[0], 'Lateral Neglect') })
t('Pier Head Loads 12 keys, Load Options 11, Corrosion 8, Concrete 10, Vertical 10', () => {
  assert.equal(Object.keys(J['Pier Head Loads']).length, 12); assert.equal(Object.keys(J['Load Options']).length, 11)
  assert.equal(Object.keys(J['Corrosion Details']).length, 8); assert.equal(Object.keys(J['Concrete Props']).length, 10); assert.equal(Object.keys(J['Verical Site Data']).length, 10)
})
t('soil thickness [1,4,5] -> start [0,1,5], end [1,5,10]', () => { const b = layerBounds(S.soil); assert.deepEqual(b.map((x) => x.start), [0, 1, 5]); assert.deepEqual(b.map((x) => x.end), [1, 5, 10]) })
t('soil code + name agree', () => { assert.deepEqual(J['Soil Parameters']['Soil Layer'], [4, 4, 4]); assert.equal(J['Soil Parameters']['Soil Name'][0], 'Stiff Clay w/o Free Water (Reese)') })
t('2 piers x ULS/SLS -> 4 rows, ULS first, SLS = x0.6', () => {
  const p = J['Pier Head Loads']
  assert.deepEqual(p['Pier Name'], ['HAP_FW', 'HAP_BW', 'HAP_FW', 'HAP_BW']); assert.deepEqual(p['Load Type'], ['ULS', 'ULS', 'SLS', 'SLS'])
  assert.deepEqual(p.Lateral, [2959, -1923, 1775.4, -1153.8]); assert.deepEqual(p.Moment, [-16277, 14289, -9766.2, 8573.4])
  assert.deepEqual(p.Axial, [-2398, -718, -1438.8, -430.8]); assert.deepEqual(p['Z Load'], [50.15, 50.15, 30.09, 30.09])
  for (const k of Object.keys(p)) assert.equal(p[k].length, 4, k)
  assert.deepEqual(J['General Settings']['Pier Name'], p['Pier Name'])
})
t('SLS override beats the factor', () => { const s = sampleState(); s.piers[0].slsLateral = 111; assert.equal(expandPiers(s)[2].lateral, 111) })
t('all 12 Motor nodes match the workbook (4 dp)', () => {
  const want = [[0, 1.334, 0.001], [1.3253, 1.334, 0.001], [1.3253, 0, 0.001], [0, 0, 0.001], [0.5622, 0.756, 1.7665], [0.6627, 0.756, 1.847], [0.7632, 0.756, 1.7665], [0.7632, 0.578, 1.7665], [0.6627, 0.578, 1.847], [0.5622, 0.578, 1.7665], [0.6627, 0.667, 1.847], [0.6627, 0.667, 2.0756]]
  assert.deepEqual(J.Nodes.slice(0, 12), want); assert.equal(motorNodes(S.nodes).length, 12)
})
t('all 5 Array nodes match the workbook (4 dp)', () => assert.deepEqual(J["Node Auto"]["Array Frame"], [[0, 0, 0.001], [0.6627, 0, 1.847], [0.6627, 0, 2.0756], [1.3253, 0, 0.001], [0, 0, 0]]))
t('Motor Nodes = 12 triples + [ht_inc, load_ht_inc, 10016]; Node Auto carries both', () => {
  assert.equal(J.Nodes.length, 15); assert.deepEqual(J.Nodes.slice(12), [0, 0, 10016]); assert.equal(J['Node Auto']['Array Frame'].length, 5); assert.equal(J['Node Auto']['Motor Frame'].length, 15)
  const a = sampleState(); a.gs['Leg Count'] = 'Array'; assert.equal(buildSfatInput(a).Nodes.length, 5)
})
t('Yes/No representation: hz_cross_bar numeric 1, PDelta string "Yes"', () => { assert.strictEqual(J['General Settings'].hz_cross_bar, 1); assert.strictEqual(J['Load Options'].PDelta, 'Yes'); assert.strictEqual(J['Concrete Props'].Consider, 'No'); assert.strictEqual(J['Corrosion Details']['Consider Corrosion'], 1) })
t('new-job code-check switches', () => { const g = buildSfatInput({ ...sampleState() })['General Settings']; assert.equal(g['H1 Biaxial'], 'Sum'); assert.equal(g['Channel Engine'], 'Live'); assert.equal(g['Pipe D/t Limit Check'], 'Yes') })
t('Report Data = 7 items, 3..6 mirror Corrosion Details', () => {
  const rd = J['General Settings']['Report Data']; assert.equal(rd.length, 7); const c = J['Corrosion Details']
  assert.deepEqual(rd.slice(3), [c['Corrosion Method'], c.Resistivity, c['Design Life'], c['Zinc Coating']]); assert.equal(rd[1], '25015.653')
})
t('Auto Dimentions 6/3/3', () => { const a = J['General Settings']['Auto Dimentions']; assert.deepEqual([a['Aframe Dia'].length, a['Pile Dia'].length, a['Head Dia'].length], [6, 3, 3]); assert.deepEqual(a['Aframe Thick'], [1.5, 2, 2.5, 3, 4, 5]) })
t('empty Multiple Loads emitted as []', () => assert.deepEqual(J['Multiple Loads'], { 'Pier Name': [], Lateral: [], Moment: [], Axial: [] }))
t('floats rounded to 4 dp', () => { const s = sampleState(); s.gs['Pile Length'] = 1.5680000000000002; assert.equal(buildSfatInput(s)['General Settings']['Pile Length'], 1.568) })
t('Pier Name list shared, frozen typos present', () => { assert.ok('Grade Defelction' in J['General Settings']); assert.ok('Soil Prameter' in J['Verical Site Data']); assert.ok('Blade Dimentions' in J['Verical Site Data']) })
t('JSON is serialisable and deterministic', () => assert.equal(JSON.stringify(buildSfatInput(sampleState())), JSON.stringify(J)))

// ---- validation
const v = (mut) => { const s = sampleState(); mut(s); return validate(s) }
const ids = (r) => [...r.errors, ...r.warnings].map((x) => x.id)
t('sample project is valid (0 errors)', () => assert.deepEqual(validate(S).errors, []))
t('new default state: errors, no crash', () => { const r = validate(defaultState()); assert.ok(r.errors.length > 0) })
const cases = {
  E1: (s) => { s.gs['Leg Count'] = 'Bogus' }, E2: (s) => { s.gs.array_cross_tube = 'x' }, E3: (s) => { s.gs.frame_version = 'HP7' },
  E4: (s) => { s.gs.frame_version = 'HP75_NEW'; s.gs.frame_height = 5.2 }, E5: (s) => { s.soil[0].thick = 0 }, E6: (s) => { s.piers[0].name = '' },
  E7: (s) => { s.soil[0].code = 12 }, E8: (s) => { s.gs['Load Application'] = 10 }, E9: (s) => { s.gs['Embed Increment'] = 0 },
  E10: (s) => { s.site.projectName = 'a/b' }, E11: (s) => { s.autoPile[0].thick = '' }, E12: (s) => { s.pmult.rows[0].factor = '' }, E13: (s) => { s.gs['Above Grade Corrosion'] = '' },
  W1: (s) => { s.piers[0].name = 'HAP-FW' }, W3: (s) => { s.soil[0].gammaS = 10 }, W4: (s) => { s.corr['Custom Loss'] = 0 },
  W5: (s) => { s.gs.design_code = 'Canada' }, W6: (s) => { s.gs['Canada Check Mode'] = 'ULS+SLS' }, W7: (s) => { s.soil.pop() },
  W8: (s) => { s.gs['Shim Offset (mm)'] = 100 }, W9: (s) => { s.piers.forEach((p) => { p.uls = false }) }, W10: (s) => { s.soil[0].cuS = 0 },
}
for (const [id, mut] of Object.entries(cases)) t(`rule ${id} fires`, () => assert.ok(ids(v(mut)).includes(id), `got ${ids(v(mut))}`))
t('D1 note for e50 = 0 and does not warn', () => { const r = validate(S); assert.ok(r.notes.some((n) => n.id === 'D1')); assert.ok(!ids(r).includes('D1')) })
t('migrate(v1 doc) works and tags version', () => { const m = migrate({ report: { projectName: 'Old' }, pile: { fullLength: 9, agsLength: 1.5 }, soilLayers: [{ top: 0, bottom: 3, unitWeight: 100 }] }); assert.equal(m.schemaVersion, 2); assert.equal(m.site.projectName, 'Old'); assert.equal(m.soil[0].thick, 3); assert.equal(m.gs['H1 Biaxial'], 'Sum') })
t('migrate(null) gives defaults', () => assert.equal(migrate(null).schemaVersion, 2))
console.log(`\n${pass} passed${process.exitCode ? ', with failures' : ''}`)

// ---- oracle: the real generateJSON() output for the reference workbook (HAP-Clenera)
import { readFileSync } from 'node:fs'
const ref = JSON.parse(readFileSync(new URL('../src/engine/__fixtures__/reference.sfatInput.json', import.meta.url), 'utf8'))
t('buildSfatInput(sample) deep-equals the real generateJSON output (3 intended differences)', () => {
  const j = JSON.parse(JSON.stringify(buildSfatInput(sampleState())))
  j['Site Information'].Email = ref['Site Information'].Email // sample uses a placeholder address
  const trim = (o) => { o['General Settings']['Report Data'][1] = o['General Settings']['Report Data'][1].trim(); o['Site Information']['Project Number'] = o['Site Information']['Project Number'].trim(); return o }
  assert.deepEqual(j, trim(structuredClone(ref))) // UI trims the trailing space on the project number
  assert.deepEqual(Object.keys(j), Object.keys(ref))
  assert.deepEqual(Object.keys(j['General Settings']), Object.keys(ref['General Settings']))
})
