"use client";
import { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { DataTable } from "@/components/DataTable";
import { Badge } from "@/components/Badge";
import { runSimulation, getSimulationHistory } from "@/lib/api";

const ZONES = ["Zone I", "Zone II", "Zone III", "Zone IV", "Zone V"];
const CROPS = ["Maize", "Sorghum", "Millet"];

function statusVariant(s: string) {
  if (s === "Sustainable") return "ok";
  if (s === "Marginal") return "warn";
  if (s === "Unsustainable") return "bad";
  return "critical";
}

export default function SimulatorPage() {
  const [form, setForm] = useState({
    zone: "Zone III", crop: "Maize",
    rainfall_mm: 468, temperature_c: 26, drought_spei: -1.2,
    premium_zwl: 1200, payout_trigger_spei: -1.0,
    max_payout_zwl: 2000, subsidy_pct: 0,
  });
  const [result, setResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getSimulationHistory()
      .then((d) => setHistory(d.history ?? []))
      .catch(() => {});
  }, []);

  function set(key: string, val: any) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  async function handleRun() {
    setRunning(true);
    setError("");
    try {
      const res = await runSimulation({ ...form });
      setResult(res);
      // Refresh history
      getSimulationHistory().then((d) => setHistory(d.history ?? [])).catch(() => {});
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/simulator" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar
          title="Policy Simulator"
          tag="Test insurance scenarios"
          right={
            <div className="flex items-center gap-2">
              <button onClick={() => { setForm({ zone:"Zone III",crop:"Maize",rainfall_mm:468,temperature_c:26,drought_spei:-1.2,premium_zwl:1200,payout_trigger_spei:-1,max_payout_zwl:2000,subsidy_pct:0 }); setResult(null); }} className="text-[11px] text-[#888] border border-[#e8e8e8] rounded-[6px] px-3 py-1 hover:bg-[#f5f5f5]">
                Reset
              </button>
              <button onClick={handleRun} disabled={running} className="text-[11px] text-white bg-[#0f0f0f] rounded-[6px] px-3 py-1 hover:bg-[#333] disabled:opacity-50">
                {running ? "Running…" : "Run Simulation"}
              </button>
            </div>
          }
        />

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5 space-y-3">
          {/* Info Strip */}
          <div className="bg-[#fafafa] border border-[#e8e8e8] border-l-2 border-l-[#0f0f0f] rounded-lg px-4 py-2.5">
            <p className="text-[11px] text-[#555]">
              Based on ARIMAX results: Drought SPEI coefficient = −0.6069 (p&lt;0.001).
              Simulate premium and trigger settings to find a sustainable insurance design.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Input Card */}
            <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)] space-y-4">
              {/* Climate Scenario */}
              <div>
                <p className="text-[10px] font-semibold text-[#999] uppercase tracking-wider mb-2">Climate Scenario</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-[#aaa] block mb-0.5">Zone</label>
                    <select value={form.zone} onChange={(e) => set("zone", e.target.value)} className="w-full border border-[#e8e8e8] rounded-[6px] px-2 py-1.5 text-[12px] outline-none">
                      {ZONES.map((z) => <option key={z}>{z}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-[#aaa] block mb-0.5">Crop</label>
                    <select value={form.crop} onChange={(e) => set("crop", e.target.value)} className="w-full border border-[#e8e8e8] rounded-[6px] px-2 py-1.5 text-[12px] outline-none">
                      {CROPS.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {[
                    { label: "Rainfall (mm)", key: "rainfall_mm", step: 10 },
                    { label: "Temperature (°C)", key: "temperature_c", step: 0.5 },
                    { label: "Drought SPEI", key: "drought_spei", step: 0.1 },
                  ].map(({ label, key, step }) => (
                    <div key={key}>
                      <label className="text-[10px] text-[#aaa] block mb-0.5">{label}</label>
                      <input
                        type="number" step={step}
                        value={(form as any)[key]}
                        onChange={(e) => set(key, parseFloat(e.target.value))}
                        className="w-full border border-[#e8e8e8] rounded-[6px] px-2 py-1.5 text-[12px] outline-none focus:border-[#0f0f0f]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Insurance Design */}
              <div>
                <p className="text-[10px] font-semibold text-[#999] uppercase tracking-wider mb-2">Insurance Design</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Annual Premium (ZWL)", key: "premium_zwl", step: 50 },
                    { label: "Payout Trigger (SPEI)", key: "payout_trigger_spei", step: 0.1 },
                    { label: "Max Payout (ZWL)", key: "max_payout_zwl", step: 100 },
                    { label: "Govt Subsidy (%)", key: "subsidy_pct", step: 5 },
                  ].map(({ label, key, step }) => (
                    <div key={key}>
                      <label className="text-[10px] text-[#aaa] block mb-0.5">{label}</label>
                      <input
                        type="number" step={step}
                        value={(form as any)[key]}
                        onChange={(e) => set(key, parseFloat(e.target.value))}
                        className="w-full border border-[#e8e8e8] rounded-[6px] px-2 py-1.5 text-[12px] outline-none focus:border-[#0f0f0f]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {error && (
                <p className="text-[11px] text-[#c0392b] bg-[#fdf0f0] px-3 py-2 rounded-[6px]">{error}</p>
              )}

              <div className="flex gap-2 pt-1">
                <button className="flex-1 text-[12px] text-[#555] border border-[#e8e8e8] rounded-[8px] py-2 hover:bg-[#f5f5f5]">
                  Save scenario
                </button>
                <button
                  onClick={handleRun}
                  disabled={running}
                  className="flex-1 text-[12px] text-white bg-[#0f0f0f] rounded-[8px] py-2 hover:bg-[#333] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {running && (
                    <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                      <path d="M12 2a10 10 0 0 1 10 10" />
                    </svg>
                  )}
                  {running ? "Running…" : "Run Simulation"}
                </button>
              </div>
            </div>

            {/* Results */}
            <div className="space-y-3">
              {/* Simulation Result */}
              <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                {!result ? (
                  <div className="text-center py-8">
                    <p className="text-[#ccc] text-[12px]">Run a simulation to see results</p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="text-[10px] text-[#aaa] uppercase tracking-wider">Predicted Yield</p>
                        <p className="text-[28px] font-bold text-[#0f0f0f] tracking-tight leading-none mt-0.5">
                          {result.predicted_yield}
                          <span className="text-[13px] font-normal text-[#aaa] ml-1">t/ha</span>
                        </p>
                      </div>
                      <Badge variant={statusVariant(result.sustainability_status) as any}>
                        {result.sustainability_status}
                      </Badge>
                    </div>
                    <div className="space-y-2.5">
                      {[
                        { label: "Loss Ratio", value: result.loss_ratio, max: 2.5, format: (v: number) => v.toFixed(3) },
                        { label: "Basis Risk", value: result.basis_risk, max: 1, format: (v: number) => v.toFixed(2) },
                        { label: "Effective Premium (ZWL)", value: result.effective_premium, max: form.premium_zwl, format: (v: number) => v.toFixed(0) },
                        { label: "Est. Payout (ZWL)", value: result.estimated_payout, max: form.max_payout_zwl, format: (v: number) => v.toFixed(0) },
                      ].map(({ label, value, max, format }) => (
                        <div key={label}>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-[11px] text-[#888]">{label}</span>
                            <span className="text-[11px] font-medium text-[#0f0f0f]">{format(value)}</span>
                          </div>
                          <div className="h-1.5 bg-[#f5f5f5] rounded-full overflow-hidden">
                            <div className="h-full bg-[#0f0f0f] rounded-full" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <span className="text-[11px] text-[#888]">Trigger met:</span>
                      <Badge variant={result.trigger_met ? "bad" : "ok"}>{result.trigger_met ? "Yes — payout triggered" : "No — no payout"}</Badge>
                    </div>
                  </>
                )}
              </div>

              {/* Recommendation */}
              {result && (
                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold mb-2">Recommendations</p>
                  <div className="space-y-1.5">
                    {result.recommendation?.map((r: string, i: number) => (
                      <p key={i} className="text-[11px] text-[#555] flex gap-1.5">
                        <span className="text-[#999]">→</span>{r}
                      </p>
                    ))}
                  </div>
                  <p className="text-[10px] text-[#aaa] mt-3 pt-2 border-t border-[#f5f5f5]">
                    {result.reference}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* History Table */}
          <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[11px] font-semibold mb-3">Simulation History (last 20)</p>
            <DataTable
              columns={[
                { key: "date", label: "Date" },
                { key: "zone", label: "Zone" },
                { key: "crop", label: "Crop" },
                { key: "drought_spei", label: "SPEI" },
                { key: "premium_zwl", label: "Premium" },
                { key: "predicted_yield", label: "Yield (t/ha)" },
                { key: "loss_ratio", label: "Loss Ratio" },
                { key: "sustainability_status", label: "Status", render: (v) => <Badge variant={statusVariant(v) as any}>{v}</Badge> },
                { key: "trigger_met", label: "Triggered", render: (v) => <Badge variant={v ? "bad" : "ok"}>{v ? "Yes" : "No"}</Badge> },
              ]}
              rows={history}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
