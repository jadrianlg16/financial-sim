import { describe, expect, it } from 'vitest';
import { calculate } from '../src/domain/calculate.js';
import { DEFAULT_INPUTS } from '../src/domain/defaults.js';
import { pmt } from '../src/domain/finance.js';

const YEAR = 2026;
const run = (overrides = {}) =>
  calculate({ ...DEFAULT_INPUTS, carYear: YEAR, ...overrides }, { year: YEAR });

// What the app opened with before owning the car became the default: Uber
// break-even, a commercial policy, 20 km a day of personal use and no separate
// tire cost. The Uber tests below pin these values so they keep proving that the
// ride-hailing equations did not change when the default scenario did.
const FORMER_UBER_DEFAULTS = {
  operationMode: 'uber-breakeven',
  monthlyInsurance: 2000,
  miscellaneous: 2000,
  personalKmDaily: 20,
  tireSetCost: 0,
};
const runUber = (overrides = {}) => run({ ...FORMER_UBER_DEFAULTS, ...overrides });
// The same, with this car's tire cost kept (the former defaults had none).
const runUberCar = (overrides = {}) => run({ operationMode: 'uber-breakeven', ...overrides });

describe('calculate(DEFAULT_INPUTS)', () => {
  const R = run();

  it('opens on the cost of owning the car, with no ride-hailing', () => {
    expect(DEFAULT_INPUTS.operationMode).toBe('no-uber');
    expect(R.isUberMode).toBe(false);
    expect(R.breakEvenTrips).toBe(0);
    expect(R.monthlyData).toBe(0);
    expect(R.oneTimeUberCosts).toBe(0);
    expect(R.feasible).toBe(true);
  });

  it('pays the price minus a 20% down payment, with no Uber paperwork on day one', () => {
    expect(R.cashPaid).toBeCloseTo(55980, 6);
    expect(R.financed).toBeCloseTo(223920, 6);
    expect(R.openingFee).toBeCloseTo(4478.4, 6);
    expect(R.upfrontCash).toBeCloseTo(55980 + 4478.4, 6);
    expect(R.monthlyPayment).toBeCloseTo(pmt(223920, 0.135, 48), 9);
  });

  it('drives 40 km a day and prices the tires apart from the services', () => {
    expect(R.personalMonthlyKm).toBe(1200);
    expect(R.serviceCostPerKm).toBeCloseTo(8000 / 20000, 12);
    expect(R.tireCostPerKm).toBeCloseTo(9000 / 50000, 12);
    expect(R.maintCostPerKm).toBeCloseTo(0.4 + 0.18, 12);
    expect(R.monthlyMaint).toBeCloseTo(1200 * 0.58, 9);
  });

  it('adds up the monthly cost it reports', () => {
    const lines =
      R.monthlyFuel +
      R.monthlyIns +
      R.monthlyRefrendo +
      R.monthlyMaint +
      R.monthlyCarWash +
      R.monthlyMisc +
      R.monthlyOwnershipExtras;
    expect(R.monthlyOpCosts).toBeCloseTo(lines, 9);
    expect(R.monthlyTotalOperative).toBeCloseTo(R.monthlyPayment + lines, 9);
    expect(R.monthlyIns).toBe(1250);
    expect(R.monthlyMisc).toBe(800);
    expect(R.monthlyOwnershipExtras).toBe(0);
  });

  it('reports the net cost of owning it', () => {
    expect(R.totalProjectCost).toBeCloseTo(R.totalSpentGross - R.terminalRecovery, 6);
    expect(R.tcoTotal).toBe(R.totalProjectCost);
    expect(R.netProjectResult).toBeCloseTo(-R.totalProjectCost, 6);
    expect(R.costPerKm).toBeCloseTo(R.tcoTotal / (1200 * 12 * 4), 9);
  });
});

