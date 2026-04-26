"use client";
import { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { DataTable } from "@/components/DataTable";
import { Badge } from "@/components/Badge";
import { getAllZones, getLossRatios } from "@/lib/api";

function statusVariant(s: string) {
  if (s === "Sustainable") return "ok";
  if (s === "Marginal") return "warn";
  if (s === "Unsustainable") return "bad";
  return "critical";
}

export default function InsurancePerformancePage() {
  const [zones, setZones] = useState<any[]>([]);
  const [lossData, setLossData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAllZones(), getLossRatios()])
      .then(([z, l]) => { setZones(z); setLossData(l); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/insurance-performance" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Insurance Performance" tag="Zone financial sustainability" />

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5 space-y-3">
          {/* Summary Cards */}
          <div className="grid grid-cols-5 gap-3">
            {(lossData?.zones ?? []).map((z: any) => (
              <div key={z.zone} className={`bg-white rounded-[12px] p-3 shadow-[0_1px_2px_rgba(0,0,0,.04)] border-t-2 ${z.loss_ratio >= 1.5 ? "border-t-[#0f0f0f]" : z.loss_ratio >= 1.0 ? "border-t-[#c9842a]" : "border-t-[#3a8a3a]"}`}>
                <p className="text-[10px] text-[#aaa] uppercase tracking-wider">{z.zone}</p>
                <p className="text-[22px] font-bold text-[#0f0f0f] leading-tight mt-0.5">{z.loss_ratio.toFixed(2)}</p>
                <Badge variant={statusVariant(z.status) as any}>{z.status}</Badge>
              </div>
            ))}
          </div>

          {/* Loss Ratio Visualisation */}
          <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[11px] font-semibold mb-3">Loss Ratio by Zone — Visual</p>
            {loading ? (
              <div className="space-y-3">{[1,2,3,4,5].map(i => <div key={i} className="h-6 bg-[#f5f5f5] rounded animate-pulse"/>)}</div>
            ) : (
              <div className="space-y-3">
                {(lossData?.zones ?? []).map((z: any) => (
                  <div key={z.zone} className="flex items-center gap-3">
                    <span className="text-[12px] text-[#555] w-16 shrink-0">{z.zone}</span>
                    <div className="flex-1 h-5 bg-[#f5f5f5] rounded-full overflow-hidden relative">
                      {/* Threshold line at 1.0 */}
                      <div className="absolute top-0 bottom-0 border-r border-[#0f0f0f]/20" style={{ left: "40%" }} />
                      <div
                        className={`h-full rounded-full ${z.loss_ratio >= 1.5 ? "bg-[#0f0f0f]" : z.loss_ratio >= 1.0 ? "bg-[#888]" : "bg-[#bbb]"}`}
                        style={{ width: `${z.bar_width_pct}%` }}
                      />
                    </div>
                    <span className={`text-[12px] font-semibold w-10 text-right ${z.loss_ratio >= 1.5 ? "text-[#8a1a1a]" : z.loss_ratio >= 1.0 ? "text-[#8a5500]" : "text-[#2a6a2a]"}`}>
                      {z.loss_ratio.toFixed(2)}
                    </span>
                  </div>
                ))}
                <p className="text-[10px] text-[#aaa] mt-1">▲ Threshold at 1.0 — above = unsustainable</p>
              </div>
            )}
          </div>

          {/* Full Table */}
          <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[11px] font-semibold mb-3">Complete Zone Performance Table</p>
            <DataTable
              loading={loading}
              columns={[
                { key: "zone", label: "Zone" },
                { key: "total_premiums", label: "Total Premiums", render: (v) => v ? `ZWL ${v.toLocaleString()}` : "—" },
                { key: "total_payouts", label: "Total Payouts", render: (v) => v ? `ZWL ${v.toLocaleString()}` : "—" },
                { key: "loss_ratio", label: "Loss Ratio", render: (v) => v?.toFixed(2) },
                { key: "claim_frequency", label: "Claim Freq.", render: (v) => v ? `${(v * 100).toFixed(0)}%` : "—" },
                { key: "avg_basis_risk", label: "Basis Risk" },
                { key: "weather_station_density", label: "Station Density" },
                { key: "data_quality_score", label: "Data Quality" },
                { key: "sustainability_status", label: "Status", render: (v) => <Badge variant={statusVariant(v) as any}>{v}</Badge> },
              ]}
              rows={zones}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
