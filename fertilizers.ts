// ─── Fertilizer nutrient-fraction database ──────────────────────────────────

export interface NBreakdown {
  urea?: number; // urea-N fraction of product
  ammoniacal?: number; // ammoniacal-N fraction of product
  nitrate?: number; // nitrate-N fraction of product
}

export interface PBreakdown {
  phosphate?: number; // phosphate-P fraction of product
}

export interface Fertilizer {
  id: string;
  name: string; // canonical display name
  synonyms: string[]; // all accepted lookup strings (lowercase)
  N: number; // total N fraction of product
  P: number; // elemental P fraction of product
  S: number; // elemental S fraction of product
  nBreakdown?: NBreakdown;
  pBreakdown?: PBreakdown;
  note?: string;
  custom?: boolean;
}

// DAP P factor is computed exactly as 0.46 * 0.43 per the source data
export const DAP_P_FRACTION = 0.46 * 0.43; // = 0.1978

export const BUILTIN_FERTILIZERS: Fertilizer[] = [
  {
    id: 'dap',
    name: 'DAP (Diammonium Phosphate)',
    synonyms: [
      'dap',
      'diammonium phosphate',
      'di-ammonium phosphate',
      'di ammonium phosphate',
      '18-46-0',
      '18.46.0',
    ],
    N: 0.18,
    P: DAP_P_FRACTION, // 0.46 × 0.43 = 0.1978
    S: 0,
    nBreakdown: { ammoniacal: 0.18 },
    pBreakdown: { phosphate: DAP_P_FRACTION },
    note: 'P (from phosphate) computed as 0.46 × 0.43 = 0.1978',
  },
  {
    id: 'urea',
    name: 'Urea',
    synonyms: ['urea', '46-0-0', '46.0.0', 'urea 46', 'carbamide'],
    N: 0.46,
    P: 0,
    S: 0,
    nBreakdown: { urea: 0.46 },
  },
  {
    id: 'npk19',
    name: 'NPK 19',
    synonyms: ['npk 19', 'npk19', 'npk-19', 'npk', '19 npk', '19-19-19', '19.19.19'],
    N: 0.19,
    P: 0.19,
    S: 0,
    nBreakdown: { urea: 0.105, ammoniacal: 0.045, nitrate: 0.04 },
    pBreakdown: { phosphate: 0.19 },
    note: 'Total N 19% (urea-N 10.5% + ammoniacal-N 4.5% + nitrate-N 4.0%) · P 19% from phosphate',
  },
  {
    id: '20-20-0-13',
    name: '20-20-0-13',
    synonyms: [
      '20-20-0-13',
      '20.20.0.13',
      '20 20 0 13',
      '20:20:0:13',
      '20-20-013',
      '202013',
    ],
    N: 0.2,
    P: 0.2,
    S: 0.13,
    nBreakdown: { ammoniacal: 0.2 },
    pBreakdown: { phosphate: 0.2 },
  },
  {
    id: '10-26-26',
    name: '10-26-26',
    synonyms: ['10-26-26', '10.26.26', '10 26 26', '10:26:26', '102626'],
    N: 0.1,
    P: 0.26,
    S: 0,
    nBreakdown: { ammoniacal: 0.1 },
    pBreakdown: { phosphate: 0.26 },
  },
  {
    id: 'zinc-sulphate',
    name: 'Zinc Sulphate (21%)',
    synonyms: [
      'zinc sulphate',
      'zinc sulfate',
      'znso4',
      'znso4 (21%)',
      'znso4 21%',
      'zinc sulphate 21%',
      'zinc sulphate (21%)',
    ],
    N: 0,
    P: 0,
    S: 0.21,
  },
  {
    id: 'ammonium-sulphate',
    name: 'Ammonium Sulphate',
    synonyms: [
      'ammonium sulphate',
      'ammonium sulfate',
      '(nh4)2so4',
      'nh42so4',
      'amm sulphate',
      'amm. sulphate',
      'sulphate of ammonia',
      'sulfate of ammonia',
    ],
    N: 0.21,
    P: 0,
    S: 0.24,
    nBreakdown: { ammoniacal: 0.21 },
  },
  {
    id: 'magnesium-sulphate',
    name: 'Magnesium Sulphate',
    synonyms: [
      'magnesium sulphate',
      'magnesium sulfate',
      'mgso4',
      'epsom',
      'epsom salt',
      'epsom salts',
    ],
    N: 0,
    P: 0,
    S: 0.12,
  },
];

// ─── Name matching (case-insensitive + fuzzy) ───────────────────────────────

const normalize = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[.\s:_/]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

/** Levenshtein distance for light fuzzy matching */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[n];
}

export interface MatchResult {
  fertilizer: Fertilizer;
  exact: boolean;
  matchedOn: string;
}

export function matchFertilizer(
  query: string,
  db: Fertilizer[],
): MatchResult | null {
  const q = normalize(query);
  if (!q) return null;

  // 1. Exact match on name or synonym (normalized)
  for (const f of db) {
    const keys = [f.name, ...f.synonyms].map(normalize);
    if (keys.includes(q)) return { fertilizer: f, exact: true, matchedOn: query };
  }

  // 2. Substring containment
  for (const f of db) {
    const keys = [f.name, ...f.synonyms].map(normalize);
    if (keys.some((k) => k.includes(q) || q.includes(k))) {
      return { fertilizer: f, exact: false, matchedOn: f.name };
    }
  }

  // 3. Fuzzy: Levenshtein distance ≤ 2 (or ≤ 25% of length)
  let best: { f: Fertilizer; d: number } | null = null;
  for (const f of db) {
    for (const k of [f.name, ...f.synonyms].map(normalize)) {
      const d = levenshtein(q, k);
      const threshold = Math.max(2, Math.floor(k.length * 0.25));
      if (d <= threshold && (!best || d < best.d)) best = { f, d };
    }
  }
  if (best) return { fertilizer: best.f, exact: false, matchedOn: best.f.name };

  return null;
}

export function suggestFertilizers(query: string, db: Fertilizer[]): Fertilizer[] {
  const q = query.toLowerCase().trim();
  if (!q) return db;
  return db.filter((f) =>
    [f.name, ...f.synonyms].some((k) => k.toLowerCase().includes(q)),
  );
}