describe('calculate() in Uber break-even mode with the former defaults', () => {
  const R = runUber();

  it('finances the price minus a 20% down payment', () => {
    expect(R.cashPaid).toBeCloseTo(55980, 6);
    expect(R.financed).toBeCloseTo(223920, 6);
    expect(R.openingFee).toBeCloseTo(4478.4, 6);
    expect(R.upfrontCash).toBeCloseTo(55980 + 4478.4 + 400 + 900, 6);
    expect(R.monthlyPayment).toBeCloseTo(pmt(223920, 0.135, 48), 9);
    expect(R.monthlyPayment).toBeCloseTo(6062.93, 2);
  });

  it('solves break-even from the net contribution of one trip', () => {
    expect(R.breakEvenTrips).toBeCloseTo(155.94, 2);
    expect(R.breakEvenTrips * R.netContributionPerTrip).toBeCloseTo(R.fixedMonthlyCosts, 6);
    expect(R.hoursPerDay).toBeCloseTo(R.breakEvenTrips / 22 / 3, 9);
    expect(R.uberMonthlyKm).toBeCloseTo(R.breakEvenTrips * 8, 9);
    expect(R.feasible).toBe(true);
  });

  it('keeps the project totals consistent with each other', () => {
    expect(R.totalProjectCost).toBeCloseTo(R.totalSpentGross - R.terminalRecovery, 6);
    expect(R.netProjectResult).toBeCloseTo(
      R.cumRevenue + R.terminalRecovery - R.totalSpentGross,
      6,
    );
    expect(R.terminalRecovery).toBeCloseTo(R.actualSalePrice - R.remainingDebt, 6);
    expect(R.valueAtEnd).toBeCloseTo(279900 * 0.8 ** 4, 6);
  });

  it('reports the economic metrics', () => {
    expect(R.npvProject).toBeCloseTo(3670.75, 2);
    expect(R.irrProject).toBeCloseTo(0.1211, 4);
    expect(R.eac).toBeCloseTo(188758.54, 2);
    expect(R.costPerKm).toBeCloseTo(8.16, 2);
    // CAT includes the opening fee, so it sits above the effective annual rate.
    expect(R.cat).toBeGreaterThan(R.ear);
    expect(R.ear).toBeCloseTo((1 + 0.135 / 12) ** 12 - 1, 12);
  });

  it('labels the cash flow by calendar year, starting at the reference year', () => {
    expect(R.cashflow.map((c) => c.year)).toEqual([2026, 2027, 2028, 2029]);
  });
});

describe('calculate() across modes', () => {
  it('has no break-even and no ride-hailing costs without Uber', () => {
    const R = run({ operationMode: 'no-uber' });
    expect(R.isUberMode).toBe(false);
    expect(R.breakEvenTrips).toBe(0);
    expect(R.monthlyData).toBe(0);
    expect(R.oneTimeUberCosts).toBe(0);
    expect(R.feasible).toBe(true);
  });

  it('adds the profit target to the costs to cover', () => {
    const base = runUber();
    const target = runUber({ operationMode: 'uber-target-profit', monthlyProfitTarget: 5000 });
    expect(target.fixedMonthlyCosts - base.fixedMonthlyCosts).toBeCloseTo(5000, 6);
    expect(target.breakEvenTrips).toBeGreaterThan(base.breakEvenTrips);
  });

  it('treats a lease as rent: nothing financed, nothing to resell', () => {
    const R = run({ financeType: 'lease' });
    expect(R.isLease).toBe(true);
    expect(R.owned).toBe(false);
    expect(R.financed).toBe(0);
    expect(R.monthlyPayment).toBe(DEFAULT_INPUTS.leaseMonthly);
    expect(R.valueAtEnd).toBe(0);
    expect(R.terminalRecovery).toBe(0);
  });

  it('has no monthly payment when paid in cash', () => {
    const R = run({ purchaseMode: 'cash' });
    expect(R.financed).toBe(0);
    expect(R.monthlyPayment).toBe(0);
    expect(R.cashPaid).toBe(DEFAULT_INPUTS.carPrice);
  });

  it('marks the plan infeasible when every trip loses money', () => {
    const R = runUber({ avgFare: 40, uberCommission: 0.4, uberKmPerTrip: 16 });
    expect(R.netContributionPerTrip).toBeLessThan(0);
    expect(R.breakEvenTrips).toBe(Infinity);
    expect(R.feasible).toBe(false);
  });

  it('flags an EV whose daily distance exceeds its usable range', () => {
    const R = runUber({
      vehicleType: 'electric',
      batteryCapacityKwh: 20,
      kmPerKwh: 5,
      uberKmPerTrip: 20,
    });
    expect(R.dailyRangeKm).toBeCloseTo(20 * 0.9 * 5, 9);
    expect(R.evRangeShortfall).toBe(true);
    expect(R.feasible).toBe(false);
  });

  it('keeps debt alive when the loan outlives the horizon', () => {
    const R = run({ loanMonths: 72, horizonYears: 2 });
    expect(R.remainingDebt).toBeGreaterThan(0);
    expect(R.remainingDebt).toBeCloseTo(R.amortRows[23].balance, 9);
  });

  it('survives malformed numbers without spreading NaN', () => {
    const R = run({ carPrice: 'abc', horizonYears: null, kmpl: 0 });
    expect(Number.isFinite(R.totalProjectCost)).toBe(true);
    expect(R.cashflow).toHaveLength(1);
  });
});

