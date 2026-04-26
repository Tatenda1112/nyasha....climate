import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import Badge from "../components/Badge";
import Layout from "../components/Layout";
import LoadingSpinner from "../components/LoadingSpinner";
import {
  exportModelResults,
  forecastARIMAX,
  getDiagnostics,
  predictBinomialGLM,
  predictGLM,
  predictPoissonGLM,
} from "../services/api";

const tabs = ["Gamma GLM", "Poisson GLM", "Binomial GLM", "ARIMAX", "Diagnostics"];

function sigFromP(p: number): string {
  if (p < 0.001) return "***";
  if (p < 0.01) return "**";
  if (p < 0.05) return "*";
  if (p < 0.1) return ".";
  return "NS";
}

function CoeffTable({ title, rows, message }: { title: string; rows: any[]; message?: string }) {
  if (!rows.length) {
    return (
      <div className="card">
        <div className="card-title">{title}</div>
        <div className="info-strip">{message || "Upload climate CSV to calculate this model."}</div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-title">{title}</div>
      <table className="tbl">
        <thead>
          <tr>
            <th>Predictor</th>
            <th>Coefficient</th>
            <th>Std Err</th>
            <th>Z-Value</th>
            <th>P-Value</th>
            <th>IRR/OR</th>
            <th>Sig</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r: any) => (
            <tr key={r.predictor} className={String(r.predictor).toLowerCase().includes("spei") ? "tbl-hl" : ""}>
              <td>{r.predictor}</td>
              <td>{r.coefficient ?? "-"}</td>
              <td>{r.std_err ?? "-"}</td>
              <td>{r.z_value ?? "-"}</td>
              <td>{r.p_value ?? "-"}</td>
              <td>{r.irr ?? "-"}</td>
              <td>
                <Badge value={r.significance || (typeof r.p_value === "number" ? sigFromP(Number(r.p_value)) : "-")} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function YieldModelling() {
  const [active, setActive] = useState("Gamma GLM");
  const [exporting, setExporting] = useState(false);
  const [zone, setZone] = useState("Zone III");
  const [crop, setCrop] = useState("Maize");

  const modelInput = useMemo(
    () => ({ zone, crop, rainfall_mm: 600, temperature_c: 26, drought_spei: 0 }),
    [zone, crop]
  );
  const diagnosticsZone = useMemo(() => zone.replace("Zone ", ""), [zone]);

  const gammaQuery = useQuery({ queryKey: ["gamma-glm", modelInput], queryFn: () => predictGLM(modelInput), retry: 0, refetchOnWindowFocus: false });
  const poissonQuery = useQuery({ queryKey: ["poisson-glm", modelInput], queryFn: () => predictPoissonGLM(modelInput), retry: 0, refetchOnWindowFocus: false });
  const binomialQuery = useQuery({ queryKey: ["binomial-glm", modelInput], queryFn: () => predictBinomialGLM(modelInput), retry: 0, refetchOnWindowFocus: false });
  const arimaxQuery = useQuery({ queryKey: ["arimax-forecast", modelInput], queryFn: () => forecastARIMAX(modelInput), retry: 0, refetchOnWindowFocus: false });
  const diagnosticsQuery = useQuery({
    queryKey: ["diagnostics", diagnosticsZone, crop],
    queryFn: () => getDiagnostics(diagnosticsZone, crop),
    retry: 0,
    refetchOnWindowFocus: false
  });

  const hasAnyResult = Boolean(gammaQuery.data || poissonQuery.data || binomialQuery.data || arimaxQuery.data || diagnosticsQuery.data);
  const loading = !hasAnyResult && (gammaQuery.isLoading || poissonQuery.isLoading || binomialQuery.isLoading || arimaxQuery.isLoading || diagnosticsQuery.isLoading);
  const fatalError = gammaQuery.isError && poissonQuery.isError && binomialQuery.isError && arimaxQuery.isError && diagnosticsQuery.isError;

  const gamma = gammaQuery.data ?? { coefficients: [], predicted_yield: 0, model_aic: null, model_deviance: null, no_data: true };
  const poisson = poissonQuery.data ?? { coefficients: [], model_aic: null, model_deviance: null, no_data: true };
  const binomial = binomialQuery.data ?? { coefficients: [], model_aic: null, model_deviance: null, threshold: null, no_data: true };
  const arimax = arimaxQuery.data ?? {
    predicted_yield: 0,
    parameters: [],
    fit_diagnostics: { rmse: 0, ljung_box_p: 0, ljung_box_status: "no_data", jarque_bera_p: 0, jarque_bera_status: "no_data", aic: null },
    scenarios: {
      normal: { rainfall: 0, spei: 0, yield: 0 },
      drought: { rainfall: 0, spei: 0, yield: 0 },
      wet: { rainfall: 0, spei: 0, yield: 0 },
    },
    no_data: true,
  };
  const diagnostics = diagnosticsQuery.data ?? {
    shapiro_wilk: { statistic: 0, p_value: 0, result: "no_data" },
    breusch_pagan: { statistic: 0, p_value: 0, result: "no_data" },
    vif: [],
    adf: { statistic: 0, p_value: 0, result: "no_data" },
    no_data: true,
  };

  const noData = Boolean(gamma?.no_data && poisson?.no_data && binomial?.no_data && arimax?.no_data && diagnostics?.no_data);
  const readinessMessages = [gamma?.message, poisson?.message, binomial?.message, arimax?.message, diagnostics?.message]
    .filter((msg): msg is string => Boolean(msg));

  const maxVif = useMemo(() => {
    if (!diagnostics?.vif || !diagnostics.vif.length) return 0;
    return Math.max(...diagnostics.vif.map((v: any) => Number(v.vif)), 0);
  }, [diagnostics]);

  if (loading) {
    return (
      <Layout topbarTitle="Yield Modelling" topbarSubtitle="Statistical outputs">
        <LoadingSpinner />
      </Layout>
    );
  }

  const handleExport = async () => {
    setExporting(true);
    try {
      const payload = await exportModelResults(modelInput);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `yield_modelling_${modelInput.zone.replace(/\s+/g, "_")}_${modelInput.crop}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      window.alert("Export failed. Ensure backend is running and restarted.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout
      topbarTitle="Yield Modelling"
      topbarSubtitle="Statistical outputs"
      topbarRight={
        <>
          <select className="fsel" value={zone} onChange={(e) => setZone(e.target.value)}>
            <option>Zone I</option>
            <option>Zone II</option>
            <option>Zone III</option>
            <option>Zone IV</option>
            <option>Zone V</option>
          </select>
          <select className="fsel" value={crop} onChange={(e) => setCrop(e.target.value)}>
            <option>Maize</option>
            <option>Sorghum</option>
            <option>Millet</option>
            <option>Tobacco</option>
          </select>
          <button className="btn-p" disabled={exporting} onClick={handleExport}>
            {exporting ? "Exporting..." : "Export results"}
          </button>
        </>
      }
    >
      {fatalError ? (
        <div className="info-strip">All modelling endpoints failed. Check backend server on http://127.0.0.1:8000 then refresh.</div>
      ) : null}
      {noData ? <div className="info-strip">No modelling data loaded yet. Upload climate CSV first.</div> : null}
      {noData && readinessMessages.length ? <div className="info-strip">{readinessMessages[0]}</div> : null}
      {(gammaQuery.isError || poissonQuery.isError || binomialQuery.isError || arimaxQuery.isError || diagnosticsQuery.isError) ? (
        <div className="info-strip">Some model endpoints are unavailable. Restart backend to load all tabs.</div>
      ) : null}

      <div className="tabs">
        {tabs.map((tab) => (
          <button key={tab} className={`tab ${active === tab ? "active" : ""}`} onClick={() => setActive(tab)}>{tab}</button>
        ))}
      </div>

      {active === "Gamma GLM" && (
        <div className="stat-row g2">
          <CoeffTable title="GAMMA GLM - COEFFICIENT TABLE" rows={gamma?.coefficients ?? []} message={gamma?.message} />
          <div className="card">
            <div className="card-title">MODEL FIT</div>
            <div className="info-strip">
              Predicted yield: {gamma?.predicted_yield ?? 0} t/ha<br />
              AIC: {gamma?.model_aic ?? "-"}<br />
              Deviance: {gamma?.model_deviance ?? "-"}<br />
              Rows used: {gamma?.rows_used ?? "-"}<br />
              {gamma?.message ? `Info: ${gamma.message}` : ""}
            </div>
          </div>
        </div>
      )}

      {active === "Poisson GLM" && (
        <CoeffTable title="POISSON GLM - COUNT LINK" rows={poisson?.coefficients ?? []} message={poisson?.message} />
      )}

      {active === "Binomial GLM" && (
        <div className="stat-row g2">
          <CoeffTable title="BINOMIAL GLM - LOGIT LINK" rows={binomial?.coefficients ?? []} message={binomial?.message} />
          <div className="card">
            <div className="card-title">BINOMIAL MODEL FIT</div>
            <div className="info-strip">
              AIC: {binomial?.model_aic ?? "-"}<br />
              Deviance: {binomial?.model_deviance ?? "-"}<br />
              Yield threshold for binary outcome: {binomial?.threshold ?? "-"}
            </div>
          </div>
        </div>
      )}

      {active === "ARIMAX" && (
        <div className="card">
          <div className="card-title">ARIMAX MODEL - ZONE III MAIZE YIELD FORECASTING</div>
          {!arimax?.parameters?.length ? (
            <div className="info-strip">Upload climate CSV to calculate ARIMAX and scenarios.</div>
          ) : (
            <div className="stat-row g3">
              <div>
                <div className="fs-title">Model Parameters</div>
                <table className="tbl">
                  <tbody>
                    {arimax.parameters.map((p: any) => (
                      <tr key={p.name} className={String(p.name).toLowerCase().includes("spei") ? "tbl-hl" : ""}>
                        <td>{p.name}</td><td>{p.coeff}</td><td>{p.p_value ?? "-"} {p.significance ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <div className="fs-title">Fit Diagnostics</div>
                <table className="tbl"><tbody>
                  <tr><td>RMSE</td><td>{arimax.fit_diagnostics?.rmse ?? 0}</td><td><Badge value="Computed" /></td></tr>
                  <tr><td>Ljung-Box p</td><td>{arimax.fit_diagnostics?.ljung_box_p ?? 0}</td><td><Badge value={arimax.fit_diagnostics?.ljung_box_status ?? "-"} /></td></tr>
                  <tr><td>Jarque-Bera p</td><td>{arimax.fit_diagnostics?.jarque_bera_p ?? 0}</td><td><Badge value={arimax.fit_diagnostics?.jarque_bera_status ?? "-"} /></td></tr>
                  <tr><td>AIC</td><td>{arimax.fit_diagnostics?.aic ?? "-"}</td><td>-</td></tr>
                </tbody></table>
              </div>
              <div>
                <div className="fs-title">Climate Scenario Forecasts</div>
                <div className="scenario-stack">
                  <div className="sc-box"><div><div className="sc-lbl">NORMAL SEASON</div><div className="sc-sub">{arimax.scenarios?.normal?.rainfall ?? 0}mm · SPEI {arimax.scenarios?.normal?.spei ?? 0}</div></div><div className="big-val">{arimax.scenarios?.normal?.yield ?? 0} t/ha</div></div>
                  <div className="sc-box"><div><div className="sc-lbl">DROUGHT SCENARIO</div><div className="sc-sub">{arimax.scenarios?.drought?.rainfall ?? 0}mm · SPEI {arimax.scenarios?.drought?.spei ?? 0}</div></div><div className="big-val">{arimax.scenarios?.drought?.yield ?? 0} t/ha</div></div>
                  <div className="sc-box"><div><div className="sc-lbl">WET YEAR</div><div className="sc-sub">{arimax.scenarios?.wet?.rainfall ?? 0}mm · SPEI {arimax.scenarios?.wet?.spei ?? 0}</div></div><div className="big-val">{arimax.scenarios?.wet?.yield ?? 0} t/ha</div></div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {active === "Diagnostics" && (
        <div className="card">
          {diagnostics?.no_data ? (
            <div className="info-strip">Upload climate CSV to calculate diagnostics.</div>
          ) : (
            <>
              <div className="stat-row g4">
                <div className="stat-card"><div className="stat-label">Shapiro p</div><div className="stat-value">{diagnostics.shapiro_wilk?.p_value ?? 0}</div></div>
                <div className="stat-card"><div className="stat-label">Breusch-Pagan p</div><div className="stat-value">{diagnostics.breusch_pagan?.p_value ?? 0}</div></div>
                <div className="stat-card"><div className="stat-label">ADF stat</div><div className="stat-value">{diagnostics.adf?.statistic ?? 0}</div></div>
                <div className="stat-card"><div className="stat-label">VIF max</div><div className="stat-value">{maxVif}</div></div>
              </div>
              <div className="card" style={{ padding: 0, boxShadow: "none" }}>
                <div className="card-title">DIAGNOSTIC TESTS</div>
                <table className="tbl">
                  <thead><tr><th>Test</th><th>Statistic</th><th>P-Value</th><th>Result</th></tr></thead>
                  <tbody>
                    <tr><td>Shapiro-Wilk Normality</td><td>{diagnostics.shapiro_wilk?.statistic ?? 0}</td><td>{diagnostics.shapiro_wilk?.p_value ?? 0}</td><td><Badge value={diagnostics.shapiro_wilk?.result ?? "-"} /></td></tr>
                    <tr><td>Breusch-Pagan Heterosked.</td><td>{diagnostics.breusch_pagan?.statistic ?? 0}</td><td>{diagnostics.breusch_pagan?.p_value ?? 0}</td><td><Badge value={diagnostics.breusch_pagan?.result ?? "-"} /></td></tr>
                    {(diagnostics.vif ?? []).map((v: any) => (
                      <tr key={v.variable}><td>VIF - {v.variable}</td><td>{v.vif}</td><td>-</td><td><Badge value={v.result} /></td></tr>
                    ))}
                    <tr><td>ADF Stationarity</td><td>{diagnostics.adf?.statistic ?? 0}</td><td>{diagnostics.adf?.p_value ?? 0}</td><td><Badge value={diagnostics.adf?.result ?? "-"} /></td></tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </Layout>
  );
}
