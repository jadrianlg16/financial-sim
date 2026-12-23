import { useMemo } from 'react';
import { Sliders, Sparkles } from 'lucide-react';
import { fmtMXN, fmtN } from '../domain/format.js';
import { sensitivity } from '../domain/sensitivity.js';

// ============================================================================
// PAGE: SENSIBILIDAD (SENSITIVITY)
// ----------------------------------------------------------------------------
// Tornado chart: how much the break-even (or the net cost, without Uber) moves
// when each variable goes up or down on its own, sorted from largest to smallest
// impact. Green = the change helps; red = it hurts.
// ============================================================================
export const Sensitivity = ({ inputs, result }) => {
  const data = useMemo(() => sensitivity(inputs), [inputs]);
  // A swing is infinite when the change makes every trip lose money: its bar is full.
  const finite = data.flatMap((d) => [d.low, d.high].filter(Number.isFinite).map(Math.abs));
  const maxAbs = Math.max(1e-9, ...finite);
  const barWidth = (v) => `${Math.min(1, Math.abs(v) / maxAbs) * 50}%`;
  const uber = inputs.operationMode !== 'no-uber';
  const metricName = uber ? 'el punto de equilibrio' : 'el costo neto del proyecto';
  // Without a break-even to start from there is nothing to compare against.
  if (uber && !Number.isFinite(result.breakEvenTrips))
    return (
      <div className="card">
        <div className="card-title">
          <Sliders size={11} /> Análisis de sensibilidad
        </div>
        <div className="card-blurb" style={{ marginBottom: 0 }}>
          <strong>Con estos datos cada viaje pierde dinero</strong>, así que no hay punto de
          equilibrio que comparar. Sube la tarifa o baja la comisión o los km por viaje, y aquí
          verás qué variable pesa más.
        </div>
      </div>
    );
  if (!data.length)
    return (
      <div className="card">
        <div className="card-title">
          <Sliders size={11} /> Análisis de sensibilidad
        </div>
        <div className="card-blurb">
          Con los datos actuales ningún valor mueve el resultado. Captura el precio o algún costo
          del auto para ver cuál pesa más.
        </div>
      </div>
    );
  const fmtRange = (v) => (uber ? `${fmtN(v, 0)} viajes/mes` : fmtMXN(v));
  return (
    <>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-title">
          <Sliders size={11} /> Análisis de sensibilidad
        </div>
        <div className="card-blurb">
          <strong>¿Qué pasa si una variable cambia?</strong> Te mostramos cuánto se mueve{' '}
          {metricName} si cada variable sube o baja. Las barras más largas son las que más afectan
          tu plan.{' '}
          {uber
            ? ''
            : '(En modo sin Uber medimos el impacto sobre el costo neto, ya que no hay viajes que calcular.)'}
        </div>
        <div>
          {data.map((d) => (
            <div key={d.key} style={{ marginBottom: 12 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  marginBottom: 4,
                }}
              >
                <span>
                  {d.label}{' '}
                  <span style={{ color: 'var(--muted)' }}>(±{(d.delta * 100).toFixed(0)}%)</span>
                </span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                  {Number.isFinite(d.range)
                    ? `Mueve hasta ${d.metricUnit === 'MXN' ? fmtMXN(d.range) : `${fmtN(d.range, 0)} viajes`}`
                    : 'Puede volver imposible el equilibrio'}
                </span>
              </div>
              <div
                style={{
                  position: 'relative',
                  height: 18,
                  background: 'var(--bg-2)',
                  borderRadius: 2,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 0,
                    bottom: 0,
                    width: 1,
                    background: 'var(--ink)',
                    zIndex: 2,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    right: '50%',
                    width: barWidth(d.low),
                    background: d.low < 0 ? 'var(--pos)' : 'var(--neg)',
                    opacity: 0.85,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: '50%',
                    width: barWidth(d.high),
                    background: d.high > 0 ? 'var(--neg)' : 'var(--pos)',
                    opacity: 0.85,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 14, lineHeight: 1.6 }}>
          {uber ? (
            <>
              <strong style={{ color: 'var(--pos)' }}>Verde a la izquierda</strong> = cuando baja,
              necesitas menos viajes (mejor).{' '}
              <strong style={{ color: 'var(--neg)' }}>Rojo a la derecha</strong> = cuando sube,
              necesitas más viajes.
            </>
          ) : (
            <>
              <strong style={{ color: 'var(--pos)' }}>Verde</strong> = baja el costo neto (mejor).{' '}
              <strong style={{ color: 'var(--neg)' }}>Rojo</strong> = sube el costo neto.
            </>
          )}
        </div>
      </div>
      <div className="card">
        <div className="card-title">
          <Sparkles size={11} /> En resumen
        </div>
        <p className="italic-serif" style={{ fontSize: 17, lineHeight: 1.5, margin: 0 }}>
          Lo que <span style={{ color: 'var(--accent)' }}>más mueve la aguja</span> es{' '}
          <strong>{data[0].label.toLowerCase()}</strong>. Si cambia ±
          {(data[0].delta * 100).toFixed(0)}%, {metricName}{' '}
          {Number.isFinite(data[0].range) ? (
            <>
              se mueve hasta <strong>{fmtRange(data[0].range)}</strong>.
            </>
          ) : (
            <strong>puede dejar de existir: cada viaje perdería dinero.</strong>
          )}
        </p>
      </div>
    </>
  );
};