describe('calculate() tires', () => {
  it('turns a set of tires into a cost per km on top of the services', () => {
    const R = run({ annualMaintenance: 10000, tireSetCost: 20000, tireLifeKm: 40000 });
    expect(R.serviceCostPerKm).toBeCloseTo(0.5, 12);
    expect(R.tireCostPerKm).toBeCloseTo(0.5, 12);
    expect(R.maintCostPerKm).toBeCloseTo(1, 12);
    // Same km, same services: only the tires differ between these two cars.
    const cheap = run({ tireSetCost: 9000, tireLifeKm: 50000 });
    const sporty = run({ tireSetCost: 34000, tireLifeKm: 25000 });
    expect(sporty.monthlyMaint / cheap.monthlyMaint).toBeCloseTo((0.4 + 1.36) / (0.4 + 0.18), 9);
  });

  it('charges no tires for a life of 0 km or a free set', () => {
    expect(run({ tireLifeKm: 0 }).tireCostPerKm).toBe(0);
    expect(run({ tireSetCost: 0 }).tireCostPerKm).toBe(0);
    expect(run({ tireLifeKm: 0 }).maintCostPerKm).toBeCloseTo(0.4, 12);
  });

  it('wears an Uber km like any other maintenance, tires included', () => {
    const R = runUberCar({ tireSetCost: 9000, tireLifeKm: 50000, uberWearFactor: 0.3 });
    expect(R.maintCostPerUberKm).toBeCloseTo((0.4 + 0.18) * 1.3, 12);
  });
});

// Parking, tolls and the emissions inspection used to hide in 'miscellaneous'.
describe('calculate() ownership extras', () => {
  const extras = { parkingMonthly: 1000, tollsMonthly: 500, verificationAnnual: 1200 };

  it('prorates the yearly inspection and adds it to the monthly cost', () => {
    const base = run();
    const R = run(extras);
    expect(R.monthlyParking).toBe(1000);
    expect(R.monthlyTolls).toBe(500);
    expect(R.monthlyVerification).toBeCloseTo(100, 12);
    expect(R.monthlyOwnershipExtras).toBeCloseTo(1600, 12);
    expect(R.monthlyOpCosts - base.monthlyOpCosts).toBeCloseTo(1600, 9);
    expect(R.monthlyTotalOperative - base.monthlyTotalOperative).toBeCloseTo(1600, 9);
  });

  it('flows into the first year of the cash flow and the net cost', () => {
    const base = run();
    const R = run(extras);
    // Year 1 has no inflation, so "other" grows by exactly 12 months of extras.
    expect(R.cashflow[0].cOther - base.cashflow[0].cOther).toBeCloseTo(1600 * 12, 0);
    expect(R.totalProjectCost).toBeGreaterThan(base.totalProjectCost + 1600 * 12 * 4 - 1);
  });

  it('counts as a fixed cost the Uber break-even has to cover', () => {
    const base = runUberCar();
    const R = runUberCar(extras);
    expect(R.fixedMonthlyCosts - base.fixedMonthlyCosts).toBeCloseTo(1600, 9);
    expect(R.breakEvenTrips).toBeGreaterThan(base.breakEvenTrips);
  });

  it('ignores negative or malformed amounts', () => {
    const R = run({ parkingMonthly: -500, tollsMonthly: 'abc', verificationAnnual: null });
    expect(R.monthlyOwnershipExtras).toBe(0);
  });
});
