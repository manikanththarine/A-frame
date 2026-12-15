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

/** Group name rule used by the solver (group_by_prefixes2). */
export const pierPrefix = (name) => (String(name).includes('_') ? String(name).split('_')[0] : String(name))

/** 3.4 Corrosion loss that is knowable client-side: only method 3 is a straight custom loss. */
export const customLossMm = (c) => (num(c?.['Corrosion Method']) === 3 ? num(c?.['Custom Loss']) : null)
