import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCarPresetTo, applyConditionTo, cloneInputs } from '../src/domain/compare.js';
import { CAR_PRESETS } from '../src/domain/constants.js';
import { DEFAULT_INPUTS } from '../src/domain/defaults.js';
import { OPTIONS } from '../src/domain/inputSchema.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('applyCarPresetTo', () => {
  it('applies a used preset with used-car assumptions', () => {
    const next = applyCarPresetTo({ ...DEFAULT_INPUTS, repairReserveAnnual: 0 }, 'used_versa_20');
    expect(next).toMatchObject({
      carPreset: 'used_versa_20',
      carPrice: 195000,
      vehicleCondition: 'used',
      carYear: 2020,
      odometerKm: 80000,
      warrantyYearsRemaining: 0,
      repairReserveAnnual: 6000,
      interestRate: 0.16,
    });
  });

  it('restores new-car assumptions and dates a new car to the current year', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2029, 2, 1));
    const used = applyCarPresetTo(DEFAULT_INPUTS, 'used_aveo_19');
    const next = applyCarPresetTo(used, 'toyota_yaris');
    expect(next).toMatchObject({
      vehicleCondition: 'new',
      carYear: 2029,
      odometerKm: 0,
      warrantyYearsRemaining: 3,
      repairReserveAnnual: 0,
    });
  });

  it('keeps a custom car as typed and ignores unknown presets', () => {
    const custom = applyCarPresetTo({ ...DEFAULT_INPUTS, carPrice: 123456 }, 'custom');
    expect(custom.carPreset).toBe('custom');
    expect(custom.carPrice).toBe(123456);
    expect(applyCarPresetTo(DEFAULT_INPUTS, 'nope')).toBe(DEFAULT_INPUTS);
  });

  it('does not mutate its input', () => {
    const prev = { ...DEFAULT_INPUTS };
    applyCarPresetTo(prev, 'mg_zs_ev');
    expect(prev).toEqual(DEFAULT_INPUTS);
  });

  it("loads the car's own depreciation, insurance, servicing and tires", () => {
    expect(applyCarPresetTo(DEFAULT_INPUTS, 'mazda_mx5')).toMatchObject({
      carPrice: 546900,
      kmpl: 14,
      depreciationRate: 0.12,
      insuranceMode: 'pctOfValue',
      insurancePctOfValue: 0.045,
      annualMaintenance: 11000,
      tireSetCost: 14000,
      tireLifeKm: 40000,
    });
    // A performance car depreciates, insures and wears tires differently from a
    // hybrid compact: that is the point of carrying them in the preset.
    const hybrid = applyCarPresetTo(DEFAULT_INPUTS, 'corolla_hybrid');
    const supra = applyCarPresetTo(DEFAULT_INPUTS, 'supra_30_fe');
    expect(supra.tireSetCost / supra.tireLifeKm).toBeGreaterThan(
      3 * (hybrid.tireSetCost / hybrid.tireLifeKm),
    );
    expect(supra.insurancePctOfValue).toBeGreaterThan(hybrid.insurancePctOfValue);
  });

  it('leaves the assumptions alone for a preset that does not define them', () => {
    const next = applyCarPresetTo(DEFAULT_INPUTS, 'kia_k3');
    for (const key of [
      'depreciationRate',
      'insuranceMode',
      'insurancePctOfValue',
      'annualMaintenance',
      'tireSetCost',
      'tireLifeKm',
    ])
      expect(next[key]).toBe(DEFAULT_INPUTS[key]);
  });

  it('does not carry one car into the next: the order of the picks does not matter', () => {
    const direct = applyCarPresetTo(DEFAULT_INPUTS, 'kia_k3');
    for (const via of ['mazda_mx5', 'supra_30_fe', 'corolla_hybrid', 'used_aveo_19']) {
      const back = applyCarPresetTo(applyCarPresetTo(DEFAULT_INPUTS, via), 'kia_k3');
      expect(back).toEqual(direct);
    }
  });

  it('does not carry one car into the next through Personalizado either', () => {
    const direct = applyCarPresetTo(DEFAULT_INPUTS, 'kia_k3');
    for (const via of ['supra_30_fe', 'prius_prime']) {
      const custom = applyCarPresetTo(applyCarPresetTo(DEFAULT_INPUTS, via), 'custom');
      expect(applyCarPresetTo(custom, 'kia_k3')).toEqual(direct);
    }
  });

  it('keeps assumptions typed by hand when the next preset has none', () => {
    const mx5 = applyCarPresetTo(DEFAULT_INPUTS, 'mazda_mx5');
    const edited = { ...mx5, depreciationRate: 0.17, insurancePctOfValue: 0.06 };
    expect(applyCarPresetTo(edited, 'kia_k3')).toMatchObject({
      depreciationRate: 0.17,
      insuranceMode: 'pctOfValue',
      insurancePctOfValue: 0.06,
      tireSetCost: DEFAULT_INPUTS.tireSetCost,
    });
  });

  it('sets up a plug-in hybrid preset with its battery', () => {
    expect(applyCarPresetTo(DEFAULT_INPUTS, 'prius_prime')).toMatchObject({
      vehicleType: 'hybrid',
      plugInHybrid: true,
      kmPerKwh: 6.2,
      batteryCapacityKwh: 13.6,
    });
  });
});

