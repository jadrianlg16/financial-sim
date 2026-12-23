import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { BarChart3, Dice5 } from 'lucide-react';
import { Info } from './ui/Info.jsx';
import { TIPS } from '../content/tips.js';
import { fmtMXN, fmtN, fmtPct } from '../domain/format.js';
import { runMonteCarlo, variationsFor } from '../domain/monteCarlo.js';

const VARIATION_GROUPS = [
  ['income', 'Ingreso y plataforma'],
  ['energy', 'Energía (según el motor)'],
  ['costs', 'Costos recurrentes'],
  ['value', 'Valor del auto'],
];

const Kpi = ({ label, info, value, sub, accent, color }) => (
  <div className={`kpi${accent ? ' accent' : ''}`}>
    <div className="kpi-label">
      {label} {info && <Info text={info} />}
    </div>
    <div className="kpi-value mono" style={color ? { color } : undefined}>
      {value}
    </div>
    <div className="kpi-sub">{sub}</div>
  </div>
);
const signColor = (v) => (v >= 0 ? 'var(--pos)' : 'var(--neg)');

// Figures and histogram of a finished simulation, for the mode it was run in.
const Results = ({ results }) => {
  const { be, fp, net, cost, hist, iterations, totalLossProb, inputs } = results;
  const uber = inputs.operationMode !== 'no-uber';
  const isLease = inputs.purchaseMode === 'credit' && inputs.financeType === 'lease';
  const horizonMonths = inputs.horizonYears * 12;
  const liquidation = (
    <Kpi
      label="Liquidación esperada"
      info={TIPS.liquidation}
      value={fmtMXN(fp.p50)}
      color={signColor(fp.p50)}
      sub={`Pesimista ${fmtMXN(fp.p10)} · Optimista ${fmtMXN(fp.p90)}`}
    />
  );
  return (
    <>
      {uber ? (
        <div className="kpi-grid">
          <Kpi
            accent
            label="Probabilidad de éxito"
            value={fmtPct(results.feasibleRate, 1)}
            sub={`de ${fmtN(iterations)} simulaciones tu plan funciona`}
          />
          <Kpi
            label="Viajes/mes esperados"
            info="<strong>P50</strong> = el valor de en medio. <strong>P10–P90</strong> = rango donde cae el 80% de los casos."
            value={fmtN(be.p50, 0)}
            sub={`Optimista: ${fmtN(be.p10, 0)} · Pesimista: ${fmtN(be.p90, 0)}`}
          />
          {liquidation}
          <Kpi
            accent
            label="Resultado neto esperado"
            info={TIPS.netResult}
            value={fmtMXN(net.p50)}
            color={signColor(net.p50)}
            sub={`Pesimista ${fmtMXN(net.p10)} · Optimista ${fmtMXN(net.p90)}`}
          />
        </div>
      ) : (
        <div className="kpi-grid">
          <Kpi
            accent
            label="Costo total esperado"
            info={TIPS.tco}
            value={fmtMXN(cost.p50)}
            sub={`la mitad de ${fmtN(iterations)} simulaciones cuesta menos`}
          />
          <Kpi
            label="Rango probable"
            info="En 8 de cada 10 simulaciones el costo total cae entre estas dos cifras: <strong>P10</strong> (optimista) y <strong>P90</strong> (pesimista)."
            value={`±${fmtMXN((cost.p90 - cost.p10) / 2)}`}
            sub={`De ${fmtMXN(cost.p10)} a ${fmtMXN(cost.p90)}`}
          />
          <Kpi
            label="Costo por mes, reventa incluida"
            info="El costo total entre los meses del horizonte: ya descuenta lo que recuperas al vender el auto."
            value={fmtMXN(cost.p50 / horizonMonths)}
            sub={`Optimista ${fmtMXN(cost.p10 / horizonMonths)} · Pesimista ${fmtMXN(cost.p90 / horizonMonths)}`}
          />
          {!isLease && liquidation}
          {totalLossProb > 0 && (
            <Kpi
              label="Riesgo de pérdida total"
              info={TIPS.theftLossProbAnnual}
              value={fmtPct(totalLossProb, 1)}
              sub={`en ${inputs.horizonYears} años · ya incluido en las cifras`}
            />
          )}
        </div>
      )}
      <div className="card">
        <div className="card-title">
          <BarChart3 size={11} />{' '}
          {uber ? 'Distribución del punto de equilibrio' : 'Distribución del costo total'}{' '}
          <Info
            text={
              uber
                ? 'Cuántas veces, de las miles de simulaciones, salió cada número de viajes/mes.'
                : 'Cuántas veces, de las miles de simulaciones, salió cada costo total. Las barras lejanas a la derecha suelen ser casos de robo o pérdida total.'
            }
          />
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={hist}>
            <CartesianGrid stroke="#e6dccc" strokeDasharray="2 4" />
            <XAxis
              dataKey="rangeLabel"
              stroke="#7a6e5e"
              fontSize={10}
              interval="preserveStartEnd"
              minTickGap={14}
              tickFormatter={(v) => (uber ? fmtN(v) : `$${fmtN(v / 1000)}k`)}
            />
            <YAxis stroke="#7a6e5e" fontSize={11} width={44} />
            <Tooltip
              labelFormatter={(v) => (uber ? `Desde ${fmtN(v)} viajes/mes` : `Desde ${fmtMXN(v)}`)}
              formatter={(v) => [fmtN(v), 'Simulaciones']}
              contentStyle={{
                background: '#fdfaf2',
                border: '1px solid #d9cdb7',
                borderRadius: 3,
              }}
            />
            <Bar dataKey="count" fill="#b8431f" fillOpacity={0.85} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
};

// ============================================================================
// PAGE: MONTE CARLO
// ----------------------------------------------------------------------------
// Repeats the calculation thousands of times with the uncertain values varied at
// random. With Uber income it estimates the probability that the plan works, with
// P10/P50/P90 of trips, liquidation and net result and the break-even histogram.
// Without it there is no plan to succeed or fail: it shows the range of the cost of
// owning the car. The on-screen list of what varies comes from the table
// runMonteCarlo() uses, so it cannot go stale.
// ============================================================================
export const MonteCarlo = ({ inputs }) => {
  const [results, setResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [iterations, setIterations] = useState(3000);
  const run = () => {
    setRunning(true);
    setTimeout(() => {
      setResults({ ...runMonteCarlo(inputs, iterations), inputs });
      setRunning(false);
    }, 50);
  };
  const uber = inputs.operationMode !== 'no-uber';
  const variations = variationsFor(inputs);
  // The results describe the inputs they were run with, which may have changed since.
  const stale = results && results.inputs !== inputs;
  return (
    <>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-title">
          <Dice5 size={11} /> Simulación Monte Carlo
        </div>
        <div className="card-blurb" style={{ marginBottom: 18 }}>
          <strong>¿Y si la realidad no es exactamente como dices?</strong> Monte Carlo repite el
          cálculo miles de veces variando al azar los valores inciertos para estimar{' '}
          {uber
            ? 'qué tan probable es que tu plan funcione'
            : 'entre cuánto y cuánto puede acabar costándote el auto'}
          . Es una forma de medir el riesgo.
          <br />
          <br />
          En cada repetición cambian {variations.length} valores (el ± es una desviación estándar):
          <ul style={{ marginTop: 6, marginBottom: 0, paddingLeft: 18 }}>
            {VARIATION_GROUPS.map(([group, title]) => [
              title,
              variations.filter((v) => v.group === group),
            ])
              .filter(([, rows]) => rows.length > 0)
              .map(([title, rows]) => (
                <li key={title}>
                  <strong>{title}:</strong> {rows.map((v) => `${v.label} (${v.spread})`).join(', ')}
                </li>
              ))}
            <li>
              Además, una <strong>pérdida total o robo</strong> con la probabilidad anual del panel
              (sólo si el auto es tuyo): el seguro paga su valor menos el deducible.
            </li>
          </ul>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end' }}>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>Repeticiones:</span>
          <select
            className="select"
            style={{ width: 110 }}
            value={iterations}
            onChange={(e) => setIterations(parseInt(e.target.value))}
          >
            <option value={1000}>1,000</option>
            <option value={3000}>3,000</option>
            <option value={10000}>10,000</option>
          </select>
          <button className="btn accent" onClick={run} disabled={running}>
            {running ? 'Corriendo…' : 'Ejecutar simulación'}
          </button>
        </div>
      </div>
      {results && (
        <>
          {stale && (
            <div className="field-note" role="status" style={{ marginBottom: 14 }}>
              Cambiaste datos después de esta simulación. Vuelve a ejecutarla para actualizarla.
            </div>
          )}
          <Results results={results} />
        </>
      )}
      {!results && !running && (
        <div className="card" style={{ textAlign: 'center', padding: 60, color: 'var(--muted)' }}>
          <Dice5 size={32} style={{ marginBottom: 12 }} />
          <div className="serif" style={{ fontSize: 22, color: 'var(--ink)' }}>
            Listo para simular
          </div>
          <div style={{ fontSize: 13, marginTop: 6 }}>
            Presiona <strong>Ejecutar simulación</strong> arriba.
          </div>
        </div>
      )}
    </>
  );
};
