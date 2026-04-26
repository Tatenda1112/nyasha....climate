import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import BarRow from "../components/BarRow";
import KpiCard from "../components/KpiCard";
import Layout from "../components/Layout";
import LoadingSpinner from "../components/LoadingSpinner";
import { getDashboardSummary, resetAllResults } from "../services/api";

type ResetResponse = {
  message?: string;
};

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [resetMessage, setResetMessage] = useState("");
  const [resetMessageType, setResetMessageType] = useState<"success" | "error" | "">("");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: getDashboardSummary
  });

  const resetMutation = useMutation({
    mutationFn: resetAllResults,
    onSuccess: async (response: ResetResponse) => {
      setResetMessage(response?.message ?? "Reset completed successfully.");
      setResetMessageType("success");

      await queryClient.invalidateQueries();
      await queryClient.refetchQueries({ queryKey: ["dashboard-summary"] });
      window.setTimeout(() => window.location.reload(), 150);
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setResetMessage(e.response?.data?.detail ?? e.message ?? "Reset failed.");
      setResetMessageType("error");
    }
  });

  const glmBarWidths = useMemo(() => {
    if (!data) return { spei: 100, rain: 35, temp: 18 };
    const toWidth = (p: number, fallback: number) => {
      if (p <= 0.001) return 100;
      if (p <= 0.01) return 80;
      if (p <= 0.05) return 60;
      if (p <= 0.1) return 35;
      if (Number.isFinite(p)) return 18;
      return fallback;
    };
    return {
      spei: toWidth(data.glm_results.spei_pvalue, 100),
      rain: toWidth(data.glm_results.rainfall_pvalue, 35),
      temp: toWidth(data.glm_results.temp_pvalue, 18)
    };
  }, [data]);

  const zoneChartRows = useMemo(
    () => [...(data?.loss_ratios_by_zone ?? [])].sort((a, b) => b.ratio - a.ratio),
    [data?.loss_ratios_by_zone]
  );

  const maxZoneRatio = Math.max(...zoneChartRows.map((x) => x.ratio), 1);

  const scenarioChartRows = useMemo(
    () => [
      { key: "Normal", yield: data?.arimax_scenarios.normal_yield ?? 0, rainfall: 600, spei: 0 },
      { key: "Drought", yield: data?.arimax_scenarios.drought_yield ?? 0, rainfall: 350, spei: -2 },
      { key: "Wet Year", yield: data?.arimax_scenarios.wet_yield ?? 0, rainfall: 800, spei: 1 }
    ],
    [data?.arimax_scenarios]
  );

  const maxScenarioYield = Math.max(...scenarioChartRows.map((row) => row.yield), 1);

  const formatPLabel = (value: number) => {
    if (!Number.isFinite(value)) return "--";
    if (value < 0.001) return "p < 0.001";
    return `p = ${value.toFixed(3)}`;
  };

  const getSignificanceLabel = (p: number) => {
    if (p <= 0.01) return "High confidence";
    if (p <= 0.05) return "Moderate confidence";
    if (p <= 0.1) return "Weak confidence";
    return "Low confidence";
  };

  if (isLoading) return <LoadingSpinner />;

  if (isError || !data) {
    return (
      <Layout topbarTitle="Research Overview" topbarSubtitle="Zimbabwe Dataset">
        <div className="card">
          <div className="card-title">Dashboard Error</div>
          <div className="info-strip">
            Failed to load dashboard summary from backend.
            <br />
            {(error as Error)?.message ?? "Unknown error"}
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      topbarTitle="Research Overview"
      topbarSubtitle="Zimbabwe Dataset"
      topbarRight={
        <>
          <div className="obs-count">n = {data.total_observations ?? "-"} observations</div>
          <button
            className="btn-s"
            disabled={resetMutation.isPending}
            onClick={() => {
              setResetMessage("");
              setResetMessageType("");
              const ok = window.confirm("Reset all uploaded data and results back to baseline?");
              if (ok) resetMutation.mutate();
            }}
          >
            {resetMutation.isPending ? "Resetting..." : "Reset all results"}
          </button>
          <div className="avatar">RN</div>
        </>
      }
    >
      <div className="dashboard-page">
      <div className="dashboard-hero">
        <div>
          <div className="hero-eyebrow">Climate Risk Intelligence</div>
          <div className="hero-title">Zimbabwe Crop Insurance Performance Dashboard</div>
          <div className="hero-sub">
            Clear overview of <strong>rainfall</strong>, <strong>yield performance</strong>, and
            <strong> insurance risk patterns</strong> from your uploaded data.
          </div>
        </div>
        <div className="hero-stat">
          <span>Dataset observations</span>
          <strong>{data.total_observations ?? "-"}</strong>
          <span>Farmers surveyed</span>
          <strong>{data.total_farmers ?? "-"}</strong>
        </div>
      </div>
      {data.uploaded_data_status ? (
        <div className="source-strip">
          <span className="source-title">Data sources</span>
          <span className={`source-pill ${data.uploaded_data_status.climate_connected ? "ok" : "off"}`}>
            Climate: {data.uploaded_data_status.climate_connected ? "Connected" : "Missing"}
          </span>
          <span className={`source-pill ${data.uploaded_data_status.survey_connected ? "ok" : "off"}`}>
            Survey: {data.uploaded_data_status.survey_connected ? "Connected" : "Missing"}
          </span>
          <span className={`source-pill ${data.uploaded_data_status.policies_connected ? "ok" : "off"}`}>
            Policies: {data.uploaded_data_status.policies_connected ? "Connected" : "Missing"}
          </span>
        </div>
      ) : null}
      {resetMessage ? (
        <div
          className="info-strip"
          style={{ marginBottom: 12, color: resetMessageType === "error" ? "#8a1a1a" : "#2a6a2a" }}
        >
          {resetMessage}
        </div>
      ) : null}

      <div className="stat-row g4">
        <KpiCard
          label="Avg Rainfall"
          value={String(data.avg_rainfall)}
          unit="mm"
          sub={`SD ± ${data.rainfall_sd}mm`}
        />
        <KpiCard
          label="Avg Crop Yield"
          value={String(data.avg_yield)}
          unit=" t/ha"
          sub={`Range ${data.yield_range_min}-${data.yield_range_max} t/ha`}
        />
        <KpiCard
          label="Insurance Adoption"
          value={String(data.adoption_rate)}
          unit="%"
          sub={`n = ${data.total_farmers} surveyed farmers`}
        />
        <KpiCard label="Avg Basis Risk" value={String(data.basis_risk_avg)} sub="Moderate index mismatch" />
      </div>

      <div className="stat-row g2 no-stretch">
        <div className="card">
          <div className="card-title">YIELD DRIVERS (MODEL SIGNIFICANCE)</div>
          <BarRow
            label="Drought Severity (SPEI)"
            value={formatPLabel(data.glm_results.spei_pvalue)}
            width={glmBarWidths.spei}
            badge={getSignificanceLabel(data.glm_results.spei_pvalue)}
          />
          <BarRow
            label="Rainfall mm"
            value={formatPLabel(data.glm_results.rainfall_pvalue)}
            width={glmBarWidths.rain}
            fillClass="gray"
            badge={getSignificanceLabel(data.glm_results.rainfall_pvalue)}
          />
          <BarRow
            label="Temperature"
            value={formatPLabel(data.glm_results.temp_pvalue)}
            width={glmBarWidths.temp}
            fillClass="light"
            badge={getSignificanceLabel(data.glm_results.temp_pvalue)}
          />
          <div className="card-note">
            <strong>SPEI impact ratio</strong> = {data.glm_results.spei_irr}. Correlation with yield is{" "}
            {data.glm_results.correlation_spei_yield}. Drought pressure remains the strongest yield driver.
          </div>
        </div>
        <div className="card card-spotlight">
          <div className="card-headline">
            <div className="card-title">INSURANCE PRESSURE BY ZONE</div>
            <span className="spotlight-pill">Threshold 1.0</span>
          </div>
          <div className="risk-bars">
            {zoneChartRows.map((row) => {
              const riskClass = row.ratio > 1 ? "bad" : row.ratio >= 0.8 ? "warn" : "ok";
              const riskLabel = row.ratio > 1 ? "High risk" : row.ratio >= 0.8 ? "Watch" : "Stable";
              return (
                <div className="risk-row" key={row.zone}>
                  <div className="risk-meta">
                    <div className="risk-zone">{row.zone}</div>
                    <span className={`badge ${row.ratio > 1 ? "b-bad" : row.ratio >= 0.8 ? "b-warn" : "b-ok"}`}>
                      {riskLabel}
                    </span>
                  </div>
                  <div className="risk-track">
                    <div
                      className={`risk-fill ${riskClass}`}
                      style={{ width: `${Math.max((row.ratio / maxZoneRatio) * 100, 10)}%` }}
                    />
                  </div>
                  <div className="risk-number">{row.ratio.toFixed(2)}</div>
                </div>
              );
            })}
          </div>
          <div className="card-note">
            <strong>Ratio above 1.0</strong> means payouts are higher than premiums collected. These zones usually need
            a policy redesign.
          </div>
        </div>
      </div>

      <div className="stat-row g2">
        <div className="card">
          <div className="card-title">YIELD FORECAST SCENARIOS</div>
          <div className="scenario-chart">
            {scenarioChartRows.map((row) => (
              <div className="scenario-chart-col" key={row.key}>
                <div className="scenario-chart-track">
                  <div
                    className={`scenario-chart-fill ${
                      row.key === "Normal" ? "normal" : row.key === "Drought" ? "drought" : "wet"
                    }`}
                    style={{ height: `${Math.max((row.yield / maxScenarioYield) * 100, 10)}%` }}
                  />
                </div>
                <div className="scenario-chart-value">{row.yield.toFixed(2)}</div>
                <div className="scenario-chart-label">{row.key}</div>
              </div>
            ))}
          </div>
          <div className="scenario-summary-row">
            {scenarioChartRows.map((row) => (
              <div className="scenario-summary-card" key={`${row.key}-detail`}>
                <div className="scenario-summary-top">
                  <div className="sc-lbl">{row.key.toUpperCase()}</div>
                  <div className="sc-val">{row.yield.toFixed(2)}</div>
                </div>
                <div className="sc-sub">{row.rainfall}mm · SPEI {row.spei > 0 ? `+${row.spei}` : row.spei}</div>
              </div>
            ))}
          </div>
          <div className="card-note">
            <strong>RMSE</strong> = {data.arimax_scenarios.rmse} · <strong>Ljung-Box p</strong> ={" "}
            {data.arimax_scenarios.ljung_box_p} · <strong>Jarque-Bera p</strong> ={" "}
            {data.arimax_scenarios.jarque_bera_p}
          </div>
        </div>

        <div className="card">
          <div className="card-title">FARMER SURVEY HIGHLIGHTS (N = {data.total_farmers})</div>
          <BarRow label="Adopted insurance" value={`${data.farmer_summary.adopted_pct}%`} width={data.farmer_summary.adopted_pct} />
          <BarRow
            label="Climate awareness"
            value={`${data.farmer_summary.climate_awareness_avg} / 5`}
            width={(data.farmer_summary.climate_awareness_avg / 5) * 100}
          />
          <BarRow
            label="Trust in insurer"
            value={`${data.farmer_summary.trust_avg} / 4`}
            width={(data.farmer_summary.trust_avg / 4) * 100}
          />
          <div className="card-note">
            <strong>Avg age</strong> {data.farmer_summary.avg_age} yrs. Monitor awareness-to-adoption conversion across
            zones.
          </div>
        </div>
      </div>
      </div>
    </Layout>
  );
}
