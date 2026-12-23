import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_INPUTS } from '../src/domain/defaults.js';
import {
  MC_VARIATIONS,
  randomNormal,
  runMonteCarlo,
  variationsFor,
} from '../src/domain/monteCarlo.js';
import { seededRng } from './helpers/rng.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('randomNormal', () => {
  it('draws from the injected generator with roughly the requested mean and spread', () => {
    const rng = seededRng(1);
    const xs = Array.from({ length: 20000 }, () => randomNormal(10, 2, rng));
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
    expect(mean).toBeCloseTo(10, 1);
    expect(sd).toBeCloseTo(2, 1);
  });
});

describe('MC_VARIATIONS', () => {
  it('lists 17 distinct scenario inputs, each with a spread to show on screen', () => {
    const keys = MC_VARIATIONS.map((v) => v.key);
    expect(new Set(keys).size).toBe(17);
    for (const v of MC_VARIATIONS) {
      expect(DEFAULT_INPUTS).toHaveProperty(v.key);
      expect(v.spread).toMatch(/^±/);
      expect((v.rel != null) !== (v.abs != null)).toBe(true);
    }
  });
});

describe('MC_VARIATIONS for the cost of owning', () => {
  it('varies the tires and both ways of pricing the insurance', () => {
    const keys = MC_VARIATIONS.map((v) => v.key);
    expect(keys).toEqual(expect.arrayContaining(['tireSetCost', 'monthlyInsurance']));
    // Insurance as a % of the value is what the car presets use; if it did not
    // vary, their uncertainty band would be artificially narrow.
    expect(keys).toContain('insurancePctOfValue');
  });
});

describe('runMonteCarlo', () => {
  it('is reproducible for a given seed and uses only the injected generator', () => {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random must not be called when rng is injected');
    });
    const a = runMonteCarlo(DEFAULT_INPUTS, 500, { rng: seededRng(42) });
    const b = runMonteCarlo(DEFAULT_INPUTS, 500, { rng: seededRng(42) });
    const c = runMonteCarlo(DEFAULT_INPUTS, 500, { rng: seededRng(43) });
    expect(a).toEqual(b);
    expect(c).not.toEqual(a);
  });

  it('summarizes the runs as ordered percentiles and a complete histogram', () => {
    const mc = runMonteCarlo(DEFAULT_INPUTS, 1000, { rng: seededRng(7) });
    expect(mc.iterations).toBe(1000);
    expect(mc.feasibleRate).toBeGreaterThan(0);
    expect(mc.feasibleRate).toBeLessThanOrEqual(1);
    for (const m of [mc.be, mc.fp, mc.net]) {
      expect(m.p10).toBeLessThanOrEqual(m.p50);
      expect(m.p50).toBeLessThanOrEqual(m.p90);
    }
    expect(mc.hist).toHaveLength(24);
    expect(mc.hist.reduce((a, h) => a + h.count, 0)).toBe(1000);
  });

  it('pins a seeded run of the default scenario (guards the order of random draws)', () => {
    // The default is owning the car: no trips, so the result is the net cost.
    const mc = runMonteCarlo(DEFAULT_INPUTS, 1000, { rng: seededRng(2026), year: 2026 });
    expect(mc.feasibleRate).toBe(1);
    expect(mc.be).toEqual({ p10: 0, p50: 0, p90: 0, mean: 0 });
    expect(mc.net.p10).toBeCloseTo(-541889.83, 2);
    expect(mc.net.p50).toBeCloseTo(-501225.09, 2);
    expect(mc.net.p90).toBeCloseTo(-453303.66, 2);
    expect(mc.totalLossProb).toBeCloseTo(1 - (1 - 0.015) ** 4, 12);
    // The cost of owning is that same result seen as a cost, and it is what the
    // histogram shows: one bar at "0 trips" would say nothing.
    expect(mc.cost.p50).toBeCloseTo(-mc.net.p50, -3);
    expect(mc.cost.mean).toBeCloseTo(-mc.net.mean, 4);
    expect(mc.hist[0].rangeLabel).toBeGreaterThan(100000);
    expect(mc.hist.filter((h) => h.count > 0).length).toBeGreaterThan(5);
  });

  it('varies the depreciation rate a used car really uses', () => {
    const used = {
      ...DEFAULT_INPUTS,
      vehicleCondition: 'used',
      purchaseMode: 'cash',
      theftLossProbAnnual: 0,
      salesFactor: 0.3, // held near its floor so only depreciation spreads the resale
    };
    const spread = (o) => {
      const { fp } = runMonteCarlo({ ...used, ...o }, 1000, { rng: seededRng(5), year: 2026 });
      return (fp.p90 - fp.p10) / fp.p50;
    };
    const wide = spread({ usedDepreciationRate: 0.25 });
    expect(wide).toBeGreaterThan(spread({ usedDepreciationRate: 0.05 }));
  });

  it('lists only the variations that apply to the scenario', () => {
    const keys = (o) => variationsFor({ ...DEFAULT_INPUTS, ...o }).map((v) => v.key);
    expect(keys({})).not.toContain('avgFare');
    expect(keys({})).toContain('fuelPrice');
    expect(keys({})).not.toContain('insurancePctOfValue');
    expect(keys({ operationMode: 'uber-breakeven' })).toContain('avgFare');
    const ev = keys({ vehicleType: 'electric', insuranceMode: 'pctOfValue' });
    expect(ev).toEqual(expect.arrayContaining(['electricityPrice', 'insurancePctOfValue']));
    expect(ev).not.toContain('fuelPrice');
    expect(keys({ financeType: 'lease' })).not.toContain('salesFactor');
  });

  it('pins a seeded run of the Uber break-even scenario', () => {
    const uber = {
      ...DEFAULT_INPUTS,
      operationMode: 'uber-breakeven',
      monthlyInsurance: 2000,
      miscellaneous: 2000,
    };
    const mc = runMonteCarlo(uber, 1000, { rng: seededRng(2026), year: 2026 });
    expect(mc.feasibleRate).toBe(1);
    expect(mc.be.p10).toBeCloseTo(142.7032, 4);
    expect(mc.be.p50).toBeCloseTo(176.6501, 4);
    expect(mc.be.p90).toBeCloseTo(219.9009, 4);
    expect(mc.totalLossProb).toBeCloseTo(1 - (1 - 0.015) ** 4, 12);
  });

  it('turns the total-loss risk off for a lease or a zero probability', () => {
    const lease = { ...DEFAULT_INPUTS, financeType: 'lease' };
    expect(runMonteCarlo(lease, 10, { rng: seededRng(1) }).totalLossProb).toBe(0);
    const noRisk = { ...DEFAULT_INPUTS, theftLossProbAnnual: 0 };
    expect(runMonteCarlo(noRisk, 10, { rng: seededRng(1) }).totalLossProb).toBe(0);
  });

  it('caps the cumulative write-off risk and lowers the liquidation value', () => {
    // 1 − (1 − 0.5)^6 ≈ 98%, capped at 95% cumulative.
    const risky = {
      ...DEFAULT_INPUTS,
      theftLossProbAnnual: 0.5,
      horizonYears: 6,
      purchaseMode: 'cash',
    };
    const safe = { ...risky, theftLossProbAnnual: 0 };
    const withLoss = runMonteCarlo(risky, 2000, { rng: seededRng(9) });
    const without = runMonteCarlo(safe, 2000, { rng: seededRng(9) });
    expect(withLoss.totalLossProb).toBe(0.95);
    expect(withLoss.fp.p50).toBeLessThan(without.fp.p50);
  });
});
