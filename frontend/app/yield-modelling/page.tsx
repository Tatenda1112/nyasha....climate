"use client";
import { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { DataTable } from "@/components/DataTable";
import { Badge } from "@/components/Badge";
import { ScenarioBox } from "@/components/ScenarioBox";
import { getGammaGLM, getGLMDiagnostics, getARIMAXResults } from "@/lib/api";

type Tab = "gamma" | "diagnostics" | "arimax";

function sigVariant(sig: string) {
  if (sig === "***" || sig === "**") return "sig";
  if (sig === "*" || sig === ".") return "warn";
  return "ns";
}

export default function YieldModellingPage() {
  const [tab, setTab] = useState<Tab>("gamma");
  const [glm, setGlm] = useState<any>(null);
  const [diag, setDiag] = useState<any>(null);
  const [arimax, setArimax] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getGammaGLM(), getGLMDiagnostics(), getARIMAXResults()])
      .then(([g, d, a]) => { setGlm(g); setDiag(d); setArimax(a); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const TABS: { key: Tab; label: string }[] = [
    { key: "gamma", label: "Gamma GLM" },
    { key: "diagnostics", label: "Diagnostics" },
    { key: "arimax", label: "ARIMAX" },
  ];

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/yield-modelling" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar
          title="Yield Modelling"
          tag="Statistical outputs"
          right={
            <button className="text-[11px] text-[#555] border border-[#e8e8e8] rounded-[6px] px-3 py-1 hover:bg-[#f5f5f5] transition-colors">
              Export results
            </button>
          }
        />

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5">
          {/* Pill Tabs */}
          <div className="flex gap-1.5 mb-4">
            {TABS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors ${
                  tab === key ? "bg-[#0f0f0f] text-white" : "bg-white text-[#888] border border-[#e8e8e8] hover:bg-[#f5f5f5]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Gamma GLM Tab */}
          {tab === "gamma" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold mb-3">Gamma GLM — Coefficients</p>
                  <DataTable
                    loading={loading}
                    columns={[
                      { key: "name", label: "Predictor" },
                      { key: "coefficient", label: "Coeff." },
                      { key: "std_error", label: "Std Err" },
                      { key: "z_value", label: "z" },
                      { key: "p_value", label: "p-value" },
                      { key: "irr", label: "IRR" },
                      { key: "significance", label: "Sig", render: (v) => <Badge variant={sigVariant(v) as any}>{v}</Badge> },
                    ]}
                    rows={glm?.predictors ?? []}
                  />
                  {glm?.model_fit && (
                    <div className="mt-3 pt-3 border-t border-[#f5f5f5] flex gap-4 text-[10px] text-[#aaa]">
                      <span>AIC: {glm.model_fit.aic}</span>
                      <span>Deviance: {glm.model_fit.deviance}</span>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold mb-3">Diagnostic Tests</p>
                  {loading ? (
                    <div className="space-y-2">{[1,2,3,4].map(i => <div key={i} className="h-8 bg-[#f5f5f5] rounded animate-pulse"/>)}</div>
                  ) : (
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="border-b border-[#f0f0f0]">
                          {["Test", "Statistic", "p-value", "Result"].map(h => (
                            <th key={h} className="text-left py-2 px-2 text-[10px] font-semibold text-[#999] uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {diag && [
                          { name: "Shapiro-Wilk", ...diag.shapiro_wilk },
                          { name: "Breusch-Pagan", ...diag.breusch_pagan },
                          { name: "ADF Test", ...diag.adf_test },
                        ].map((t, i) => (
                          <tr key={i} className="border-b border-[#fafafa]">
                            <td className="py-2 px-2 text-[#444]">{t.name}</td>
                            <td className="py-2 px-2 text-[#666]">{t.statistic}</td>
                            <td className="py-2 px-2 text-[#666]">{t.p_value}</td>
                            <td className="py-2 px-2">
                              <Badge variant={t.result === "pass" || t.result === "stationary" ? "ok" : "bad"}>
                                {t.result}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                        {diag?.vif_results?.map((v: any, i: number) => (
                          <tr key={`vif-${i}`} className="border-b border-[#fafafa]">
                            <td className="py-2 px-2 text-[#444]">VIF — {v.variable}</td>
                            <td className="py-2 px-2 text-[#666]">{v.vif}</td>
                            <td className="py-2 px-2 text-[#aaa]">—</td>
                            <td className="py-2 px-2">
                              <Badge variant={v.result === "ok" ? "ok" : "warn"}>{v.result}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {glm?.key_finding && (
                <div className="bg-[#fafafa] border border-[#f0f0f0] border-l-2 border-l-[#0f0f0f] rounded-lg p-3">
                  <p className="text-[11px] text-[#555]">{glm.key_finding}</p>
                </div>
              )}
            </div>
          )}

          {/* Diagnostics Tab */}
          {tab === "diagnostics" && (
            <div className="space-y-3">
              {loading ? (
                <div className="h-48 bg-white rounded-[12px] animate-pulse" />
              ) : diag ? (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { title: "Shapiro-Wilk (Normality)", data: diag.shapiro_wilk },
                    { title: "Breusch-Pagan (Heteroscedasticity)", data: diag.breusch_pagan },
                    { title: "ADF Test (Stationarity)", data: diag.adf_test },
                  ].map(({ title, data }) => (
                    <div key={title} className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                      <p className="text-[11px] font-semibold mb-1">{title}</p>
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant={data.result === "pass" || data.result === "stationary" ? "ok" : "bad"}>
                          {data.result}
                        </Badge>
                        <span className="text-[11px] text-[#888]">
                          stat={data.statistic} p={data.p_value}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#888]">{data.interpretation}</p>
                    </div>
                  ))}
                  <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                    <p className="text-[11px] font-semibold mb-3">VIF — Multicollinearity</p>
                    {diag.vif_results?.map((v: any) => (
                      <div key={v.variable} className="flex justify-between py-1 border-b border-[#f5f5f5]">
                        <span className="text-[12px] text-[#555]">{v.variable}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#888]">{v.vif}</span>
                          <Badge variant={v.result === "ok" ? "ok" : "warn"}>{v.result}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* ARIMAX Tab */}
          {tab === "arimax" && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold mb-3">Model Parameters</p>
                  {loading ? <div className="h-32 bg-[#f5f5f5] rounded animate-pulse" /> : (
                    <div className="space-y-1.5">
                      {Object.entries(arimax?.params ?? {}).map(([k, v]: any) => (
                        <div key={k} className="flex justify-between text-[12px]">
                          <span className="text-[#888]">{k}</span>
                          <span className="text-[#0f0f0f] font-medium">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold mb-3">Fit Diagnostics</p>
                  {loading ? <div className="h-32 bg-[#f5f5f5] rounded animate-pulse" /> : (
                    <div className="space-y-2">
                      {[
                        { k: "RMSE", v: arimax?.rmse },
                        { k: "Ljung-Box p", v: arimax?.ljung_box_p },
                        { k: "Jarque-Bera p", v: arimax?.jarque_bera_p },
                        { k: "AIC", v: arimax?.aic },
                      ].map(({ k, v }) => (
                        <div key={k} className="flex justify-between text-[12px]">
                          <span className="text-[#888]">{k}</span>
                          <span className="text-[#0f0f0f] font-medium">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold mb-3">Forecast Scenarios</p>
                  <div className="space-y-2">
                    <ScenarioBox label="Normal" yield={2.85} rainfall={600} spei={0} />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                <p className="text-[11px] font-semibold mb-3">Actual vs Fitted — Zone III Maize</p>
                {loading ? <div className="h-48 bg-[#f5f5f5] rounded animate-pulse" /> : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="border-b border-[#f0f0f0]">
                          {["Year", "Actual Yield", "Fitted Yield", "Residual"].map(h => (
                            <th key={h} className="text-left py-2 px-3 text-[10px] font-semibold text-[#999] uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(arimax?.series ?? []).slice(0, 15).map((r: any) => (
                          <tr key={r.year} className="border-b border-[#fafafa]">
                            <td className="py-2 px-3">{r.year}</td>
                            <td className="py-2 px-3">{r.actual_yield}</td>
                            <td className="py-2 px-3">{r.fitted_yield ?? "—"}</td>
                            <td className="py-2 px-3 text-[#aaa]">
                              {r.fitted_yield ? (r.actual_yield - r.fitted_yield).toFixed(3) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
