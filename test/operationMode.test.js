import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS } from '../src/domain/defaults.js';
import { UBER_ASSUMPTIONS, applyOperationModeTo } from '../src/domain/operationMode.js';

describe('applyOperationModeTo', () => {
  it('starts from owning the car, with the private-use values of the Uber assumptions', () => {
    expect(DEFAULT_INPUTS.operationMode).toBe('no-uber');
    for (const [key, [privateUse]] of Object.entries(UBER_ASSUMPTIONS))
      expect(DEFAULT_INPUTS[key]).toBe(privateUse);
  });

  it('moves the commercial-use assumptions when entering an Uber mode', () => {
    for (const mode of ['uber-breakeven', 'uber-target-profit']) {
      const next = applyOperationModeTo(DEFAULT_INPUTS, mode);
      expect(next).toMatchObject({
        operationMode: mode,
        monthlyInsurance: 2000,
        miscellaneous: 2000,
      });
    }
  });

  it('moves them back when returning to owning the car', () => {
    const uber = applyOperationModeTo(DEFAULT_INPUTS, 'uber-breakeven');
    const back = applyOperationModeTo(uber, 'no-uber');
    expect(back).toEqual(DEFAULT_INPUTS);
  });

  it('keeps a value the user already edited', () => {
    const edited = { ...DEFAULT_INPUTS, monthlyInsurance: 1800 };
    const uber = applyOperationModeTo(edited, 'uber-breakeven');
    // The edited insurance stays; the untouched miscellaneous moves.
    expect(uber).toMatchObject({ monthlyInsurance: 1800, miscellaneous: 2000 });
    const home = applyOperationModeTo({ ...uber, miscellaneous: 2500 }, 'no-uber');
    // The edited miscellaneous stays; the insurance (1800) was not a default either.
    expect(home).toMatchObject({ monthlyInsurance: 1800, miscellaneous: 2500 });
  });

  it('moves nothing between the two Uber modes', () => {
    const uber = applyOperationModeTo(DEFAULT_INPUTS, 'uber-breakeven');
    const target = applyOperationModeTo(uber, 'uber-target-profit');
    expect(target).toEqual({ ...uber, operationMode: 'uber-target-profit' });
  });

  it('does not mutate its input', () => {
    const prev = { ...DEFAULT_INPUTS };
    applyOperationModeTo(prev, 'uber-breakeven');
    expect(prev).toEqual(DEFAULT_INPUTS);
  });
});
