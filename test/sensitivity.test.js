import { describe, expect, it } from 'vitest';
import { calculate } from '../src/domain/calculate.js';
import { DEFAULT_INPUTS } from '../src/domain/defaults.js';
import { buildSensKeys, sensitivity } from '../src/domain/sensitivity.js';

const keysOf = (inputs) => buildSensKeys({ ...DEFAULT_INPUTS, ...inputs }).map((k) => k.key);
// The starting scenario is owning the car; these tests need the Uber modes.
const UBER_INPUTS = { ...DEFAULT_INPUTS, operationMode: 'uber-breakeven' };

describe('buildSensKeys', () => {
  it('picks the energy variables for the powertrain', () => {
    expect(keysOf({ vehicleType: 'gasoline' })).toEqual(
      expect.arrayContaining(['fuelPrice', 'kmpl']),
    );
    expect(keysOf({ vehicleType: 'diesel' })).toEqual(
      expect.arrayContaining(['dieselPrice', 'kmpl']),
    );
    const ev = keysOf({ vehicleType: 'electric' });
    expect(ev).toEqual(expect.arrayContaining(['electricityPrice', 'kmPerKwh']));
    expect(ev).not.toContain('fuelPrice');
  });

  it('only varies electricity for a plug-in hybrid', () => {
    expect(keysOf({ vehicleType: 'hybrid', plugInHybrid: false })).not.toContain(
      'electricityPrice',
    );
    expect(keysOf({ vehicleType: 'hybrid', plugInHybrid: true })).toContain('electricityPrice');
  });

  it('drops ride-hailing variables when there is no Uber income', () => {
    const keys = keysOf({ operationMode: 'no-uber' });
    for (const k of ['avgFare', 'uberCommission', 'taxRate', 'uberKmPerTrip'])
      expect(keys).not.toContain(k);
    expect(keys).toContain('carPrice');
  });

  it('keeps the ride-hailing variables in the Uber modes', () => {
    for (const operationMode of ['uber-breakeven', 'uber-target-profit'])
      expect(keysOf({ operationMode })).toEqual(
        expect.arrayContaining(['avgFare', 'uberCommission', 'resicoRate', 'uberKmPerTrip']),
      );
  });

  it('moves the tax, depreciation and rent inputs the scenario actually uses', () => {
    const uber = { operationMode: 'uber-breakeven' };
    expect(keysOf({ ...uber, taxRegime: 'resico' })).not.toContain('taxRate');
    expect(keysOf({ ...uber, taxRegime: 'net' })).toContain('taxRate');
    expect(keysOf({ vehicleCondition: 'used' })).toContain('usedDepreciationRate');
    expect(keysOf({ vehicleCondition: 'used' })).not.toContain('depreciationRate');
    expect(keysOf({ financeType: 'lease' })).toContain('leaseMonthly');
    // Ignored outside a credit purchase.
    expect(keysOf({ purchaseMode: 'cash', financeType: 'lease' })).not.toContain('leaseMonthly');
  });

  it('moves the kilometres driven and the tires', () => {
    expect(keysOf({})).toEqual(expect.arrayContaining(['personalKmDaily', 'tireSetCost']));
    expect(keysOf({ operationMode: 'uber-breakeven' })).toEqual(
      expect.arrayContaining(['personalKmDaily', 'tireSetCost']),
    );
  });

  it('moves the insurance input that the insurance mode actually uses', () => {
    const fixed = keysOf({ insuranceMode: 'fixed' });
    expect(fixed).toContain('monthlyInsurance');
    expect(fixed).not.toContain('insurancePctOfValue');
    const pct = keysOf({ insuranceMode: 'pctOfValue' });
    expect(pct).toContain('insurancePctOfValue');
    expect(pct).not.toContain('monthlyInsurance');
  });
});

describe('sensitivity', () => {
  it('measures break-even trips in Uber mode, ranked by swing', () => {
    const rows = sensitivity(UBER_INPUTS);
    expect(rows.map((r) => r.key)).toEqual(expect.arrayContaining(['avgFare', 'resicoRate']));
    expect(rows.every((r) => r.metricUnit === 'viajes')).toBe(true);
    for (let i = 1; i < rows.length; i++)
      expect(rows[i - 1].range).toBeGreaterThanOrEqual(rows[i].range);
  });

  it('reports each swing relative to the base case', () => {
    const base = calculate(UBER_INPUTS).breakEvenTrips;
    const fare = sensitivity(UBER_INPUTS).find((r) => r.key === 'avgFare');
    const lo = calculate({
      ...UBER_INPUTS,
      avgFare: UBER_INPUTS.avgFare * 0.8,
    }).breakEvenTrips;
    const hi = calculate({
      ...UBER_INPUTS,
      avgFare: UBER_INPUTS.avgFare * 1.2,
    }).breakEvenTrips;
    // A higher fare means fewer trips, so the low end of the bar is the +20% case.
    expect(fare.low).toBeCloseTo(hi - base, 9);
    expect(fare.high).toBeCloseTo(lo - base, 9);
    expect(fare.range).toBeCloseTo(lo - hi, 9);
  });

  it('measures net project cost in MXN by default, since the car is not used for Uber', () => {
    const rows = sensitivity(DEFAULT_INPUTS);
    expect(rows.every((r) => r.metricUnit === 'MXN')).toBe(true);
    expect(rows[0].range).toBeGreaterThan(0);
    // The kilometres driven are the biggest controllable driver of the cost of owning.
    const km = rows.find((r) => r.key === 'personalKmDaily');
    expect(km.range).toBeGreaterThan(0);
    expect(rows.find((r) => r.key === 'tireSetCost').range).toBeGreaterThan(0);
  });

  it('leaves out what cannot move the result', () => {
    const keysMoved = (o) => sensitivity({ ...DEFAULT_INPUTS, ...o }).map((r) => r.key);
    expect(keysMoved({ purchaseMode: 'cash' })).not.toContain('interestRate');
    const lease = keysMoved({ financeType: 'lease' });
    expect(lease).toContain('leaseMonthly');
    for (const k of ['carPrice', 'depreciationRate', 'salesFactor']) expect(lease).not.toContain(k);
    expect(keysMoved({ vehicleCondition: 'used' })).toContain('usedDepreciationRate');
    for (const row of sensitivity(DEFAULT_INPUTS)) expect(row.range).toBeGreaterThan(0);
  });

  it('shows an insurance swing when insurance is a % of the value', () => {
    const rows = sensitivity({ ...DEFAULT_INPUTS, insuranceMode: 'pctOfValue' });
    expect(rows.find((r) => r.key === 'insurancePctOfValue').range).toBeGreaterThan(0);
  });
});