describe('applyConditionTo', () => {
  it('moves the used-car assumptions and reverses them', () => {
    const used = applyConditionTo(DEFAULT_INPUTS, 'used');
    expect(used).toMatchObject({
      vehicleCondition: 'used',
      repairReserveAnnual: 6000,
      interestRate: 0.16,
      warrantyYearsRemaining: 0,
    });
    expect(applyConditionTo(used, 'new')).toEqual(DEFAULT_INPUTS);
  });

  it('keeps a rate and a reserve typed by hand', () => {
    const typed = { ...DEFAULT_INPUTS, interestRate: 0.19, repairReserveAnnual: 9000 };
    expect(applyConditionTo(typed, 'used')).toMatchObject({
      interestRate: 0.19,
      repairReserveAnnual: 9000,
    });
    const cheap = { ...DEFAULT_INPUTS, interestRate: 0.1 };
    expect(applyConditionTo(applyConditionTo(cheap, 'used'), 'new').interestRate).toBe(0.1);
    // Another used car keeps what was typed for the previous one.
    const used = { ...applyConditionTo(DEFAULT_INPUTS, 'used'), interestRate: 0.12 };
    expect(applyCarPresetTo({ ...used, repairReserveAnnual: 0 }, 'used_versa_20')).toMatchObject({
      interestRate: 0.12,
      repairReserveAnnual: 0,
    });
    // 16% on a new car was typed, not inherited from a used one.
    const sixteen = { ...DEFAULT_INPUTS, interestRate: 0.16 };
    expect(applyConditionTo(sixteen, 'new').interestRate).toBe(0.16);
  });
});

describe('CAR_PRESETS', () => {
  const withAssumptions = Object.entries(CAR_PRESETS).filter(([, c]) => c.insPct != null);

  it('gives every preset with ownership assumptions all of them', () => {
    expect(withAssumptions.length).toBeGreaterThanOrEqual(7);
    for (const [, c] of withAssumptions)
      for (const field of ['dep', 'insPct', 'maint', 'tireCost', 'tireKm'])
        expect(c[field]).toBeGreaterThan(0);
  });

  it('explains the price of a car that is not sold new in Mexico', () => {
    const notSold = Object.values(CAR_PRESETS).filter((c) => c.mxAvailable === false);
    expect(notSold.length).toBeGreaterThanOrEqual(1);
    for (const c of notSold) expect(c.note).toMatch(/ESTIMADO|AGOTADO/);
  });

  it('is accepted as a saved preset', () => {
    expect(OPTIONS.carPreset).toEqual(expect.arrayContaining(['mazda_mx5', 'prius_prime']));
  });
});

describe('cloneInputs', () => {
  it('returns an independent deep copy', () => {
    const copy = cloneInputs(DEFAULT_INPUTS);
    expect(copy).toEqual(DEFAULT_INPUTS);
    expect(copy).not.toBe(DEFAULT_INPUTS);
  });
});
