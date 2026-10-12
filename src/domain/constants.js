// ============================================================================
// CAR PRESETS
// ----------------------------------------------------------------------------
// Besides price and efficiency, a preset can carry the assumptions that really
// set one car apart from another in the cost of owning it: how fast it loses
// value, what it costs to insure (as a yearly % of its value) and how expensive
// its servicing and its set of tires are. Without them every car shared the same
// 20% depreciation and the same flat insurance, so comparing a compact against a
// sports car gave a confidently wrong answer.
//
// Optional fields per preset:
//   dep          yearly depreciation rate (declining balance)
//   insPct       yearly full-coverage premium as a % of the car's value
//   maint        yearly servicing and consumables at 20,000 km (WITHOUT tires)
//   tireCost     cost of a set of 4 tires    tireKm   life of the set in km
//   mxAvailable  false = not sold new in Mexico (estimated price, see note)
//   note         where the price comes from / what is being assumed
//
// OFFICIAL PRICES checked on toyota.mx and mazda.mx on 2026-09-02. The km/l
// figures are REALISTIC mixed-use numbers, not the NOM laboratory figure (which
// overstates hybrids by about 30-40%); the official figure is in `note`.
// ============================================================================
export const CAR_PRESETS = {
  kia_k3: { name: 'KIA K3 Sedán', price: 279900, kmpl: 18.5, type: 'gasoline' },
  nissan_versa: { name: 'Nissan Versa Sense', price: 286900, kmpl: 17.0, type: 'gasoline' },
  chevrolet_aveo: { name: 'Chevrolet Aveo LS', price: 249900, kmpl: 16.5, type: 'gasoline' },
  hyundai_i10: { name: 'Hyundai Grand i10 Sedán', price: 244900, kmpl: 19.0, type: 'gasoline' },
  toyota_yaris: { name: 'Toyota Yaris Sedán', price: 295900, kmpl: 18.0, type: 'gasoline' },
  suzuki_swift: { name: 'Suzuki Swift GLS', price: 259900, kmpl: 19.5, type: 'gasoline' },

  // --- Toyota hybrids sold in Mexico (official list price) ---
  corolla_hybrid: {
    name: 'Toyota Corolla LE HEV 2026',
    price: 524400,
    kmpl: 22.0,
    type: 'hybrid',
    plugInHybrid: false,
    dep: 0.15,
    insPct: 0.035,
    maint: 8000,
    tireCost: 9000,
    tireKm: 50000,
    mxAvailable: true,
    note: 'Precio de lista toyota.mx (LE HEV). XLE HEV: $576,400. Rendimiento oficial 31.3 km/l; aquí 22 km/l de uso real mixto.',
  },
  prius_hev: {
    name: 'Toyota Prius 2026 (HEV)',
    price: 525500,
    kmpl: 24.0,
    type: 'hybrid',
    plugInHybrid: false,
    dep: 0.15,
    insPct: 0.035,
    maint: 8000,
    tireCost: 9000,
    tireKm: 50000,
    mxAvailable: true,
    note: 'Precio de lista toyota.mx (Prius Base). Premium: $599,500. En México NO se vende el Prius Prime (PHEV); el único PHEV de Toyota MX es el RAV4 PHEV.',
  },
  mazda_mx5: {
    name: 'Mazda MX-5 i Sport 2026',
    price: 546900,
    kmpl: 14.0,
    type: 'gasoline',
    dep: 0.12,
    insPct: 0.045,
    maint: 11000,
    tireCost: 14000,
    tireKm: 40000,
    mxAvailable: true,
    note: 'Precio de lista mazda.mx (i Sport, manual). i Grand Touring/RF: $646,900. Rendimiento oficial 17.1 km/l; aquí 14 km/l de uso real.',
  },

  // --- Cars that Mexico does not sell new ---
  // The price is an ESTIMATE of the acquisition cost in Mexico (import or grey
  // market). Treat them as scenarios, not quotes.
  toyota_gr86: {
    name: 'Toyota GR86 (no se vende en MX · estimado)',
    price: 799000,
    kmpl: 10.5,
    type: 'gasoline',
    dep: 0.12,
    insPct: 0.05,
    maint: 12000,
    tireCost: 18000,
    tireKm: 35000,
    mxAvailable: false,
    note: 'ESTIMADO. Toyota México no lo vende: su línea GR es GR Yaris ($898,200) y GR Corolla ($975,000). Precio supuesto de importación/mercado gris.',
  },
  supra_20: {
    name: 'Toyota GR Supra 2.0 (nunca vendido en MX · estimado)',
    price: 1390000,
    kmpl: 11.5,
    type: 'gasoline',
    dep: 0.14,
    insPct: 0.05,
    maint: 22000,
    tireCost: 30000,
    tireKm: 28000,
    mxAvailable: false,
    note: 'ESTIMADO. Toyota México sólo ofreció el Supra 3.0 de 6 cilindros. Precio supuesto ≈ 17% abajo del 3.0, como el diferencial 2.0 vs 3.0 en EE.UU.',
  },
  supra_30_fe: {
    name: 'Toyota GR Supra 3.0 Final Edition 2026 (AGOTADO)',
    price: 1673200,
    kmpl: 9.5,
    type: 'gasoline',
    dep: 0.14,
    insPct: 0.05,
    maint: 22000,
    tireCost: 34000,
    tireKm: 25000,
    mxAvailable: false,
    note: 'Precio de lista real: $1,673,200 (manual) / $1,694,300 (automático). toyota.mx lo marca AGOTADO — es el cierre del modelo. Rendimiento oficial 12.3-14.5 km/l; aquí 9.5 km/l de uso real.',
  },
  prius_prime: {
    name: 'Toyota Prius Prime PHEV (no se vende en MX · estimado)',
    price: 640000,
    kmpl: 22.0,
    type: 'hybrid',
    plugInHybrid: true,
    kmPerKwh: 6.2,
    batteryCapacityKwh: 13.6,
    dep: 0.16,
    insPct: 0.035,
    maint: 8500,
    tireCost: 9500,
    tireKm: 50000,
    mxAvailable: false,
    note: 'ESTIMADO. No está en el catálogo de Toyota México (sólo el Prius HEV). Precio supuesto ≈ +22% sobre el Prius HEV, como el diferencial PHEV en EE.UU.',
  },

  mg_zs_ev: {
    name: 'MG ZS EV',
    price: 569900,
    kmpl: null,
    type: 'electric',
    kmPerKwh: 5.8,
    batteryCapacityKwh: 50.3,
  },
  used_versa_20: {
    name: 'Nissan Versa 2020 (usado)',
    price: 195000,
    kmpl: 17.0,
    type: 'gasoline',
    condition: 'used',
    year: 2020,
    odometerKm: 80000,
  },
  used_aveo_19: {
    name: 'Chevrolet Aveo 2019 (usado)',
    price: 145000,
    kmpl: 16.0,
    type: 'gasoline',
    condition: 'used',
    year: 2019,
    odometerKm: 95000,
  },
  used_sentra_21: {
    name: 'Nissan Sentra 2021 (usado)',
    price: 265000,
    kmpl: 16.5,
    type: 'gasoline',
    condition: 'used',
    year: 2021,
    odometerKm: 60000,
  },
  custom: {
    name: '— Personalizado / Mi auto actual —',
    price: 250000,
    kmpl: 17.0,
    type: 'gasoline',
  },
};
export const CITY_PRESETS = {
  mty: { name: 'Monterrey', fare: 140, fuel: 24.5, electricity: 4.2 },
  cdmx: { name: 'Ciudad de México', fare: 165, fuel: 23.8, electricity: 3.9 },
  gdl: { name: 'Guadalajara', fare: 135, fuel: 24.1, electricity: 4.0 },
  qro: { name: 'Querétaro', fare: 138, fuel: 24.0, electricity: 4.1 },
  pue: { name: 'Puebla', fare: 118, fuel: 23.9, electricity: 4.0 },
  tij: { name: 'Tijuana', fare: 150, fuel: 24.7, electricity: 4.3 },
};
export const VEHICLE_TYPES = {
  gasoline: { label: 'Gasolina' },
  diesel: { label: 'Diésel' },
  hybrid: { label: 'Híbrido' },
  electric: { label: 'Eléctrico' },
};
export const SCENARIO_COLORS = [
  '#b8431f',
  '#2f6a3b',
  '#1f4d8a',
  '#a87819',
  '#6b3d8a',
  '#8a2727',
  '#0e6b6b',
];
