import type { Fertilizer } from '../data/fertilizers';
import { BUILTIN_FERTILIZERS, DAP_P_FRACTION } from '../data/fertilizers';

// ─── Core calculation ────────────────────────────────────────────────────────

export interface CalcResult {
  fertilizerName: string;
  appliedKgHa: number;
  N: number;
  P: number;
  S: number;
  breakdown: { label: string; fraction: number; kgHa: number }[];
  fractions: { N: number; P: number; S: number };
}

export function calculateNutrients(f: Fertilizer, appliedKgHa: number): CalcResult {
  const N = appliedKgHa * f.N;
  const P = appliedKgHa * f.P;
  const S = appliedKgHa * f.S;

  const breakdown: CalcResult['breakdown'] = [];
  if (f.nBreakdown) {
    if (f.nBreakdown.urea !== undefined)
      breakdown.push({
        label: 'Urea-N',
        fraction: f.nBreakdown.urea,
        kgHa: appliedKgHa * f.nBreakdown.urea,
      });
    if (f.nBreakdown.ammoniacal !== undefined)
      breakdown.push({
        label: 'Ammoniacal-N',
        fraction: f.nBreakdown.ammoniacal,
        kgHa: appliedKgHa * f.nBreakdown.ammoniacal,
      });
    if (f.nBreakdown.nitrate !== undefined)
      breakdown.push({
        label: 'Nitrate-N',
        fraction: f.nBreakdown.nitrate,
        kgHa: appliedKgHa * f.nBreakdown.nitrate,
      });
  }
  if (f.pBreakdown?.phosphate !== undefined) {
    breakdown.push({
      label: 'Phosphate-P',
      fraction: f.pBreakdown.phosphate,
      kgHa: appliedKgHa * f.pBreakdown.phosphate,
    });
  }

  return {
    fertilizerName: f.name,
    appliedKgHa,
    N,
    P,
    S,
    breakdown,
    fractions: { N: f.N, P: f.P, S: f.S },
  };
}

export const fmt = (n: number) => n.toFixed(2);

export function resultSentence(r: CalcResult): string {
  return `${r.fertilizerName} — Applied: ${fmt(r.appliedKgHa)} kg/ha → N: ${fmt(
    r.N,
  )} kg/ha; P: ${fmt(r.P)} kg/ha; S: ${fmt(r.S)} kg/ha.`;
}

// ─── Unit conversions ────────────────────────────────────────────────────────

export const LB_PER_ACRE_TO_KG_PER_HA = 1.12085; // 1 lb/acre = 1.12085 kg/ha

export const lbAcreToKgHa = (v: number) => v * LB_PER_ACRE_TO_KG_PER_HA;
export const kgHaToLbAcre = (v: number) => v / LB_PER_ACRE_TO_KG_PER_HA;

// ─── CSV export ──────────────────────────────────────────────────────────────

export function resultsToCsv(rows: CalcResult[]): string {
  const header = 'fertilizer,applied_kg_ha,kg_N_ha,kg_P_ha,kg_S_ha';
  const lines = rows.map(
    (r) =>
      `"${r.fertilizerName.replace(/"/g, '""')}",${fmt(r.appliedKgHa)},${fmt(r.N)},${fmt(r.P)},${fmt(r.S)}`,
  );
  return [header, ...lines].join('\n');
}

export function downloadCsv(csv: string, filename = 'fertilizer_results.csv') {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Built-in unit tests (verifiable in the UI) ─────────────────────────────

export interface TestCase {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
}

const approx = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;

export function runUnitTests(): TestCase[] {
  const db = BUILTIN_FERTILIZERS;
  const get = (id: string) => db.find((f) => f.id === id)!;
  const tests: TestCase[] = [];

  const check = (name: string, actual: number, expected: number) => {
    tests.push({
      name,
      passed: approx(actual, expected, 1e-6),
      expected: expected.toFixed(4),
      actual: actual.toFixed(4),
    });
  };

  // Urea, 100 kg/ha → N = 46
  const urea = calculateNutrients(get('urea'), 100);
  check('Urea 100 kg/ha → N = 46.00', urea.N, 46);
  check('Urea 100 kg/ha → P = 0.00', urea.P, 0);
  check('Urea 100 kg/ha → S = 0.00', urea.S, 0);

  // DAP, 100 kg/ha → N = 18, P = 19.78
  const dap = calculateNutrients(get('dap'), 100);
  check('DAP 100 kg/ha → Ammonium-N = 18.00', dap.N, 18);
  check('DAP 100 kg/ha → P = 19.78 (0.46×0.43)', dap.P, 19.78);
  check('DAP P fraction = 0.1978', DAP_P_FRACTION, 0.1978);

  // 20-20-0-13, 150 kg/ha → N=30, P=30, S=19.5
  const t20 = calculateNutrients(get('20-20-0-13'), 150);
  check('20-20-0-13 150 kg/ha → N = 30.00', t20.N, 30);
  check('20-20-0-13 150 kg/ha → P = 30.00', t20.P, 30);
  check('20-20-0-13 150 kg/ha → S = 19.50', t20.S, 19.5);

  // 10-26-26, 100 kg/ha → N=10, P=26
  const t10 = calculateNutrients(get('10-26-26'), 100);
  check('10-26-26 100 kg/ha → N = 10.00', t10.N, 10);
  check('10-26-26 100 kg/ha → P = 26.00', t10.P, 26);

  // Ammonium sulphate, 100 → N=21, S=24
  const as = calculateNutrients(get('ammonium-sulphate'), 100);
  check('Ammonium sulphate 100 kg/ha → N = 21.00', as.N, 21);
  check('Ammonium sulphate 100 kg/ha → S = 24.00', as.S, 24);

  // Zinc sulphate 100 → S = 21
  const zn = calculateNutrients(get('zinc-sulphate'), 100);
  check('Zinc sulphate 100 kg/ha → S = 21.00', zn.S, 21);

  // Magnesium sulphate 100 → S = 12
  const mg = calculateNutrients(get('magnesium-sulphate'), 100);
  check('Magnesium sulphate 100 kg/ha → S = 12.00', mg.S, 12);

  // NPK 19 breakdown
  const npk = calculateNutrients(get('npk19'), 100);
  check('NPK 19 100 kg/ha → N = 19.00', npk.N, 19);
  check('NPK 19 100 kg/ha → P = 19.00', npk.P, 19);
  check('NPK 19 urea-N = 10.50', npk.breakdown.find((b) => b.label === 'Urea-N')?.kgHa ?? -1, 10.5);
  check('NPK 19 ammoniacal-N = 4.50', npk.breakdown.find((b) => b.label === 'Ammoniacal-N')?.kgHa ?? -1, 4.5);
  check('NPK 19 nitrate-N = 4.00', npk.breakdown.find((b) => b.label === 'Nitrate-N')?.kgHa ?? -1, 4);
  check('NPK 19 phosphate-P = 19.00', npk.breakdown.find((b) => b.label === 'Phosphate-P')?.kgHa ?? -1, 19);

  return tests;
}
