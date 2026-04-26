"use client";
import { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { ScenarioBox } from "@/components/ScenarioBox";
import { getARIMAXResults, getARIMAXScenariosFull, runARIMAXForecast } from "@/lib/api";

export default function ARIMAXPage() {
  const [results, setResults] = useState<any>(null);
  const [scenarios, setScenarios] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [forecastInput, setForecastInput] = useState({ zone: "Zone III", crop: "Maize", rainfall_mm: 468, temperature_c: 26, drought_spei: -1.2 });
  const [forecast, setForecast] = useState<any>(null);
  const [forecasting, setForecasting] = useState(false);

  useEffect(() => {
    Promise.all([getARIMAXResults(), getARIMAXScenariosFull()])
      .then(([r, s]) => { setResults(r); setScenarios(s); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  async function handleForecast() {
    setForecasting(true);
    try {
      const res = await runARIMAXForecast(forecastInput);
      setForecast(res);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setForecasting(false);
    }
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/arimax" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="ARIMAX Forecasts" tag="Time series modelling" />

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5 space-y-3">
          {/* Scenarios */}
          <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[11px] font-semibold mb-0.5">Pre-computed Scenarios — Zone III Maize</p>
            <p className="text-[10px] text-[#aaa] mb-4">ARIMAX(1,1,1) with exogenous climate variables</p>
            {loading ? (
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-28 bg-[#f5f5f5] rounded-[10px] animate-pulse" />)}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                <ScenarioBox label="Normal Year" yield={scenarios?.normal?.yield ?? 2.85} rainfall={scenarios?.normal?.rainfall_mm ?? 600} spei={scenarios?.normal?.spei ?? 0} />
                <ScenarioBox label="Drought Year" yield={scenarios?.drought?.yield ?? 1.56} rainfall={scenarios?.drought?.rainfall_mm ?? 350} spei={scenarios?.drought?.spei ?? -2} highlight />
                <ScenarioBox label="Wet Year" yield={scenarios?.wet?.yield ?? 3.65} rainfall={scenarios?.wet?.rainfall_mm ?? 800} spei={scenarios?.wet?.spei ?? 1} />
              </div>
            )}
            <div className="flex gap-4 mt-3 text-[10px] text-[#aaa]">
              <span>RMSE = {scenarios?.rmse ?? 0.691}</span>
              <span>Ljung-Box p = {scenarios?.ljung_box_p ?? 0.82}</span>
              <span>{scenarios?.model ?? "ARIMAX(1,1,1)"}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Actual vs Fitted */}
            <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
              <p className="text-[11px] font-semibold mb-3">Actual vs Fitted — Zone III Maize</p>
              {loading ? <div className="h-48 bg-[#f5f5f5] rounded animate-pulse" /> : (
                <div className="overflow-y-auto max-h-72">
                  <table className="w-full text-[12px]">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-[#f0f0f0]">
                        {["Year", "Actual (t/ha)", "Fitted (t/ha)", "Error"].map(h => (
                          <th key={h} className="text-left py-2 px-2 text-[10px] font-semibold text-[#999] uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(results?.series ?? []).map((r: any) => (
                        <tr key={r.year} className="border-b border-[#fafafa]">
                          <td className="py-2 px-2">{r.year}</td>
                          <td className="py-2 px-2">{r.actual_yield}</td>
                          <td className="py-2 px-2">{r.fitted_yield ?? "—"}</td>
                          <td className="py-2 px-2 text-[#aaa] text-[11px]">
                            {r.fitted_yield ? (r.actual_yield - r.fitted_yield).toFixed(3) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Custom Forecast */}
            <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
              <p className="text-[11px] font-semibold mb-3">Custom Forecast</p>
              <div className="space-y-2 mb-3">
                {[
                  { label: "Rainfall (mm)", key: "rainfall_mm", step: 10 },
                  { label: "Temperature (°C)", key: "temperature_c", step: 0.5 },
                  { label: "Drought SPEI", key: "drought_spei", step: 0.1 },
                ].map(({ label, key, step }) => (
                  <div key={key}>
                    <label className="text-[10px] text-[#aaa] block mb-0.5">{label}</label>
                    <input
                      type="number" step={step}
                      value={(forecastInput as any)[key]}
                      onChange={(e) => setForecastInput((p) => ({ ...p, [key]: parseFloat(e.target.value) }))}
                      className="w-full border border-[#e8e8e8] rounded-[6px] px-2 py-1.5 text-[12px] outline-none focus:border-[#0f0f0f]"
                    />
                  </div>
                ))}
              </div>
              <button onClick={handleForecast} disabled={forecasting} className="w-full bg-[#0f0f0f] text-white text-[12px] py-2 rounded-[8px] hover:bg-[#333] disabled:opacity-50">
                {forecasting ? "Forecasting…" : "Run Forecast"}
              </button>

              {forecast && (
                <div className="mt-4 p-3 bg-[#fafafa] rounded-[8px]">
                  <p className="text-[10px] text-[#aaa] uppercase tracking-wider mb-1">Predicted Yield</p>
                  <p className="text-[24px] font-bold text-[#0f0f0f]">
                    {forecast.predicted_yield} <span className="text-[12px] font-normal text-[#aaa]">t/ha</span>
                  </p>
                  <p className="text-[11px] text-[#888] mt-1">
                    95% CI: [{forecast.confidence_interval?.lower}, {forecast.confidence_interval?.upper}]
                  </p>
                  <div className="mt-2 pt-2 border-t border-[#ececec] text-[10px] text-[#aaa] space-y-0.5">
                    <p>RMSE: {forecast.model_diagnostics?.rmse}</p>
                    <p>Ljung-Box p: {forecast.model_diagnostics?.ljung_box_p}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
