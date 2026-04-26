"use client";
import { useState, useEffect } from "react";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { DataTable } from "@/components/DataTable";
import { BarChart } from "@/components/BarChart";
import { Badge } from "@/components/Badge";
import { getSurveyFull, getSurveyData } from "@/lib/api";

export default function FarmerSurveyPage() {
  const [summary, setSummary] = useState<any>(null);
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getSurveyFull(), getSurveyData()])
      .then(([s, d]) => { setSummary(s); setData(d.rows ?? []); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/farmer-survey" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Farmer Survey" tag="n=500 respondents" />

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5 space-y-3">
          {/* Stat Row */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "Total Respondents", value: summary?.total_respondents ?? 500 },
              { label: "Adoption Rate", value: `${summary?.adoption_pct ?? 35.8}%` },
              { label: "Avg Age", value: `${summary?.avg_age ?? 47.6} yrs` },
              { label: "Avg Years Farming", value: `${summary?.avg_years_farming ?? 18.3} yrs` },
            ].map(({ label, value }) => (
              <div key={label} className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                <p className="text-[10px] text-[#aaa] uppercase tracking-wider mb-1">{label}</p>
                {loading ? (
                  <div className="h-6 w-16 bg-[#f0f0f0] rounded animate-pulse" />
                ) : (
                  <p className="text-[22px] font-bold text-[#0f0f0f] tracking-tight leading-none">{value}</p>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Perception Scores */}
            <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
              <p className="text-[11px] font-semibold mb-3">Perception & Behaviour Scores</p>
              <BarChart
                loading={loading}
                rows={[
                  { label: "Climate Awareness (out of 5)", value: summary?.climate_awareness_avg ?? 3.40, maxValue: 5, note: `${summary?.climate_awareness_avg ?? 3.40}/5` },
                  { label: "Trust in Insurer (out of 4)", value: summary?.trust_score_avg ?? 2.55, maxValue: 4, note: `${summary?.trust_score_avg ?? 2.55}/4` },
                  { label: "Insurance Adoption (%)", value: summary?.adoption_pct ?? 35.8, maxValue: 100, note: `${summary?.adoption_pct ?? 35.8}%` },
                ]}
              />
              <div className="mt-4 pt-3 border-t border-[#f5f5f5]">
                <p className="text-[11px] text-[#888]">
                  Adopters avg trust: <strong>{summary?.adopter_avg_trust ?? 2.9}</strong> vs Non-adopters:{" "}
                  <strong>{summary?.non_adopter_avg_trust ?? 2.2}</strong>
                </p>
              </div>
            </div>

            {/* Adoption by Zone */}
            <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
              <p className="text-[11px] font-semibold mb-3">Adoption Rate by Zone</p>
              <BarChart
                loading={loading}
                rows={Object.entries(summary?.adoption_by_zone ?? { "Zone I": 62, "Zone II": 48, "Zone III": 31, "Zone IV": 22, "Zone V": 16 }).map(([zone, pct]) => ({
                  label: zone,
                  value: pct as number,
                  maxValue: 100,
                  note: `${pct}%`,
                }))}
              />
            </div>
          </div>

          {/* Education Distribution */}
          <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[11px] font-semibold mb-3">Education Level Distribution</p>
            {loading ? <div className="h-8 bg-[#f5f5f5] rounded animate-pulse" /> : (
              <div className="flex gap-3">
                {Object.entries(summary?.education_distribution ?? { Primary: 38.4, Secondary: 41.6, Tertiary: 20.0 }).map(([level, pct]) => (
                  <div key={level} className="flex-1 bg-[#fafafa] border border-[#f0f0f0] rounded-[8px] p-3 text-center">
                    <p className="text-[20px] font-bold text-[#0f0f0f]">{pct}%</p>
                    <p className="text-[10px] text-[#aaa] mt-0.5">{level}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Raw Data Table */}
          <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[11px] font-semibold mb-3">Survey Respondents (first 100)</p>
            <DataTable
              loading={loading}
              columns={[
                { key: "Respondent_ID", label: "ID" },
                { key: "Age", label: "Age" },
                { key: "Zone", label: "Zone" },
                { key: "Education_Level", label: "Education" },
                { key: "Insurance_Adoption", label: "Adopted", render: (v) => <Badge variant={v ? "ok" : "neutral"}>{v ? "Yes" : "No"}</Badge> },
                { key: "Trust_Score", label: "Trust (1-4)" },
                { key: "Climate_Awareness", label: "Awareness (1-5)" },
                { key: "Years_Farming", label: "Yrs Farming" },
              ]}
              rows={data}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
