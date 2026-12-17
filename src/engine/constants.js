// Allowed values and lookup tables from the A-Frame input spec (Appendix B / C).

// Appendix B. Properties used: g = gamma, p = phi, c = Cu, k = Kpy, e = e50, r = RQD (pMult always).
export const SOIL_MODELS = [
  { code: 1, name: 'API Sand', uses: 'gpk' },
  { code: 2, name: 'Soft Clay (Matlock)', uses: 'gce' },
  { code: 3, name: 'Stiff Clay with Free Water (Reese)', uses: 'gcek' },
  { code: 4, name: 'Stiff Clay w/o Free Water (Reese)', uses: 'gce' },
  { code: 5, name: 'Cemented Soil', uses: 'gpkc' },
  { code: 6, name: 'Weak Rock (Reese)', uses: 'gcerk' },
  { code: 7, name: 'Liquefied Sand', uses: 'g' },
  { code: 8, name: 'Vuggy Limestone', uses: 'gc' },
  { code: 9, name: 'Sand (Reese)', uses: 'gpk' },
  { code: 10, name: 'Mod Stiff Clay w/o free water', uses: 'gcek' },
  // TODO(engineers): label for code 11 is unconfirmed (spec open question 2).
  { code: 11, name: 'Soft Clay (Matlock, alt.)', uses: 'gce' },
]
export const soilName = (code) => SOIL_MODELS.find((m) => m.code === Number(code))?.name ?? ''
export const soilUses = (code) => SOIL_MODELS.find((m) => m.code === Number(code))?.uses ?? ''

export const FRAME_VERSIONS = ['v1.0', 'v2.0', 'v2.0_dina', 'v2.0_dina_old', 'v2.0_new', 'v2.0_Dual', 'HP75', 'HP75_OLD', 'HP75_5.0_OLD', 'HP75_NEW']
export const HP75_NEW_HEIGHTS = [4.5, 5.0, 5.5, 6.0]
export const CROSS_TUBES = ['140x61x2_67', '140x61x2_60', '140x61x4_67', '140x61x4_60']
export const LEG_COUNTS = ['Array', 'Motor']
export const TOP_BARS = ['Pipe', 'Rect']
export const DESIGN_CODES = ['US', 'Canada']
export const CANADA_MODES = ['Standard', 'ULS+SLS']
export const CORR_METHODS = [{ v: 1, l: 'FHWA' }, { v: 2, l: 'ESSENTIAL' }, { v: 3, l: 'Custom loss' }]
export const PILE_TYPES = ['Blade', 'Rammed']
export const LOAD_CASES = ['Auto', 'Single', 'Increment', 'MultiLoad']
export const SWEEP_LOAD_TYPES = ['Lateral', 'Axial']
export const UNBRACE_OPTIONS = ['Custom', 'Fully']
export const PIER_KINDS = ['Array', 'Motor']
export const ALGOS = ['Newton', 'ModifiedNewton']
export const V_SOIL_TYPES = ['Clay', 'Sand']
export const LOAD_NODES = { N16: 10016, N15: 10015 }

// Design lives that the calibration-coefficient table carries. Unknown until the engineers confirm
// (spec open question 3) - while null, warning W2 stays silent rather than guessing.
export const TABULATED_DESIGN_LIVES = null

// Ranges the solver's soil_parameter_check() flags (W3).
export const GAMMA_RANGE = [50, 200]
export const PHI_RANGE = [26, 50]
export const PHI_CODES = [1, 5, 9]
export const CU_LIMIT_LOW = 5000
export const CU_LIMIT_HIGH = 500000
export const CU_LOW_CODES = [2, 3, 4, 5, 10]
// D1: the solver substitutes its own default for these when zero.
export const KPY_DEFAULT_CODES = [1, 3, 5, 9, 10]
export const E50_DEFAULT_CODES = [2, 3, 4, 10]

export const BAD_FILENAME = /[\\/:*?"<>|]/
