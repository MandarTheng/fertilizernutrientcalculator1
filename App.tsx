import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BUILTIN_FERTILIZERS,
  Fertilizer,
  matchFertilizer,
  suggestFertilizers,
} from './data/fertilizers';
import {
  CalcResult,
  calculateNutrients,
  downloadCsv,
  fmt,
  kgHaToLbAcre,
  lbAcreToKgHa,
  resultSentence,
  resultsToCsv,
  runUnitTests,
} from './utils/calc';

// ─── localStorage for custom fertilizers ────────────────────────────────────

const LS_KEY = 'custom-fertilizers-v1';

function loadCustom(): Fertilizer[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Fertilizer[]) : [];
  } catch {
    return [];
  }
}

function saveCustom(list: Fertilizer[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(list));
}

// ─── Small UI atoms ──────────────────────────────────────────────────────────

function NutrientCard({
  label,
  color,
  value,
  fraction,
  applied,
  showCalc,
}: {
  label: string;
  color: string;
  value: number;
  fraction: number;
  applied: number;
  showCalc: boolean;
}) {
  return (
    <div className={`rounded-xl border p-4 ${color}`}>
      <div className="text-xs font-semibold uppercase tracking-wider opacity-70">{label}</div>
      <div className="mt-1 text-3xl font-bold tabular-nums">{fmt(value)}</div>
      <div className="text-sm opacity-70">kg/ha</div>
      <div className="mt-2 text-xs opacity-70">
        {(fraction * 100).toFixed(2)}% of product
      </div>
      {showCalc && (
        <div className="mt-2 rounded-md bg-white/60 px-2 py-1 font-mono text-[11px]">
          {fmt(applied)} × {fraction.toFixed(4)} = {fmt(value)}
        </div>
      )}
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────

export default function App() {
  const [customDb, setCustomDb] = useState<Fertilizer[]>(loadCustom);
  const db = useMemo(() => [...BUILTIN_FERTILIZERS, ...customDb], [customDb]);

  // form state
  const [nameInput, setNameInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [weightMode, setWeightMode] = useState<'kg_ha' | 'total_kg'>('kg_ha');
  const [weightInput, setWeightInput] = useState('');
  const [areaInput, setAreaInput] = useState('');
  const [showCalc, setShowCalc] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CalcResult | null>(null);
  const [matchNote, setMatchNote] = useState('');
  const [unmapped, setUnmapped] = useState(false);
  const [history, setHistory] = useState<CalcResult[]>([]);
  const inputWrapRef = useRef<HTMLDivElement>(null);

  // unmapped → custom fractions form
  const [cfN, setCfN] = useState('');
  const [cfP, setCfP] = useState('');
  const [cfS, setCfS] = useState('');
  const [saveToDb, setSaveToDb] = useState(true);

  // add-fertilizer DB editor
  const [dbOpen, setDbOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSyn, setNewSyn] = useState('');
  const [newN, setNewN] = useState('');
  const [newP, setNewP] = useState('');
  const [newS, setNewS] = useState('');
  const [dbMsg, setDbMsg] = useState('');

  // lb/acre ↔ kg/ha helper
  const [convOpen, setConvOpen] = useState(false);
  const [lbAcre, setLbAcre] = useState('');
  const [kgHa, setKgHa] = useState('');

  // tests panel
  const [testsOpen, setTestsOpen] = useState(false);
  const tests = useMemo(() => runUnitTests(), []);
  const testsPassed = tests.filter((t) => t.passed).length;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (inputWrapRef.current && !inputWrapRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const suggestions = useMemo(
    () => suggestFertilizers(nameInput, db),
    [nameInput, db],
  );

  function getAppliedKgHa(): number | null {
    const w = parseFloat(weightInput);
    if (!isFinite(w) || w < 0) {
      setError('Please enter a valid non-negative weight.');
      return null;
    }
    if (weightMode === 'total_kg') {
      const a = parseFloat(areaInput);
      if (!isFinite(a) || a <= 0) {
        setError('Total-kg mode requires a valid area (ha) greater than 0.');
        return null;
      }
      return w / a;
    }
    return w;
  }

  function handleCalculate() {
    setError('');
    setUnmapped(false);
    setMatchNote('');
    setResult(null);

    if (!nameInput.trim()) {
      setError('Please enter a fertilizer name.');
      return;
    }
    const applied = getAppliedKgHa();
    if (applied === null) return;

    const match = matchFertilizer(nameInput, db);
    if (!match) {
      setUnmapped(true);
      return;
    }
    if (!match.exact) {
      setMatchNote(`Interpreted "${nameInput}" as "${match.fertilizer.name}".`);
    }
    const r = calculateNutrients(match.fertilizer, applied);
    setResult(r);
    setHistory((h) => [...h, r]);
  }

  function handleCustomFractionCalculate() {
    setError('');
    const applied = getAppliedKgHa();
    if (applied === null) return;
    const n = parseFloat(cfN) || 0;
    const p = parseFloat(cfP) || 0;
    const s = parseFloat(cfS) || 0;
    if ([n, p, s].some((v) => v < 0 || v > 1)) {
      setError('Fractions must be between 0 and 1 (e.g., 0.46 for 46%).');
      return;
    }
    const f: Fertilizer = {
      id: `custom-${Date.now()}`,
      name: nameInput.trim(),
      synonyms: [nameInput.trim().toLowerCase()],
      N: n,
      P: p,
      S: s,
      custom: true,
    };
    if (saveToDb) {
      const next = [...customDb, f];
      setCustomDb(next);
      saveCustom(next);
    }
    const r = calculateNutrients(f, applied);
    setResult(r);
    setHistory((h) => [...h, r]);
    setUnmapped(false);
  }

  function handleAddToDb() {
    setDbMsg('');
    if (!newName.trim()) {
      setDbMsg('Name is required.');
      return;
    }
    const n = parseFloat(newN) || 0;
    const p = parseFloat(newP) || 0;
    const s = parseFloat(newS) || 0;
    if ([n, p, s].some((v) => v < 0 || v > 1)) {
      setDbMsg('Fractions must be between 0 and 1.');
      return;
    }
    const f: Fertilizer = {
      id: `custom-${Date.now()}`,
      name: newName.trim(),
      synonyms: [
        newName.trim().toLowerCase(),
        ...newSyn
          .split(',')
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean),
      ],
      N: n,
      P: p,
      S: s,
      custom: true,
    };
    const next = [...customDb, f];
    setCustomDb(next);
    saveCustom(next);
    setNewName('');
    setNewSyn('');
    setNewN('');
    setNewP('');
    setNewS('');
    setDbMsg(`Added "${f.name}" to the database.`);
  }

  function removeCustom(id: string) {
    const next = customDb.filter((f) => f.id !== id);
    setCustomDb(next);
    saveCustom(next);
  }

  const appliedPreview = (() => {
    const w = parseFloat(weightInput);
    const a = parseFloat(areaInput);
    if (weightMode === 'total_kg' && isFinite(w) && isFinite(a) && a > 0) {
      return `${fmt(w)} kg ÷ ${a} ha = ${fmt(w / a)} kg/ha`;
    }
    return null;
  })();

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-lime-50 pb-16">
      {/* Header */}
      <header className="border-b border-emerald-100 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-lime-600 text-2xl shadow-md shadow-emerald-200">
            🌱
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Fertilizer Nutrient Calculator
            </h1>
            <p className="text-sm text-slate-500">
              Elemental N, P &amp; S contributed per hectare
            </p>
          </div>
          <button
            onClick={() => setTestsOpen((v) => !v)}
            className={`ml-auto rounded-full px-3 py-1 text-xs font-semibold ${
              testsPassed === tests.length
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-rose-100 text-rose-700'
            }`}
            title="Show unit tests"
          >
            ✓ {testsPassed}/{tests.length} tests
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-8">
        {/* ── Input form ── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Fertilizer name with autocomplete */}
            <div className="relative sm:col-span-2" ref={inputWrapRef}>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Fertilizer name
              </label>
              <input
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={(e) => e.key === 'Enter' && handleCalculate()}
                placeholder='e.g., "urea", "DAP", "20-20-0-13", "ammonium sulfate", "znso4"…'
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              {showSuggestions && suggestions.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                  {suggestions.map((f) => (
                    <li key={f.id}>
                      <button
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-emerald-50"
                        onClick={() => {
                          setNameInput(f.name);
                          setShowSuggestions(false);
                        }}
                      >
                        <span className="font-medium text-slate-800">
                          {f.name}
                          {f.custom && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                              custom
                            </span>
                          )}
                        </span>
                        <span className="ml-3 shrink-0 font-mono text-[11px] text-slate-400">
                          N {(f.N * 100).toFixed(1)}% · P {(f.P * 100).toFixed(1)}% · S{' '}
                          {(f.S * 100).toFixed(1)}%
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Weight mode toggle */}
            <div className="sm:col-span-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-sm">
                <button
                  onClick={() => setWeightMode('kg_ha')}
                  className={`rounded-md px-3 py-1.5 font-medium transition ${
                    weightMode === 'kg_ha'
                      ? 'bg-white text-emerald-700 shadow'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Rate (kg/ha)
                </button>
                <button
                  onClick={() => setWeightMode('total_kg')}
                  className={`rounded-md px-3 py-1.5 font-medium transition ${
                    weightMode === 'total_kg'
                      ? 'bg-white text-emerald-700 shadow'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Total kg + area (ha)
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                {weightMode === 'kg_ha' ? 'Applied weight (kg/ha)' : 'Total weight applied (kg)'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCalculate()}
                placeholder="e.g., 100"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            {weightMode === 'total_kg' && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Area (ha)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCalculate()}
                  placeholder="e.g., 2.5"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            )}
          </div>

          {appliedPreview && (
            <p className="mt-2 font-mono text-xs text-slate-500">→ {appliedPreview}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={handleCalculate}
              className="rounded-lg bg-gradient-to-r from-emerald-600 to-lime-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-200 transition hover:brightness-110"
            >
              Calculate
            </button>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={showCalc}
                onChange={(e) => setShowCalc(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Show calculation
            </label>
            <button
              onClick={() => setConvOpen((v) => !v)}
              className="ml-auto text-sm font-medium text-emerald-700 hover:underline"
            >
              lb/acre ↔ kg/ha helper {convOpen ? '▴' : '▾'}
            </button>
          </div>

          {/* Unit conversion helper */}
          {convOpen && (
            <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Quick conversion — 1 lb/acre = 1.12085 kg/ha
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-600">lb/acre</label>
                  <input
                    type="number"
                    step="any"
                    value={lbAcre}
                    onChange={(e) => {
                      setLbAcre(e.target.value);
                      const v = parseFloat(e.target.value);
                      setKgHa(isFinite(v) ? lbAcreToKgHa(v).toFixed(3) : '');
                    }}
                    className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <span className="mt-5 text-slate-400">⇄</span>
                <div>
                  <label className="mb-1 block text-xs text-slate-600">kg/ha</label>
                  <input
                    type="number"
                    step="any"
                    value={kgHa}
                    onChange={(e) => {
                      setKgHa(e.target.value);
                      const v = parseFloat(e.target.value);
                      setLbAcre(isFinite(v) ? kgHaToLbAcre(v).toFixed(3) : '');
                    }}
                    className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                {kgHa && (
                  <button
                    onClick={() => {
                      setWeightMode('kg_ha');
                      setWeightInput(kgHa);
                    }}
                    className="mt-5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                  >
                    Use {kgHa} kg/ha ↑
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
              ⚠ {error}
            </div>
          )}
        </section>

        {/* ── Unmapped fertilizer → custom fractions ── */}
        {unmapped && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="text-sm font-bold text-amber-800">
              ⚠ "{nameInput}" is not in the fertilizer database
            </h2>
            <p className="mt-1 text-sm text-amber-700">
              Enter its nutrient fractions manually (0–1, e.g., 0.46 = 46%) to calculate anyway:
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              {[
                { label: 'N fraction', val: cfN, set: setCfN },
                { label: 'P fraction', val: cfP, set: setCfP },
                { label: 'S fraction', val: cfS, set: setCfS },
              ].map((f) => (
                <div key={f.label}>
                  <label className="mb-1 block text-xs font-medium text-amber-800">
                    {f.label}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1"
                    step="any"
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    placeholder="0.00"
                    className="w-28 rounded-lg border border-amber-300 px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              ))}
              <label className="flex items-center gap-2 pb-2 text-sm text-amber-800">
                <input
                  type="checkbox"
                  checked={saveToDb}
                  onChange={(e) => setSaveToDb(e.target.checked)}
                  className="h-4 w-4 accent-amber-600"
                />
                Save to database
              </label>
              <button
                onClick={handleCustomFractionCalculate}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Calculate with these fractions
              </button>
            </div>
          </section>
        )}

        {/* ── Result ── */}
        {result && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            {matchNote && (
              <div className="mb-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-700">
                ℹ {matchNote}
              </div>
            )}
            <p className="rounded-lg bg-slate-900 px-4 py-3 font-mono text-sm text-lime-300">
              {resultSentence(result)}
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <NutrientCard
                label="Nitrogen (N)"
                color="border-sky-200 bg-sky-50 text-sky-900"
                value={result.N}
                fraction={result.fractions.N}
                applied={result.appliedKgHa}
                showCalc={showCalc}
              />
              <NutrientCard
                label="Phosphorus (P)"
                color="border-orange-200 bg-orange-50 text-orange-900"
                value={result.P}
                fraction={result.fractions.P}
                applied={result.appliedKgHa}
                showCalc={showCalc}
              />
              <NutrientCard
                label="Sulfur (S)"
                color="border-yellow-200 bg-yellow-50 text-yellow-900"
                value={result.S}
                fraction={result.fractions.S}
                applied={result.appliedKgHa}
                showCalc={showCalc}
              />
            </div>

            {result.breakdown.length > 0 && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Breakdown by chemical form
                </h3>
                <div className="flex flex-wrap gap-3">
                  {result.breakdown.map((b) => (
                    <div
                      key={b.label}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <span className="font-semibold text-slate-800">{b.label}:</span>{' '}
                      <span className="tabular-nums">{fmt(b.kgHa)} kg/ha</span>
                      <span className="ml-1 text-xs text-slate-400">
                        ({(b.fraction * 100).toFixed(1)}% of product
                        {showCalc ? ` · ${fmt(result.appliedKgHa)} × ${b.fraction}` : ''})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ── History + CSV export ── */}
        {history.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Results ({history.length})
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => downloadCsv(resultsToCsv(history))}
                  className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  ⬇ Export CSV
                </button>
                <button
                  onClick={() => setHistory([])}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="py-2 pr-4">Fertilizer</th>
                    <th className="py-2 pr-4 text-right">Applied kg/ha</th>
                    <th className="py-2 pr-4 text-right">kg N/ha</th>
                    <th className="py-2 pr-4 text-right">kg P/ha</th>
                    <th className="py-2 text-right">kg S/ha</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((r, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-4 font-medium text-slate-800">
                        {r.fertilizerName}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">{fmt(r.appliedKgHa)}</td>
                      <td className="py-2 pr-4 text-right tabular-nums text-sky-700">{fmt(r.N)}</td>
                      <td className="py-2 pr-4 text-right tabular-nums text-orange-700">{fmt(r.P)}</td>
                      <td className="py-2 text-right tabular-nums text-yellow-700">{fmt(r.S)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ── Database editor ── */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button
            onClick={() => setDbOpen((v) => !v)}
            className="flex w-full items-center justify-between px-6 py-4 text-left"
          >
            <span className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Fertilizer database ({db.length})
            </span>
            <span className="text-slate-400">{dbOpen ? '▴' : '▾'}</span>
          </button>
          {dbOpen && (
            <div className="border-t border-slate-100 px-6 pb-6 pt-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4 text-right">N</th>
                      <th className="py-2 pr-4 text-right">P</th>
                      <th className="py-2 pr-4 text-right">S</th>
                      <th className="py-2 pr-4">Synonyms</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.map((f) => (
                      <tr key={f.id} className="border-b border-slate-100 last:border-0">
                        <td className="py-2 pr-4 font-medium text-slate-800">
                          {f.name}
                          {f.custom && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                              custom
                            </span>
                          )}
                          {f.note && (
                            <div className="text-[11px] font-normal text-slate-400">{f.note}</div>
                          )}
                        </td>
                        <td className="py-2 pr-4 text-right font-mono text-xs tabular-nums">
                          {f.N.toFixed(4)}
                        </td>
                        <td className="py-2 pr-4 text-right font-mono text-xs tabular-nums">
                          {f.P.toFixed(4)}
                        </td>
                        <td className="py-2 pr-4 text-right font-mono text-xs tabular-nums">
                          {f.S.toFixed(4)}
                        </td>
                        <td className="max-w-[220px] py-2 pr-4 text-xs text-slate-400">
                          {f.synonyms.join(', ')}
                        </td>
                        <td className="py-2 text-right">
                          {f.custom && (
                            <button
                              onClick={() => removeCustom(f.id)}
                              className="text-xs font-medium text-rose-500 hover:underline"
                            >
                              remove
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Add new */}
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Add a fertilizer
                </h3>
                <div className="grid gap-3 sm:grid-cols-6">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Name (e.g., MAP)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 sm:col-span-2"
                  />
                  <input
                    value={newSyn}
                    onChange={(e) => setNewSyn(e.target.value)}
                    placeholder="Synonyms, comma-separated"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500 sm:col-span-2"
                  />
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="1"
                    value={newN}
                    onChange={(e) => setNewN(e.target.value)}
                    placeholder="N (0–1)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                  <div className="flex gap-3">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max="1"
                      value={newP}
                      onChange={(e) => setNewP(e.target.value)}
                      placeholder="P (0–1)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                    />
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max="1"
                      value={newS}
                      onChange={(e) => setNewS(e.target.value)}
                      placeholder="S (0–1)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    onClick={handleAddToDb}
                    className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    + Add to database
                  </button>
                  {dbMsg && <span className="text-xs text-slate-500">{dbMsg}</span>}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ── Unit tests panel ── */}
        {testsOpen && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
              Unit tests — sample calculations
            </h2>
            <ul className="space-y-1.5">
              {tests.map((t) => (
                <li key={t.name} className="flex items-center gap-2 text-sm">
                  <span
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      t.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {t.passed ? '✓' : '✗'}
                  </span>
                  <span className="text-slate-700">{t.name}</span>
                  <span className="ml-auto font-mono text-xs text-slate-400">
                    expected {t.expected} · got {t.actual}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="pt-2 text-center text-xs text-slate-400">
          Rules: kg nutrient/ha = applied kg/ha × nutrient fraction · DAP P fraction = 0.46 × 0.43
          = 0.1978 · Nutrients not in the mapping return 0.00
        </footer>
      </main>
    </div>
  );
}
