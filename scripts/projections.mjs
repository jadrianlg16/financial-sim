// Cost-of-ownership comparison of the Toyota and Mazda presets, from the command
// line: `node scripts/projections.mjs`. It runs the same domain functions the app
// uses (calculate, sensitivity, runMonteCarlo), so it prints what the app shows
// for each car under one common scenario. The Monte Carlo draws are seeded, so
// the output is the same on every run.
import { calculate } from '../src/domain/calculate.js';
import { applyCarPresetTo } from '../src/domain/compare.js';
import { CAR_PRESETS } from '../src/domain/constants.js';
import { DEFAULT_INPUTS } from '../src/domain/defaults.js';
import { runMonteCarlo } from '../src/domain/monteCarlo.js';
import { sensitivity } from '../src/domain/sensitivity.js';

// ---------------------------------------------------------------------------
// COMMON SCENARIO: identical for every car, so the comparison is fair.
// ---------------------------------------------------------------------------
const BASE = {
  ...DEFAULT_INPUTS,
  operationMode: 'no-uber',
  horizonYears: 5,
  purchaseMode: 'credit',
  financeType: 'annuity',
  downPaymentMode: 'percent',
  downPaymentPct: 0.2,
  loanMonths: 60,
  interestRate: 0.1349,
  openingFeePct: 0.02,
  personalKmDaily: 40, // 14,400 km a year
  city: 'mty',
  cityName: 'Monterrey',
  fuelPrice: 24.5,
  monthlyRefrendo: 250, // Nuevo León vehicle control ≈ $3,000 a year
  verificationAnnual: 0, // Nuevo León has no emissions inspection
  parkingMonthly: 0,
  tollsMonthly: 0,
  miscellaneous: 800,
  carWash: 800,
  acquisitionFees: 8000, // plates, registration, paperwork
  sellingCostPct: 0.03,
  salesFactor: 1.0,
  discountRate: 0.105,
  generalInflation: 0.045,
  fuelInflation: 0.06,
  depreciationMethod: 'declining',
  monthlyIncome: 0,
};

const CARS = [
  'corolla_hybrid',
  'prius_hev',
  'mazda_mx5',
  'toyota_gr86',
  'supra_20',
  'supra_30_fe',
  'prius_prime',
];
const MC_RUNS = 3000;
const MC_SEED = 2026;

// Same small seeded generator (mulberry32) the Monte Carlo tests use.
const seededRng = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const mx = (n) => '$' + Math.round(n).toLocaleString('en-US');
const rows = CARS.map((k) => {
  const inputs = applyCarPresetTo(BASE, k);
  return {
    k,
    name: CAR_PRESETS[k].name,
    inputs,
    result: calculate(inputs),
    cash: calculate({ ...inputs, purchaseMode: 'cash' }),
  };
});

console.log(
  '\n=== SCENARIO: 5 years · loan 20% down / 60 months @ 13.49% · 14,400 km a year · Monterrey ===\n',
);
console.log(
  [
    'Car',
    'Price',
    'Down+fees',
    'Payment',
    'Monthly total',
    'Value at 5y',
    'Net TCO 5y',
    'TCO/year',
    '$/km',
    'EAC',
  ].join('\t'),
);
for (const { name, inputs, result: R } of rows) {
  console.log(
    [
      name.slice(0, 38),
      mx(inputs.carPrice),
      mx(R.upfrontCash),
      mx(R.monthlyPayment),
      mx(R.monthlyTotalOperative),
      mx(R.actualSalePrice),
      mx(R.tcoTotal),
      mx(R.tcoPerYear),
      R.costPerKm.toFixed(2),
      mx(R.eac),
    ].join('\t'),
  );
}

console.log('\n=== MONTHLY BREAKDOWN (year 1) ===\n');
console.log(
  ['Car', 'Payment', 'Fuel', 'Insurance', 'Refrendo', 'Maint+tires', 'Wash', 'Misc', 'TOTAL'].join(
    '\t',
  ),
);
for (const { name, result: R } of rows) {
  console.log(
    [
      name.slice(0, 30),
      mx(R.monthlyPayment),
      mx(R.monthlyFuel),
      mx(R.monthlyIns),
      mx(R.monthlyRefrendo),
      mx(R.monthlyMaint),
      mx(R.monthlyCarWash),
      mx(R.monthlyMisc),
      mx(R.monthlyTotalOperative),
    ].join('\t'),
  );
}

console.log('\n=== WHAT THE 5-YEAR NET COST IS MADE OF ===\n');
console.log(
  [
    'Car',
    'Depreciation',
    'Interest+fees',
    'Fuel',
    'Insurance+refr',
    'Maint+tires',
    'Other',
    'Net TCO',
  ].join('\t'),
);
for (const { name, result: R } of rows) {
  const last = R.cashflow[R.cashflow.length - 1];
  console.log(
    [
      name.slice(0, 30),
      mx(R.depreciationCost),
      mx(R.financingCost),
      mx(last.cEnergy),
      mx(last.cInsRef),
      mx(last.cMaint),
      mx(last.cOther),
      mx(R.tcoTotal),
    ].join('\t'),
  );
}

console.log('\n=== CASH vs LOAN (same car, 5 years) ===\n');
console.log(
  ['Car', 'TCO loan', 'TCO cash', 'Cost of financing', 'Does financing pay? (PV)'].join('\t'),
);
for (const { name, result: R, cash } of rows) {
  console.log(
    [
      name.slice(0, 30),
      mx(R.tcoTotal),
      mx(cash.tcoTotal),
      mx(R.tcoTotal - cash.tcoTotal),
      (R.financeVsCashPV >= 0 ? 'Financing +' : 'Cash ') + mx(Math.abs(R.financeVsCashPV)),
    ].join('\t'),
  );
}

console.log('\n=== SENSITIVITY: what moves the net cost most (top 4 per car) ===\n');
for (const { name, inputs } of rows.filter((r) =>
  ['corolla_hybrid', 'mazda_mx5', 'supra_30_fe'].includes(r.k),
)) {
  const top = sensitivity(inputs).slice(0, 4);
  console.log(
    name.slice(0, 38) + ': ' + top.map((s) => `${s.label} ±${mx(s.range / 2)}`).join('  |  '),
  );
}

console.log(
  `\n=== MONTE CARLO · 5-year net cost (${MC_RUNS.toLocaleString('en-US')} runs, seed ${MC_SEED}) ===\n`,
);
console.log(['Car', 'p10 (best)', 'p50 (median)', 'p90 (worst)', 'Spread'].join('\t'));
for (const { name, inputs } of rows) {
  const mc = runMonteCarlo(inputs, MC_RUNS, { rng: seededRng(MC_SEED) });
  // net = liquidation minus spending, which is negative without Uber income:
  // report it as a COST.
  console.log(
    [
      name.slice(0, 30),
      mx(-mc.net.p90),
      mx(-mc.net.p50),
      mx(-mc.net.p10),
      mx(-mc.net.p10 + mc.net.p90),
    ].join('\t'),
  );
}
