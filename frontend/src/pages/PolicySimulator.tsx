import { useState } from "react";
import { useForm } from "react-hook-form";

import BarRow from "../components/BarRow";
import Layout from "../components/Layout";
import LoadingSpinner from "../components/LoadingSpinner";
import { simulatePolicy } from "../services/api";
import type { SimulationInputs, SimulationResult } from "../types";

const defaults: SimulationInputs = {
  zone: "Zone III",
  crop: "Maize",
  rainfall_mm: 450,
  temperature_c: 28,
  drought_spei: -1.5,
  premium_zwl: 12500,
  trigger_spei: -1,
  max_payout_zwl: 28000,
  subsidy_pct: 30,
};

export default function PolicySimulator() {
  const { register, handleSubmit, reset, watch } = useForm<SimulationInputs>({ defaultValues: defaults });
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (values: SimulationInputs) => {
    setLoading(true);
    setError("");
    try {
      const response = await simulatePolicy(values);
      setResult(response);
    } catch {
      setError("Simulation request failed. Ensure backend is running and climate data is uploaded.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveScenario = () => {
    const payload = watch();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `policy_scenario_${payload.zone.replace(/\s+/g, "_")}_${payload.crop}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const values = watch();
  const computed =
    result ??
    ({
      predicted_yield: 1.78,
      trigger_met: true,
      estimated_payout: 19600,
      loss_ratio: 1.42,
      basis_risk: 0.37,
      loss_ratio_status: "Unsustainable",
      recommendations: [
        "Raise premium to ZWL 16,000-18,000",
        "Adjust trigger threshold to SPEI -1.2",
        "Apply 30% government subsidy",
        "Cap maximum payout at ZWL 22,000",
      ],
    } as SimulationResult);

  return (
    <Layout
      topbarTitle="Policy Simulator"
      topbarSubtitle="Test insurance design scenarios"
      topbarRight={
        <>
          <button className="btn-s" onClick={() => reset(defaults)}>
            Reset
          </button>
          <button className="btn-p" onClick={handleSubmit(onSubmit)}>
            Run simulation
          </button>
        </>
      }
    >
      <div className="info-strip">
        Based on ARIMAX results, drought severity materially affects yield. Simulate premium and trigger settings to find a
        financially sustainable insurance design.
      </div>

      <div className="stat-row g2">
        <div className="card">
          <div className="card-title">INPUT PARAMETERS</div>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="fs-title">CLIMATE SCENARIO</div>
            <div className="frow fc2">
              <div className="fl">
                <label>Zone</label>
                <select className="fi" {...register("zone")}>
                  <option>Zone I</option>
                  <option>Zone II</option>
                  <option>Zone III</option>
                  <option>Zone IV</option>
                  <option>Zone V</option>
                </select>
              </div>
              <div className="fl">
                <label>Crop</label>
                <select className="fi" {...register("crop")}>
                  <option>Maize</option>
                  <option>Sorghum</option>
                  <option>Millet</option>
                  <option>Tobacco</option>
                </select>
              </div>
            </div>
            <div className="frow fc3">
              <div className="fl">
                <label>Rainfall (mm)</label>
                <input className="fi" type="number" {...register("rainfall_mm", { valueAsNumber: true })} />
              </div>
              <div className="fl">
                <label>Temperature</label>
                <input className="fi" type="number" {...register("temperature_c", { valueAsNumber: true })} />
              </div>
              <div className="fl">
                <label>Drought SPEI</label>
                <input className="fi" type="number" step="0.1" {...register("drought_spei", { valueAsNumber: true })} />
              </div>
            </div>
            <div className="fs-title">INSURANCE DESIGN</div>
            <div className="frow fc2">
              <div className="fl">
                <label>Annual Premium ZWL</label>
                <input className="fi" type="number" {...register("premium_zwl", { valueAsNumber: true })} />
              </div>
              <div className="fl">
                <label>Payout Trigger SPEI</label>
                <input className="fi" type="number" step="0.1" {...register("trigger_spei", { valueAsNumber: true })} />
              </div>
            </div>
            <div className="frow fc2">
              <div className="fl">
                <label>Max Payout ZWL</label>
                <input className="fi" type="number" {...register("max_payout_zwl", { valueAsNumber: true })} />
              </div>
              <div className="fl">
                <label>Govt Subsidy</label>
                <select className="fi" {...register("subsidy_pct", { valueAsNumber: true })}>
                  <option value={0}>0% - No subsidy</option>
                  <option value={20}>20%</option>
                  <option value={30}>30% recommended</option>
                  <option value={50}>50%</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn-s" style={{ flex: 1 }} onClick={handleSaveScenario}>
                Save scenario
              </button>
              <button type="submit" className="btn-p" style={{ flex: 2 }}>
                Run simulation
              </button>
            </div>
          </form>
        </div>

        <div>
          {loading ? <LoadingSpinner /> : null}
          <div className="result-card">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600 }}>Simulation Result</div>
                <div style={{ fontSize: 10, color: "#bbb" }}>
                  {values.zone} · {values.crop} · SPEI {values.drought_spei} · {values.rainfall_mm}mm
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 26, fontWeight: 700 }}>{computed.predicted_yield}</div>
                <div style={{ fontSize: 10, color: "#bbb" }}>predicted t/ha</div>
              </div>
            </div>
            <BarRow label="Loss ratio" value={String(computed.loss_ratio)} width={Math.min(100, computed.loss_ratio * 45)} fillClass="gray" />
            <BarRow label="Basis risk" value={String(computed.basis_risk)} width={computed.basis_risk * 100} />
            <BarRow label="Trigger met" value={computed.trigger_met ? "Yes" : "No"} width={computed.trigger_met ? 100 : 30} />
            <BarRow
              label="Est. payout"
              value={`ZWL ${computed.estimated_payout.toLocaleString()}`}
              width={Math.min(100, computed.estimated_payout / 280)}
              fillClass="light"
            />
          </div>

          <div className="card">
            <div className="card-title">RECOMMENDATION</div>
            {error ? <div className="info-strip">{error}</div> : null}
            <div style={{ fontSize: 11, color: "#666", lineHeight: 1.7, marginBottom: 10 }}>
              Loss ratio of {computed.loss_ratio} has status <strong>{computed.loss_ratio_status}</strong>. Recommended adjustments:
            </div>
            <div className="recommend-list">
              {computed.recommendations.map((r) => (
                <div key={r}>- {r}</div>
              ))}
            </div>
            <div className="info-strip" style={{ marginTop: 10, marginBottom: 0, fontSize: 10 }}>
              Zone III loss ratio &gt;1.0 confirms design misalignment. Below-average weather station density contributes to basis risk.
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
