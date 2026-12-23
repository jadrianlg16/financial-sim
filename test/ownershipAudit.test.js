// Cases worked out outside the model (a month-by-month ledger, checked by hand), so
// they do not repeat its own formulas.
import { describe, expect, it } from 'vitest';
import { calculate } from '../src/domain/calculate.js';
import { DEFAULT_INPUTS } from '../src/domain/defaults.js';

const YEAR = 2026;
const run = (overrides) =>
  calculate({ ...DEFAULT_INPUTS, carYear: YEAR, ...overrides }, { year: YEAR });

/** Present value of the payments one by one, each at its month. */
const pvOf = (payments, monthlyRate) =>
  payments.reduce((sum, p, k) => sum + p / (1 + monthlyRate) ** (k + 1), 0);

describe('balloon loan', () => {
  const R = run({ financeType: 'balloon' });
  const payments = Array(48).fill(R.monthlyPayment);
  payments[47] += R.balloonAmount;

  it('counts the final payment in the CAT', () => {
    const monthly = (1 + R.cat) ** (1 / 12) - 1;
    expect(pvOf(payments, monthly)).toBeCloseTo(R.financed - R.openingFee, 2);
    // A CAT below the loan's own rate is impossible once there is an opening fee.
    expect(R.cat).toBeGreaterThan(R.ear);
    expect(R.cat).toBeCloseTo(0.1538, 4);
  });

  it('counts the final payment when comparing with paying cash', () => {
    const monthly = 1.105 ** (1 / 12) - 1;
    const financed = R.cashPaid + R.openingFee + pvOf(payments, monthly);
    expect(R.financeVsCashPV).toBeCloseTo(279900 - financed, 2);
    // Borrowing at 13.5% while the money earns 10.5% can never pay off.
    expect(R.financeVsCashPV).toBeLessThan(0);
  });

  it('has a CAT of zero only when it is really free', () => {
    const free = run({ financeType: 'balloon', interestRate: 0, openingFeePct: 0 });
    expect(free.cat).toBeCloseTo(0, 6);
    expect(run({ financeType: 'balloon', interestRate: 0 }).cat).toBeGreaterThan(0.005);
  });
});

describe('trade-in', () => {
  it('costs the same as handing over its value in cash', () => {
    const cash = run({ purchaseMode: 'cash' });
    const swap = run({ purchaseMode: 'cash', tradeInValue: 100000 });
    expect(swap.upfrontCash).toBe(cash.upfrontCash - 100000);
    for (const key of ['tcoTotal', 'totalProjectCost', 'pvLifetimeCost', 'eac', 'costPerKm'])
      expect(swap[key]).toBeCloseTo(cash[key], 6);
    // The year-by-year position of the Comparar chart ends in the same place.
    expect(swap.cashflow.at(-1).cumCosts).toBeCloseTo(cash.cashflow.at(-1).cumCosts, 6);
  });

  it('has to be earned back for the car to pay for itself', () => {
    const uber = { purchaseMode: 'cash', operationMode: 'uber-breakeven' };
    const swap = run({ ...uber, tradeInValue: 100000 });
    const cash = run(uber);
    for (const key of ['breakEvenTrips', 'netProjectResult', 'npvProject'])
      expect(swap[key]).toBeCloseTo(cash[key], 6);
    expect(swap.netProjectResult).toBeCloseTo(swap.cumRevenue - swap.tcoTotal, 6);
  });

  it('never leaves a down payment above what is still owed', () => {
    for (const downPaymentMode of ['percent', 'fixed']) {
      const R = run({ tradeInValue: 250000, downPaymentMode });
      expect(R.cashPaid).toBe(29900);
      expect(R.financed).toBe(0);
    }
  });

  it('is ignored by a lease', () => {
    const lease = { financeType: 'lease' };
    expect(run({ ...lease, tradeInValue: 90000 }).tcoTotal).toBe(run(lease).tcoTotal);
  });
});

describe('electric car on a working day', () => {
  it('checks the range against a day with a shift, not the monthly average', () => {
    const ev = {
      operationMode: 'uber-breakeven',
      vehicleType: 'electric',
      workDaysPerMonth: 15,
    };
    const R = run(ev);
    expect(R.workdayKm).toBeCloseTo(40 + R.uberMonthlyKm / 15, 9);
    expect(R.workdayKm).toBeGreaterThan(R.totalDailyKm);
    expect(R.chargingHoursPerDay).toBeCloseTo(R.workdayKm / 6 / 7, 9);
    // A battery that covers the average day but not the shift is not enough.
    const between = (R.workdayKm + R.totalDailyKm) / 2;
    const short = run({ ...ev, batteryCapacityKwh: between / 6 / 0.9 });
    expect(short.evRangeShortfall).toBe(true);
    expect(short.feasible).toBe(false);
  });

  it('uses the personal km when the car is not driven for Uber', () => {
    const R = run({ vehicleType: 'electric' });
    expect(R.workdayKm).toBe(40);
    expect(R.totalDailyKm).toBeCloseTo(40, 9);
  });
});

describe('edge values', () => {
  it('stays finite with free maintenance, one-month terms and a zero rate', () => {
    const uber = { operationMode: 'uber-breakeven' };
    const free = run({ ...uber, annualMaintenance: 0, tireSetCost: 0 });
    expect(free.wearMultiplier).toBe(1);
    const month = run({ loanMonths: 1, interestRate: 0, openingFeePct: 0 });
    expect(month.monthlyPayment).toBeCloseTo(223920, 6);
    expect(month.totalInterest).toBeCloseTo(0, 6);
    expect(month.cat).toBeCloseTo(0, 6);
  });
});
