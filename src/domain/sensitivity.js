import { calculate } from './calculate.js';

/**
 * Variables the sensitivity analysis moves, and by how much (±delta). Each one is
 * the input the model really reads in this scenario: the energy ones depend on the
 * powertrain, the tax on the regime, the depreciation on new or used, and without
 * Uber the per-trip income ones are left out.
 */
export function buildSensKeys(inputs) {
  const isLease = inputs.purchaseMode === 'credit' && inputs.financeType === 'lease';
  const isUsed = inputs.vehicleCondition === 'used';
  const byRegime = inputs.taxRegime === 'gross' || inputs.taxRegime === 'net';
  const keys = [
    { key: 'avgFare', label: 'Tarifa por viaje', delta: 0.2, uberOnly: true },
    { key: 'uberCommission', label: 'Comisión Uber', delta: 0.2, uberOnly: true },
    {
      key: byRegime ? 'taxRate' : 'resicoRate',
      label: 'Impuestos',
      delta: 0.2,
      uberOnly: true,
    },
    { key: 'uberKmPerTrip', label: 'Km por viaje', delta: 0.2, uberOnly: true },
    { key: 'interestRate', label: 'Tasa de interés', delta: 0.2 },
    { key: 'carPrice', label: 'Precio del auto', delta: 0.15 },
    // The premium that drives the cost depends on the insurance mode: moving the
    // monthly amount would do nothing when insurance is a % of the car's value.
    inputs.insuranceMode === 'pctOfValue'
      ? { key: 'insurancePctOfValue', label: 'Seguro', delta: 0.25 }
      : { key: 'monthlyInsurance', label: 'Seguro', delta: 0.25 },
    { key: 'annualMaintenance', label: 'Mantenimiento', delta: 0.3 },
    { key: 'personalKmDaily', label: 'Km que manejas', delta: 0.3 },
    { key: 'tireSetCost', label: 'Llantas', delta: 0.3 },
    { key: 'monthlyRefrendo', label: 'Refrendo', delta: 0.3 },
    { key: 'miscellaneous', label: 'Misceláneos', delta: 0.4 },
    {
      key: isUsed ? 'usedDepreciationRate' : 'depreciationRate',
      label: 'Depreciación',
      delta: 0.25,
    },
    { key: 'salesFactor', label: 'Factor de venta', delta: 0.15 },
  ];
  if (isLease) keys.push({ key: 'leaseMonthly', label: 'Renta mensual', delta: 0.15 });
  // Energy variables for the powertrain
  if (inputs.vehicleType === 'electric') {
    keys.push({ key: 'electricityPrice', label: 'Precio electricidad', delta: 0.2 });
    keys.push({ key: 'kmPerKwh', label: 'Rendimiento km/kWh', delta: 0.2 });
  } else if (inputs.vehicleType === 'diesel') {
    keys.push({ key: 'dieselPrice', label: 'Precio diésel', delta: 0.2 });
    keys.push({ key: 'kmpl', label: 'Rendimiento km/L', delta: 0.2 });
  } else if (inputs.vehicleType === 'hybrid') {
    keys.push({ key: 'fuelPrice', label: 'Combustible', delta: 0.2 });
    keys.push({ key: 'kmpl', label: 'Rendimiento km/L', delta: 0.2 });
    // Electricity only affects a PLUG-IN hybrid; otherwise the electric km does not apply.
    if (inputs.plugInHybrid) {
      keys.push({ key: 'electricityPrice', label: 'Precio electricidad', delta: 0.2 });
      keys.push({ key: 'kmPerKwh', label: 'Rendimiento km/kWh', delta: 0.2 });
    }
  } else {
    keys.push({ key: 'fuelPrice', label: 'Combustible', delta: 0.2 });
    keys.push({ key: 'kmpl', label: 'Rendimiento km/L', delta: 0.2 });
  }
  return inputs.operationMode === 'no-uber' ? keys.filter((k) => !k.uberOnly) : keys;
}

/**
 * Moves each variable ±delta on its own and measures the break-even (or the net
 * project cost without Uber); returns the variables sorted by impact. Variables
 * that do not move the result in this scenario (the loan rate of a car paid in cash,
 * the resale factor of a lease) are left out.
 */
export function sensitivity(inputs, { year } = {}) {
  const uber = inputs.operationMode !== 'no-uber';
  // In Uber mode we measure the break-even; without Uber, the net project cost.
  const metricOf = (scenario) => {
    const result = calculate(scenario, { year });
    return uber ? result.breakEvenTrips : result.totalProjectCost;
  };
  const base = metricOf(inputs);
  const metricUnit = uber ? 'viajes' : 'MXN';
  return buildSensKeys(inputs)
    .map(({ key, label, delta }) => {
      const lo = metricOf({ ...inputs, [key]: inputs[key] * (1 - delta) });
      const hi = metricOf({ ...inputs, [key]: inputs[key] * (1 + delta) });
      return {
        label,
        key,
        delta,
        metricUnit,
        low: Math.min(lo, hi) - base,
        high: Math.max(lo, hi) - base,
        range: Math.abs(hi - lo),
      };
    })
    .filter((row) => row.range > 1e-6)
    .sort((a, b) => b.range - a.range);
}
