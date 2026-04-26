"use client";
import { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { DataTable } from "@/components/DataTable";
import { Badge } from "@/components/Badge";
import { getAllZones } from "@/lib/api";

const ZONE_COLORS: Record<string, string> = {
  "Zone I": "bg-[#111]",
  "Zone II": "bg-[#333]",
  "Zone III": "bg-[#666]",
  "Zone IV": "bg-[#999]",
  "Zone V": "bg-[#ccc]",
};
const ZONE_RAIN: Record<string, string> = {
  "Zone I": "700–1000 mm",
  "Zone II": "500–700 mm",
  "Zone III": "350–500 mm",
  "Zone IV": "250–400 mm",
  "Zone V": "<250 mm",
};

function statusVariant(status: string) {
  if (status === "Sustainable") return "ok";
  if (status === "Marginal") return "warn";
  if (status === "Unsustainable") return "bad";
  return "critical";
}

export default function ZonesPage() {
  const [zones, setZones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState("All Zones");

  useEffect(() => {
    getAllZones()
      .then(setZones)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    selected === "All Zones" ? zones : zones.filter((z) => z.zone === selected);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/zones" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar
          title="Zone Analysis"
          tag="5 agro-ecological zones"
          right={
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="text-[11px] border border-[#e8e8e8] rounded-[6px] px-2 py-1 outline-none"
            >
              <option>All Zones</option>
              {["Zone I", "Zone II", "Zone III", "Zone IV", "Zone V"].map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          }
        />

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5 space-y-3">
          {/* Row 1 */}
          <div className="grid grid-cols-2 gap-3">
            {/* Zone Map */}
            <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
              <p className="text-[11px] font-semibold text-[#0f0f0f] mb-3">
                Spatial Distribution — Zimbabwe
              </p>
              <div className="space-y-2">
                {Object.entries(ZONE_COLORS).map(([zone, bg]) => (
                  <div
                    key={zone}
                    className={`${bg} rounded-[8px] px-3 py-2.5 flex justify-between items-center`}
                  >
                    <span
                      className={`text-[12px] font-medium ${
                        zone === "Zone V" ? "text-[#333]" : "text-white"
                      }`}
                    >
                      {zone}
                    </span>
                    <span
                      className={`text-[10px] ${
                        zone === "Zone V" ? "text-[#666]" : "text-white/60"
                      }`}
                    >
                      {ZONE_RAIN[zone]}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-[10px] text-[#aaa]">
                <span>◀ Low risk</span>
                <span>Critical ▶</span>
              </div>
            </div>

            {/* Zone Comparison Table */}
            <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
              <p className="text-[11px] font-semibold text-[#0f0f0f] mb-3">Zone Comparison</p>
              {loading ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-8 bg-[#f5f5f5] rounded animate-pulse" />
                  ))}
                </div>
              ) : (
                <DataTable
                  columns={[
                    { key: "zone", label: "Zone" },
                    { key: "avg_rainfall", label: "Rainfall", render: (v) => `${v} mm` },
                    { key: "avg_yield", label: "Yield", render: (v) => `${v} t/ha` },
                    { key: "avg_basis_risk", label: "Basis Risk" },
                    { key: "loss_ratio", label: "Loss Ratio" },
                    {
                      key: "sustainability_status",
                      label: "Status",
                      render: (v) => <Badge variant={statusVariant(v) as any}>{v}</Badge>,
                    },
                  ]}
                  rows={zones}
                />
              )}
            </div>
          </div>

          {/* Full Insurance Performance Table */}
          <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[11px] font-semibold text-[#0f0f0f] mb-3">
              Full Insurance Performance Metrics (Table 4.5.1)
            </p>
            <DataTable
              loading={loading}
              columns={[
                { key: "zone", label: "Zone" },
                { key: "avg_premium_zwl", label: "Avg Premium (ZWL)", render: (v) => v?.toFixed(0) },
                { key: "avg_payout_zwl", label: "Avg Payout (ZWL)", render: (v) => v?.toFixed(0) },
                { key: "loss_ratio", label: "Loss Ratio", render: (v) => v?.toFixed(2) },
                { key: "claim_frequency", label: "Claim Freq.", render: (v) => (v * 100).toFixed(0) + "%" },
                { key: "avg_basis_risk", label: "Basis Risk" },
                { key: "weather_station_density", label: "Station Density" },
                { key: "data_quality_score", label: "Data Quality" },
                {
                  key: "sustainability_status",
                  label: "Status",
                  render: (v) => <Badge variant={statusVariant(v) as any}>{v}</Badge>,
                },
              ]}
              rows={filtered}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
