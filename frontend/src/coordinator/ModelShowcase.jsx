import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Play,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { getModelShowcase, runModelScenario, runModelWhatIf } from '../api/client';

const MODEL_COLORS = {
  severity: 'text-blue-700 bg-blue-50 border-blue-200',
  risk: 'text-violet-700 bg-violet-50 border-violet-200',
  anomaly: 'text-rose-700 bg-rose-50 border-rose-200',
};

const TIER_COLORS = {
  Low: 'bg-emerald-500',
  Moderate: 'bg-amber-400',
  High: 'bg-orange-500',
  Critical: 'bg-rose-600',
};

function pct(value, digits = 1) {
  return Number.isFinite(Number(value)) ? `${(Number(value) * 100).toFixed(digits)}%` : '—';
}

function number(value, digits = 1) {
  return Number.isFinite(Number(value)) ? Number(value).toFixed(digits) : '—';
}

function humanize(value = '') {
  return String(value).replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function Metric({ label, value, detail, color = 'text-slate-900' }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
      <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-black tabular-nums ${color}`}>{value}</p>
      {detail && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{detail}</p>}
    </div>
  );
}

function PredictionView({ result }) {
  if (!result) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 text-center">
        <Sparkles className="h-7 w-7 text-blue-500" />
        <p className="mt-3 text-sm font-bold text-slate-800">Run a model preview</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
          Choose a saved scenario or adjust the what-if inputs. The trained artifacts will return severity,
          a risk estimate, and sensor-consistency results.
        </p>
      </div>
    );
  }

  const breakdown = result.hazard_breakdown || {};
  const probabilities = result.severity_probabilities || {};
  const metrics = result.raw_metrics || {};

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-700">
              {result.location || result.ward || 'Model prediction'}
            </p>
            <h3 className="mt-1 text-lg font-extrabold text-slate-900">
              {humanize(result.hazard_type)}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {result.ward ? `${result.ward} · ` : ''}
              {humanize(result.region)}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${
              result.routing_tier === 'EMERGENCY'
                ? 'bg-rose-100 text-rose-800 ring-1 ring-rose-200'
                : 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200'
            }`}
          >
            {result.routing_tier || result.severity_tier}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Metric
            label="Risk score"
            value={`${number(result.risk_score, 1)}/100`}
            color="text-blue-700"
          />
          <Metric
            label="Severity"
            value={result.severity_tier || '—'}
            color={result.severity_tier === 'Critical' ? 'text-rose-700' : 'text-slate-900'}
          />
          <Metric label="Confidence" value={pct(result.confidence_score)} color="text-violet-700" />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-700">
            <BarChart3 size={15} className="text-blue-600" />
            Severity probabilities
          </h4>
          <div className="mt-3 space-y-2.5">
            {['Low', 'Moderate', 'High', 'Critical'].map((tier) => {
              const value = Number(probabilities[tier] || 0);
              return (
                <div key={tier}>
                  <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                    <span>{tier}</span>
                    <span className="tabular-nums">{pct(value)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${TIER_COLORS[tier]}`}
                      style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
            Hazard breakdown
          </h4>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              ['heat', breakdown.heat],
              ['flood', breakdown.flood],
              ['air quality', breakdown.aqi],
              ['drought', breakdown.drought],
            ].map(([label, value]) => (
              <Metric
                key={label}
                label={label}
                value={`${number(value, 0)}`}
                detail="component score / 100"
              />
            ))}
          </div>
        </section>
      </div>

      <section
        className={`rounded-2xl border p-4 ${
          result.is_false_alarm_risk
            ? 'border-amber-300 bg-amber-50'
            : 'border-emerald-200 bg-emerald-50/70'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {result.is_false_alarm_risk ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          )}
          <div>
            <p className="text-sm font-extrabold text-slate-900">
              {result.is_false_alarm_risk ? 'Sensor anomaly flagged' : 'No false-alarm flag'}
              <span className="ml-2 text-xs font-bold text-slate-600">
                anomaly score {number(result.anomaly_score, 2)}
              </span>
            </p>
            {result.anomaly_reasons?.length > 0 ? (
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700">
                {result.anomaly_reasons.map((reason, index) => <li key={index}>{reason}</li>)}
              </ul>
            ) : (
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                The consistency checks did not flag an isolated sensor contradiction in this preview.
              </p>
            )}
            <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Route: {result.recommended_action || result.routing_tier}
            </p>
          </div>
        </div>
      </section>

      <details className="rounded-2xl border border-slate-200 bg-white">
        <summary className="cursor-pointer px-4 py-3 text-xs font-bold text-slate-700">
          Show input readings and model metadata
        </summary>
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-4 text-xs sm:grid-cols-3">
          {[
            ['Temperature', metrics.temperature_c, '°C'],
            ['Humidity', metrics.humidity_pct, '%'],
            ['Rain rate', metrics.rainfall_rate_mm_hr, 'mm/h'],
            ['AQI', metrics.aqi, ''],
            ['PM2.5', metrics.pm2_5, 'µg/m³'],
            ['Soil moisture', metrics.soil_moisture, 'm³/m³'],
          ].map(([label, value, unit]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] font-semibold text-slate-500">{label}</p>
              <p className="mt-0.5 font-bold text-slate-900">
                {number(value, 1)} {unit}
              </p>
            </div>
          ))}
          <p className="col-span-full break-all pt-1 text-[10px] text-slate-500">
            Version {result.model_version || 'unknown'} · data source {metrics.data_source || 'scenario fixture'}
          </p>
        </div>
      </details>
    </div>
  );
}

export default function ModelShowcase() {
  const [showcase, setShowcase] = useState(null);
  const [showcaseState, setShowcaseState] = useState('loading');
  const [scenario, setScenario] = useState('');
  const [result, setResult] = useState(null);
  const [predictionKind, setPredictionKind] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [whatIf, setWhatIf] = useState({
    region: 'mumbai',
    temperature_c: 43,
    humidity_pct: 30,
    rainfall_rate_mm_hr: 0,
    precipitation_24h_mm: 0,
    aqi: 150,
    pm2_5: 55,
    soil_moisture: 0.18,
    rainfall_deficit_pct: 25,
  });

  useEffect(() => {
    let active = true;
    getModelShowcase().then((response) => {
      if (!active) return;
      if (response.data) {
        setShowcase(response.data);
        setScenario(response.data.scenarios?.[0] || '');
        setShowcaseState('ready');
      } else {
        setShowcaseState('unavailable');
      }
    });
    return () => { active = false; };
  }, []);

  const severityModel = useMemo(
    () => showcase?.models?.find((model) => model.id === 'severity'),
    [showcase],
  );
  const regressorModel = useMemo(
    () => showcase?.models?.find((model) => model.id === 'risk'),
    [showcase],
  );
  const anomalyModel = useMemo(
    () => showcase?.models?.find((model) => model.id === 'anomaly'),
    [showcase],
  );

  async function runScenario() {
    if (!scenario) return;
    setBusy(true);
    setError('');
    try {
      setResult(await runModelScenario(scenario));
      setPredictionKind('scenario');
    } catch (exception) {
      setError(exception?.message || 'Model scenario failed.');
    } finally {
      setBusy(false);
    }
  }

  async function runWhatIf(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setResult(await runModelWhatIf({
        location: 'Coordinator what-if input',
        region: whatIf.region,
        raw_metrics: {
          temperature_c: Number(whatIf.temperature_c),
          humidity_pct: Number(whatIf.humidity_pct),
          rainfall_rate_mm_hr: Number(whatIf.rainfall_rate_mm_hr),
          precipitation_24h_mm: Number(whatIf.precipitation_24h_mm),
          aqi: Number(whatIf.aqi),
          pm2_5: Number(whatIf.pm2_5),
          soil_moisture: Number(whatIf.soil_moisture),
          rainfall_deficit_pct: Number(whatIf.rainfall_deficit_pct),
          data_source: 'coordinator_what_if',
        },
      }));
      setPredictionKind('what-if');
    } catch (exception) {
      setError(exception?.message || 'What-if prediction failed.');
    } finally {
      setBusy(false);
    }
  }

  const updateInput = (event) => {
    const { name, value } = event.target;
    setWhatIf((current) => ({ ...current, [name]: value }));
  };

  const metrics = showcase;
  const topFeatures = showcase?.feature_importances?.slice(0, 5) || [];

  return (
    <section className="overflow-hidden rounded-3xl border border-indigo-200 bg-white shadow-sm">
      <div className="border-b border-indigo-100 bg-gradient-to-r from-indigo-50 via-white to-blue-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-indigo-200 bg-white text-indigo-700 shadow-sm">
              <BrainCircuit size={21} />
            </span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-indigo-700">
                LIVE MODEL DEMONSTRATION
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
                What the trained models do
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
                Model A estimates hazard severity and a 0–100 risk score. Model B checks for sensor faults.
                Emergency previews do not broadcast or enter the approval queue.
              </p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${
            showcaseState === 'ready'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : showcaseState === 'loading'
              ? 'border-slate-200 bg-white text-slate-600'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}>
            {showcaseState === 'ready' ? <CheckCircle2 size={13} /> : <RefreshCw size={13} className={busy ? 'animate-spin' : ''} />}
            {showcaseState === 'ready' ? `Artifacts loaded · ${metrics.model_version}` : showcaseState === 'loading' ? 'Loading saved artifacts…' : 'Backend unavailable'}
          </span>
        </div>
        {showcaseState === 'ready' && (
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-semibold text-slate-500">
            <span>{metrics.dataset?.total_samples?.toLocaleString()} generated training examples</span>
            <span>{metrics.dataset?.train_samples?.toLocaleString()} train · {metrics.dataset?.test_samples?.toLocaleString()} holdout</span>
            <span>Trained {metrics.trained_at ? new Date(metrics.trained_at).toLocaleDateString() : '—'}</span>
          </div>
        )}
      </div>

      {showcaseState === 'unavailable' ? (
        <div className="p-5">
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Model artifacts could not be loaded.</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                Start the FastAPI backend and verify <code>ml-engine/artifacts/metrics.json</code> and the saved model files.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-3 p-4 md:grid-cols-3 sm:p-5">
            <article className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-blue-800">Model A · Classification</span>
                <CheckCircle2 size={16} className={metrics?.artifacts_loaded?.severity_classifier ? 'text-emerald-600' : 'text-rose-600'} />
              </div>
              <h3 className="mt-2 text-sm font-extrabold text-slate-900">Severity tier</h3>
              <p className="mt-1 text-[11px] text-slate-600">Random Forest · Low, Moderate, High, Critical</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Metric label="Accuracy" value={pct(severityModel?.accuracy)} color="text-blue-800" />
                <Metric label="Macro F1" value={number(severityModel?.macro_f1, 3)} color="text-blue-800" />
              </div>
            </article>

            <article className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-violet-800">Model A · Regression</span>
                <CheckCircle2 size={16} className={metrics?.artifacts_loaded?.risk_regressor ? 'text-emerald-600' : 'text-rose-600'} />
              </div>
              <h3 className="mt-2 text-sm font-extrabold text-slate-900">Risk score</h3>
              <p className="mt-1 text-[11px] text-slate-600">Gradient Boosting · normalized 0–100 estimate</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Metric label="R²" value={number(regressorModel?.r2, 3)} color="text-violet-800" />
                <Metric label="Mean abs. error" value={`${number(regressorModel?.mae_points, 2)} pts`} color="text-violet-800" />
              </div>
            </article>

            <article className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wide text-rose-800">Model B · Sensor quality</span>
                <CheckCircle2 size={16} className={metrics?.artifacts_loaded?.isolation_forest ? 'text-emerald-600' : 'text-rose-600'} />
              </div>
              <h3 className="mt-2 text-sm font-extrabold text-slate-900">False-alarm hybrid</h3>
              <p className="mt-1 text-[11px] text-slate-600">Isolation Forest + physical consistency checks</p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Metric label="Precision" value={pct(anomalyModel?.precision)} color="text-rose-800" />
                <Metric label="Recall" value={pct(anomalyModel?.recall)} color="text-rose-800" />
                <Metric label="F1" value={number(anomalyModel?.f1, 2)} color="text-rose-800" />
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                Raw Isolation Forest: P {pct(anomalyModel?.raw_isolation_forest?.precision)} ·
                R {pct(anomalyModel?.raw_isolation_forest?.recall)} ·
                real-weather FPR {pct(anomalyModel?.raw_isolation_forest?.false_positive_rate_on_real_weather)}
              </p>
            </article>
          </div>

          <div className="grid gap-4 border-t border-slate-100 p-4 lg:grid-cols-[minmax(280px,.75fr)_minmax(0,1.25fr)] sm:p-5">
            <div className="space-y-4">
              <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2">
                  <Play size={15} className="text-blue-700" />
                  <h3 className="text-sm font-extrabold text-slate-900">Run a saved scenario</h3>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Exercises the saved artifacts with a known hazard or sensor-fault input.
                </p>
                <label className="mt-3 block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">Scenario</span>
                  <select
                    value={scenario}
                    onChange={(event) => setScenario(event.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500"
                  >
                    {(metrics?.scenarios || []).map((name) => (
                      <option key={name} value={name}>{humanize(name)}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={busy || !scenario}
                  onClick={runScenario}
                  className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-extrabold text-white transition hover:bg-slate-700 disabled:opacity-50"
                >
                  <Play size={15} />
                  Preview trained-model output
                </button>
              </section>

              <form onSubmit={runWhatIf} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={15} className="text-indigo-600" />
                  <h3 className="text-sm font-extrabold text-slate-900">Change input conditions</h3>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Run the same loaded models on your own what-if readings.
                </p>
                <label className="mt-3 block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">Region baseline</span>
                  <select
                    name="region"
                    value={whatIf.region}
                    onChange={updateInput}
                    className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
                  >
                    <option value="mumbai">Mumbai</option>
                    <option value="delhi">Delhi NCR</option>
                    <option value="north_maharashtra">North Maharashtra</option>
                  </select>
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[
                    ['temperature_c', 'Temperature °C', 0, 60, 0.5],
                    ['humidity_pct', 'Humidity %', 0, 100, 1],
                    ['rainfall_rate_mm_hr', 'Rain mm/h', 0, 300, 1],
                    ['precipitation_24h_mm', '24h rain mm', 0, 500, 1],
                    ['aqi', 'AQI', 0, 600, 1],
                    ['pm2_5', 'PM2.5 µg/m³', 0, 500, 1],
                    ['soil_moisture', 'Soil moisture', 0, 0.8, 0.01],
                    ['rainfall_deficit_pct', 'Rain deficit %', 0, 100, 1],
                  ].map(([name, label, min, max, step]) => (
                    <label key={name} className="block">
                      <span className="mb-1 block text-[10px] font-semibold text-slate-600">{label}</span>
                      <input
                        type="number"
                        name={name}
                        min={min}
                        max={max}
                        step={step}
                        value={whatIf[name]}
                        onChange={updateInput}
                        className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold tabular-nums text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-extrabold text-indigo-800 transition hover:bg-indigo-100 disabled:opacity-50"
                >
                  <SlidersHorizontal size={14} />
                  Run what-if prediction
                </button>
              </form>

              <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <BarChart3 size={15} className="text-indigo-600" />
                  Top classifier signals
                </h3>
                <p className="mt-1 text-[10px] text-slate-500">Saved Random Forest feature importances</p>
                <div className="mt-3 space-y-2.5">
                  {topFeatures.map((feature) => (
                    <div key={feature.name}>
                      <div className="mb-1 flex justify-between gap-2 text-[10px] font-semibold text-slate-600">
                        <span>{humanize(feature.name)}</span>
                        <span className="tabular-nums">{pct(feature.value)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${feature.value * 100}%` }} />
                      </div>
                    </div>
                  ))}
                  {topFeatures.length === 0 && (
                    <p className="text-xs text-slate-500">Feature importances are unavailable.</p>
                  )}
                </div>
              </section>
            </div>

            <div className="min-w-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {predictionKind === 'what-if' ? 'Interactive what-if result' : 'Model output'}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {predictionKind === 'scenario' ? `Scenario: ${humanize(scenario)}` : 'Actual prediction from the loaded model artifacts'}
                  </p>
                </div>
                {result && (
                  <button
                    type="button"
                    onClick={() => setResult(null)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Clear result
                  </button>
                )}
              </div>
              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  {error}
                </p>
              )}
              <PredictionView result={result} />
            </div>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
            <p className="flex items-start gap-2 text-[10px] leading-relaxed text-slate-600">
              <ShieldAlert size={14} className="mt-0.5 shrink-0 text-amber-700" />
              {metrics?.evaluation_note}
              {' '}Model preview is for demonstration; every emergency alert still requires human approval.
            </p>
            <p className="mt-1 text-[10px] font-semibold text-slate-500">
              Optional Kaggle heatwave model: {metrics?.artifacts_loaded?.optional_kaggle_heatwave ? 'loaded' : 'not available'}.
            </p>
          </div>
        </>
      )}
    </section>
  );
}
