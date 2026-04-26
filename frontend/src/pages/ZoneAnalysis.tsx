import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import Badge from "../components/Badge";
import Layout from "../components/Layout";
import LoadingSpinner from "../components/LoadingSpinner";
import { getInsuranceMetrics, getZoneStats, getZones } from "../services/api";

export default function ZoneAnalysis() {
  const zones = useQuery({ queryKey: ["zones"], queryFn: getZones, retry: 1 });
  const metrics = useQuery({ queryKey: ["insurance-metrics"], queryFn: getInsuranceMetrics, retry: 1 });
  const stats = useQuery({ queryKey: ["zone-stats"], queryFn: getZoneStats, retry: 1 });

  const comparison = useMemo(() => {
    if (!metrics.data || !stats.data) return [];
    return metrics.data.map((m) => {
      const s = stats.data.find((row) => row.zone === m.zone);
      return {
        zone: m.zone,
        rainfall: s ? `~${Math.round(s.avg_rainfall_mm)}mm` : "-",
        yieldValue: s ? `${s.avg_yield_t_ha.toFixed(2)} t/ha` : "-",
        basisRisk: s ? s.avg_basis_risk.toFixed(2) : m.basis_risk.toFixed(2),
        lossRatio: m.loss_ratio.toFixed(2),
        status: m.status
      };
    });
  }, [metrics.data, stats.data]);

  if (zones.isLoading || metrics.isLoading || stats.isLoading) {
    return <LoadingSpinner />;
  }

  if (zones.isError || metrics.isError || stats.isError || !metrics.data || !stats.data) {
    return (
      <Layout topbarTitle="Zone Analysis" topbarSubtitle="5 agro-ecological zones">
        <div className="card"><div className="info-strip">Failed to load zone analysis data from backend.</div></div>
      </Layout>
    );
  }

  return (
    <Layout
      topbarTitle="Zone Analysis"
      topbarSubtitle="5 agro-ecological zones"
      topbarRight={
        <>
          <select className="fsel"><option>All zones</option></select>
          <div className="avatar">RN</div>
        </>
      }
    >
      <div className="stat-row g2">
        <div className="card">
          <div className="card-title">SPATIAL DISTRIBUTION - ZIMBABWE</div>
          <div className="zone-map">
            <div className="zn z1">Zone I<br />&gt; 800mm</div>
            <div className="zn z2">Zone II<br />850-800mm</div>
            <div className="zn z3">Zone III<br />500-650mm</div>
            <div className="zn z4">Zone IV<br />400-500mm</div>
            <div className="zn z5">Zone V<br />&lt; 400mm</div>
            <div className="map-leg">
              <div className="leg-row"><span className="leg-dot dot1" />Zone I: Low risk</div>
              <div className="leg-row"><span className="leg-dot dot3" />Zone III: Medium</div>
              <div className="leg-row"><span className="leg-dot dot5" />Zone V: Critical</div>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-title">ZONE COMPARISON</div>
          <table className="tbl">
            <thead><tr><th>Zone</th><th>Rainfall</th><th>Yield</th><th>Basis Risk</th><th>Loss Ratio</th><th>Status</th></tr></thead>
            <tbody>
              {comparison.map((r) => (
                <tr key={r.zone} className={r.zone === "Zone III" || r.zone === "Zone IV" || r.zone === "Zone V" ? "tbl-hl" : ""}>
                  <td>{r.zone}</td><td>{r.rainfall}</td><td>{r.yieldValue}</td><td>{r.basisRisk}</td><td>{r.lossRatio}</td><td><Badge value={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-title">FULL INSURANCE PERFORMANCE METRICS</div>
        <table className="tbl">
          <thead>
            <tr>
              <th>Zone</th><th>Avg Premium (ZWL)</th><th>Avg Payout (ZWL)</th><th>Claim Freq.</th><th>Basis Risk</th>
              <th>Total Premiums</th><th>Total Payouts</th><th>Loss Ratio</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {metrics.data.map((m) => (
              <tr key={m.zone}>
                <td>{m.zone}</td><td>{m.avg_premium}</td><td>{m.avg_payout}</td><td>{m.claim_frequency}</td><td>{m.basis_risk}</td>
                <td>{m.total_premiums}</td><td>{m.total_payouts}</td><td>{m.loss_ratio}</td><td><Badge value={m.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
