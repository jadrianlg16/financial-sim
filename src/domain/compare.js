import { CAR_PRESETS } from './constants.js';
import { DEFAULT_INPUTS } from './defaults.js';
import { currentYear } from './year.js';

// Loan rate and repair reserve typical of a used car.
const USED_RATE = 0.16;
const USED_REPAIR_RESERVE = 6000;

/**
 * Switches between new and used and moves the assumptions that go with it
 * (warranty, repair reserve, loan rate). The rate and the reserve only move while
 * they still hold the default of the condition being left, so numbers typed by
 * hand are kept; staying in the same condition changes nothing. It does not mutate.
 * Shared by the sidebar, the presets and the compare tab.
 */
export function applyConditionTo(prev, condition) {
  if (prev.vehicleCondition === condition) return prev;
  const next = { ...prev, vehicleCondition: condition };
  if (condition === 'used') {
    if (!prev.repairReserveAnnual) next.repairReserveAnnual = USED_REPAIR_RESERVE;
    if (prev.depreciationMethod === 'straight') next.depreciationMethod = 'declining';
    // Used-car loans cost more.
    if (prev.interestRate === DEFAULT_INPUTS.interestRate) next.interestRate = USED_RATE;
    next.warrantyYearsRemaining = 0; // no factory warranty left
  } else {
    if (prev.repairReserveAnnual === USED_REPAIR_RESERVE)
      next.repairReserveAnnual = DEFAULT_INPUTS.repairReserveAnnual;
    if (prev.interestRate === USED_RATE) next.interestRate = DEFAULT_INPUTS.interestRate;
    next.odometerKm = 0;
    next.warrantyYearsRemaining = DEFAULT_INPUTS.warrantyYearsRemaining;
  }
  return next;
}

// Preset field → the input it sets.
const PRESET_ASSUMPTIONS = [
  ['dep', 'depreciationRate'],
  ['insPct', 'insurancePctOfValue'],
  ['maint', 'annualMaintenance'],
  ['tireCost', 'tireSetCost'],
  ['tireKm', 'tireLifeKm'],
];

/**
 * The preset whose assumptions are still in place. A car switched to
 * "Personalizado" keeps those of the preset it started from; its set of tires tells
 * which one that was.
 */
const presetInPlace = (inputs) =>
  CAR_PRESETS[inputs.carPreset]?.tireCost
    ? CAR_PRESETS[inputs.carPreset]
    : Object.values(CAR_PRESETS).find(
        (c) => c.tireCost && c.tireCost === inputs.tireSetCost && c.tireKm === inputs.tireLifeKm,
      ) || {};

/**
 * Puts back the general defaults for the assumptions that came with the preset being
 * left: a compact picked after a sports car must not keep the sports car's tires.
 * Values typed by hand are kept. Used when another car, picked or imported, comes in.
 */
export function dropPresetAssumptions(inputs) {
  const left = presetInPlace(inputs);
  const next = { ...inputs };
  for (const [field, key] of PRESET_ASSUMPTIONS)
    if (left[field] != null && inputs[key] === left[field]) next[key] = DEFAULT_INPUTS[key];
  if (left.insPct != null && inputs.insurancePctOfValue === left.insPct)
    next.insuranceMode = DEFAULT_INPUTS.insuranceMode;
  return next;
}

// Applies a car preset to an inputs object: price, efficiency, powertrain,
// condition, year and warranty, the preset's own depreciation, insurance,
// servicing and tire assumptions when it has them, plus the typical adjustments
// for a used car (repair reserve, rate). It does not mutate: it returns a new
// object. Used by the sidebar and by each column of the Comparar (compare) tab.
export function applyCarPresetTo(prev, k) {
  if (k === 'custom') return { ...prev, carPreset: 'custom' };
  const c = CAR_PRESETS[k];
  if (!c) return prev;
  const cond = c.condition || 'new';
  const next = {
    ...applyConditionTo(dropPresetAssumptions(prev), cond),
    carPreset: k,
    carPrice: c.price,
    kmpl: c.kmpl || prev.kmpl,
    vehicleType: c.type,
    plugInHybrid: !!c.plugInHybrid,
    kmPerKwh: c.kmPerKwh || DEFAULT_INPUTS.kmPerKwh,
    batteryCapacityKwh: c.batteryCapacityKwh || DEFAULT_INPUTS.batteryCapacityKwh,
  };
  next.carYear = c.year || currentYear();
  next.odometerKm = c.odometerKm || 0;
  // The car's own assumptions. Without them a sports car and a compact were
  // compared with the SAME depreciation, the SAME flat insurance and the SAME
  // tires, which is exactly where their real cost of ownership differs.
  for (const [field, key] of PRESET_ASSUMPTIONS) if (c[field] != null) next[key] = c[field];
  if (c.insPct != null) next.insuranceMode = 'pctOfValue';
  return next;
}
export const cloneInputs = (i) => JSON.parse(JSON.stringify(i));
export const MAX_COMPARE_CARS = 4;
