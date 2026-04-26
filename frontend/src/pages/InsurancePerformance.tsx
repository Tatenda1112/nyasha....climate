import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import Badge from "../components/Badge";
import Layout from "../components/Layout";
import LoadingSpinner from "../components/LoadingSpinner";
import { getInsuranceMetrics } from "../services/api";

export default function InsurancePerformance() {
  const { data, isLoading, isError } = useQuery({ queryKey: ["ins-metrics"], queryFn: getInsuranceMetrics, retry: 1 });
  if (isLoading) return <LoadingSpinner />;

  if (isError || !data) {
    return (
      <Layout topbarTitle="Insurance Performance" topbarSubtitle="Zone-level sustainability metrics">
        <div className="card"><div className="info-strip">Failed to load insurance performance data from backend.</div></div>
      </Layout>
    );
  }

  const color = (v: number) => (v < 0.8 ? "#2a6a2a" : v <= 1.3 ? "#8a5500" : "#8a1a1a");

  return (
    <Layout topbarTitle="Insurance Performance" topbarSubtitle="Zone-level sustainability metrics">
      <div className="card" style={{ height: 320 }}>
        <div className="card-title">LOSS RATIOS BY ZONE</div>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="zone" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="loss_ratio">
              {data.map((d) => (
                <Cell key={d.zone} fill={color(d.loss_ratio)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <div className="card-title">FULL METRICS TABLE</div>
        <table className="tbl">
          <thead>
            <tr><th>Zone</th><th>Avg Premium</th><th>Avg Payout</th><th>Claim Freq.</th><th>Basis Risk</th><th>Total Premiums</th><th>Total Payouts</th><th>Loss Ratio</th><th>Status</th></tr>
          </thead>
          <tbody>
            {data.map((m) => (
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
