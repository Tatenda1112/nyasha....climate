"use client";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";

const FINDINGS = [
  {
    section: "4.4 — GLM Analysis",
    items: [
      "Drought SPEI is the only statistically significant yield predictor (p<0.001, IRR=1.077).",
      "Rainfall is near-significant (p=0.065) — approaches significance threshold.",
      "Temperature shows no significant effect on yield (p=0.301).",
      "Correlation r=−0.84 between Drought SPEI and crop yield (strong negative).",
    ],
  },
  {
    section: "4.5 — Insurance Performance",
    items: [
      "Zone V: Loss ratio 2.21 — Critical. Premium redesign urgently needed.",
      "Zone IV: Loss ratio 1.89 — Critical. Major structural issues.",
      "Zone III: Loss ratio 1.29 — Unsustainable. Requires intervention.",
      "Zone II: Loss ratio 0.69 — Marginal. Monitor closely.",
      "Zone I: Loss ratio 0.34 — Sustainable. Near-optimal design.",
    ],
  },
  {
    section: "4.6 — ARIMAX Forecasting",
    items: [
      "ARIMAX(1,1,1) achieves RMSE=0.691 t/ha on Zone III Maize.",
      "Ljung-Box p=0.82 — residuals show no serial correlation (good fit).",
      "Drought scenario: 1.56 t/ha at SPEI=−2.0 (rainfall 350mm).",
      "Normal scenario: 2.85 t/ha at SPEI=0 (rainfall 600mm).",
      "Wet scenario: 3.65 t/ha at SPEI=+1.0 (rainfall 800mm).",
    ],
  },
  {
    section: "4.1 — Farmer Survey",
    items: [
      "Only 35.8% of 500 surveyed farmers have adopted insurance.",
      "Climate awareness scores 3.40/5 — above neutral but not high.",
      "Trust in insurer scores 2.55/4 — key barrier to adoption.",
      "Awareness–adoption gap: high awareness does not translate to uptake.",
      "Zone I adoption 62% vs Zone V only 16% — strong spatial gradient.",
    ],
  },
  {
    section: "5.4 — Policy Recommendations",
    items: [
      "Zones III–V require fundamental premium and payout restructuring.",
      "Government subsidy programmes needed to bridge loss ratio gaps.",
      "Weather station density in Zones IV–V too low for reliable index.",
      "Farmer trust-building programmes critical to bridge awareness–adoption gap.",
      "Zone I–II designs can serve as templates for sustainable product structure.",
    ],
  },
];

export default function ReportsPage() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/reports" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar
          title="Reports"
          tag="Research findings summary"
          right={
            <button
              onClick={() => window.print()}
              className="text-[11px] text-[#555] border border-[#e8e8e8] rounded-[6px] px-3 py-1 hover:bg-[#f5f5f5]"
            >
              Print / Export PDF
            </button>
          }
        />

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5 space-y-3">
          {/* Header */}
          <div className="bg-white rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
            <p className="text-[10px] font-semibold text-[#999] uppercase tracking-wider mb-1">Research Report</p>
            <h2 className="text-[18px] font-bold text-[#0f0f0f] tracking-tight leading-tight">
              Climate Risk and Index-Based Crop Insurance in Zimbabwe
            </h2>
            <p className="text-[12px] text-[#888] mt-1">
              Chiwandambebvu (2025) • Harare Institute of Technology • n=375 observations, n=500 surveyed farmers
            </p>
            <div className="flex gap-3 mt-3">
              {[
                { label: "Study Period", value: "2000–2024" },
                { label: "Zones Covered", value: "5 (I–V)" },
                { label: "Crops", value: "Maize, Sorghum, Millet" },
                { label: "Observations", value: "375" },
              ].map(({ label, value }) => (
                <div key={label} className="bg-[#fafafa] rounded-[8px] px-3 py-2">
                  <p className="text-[10px] text-[#aaa]">{label}</p>
                  <p className="text-[13px] font-semibold text-[#0f0f0f]">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Findings by Section */}
          {FINDINGS.map(({ section, items }) => (
            <div key={section} className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
              <p className="text-[11px] font-semibold text-[#0f0f0f] mb-2">{section}</p>
              <div className="space-y-1.5">
                {items.map((item, i) => (
                  <p key={i} className="text-[12px] text-[#555] leading-relaxed flex gap-2">
                    <span className="text-[#ccc] mt-0.5 shrink-0">•</span>
                    {item}
                  </p>
                ))}
              </div>
            </div>
          ))}

          <div className="bg-[#0f0f0f] rounded-[12px] p-4">
            <p className="text-white text-[11px] font-semibold mb-1">Central Conclusion</p>
            <p className="text-[#888] text-[12px] leading-relaxed">
              Index-based crop insurance in Zimbabwe is financially unsustainable in 3 of 5 agro-ecological zones.
              Drought SPEI is the primary yield driver. Structural redesign of premiums, payouts, and government
              subsidy programmes is required — especially in Zones III, IV, and V — before any commercial rollout.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
