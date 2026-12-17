// Pure derivations that were Excel formulas. Unit-tested in scripts/check-engine.mjs.
export const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? 0 : Number(v))

/** 4.1  thickness -> cumulative start/end (ft). */
export function layerBounds(rows) {
  let at = 0
  return (rows ?? []).map((r) => { const start = at; at = start + num(r.thick); return { start, end: at } })
}

/** 4.5  embedment = pile length - reveal (ft). */
export const embedment = (gs, loadApplication) => num(gs?.['Pile Length']) - num(loadApplication)

/** Array frame, option 2: [x, transverse, height] (m). N1 / N7 are decided by the system. */
export function arrayOpt2Nodes(ns) {
  const x5 = num(ns?.opt2X5), base = num(ns?.opt2Yb), apex = num(ns?.opt2Y3)
  return [[0, 0, base], [x5 / 2, 0, apex], [x5 / 2, 0, apex + 0.2286], [x5, 0, base], [0, 0, 0]]
}

/** Motor frame (m): [x, transverse, height]; offset is added to every height. */
export function motorNodes(ns) {
  const x5 = num(ns?.opt2X5), apex = num(ns?.opt2Y3), base = num(ns?.opt2Yb)
  const span = num(ns?.motorZ), off = num(ns?.dimOffset)
  const xm = x5 / 2, xa = (x5 - 0.201) / 2, th = (span - 0.178) / 2
  return [
    [0, span, base], [x5, span, base], [x5, 0, base], [0, 0, base],
    [xa, th + 0.178, apex - 0.0805], [xm, th + 0.178, apex], [xa + 0.201, th + 0.178, apex - 0.0805],
    [xa + 0.201, th, apex - 0.0805], [xm, th, apex], [xa, th, apex - 0.0805],
    [xm, span / 2, apex], [xm, span / 2, apex + 0.2286],
  ].map(([x, y, z]) => [x, y, z + off])
}

// ---- A-Frame dimensions per frame height (workbook "A-Frame Dimension" block) ------------------
export const AFRAMES = [{ key: 'f45', title: '4.5 FT FRAME' }, { key: 'f55', title: '5.5 FT FRAME' }, { key: 'f65', title: '6.5 FT FRAME' }]
/** Same rule as the workbook: 4.5 and 5.5 have their own block, every other height (incl. 6) uses 6.5. */
export const aframeKey = (height) => (num(height) === 4.5 ? 'f45' : num(height) === 5.5 ? 'f55' : 'f65')

export const AFRAME_NODES = {
  array: ['N2', 'N3', 'N4', 'N5'],
  motor: ['N2', 'N4', 'N6', 'N8', 'N9', 'N10', 'N11', 'N12', 'N13', 'N14', 'N15', 'N16'],
}

/**
 * Final A-Frame dimension: the frame-height block, copied cell by cell. Table rows are {node, x, y, z} with y = height and
 * z = transverse; the engine wants [x, transverse, height]. The height offset is added to the motor heights only.
 */
export function aframeNodes(state) {
  const frame = state.aframe[aframeKey(state.gs.frame_height)]
  const pick = (part, off) => AFRAME_NODES[part].map((name) => {
    const r = (frame[part] ?? []).find((x) => x.node === name)
    return [num(r?.x), num(r?.z), num(r?.y) + off]
  })
  return { array: [...pick('array', 0), [0, 0, 0]], motor: pick('motor', num(state.nodes.dimOffset)) } // N6 = origin
}

/** Group name rule used by the solver (group_by_prefixes2). */
export const pierPrefix = (name) => (String(name).includes('_') ? String(name).split('_')[0] : String(name))

/** 3.4 Corrosion loss that is knowable client-side: only method 3 is a straight custom loss. */
export const customLossMm = (c) => (num(c?.['Corrosion Method']) === 3 ? num(c?.['Custom Loss']) : null)
