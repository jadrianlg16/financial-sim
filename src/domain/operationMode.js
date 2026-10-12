// Assumptions that really change when the car is used for ride-hailing: the
// policy has to be commercial (more expensive) and the cushion for unexpected
// costs grows. Each pair is [private use, Uber use]; the first value is the
// default in DEFAULT_INPUTS.
export const UBER_ASSUMPTIONS = {
  monthlyInsurance: [1250, 2000],
  miscellaneous: [800, 2000],
};

/**
 * Switches the operation mode and moves the commercial-use assumptions with it.
 * Like the new/used switch in the sidebar, a value only moves while it still
 * holds the default of the mode being left, so numbers the user typed by hand
 * are kept. Switching between the two Uber modes moves nothing. It does not
 * mutate: it returns a new object.
 */
export function applyOperationModeTo(prev, mode) {
  const next = { ...prev, operationMode: mode };
  const toUber = mode !== 'no-uber';
  const wasUber = prev.operationMode !== 'no-uber';
  if (toUber !== wasUber) {
    for (const [key, [privateUse, uberUse]] of Object.entries(UBER_ASSUMPTIONS)) {
      if (prev[key] === (toUber ? privateUse : uberUse)) next[key] = toUber ? uberUse : privateUse;
    }
  }
  return next;
}
