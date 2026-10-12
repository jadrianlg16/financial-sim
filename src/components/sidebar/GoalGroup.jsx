import { Settings } from 'lucide-react';
import { Field } from '../ui/Field.jsx';
import { Group } from '../ui/Group.jsx';
import { Segmented } from '../ui/Segmented.jsx';
import { applyOperationModeTo } from '../../domain/operationMode.js';

// Goal of the analysis: learn what owning the car costs (the default), or use it
// for Uber, either so it pays for itself or to earn an amount per month.
// Entering or leaving an Uber mode also moves the commercial-use assumptions
// (insurance, miscellaneous) while they still hold their defaults.
export const GoalGroup = ({ inputs, setInputs, set }) => {
  const applyOperationMode = (mode) => setInputs((prev) => applyOperationModeTo(prev, mode));
  return (
    <>
      <Group
        icon={Settings}
        title="¿Qué quieres analizar?"
        blurb="Por default analizamos lo que cuesta TENER el auto. Los modos Uber siguen aquí si los necesitas."
      >
        <Segmented
          value={inputs.operationMode}
          onChange={applyOperationMode}
          options={[
            { value: 'no-uber', label: 'Sólo tener el auto' },
            { value: 'uber-breakeven', label: 'Uber: que se pague solo' },
            { value: 'uber-target-profit', label: 'Uber: ganar X al mes' },
          ]}
        />
        <div
          style={{
            fontSize: 10.5,
            color: 'var(--muted)',
            marginTop: -2,
            marginBottom: 8,
            lineHeight: 1.5,
          }}
        >
          {inputs.operationMode === 'no-uber' &&
            '→ Costo real de tenerlo: crédito, seguro, gasolina, servicios, llantas, tenencia y depreciación. Sin ingresos.'}
          {inputs.operationMode === 'uber-breakeven' &&
            '→ Calculamos lo mínimo que debes trabajar para que el proyecto completo se pague solo.'}
          {inputs.operationMode === 'uber-target-profit' &&
            '→ Calculamos cuánto trabajar para que el proyecto se pague y además te dé la ganancia que defines.'}
        </div>
        {inputs.operationMode === 'uber-target-profit' && (
          <Field
            label="Ganancia mensual que quieres"
            value={inputs.monthlyProfitTarget}
            min={0}
            max={30000}
            step={500}
            onChange={(v) => set('monthlyProfitTarget', v)}
            suffix="MXN/mes"
            info="Cuánto quieres ganar al mes por encima de cubrir los gastos del auto."
          />
        )}
      </Group>
    </>
  );
};
