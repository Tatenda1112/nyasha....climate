"use client";

import { useEffect, useMemo, useState } from "react";

import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { useUser } from "@/hooks/useUser";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type Filters = {
  zone: string;
  crop: string;
  year_from: string;
  year_to: string;
};

type DashboardData = {
  summary: any;
  glm: any;
  lossRatios: any;
  scenarios: any;
  survey: any;
  findings: any;
};

const EMPTY_FILTERS: Filters = {
  zone: "",
  crop: "",
  year_from: "",
  year_to: "",
};

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  const asNumber = Number(value);
  return Number.isFinite(asNumber) && asNumber !== 0;
}

function displayValue(value: unknown, digits = 2): string {
  if (!hasValue(value)) return "--";
  const asNumber = Number(value);
  return Number.isInteger(asNumber) ? String(asNumber) : asNumber.toFixed(digits);
}

function StatSkeleton() {
  return (
    <div className="bg-white rounded-[12px] p-4 animate-pulse">
      <div className="h-3 w-20 bg-[#f5f5f5] rounded mb-3" />
      <div className="h-8 w-28 bg-[#f0f0f0] rounded mb-2" />
      <div className="h-2.5 w-32 bg-[#f5f5f5] rounded" />
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div className="bg-white rounded-[12px] p-4 animate-pulse h-48">
      <div className="h-3 w-40 bg-[#f5f5f5] rounded mb-4" />
      <div className="h-3 w-full bg-[#f5f5f5] rounded mb-3" />
      <div className="h-3 w-full bg-[#f5f5f5] rounded mb-3" />
      <div className="h-3 w-full bg-[#f5f5f5] rounded" />
    </div>
  );
}

function EmptyCardState() {
  return (
    <div className="flex flex-col items-center justify-center h-32 text-center">
      <div className="text-[11px] text-[#ccc] font-medium mb-1">No data for current selection</div>
      <div className="text-[10px] text-[#ddd]">Try removing filters to see all results</div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useUser();

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasActiveFilters =
    filters.zone !== "" ||
    filters.crop !== "" ||
    filters.year_from !== "" ||
    filters.year_to !== "";

  const filterLabel = useMemo(() => {
    const items: string[] = [];
    if (filters.zone) items.push(filters.zone);
    if (filters.crop) items.push(filters.crop);
    if (filters.year_from) items.push(`From ${filters.year_from}`);
    if (filters.year_to) items.push(`To ${filters.year_to}`);
    return items.join(" · ");
  }, [filters]);

  const fetchDashboardData = async (activeFilters: Filters) => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (activeFilters.zone) params.append("zone", activeFilters.zone);
      if (activeFilters.crop) params.append("crop", activeFilters.crop);
      if (activeFilters.year_from) params.append("year_from", activeFilters.year_from);
      if (activeFilters.year_to) params.append("year_to", activeFilters.year_to);

      const query = params.toString() ? `?${params.toString()}` : "";

      const [summary, glm, lossRatios, scenarios, survey, findings] = await Promise.all([
        fetch(`${API_URL}/dashboard/summary${query}`).then((r) => r.json()),
        fetch(`${API_URL}/dashboard/glm-significance${query}`).then((r) => r.json()),
        fetch(`${API_URL}/dashboard/loss-ratios${query}`).then((r) => r.json()),
        fetch(`${API_URL}/dashboard/arimax-scenarios`).then((r) => r.json()),
        fetch(`${API_URL}/dashboard/survey-summary`).then((r) => r.json()),
        fetch(`${API_URL}/dashboard/key-findings`).then((r) => r.json()),
      ]);

      setData({ summary, glm, lossRatios, scenarios, survey, findings });
    } catch {
      setError("Failed to load data. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(filters);
  }, [filters]);

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
  };

  const summary = data?.summary;
  const glmRows = data?.glm?.predictors ?? [];
  const lossRatioRows = data?.lossRatios?.zones ?? [];
  const findings = data?.findings?.findings ?? [];

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar activePage="/dashboard" />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar
          title="Research Overview"
          tag={summary?.study_period || "Zimbabwe 2000-2024"}
          right={
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#aaa]">
                n = {summary?.total_observations ?? 375} observations
              </span>
              <div className="w-7 h-7 rounded-full bg-[#0f0f0f] flex items-center justify-center text-white text-[10px] font-semibold">
                {user?.full_name?.[0] || "R"}
              </div>
            </div>
          }
        />

        <div className="bg-white border-b border-[#f0f0f0] px-5 py-3 flex items-center gap-3">
          <select
            className="h-8 text-[11px] border border-[#e8e8e8] rounded-md px-2.5 bg-white"
            value={filters.zone}
            onChange={(e) => setFilters((prev) => ({ ...prev, zone: e.target.value }))}
          >
            <option value="">All zones</option>
            <option value="Zone I">Zone I</option>
            <option value="Zone II">Zone II</option>
            <option value="Zone III">Zone III</option>
            <option value="Zone IV">Zone IV</option>
            <option value="Zone V">Zone V</option>
          </select>

          <select
            className="h-8 text-[11px] border border-[#e8e8e8] rounded-md px-2.5 bg-white"
            value={filters.crop}
            onChange={(e) => setFilters((prev) => ({ ...prev, crop: e.target.value }))}
          >
            <option value="">All crops</option>
            <option value="Maize">Maize</option>
            <option value="Sorghum">Sorghum</option>
            <option value="Millet">Millet</option>
          </select>

          <select
            className="h-8 text-[11px] border border-[#e8e8e8] rounded-md px-2.5 bg-white"
            value={filters.year_from}
            onChange={(e) => setFilters((prev) => ({ ...prev, year_from: e.target.value }))}
          >
            <option value="">All years</option>
            <option value="2000">2000</option>
            <option value="2005">2005</option>
            <option value="2010">2010</option>
            <option value="2015">2015</option>
            <option value="2020">2020</option>
          </select>

          <select
            className="h-8 text-[11px] border border-[#e8e8e8] rounded-md px-2.5 bg-white"
            value={filters.year_to}
            onChange={(e) => setFilters((prev) => ({ ...prev, year_to: e.target.value }))}
          >
            <option value="">2024</option>
            <option value="2024">2024</option>
            <option value="2023">2023</option>
            <option value="2020">2020</option>
            <option value="2015">2015</option>
            <option value="2010">2010</option>
          </select>

          {hasActiveFilters && (
            <span className="bg-[#f5f5f5] text-[#666] text-[10px] px-2.5 py-1 rounded-full font-medium">
              Filtered: {filterLabel}
            </span>
          )}

          {hasActiveFilters && (
            <button
              className="text-[10px] text-[#999] border border-[#e8e8e8] px-3 py-1 rounded-full hover:bg-[#fafafa]"
              onClick={handleReset}
            >
              Reset all
            </button>
          )}
        </div>

        <main className="flex-1 overflow-y-auto bg-[#f7f7f7] p-5 space-y-3">
          {error && (
            <div className="bg-[#fdf5f5] border border-[#f0e0e0] rounded-[12px] p-6 text-center">
              <div className="text-[12px] text-[#8a2222] font-medium mb-2">Could not load research data</div>
              <div className="text-[11px] text-[#999] mb-4">
                Make sure the FastAPI backend is running on http://localhost:8000
              </div>
              <button
                className="text-[11px] font-medium text-[#8a2222] border border-[#f0e0e0] px-3 py-1.5 rounded"
                onClick={() => fetchDashboardData(filters)}
              >
                Retry
              </button>
            </div>
          )}

          {!error && (
            <>
              <div className="grid grid-cols-4 gap-3">
                {loading ? (
                  <>
                    <StatSkeleton />
                    <StatSkeleton />
                    <StatSkeleton />
                    <StatSkeleton />
                  </>
                ) : (
                  <>
                    <div className={`bg-white rounded-[12px] p-4 ${hasValue(summary?.avg_rainfall) ? "" : "opacity-50"}`}>
                      <div className="text-[10px] text-[#aaa] uppercase mb-1.5">Avg Rainfall</div>
                      <div className="text-[24px] font-bold text-[#0f0f0f] leading-none">
                        {displayValue(summary?.avg_rainfall, 1)}
                        <span className="text-[13px] text-[#ccc] ml-0.5">mm</span>
                      </div>
                      <div className="text-[10px] text-[#ccc] mt-1.5">
                        {hasValue(summary?.avg_rainfall)
                          ? `SD ± ${displayValue(summary?.rainfall_sd, 1)}mm · ${summary?.study_period ?? "2000-2024"}`
                          : "No data for selection"}
                      </div>
                    </div>

                    <div className={`bg-white rounded-[12px] p-4 ${hasValue(summary?.avg_yield) ? "" : "opacity-50"}`}>
                      <div className="text-[10px] text-[#aaa] uppercase mb-1.5">Avg Crop Yield</div>
                      <div className="text-[24px] font-bold text-[#0f0f0f] leading-none">
                        {displayValue(summary?.avg_yield, 2)}
                        <span className="text-[13px] text-[#ccc] ml-0.5">t/ha</span>
                      </div>
                      <div className="text-[10px] text-[#ccc] mt-1.5">
                        {hasValue(summary?.avg_yield)
                          ? `Range ${displayValue(summary?.yield_min, 2)}-${displayValue(summary?.yield_max, 2)} t/ha`
                          : "No data for selection"}
                      </div>
                    </div>

                    <div className={`bg-white rounded-[12px] p-4 ${hasValue(summary?.insurance_adoption_pct) ? "" : "opacity-50"}`}>
                      <div className="text-[10px] text-[#aaa] uppercase mb-1.5">Insurance Adoption</div>
                      <div className="text-[24px] font-bold text-[#0f0f0f] leading-none">
                        {displayValue(summary?.insurance_adoption_pct, 1)}
                        <span className="text-[13px] text-[#ccc] ml-0.5">%</span>
                      </div>
                      <div className="text-[10px] text-[#ccc] mt-1.5">
                        {hasValue(summary?.insurance_adoption_pct)
                          ? `n = ${summary?.total_farmers_surveyed ?? 500} surveyed farmers`
                          : "No data for selection"}
                      </div>
                    </div>

                    <div className={`bg-white rounded-[12px] p-4 ${hasValue(summary?.avg_basis_risk) ? "" : "opacity-50"}`}>
                      <div className="text-[10px] text-[#aaa] uppercase mb-1.5">Avg Basis Risk</div>
                      <div className="text-[24px] font-bold text-[#0f0f0f] leading-none">{displayValue(summary?.avg_basis_risk, 2)}</div>
                      <div className="text-[10px] text-[#ccc] mt-1.5">
                        {hasValue(summary?.avg_basis_risk) ? "Moderate index mismatch" : "No data for selection"}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold text-[#0f0f0f] mb-3">Gamma GLM · Predictor Significance on Yield</p>
                  {loading ? (
                    <ChartSkeleton />
                  ) : glmRows.length === 0 ? (
                    <EmptyCardState />
                  ) : (
                    <div className="space-y-2.5">
                      {glmRows.map((row: any) => (
                        <div key={row.name}>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[12px] text-[#555]">{row.name}</span>
                            <span className="text-[10px] text-[#999]">p = {row.p_value}</span>
                          </div>
                          <div className="h-1.5 bg-[#f5f5f5] rounded-full overflow-hidden">
                            <div className="h-full bg-[#0f0f0f] rounded-full" style={{ width: `${row.bar_width_pct}%` }} />
                          </div>
                        </div>
                      ))}
                      <p className="text-[10px] text-[#888] mt-3">{data?.glm?.irr_note ?? "No model note"}</p>
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold text-[#0f0f0f] mb-3">Insurance Loss Ratio by Zone</p>
                  {loading ? (
                    <ChartSkeleton />
                  ) : lossRatioRows.length === 0 ? (
                    <EmptyCardState />
                  ) : (
                    <div className="space-y-2.5">
                      {lossRatioRows.map((z: any) => (
                        <div key={z.zone}>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[12px] text-[#555]">{z.zone}</span>
                            <span className="text-[11px] text-[#999]">{z.loss_ratio.toFixed(2)}</span>
                          </div>
                          <div className="h-1.5 bg-[#f5f5f5] rounded-full overflow-hidden">
                            <div className="h-full bg-[#0f0f0f] rounded-full" style={{ width: `${z.bar_width_pct}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold text-[#0f0f0f] mb-3">ARIMAX Forecast Scenarios · Zone III Maize</p>

                  {loading ? (
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      {[1, 2, 3].map((n) => (
                        <div key={n} className="bg-[#fafafa] border border-[#f0f0f0] rounded-[10px] p-4 text-[#ccc]">
                          <div className="text-[9px] font-semibold uppercase tracking-[.08em] mb-2">--</div>
                          <div className="text-[22px] font-bold tracking-tight leading-none mb-1">--</div>
                          <div className="text-[10px] font-normal mt-2">--</div>
                        </div>
                      ))}
                    </div>
                  ) : data?.scenarios ? (
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      {[
                        {
                          label: "Normal season",
                          value: data.scenarios.normal.yield,
                          sub: `${data.scenarios.normal.rainfall}mm · SPEI ${data.scenarios.normal.spei}`
                        },
                        {
                          label: "Drought scenario",
                          value: data.scenarios.drought.yield,
                          sub: `${data.scenarios.drought.rainfall}mm · SPEI ${data.scenarios.drought.spei}`
                        },
                        {
                          label: "Wet year",
                          value: data.scenarios.wet.yield,
                          sub: `${data.scenarios.wet.rainfall}mm · SPEI +${data.scenarios.wet.spei}`
                        }
                      ].map((s) => (
                        <div
                          key={s.label}
                          className="bg-[#fafafa] border border-[#f0f0f0] rounded-[10px] p-4"
                        >
                          <div className="text-[9px] font-semibold uppercase tracking-[.08em] text-[#aaa] mb-2">
                            {s.label}
                          </div>
                          <div className="text-[22px] font-bold text-[#0f0f0f] tracking-tight leading-none mb-1">
                            {s.value}
                            <span className="text-[13px] font-normal text-[#ccc] ml-1">t/ha</span>
                          </div>
                          <div className="text-[10px] text-[#bbb] font-normal mt-2">
                            {s.sub}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      {[1, 2, 3].map((n) => (
                        <div key={n} className="bg-[#fafafa] border border-[#f0f0f0] rounded-[10px] p-4 text-[#ccc]">
                          <div className="text-[9px] font-semibold uppercase tracking-[.08em] mb-2">--</div>
                          <div className="text-[22px] font-bold tracking-tight leading-none mb-1">--</div>
                          <div className="text-[10px] font-normal mt-2">--</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-[10px] text-[#aaa] mt-3">
                    RMSE = {data?.scenarios?.rmse ?? 0.691} · Ljung-Box p = {data?.scenarios?.ljung_box_p ?? 0.82} · Jarque-Bera p = {data?.scenarios?.jarque_bera_p ?? 0.74}
                  </p>
                </div>

                <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
                  <p className="text-[11px] font-semibold text-[#0f0f0f] mb-3">Farmer Survey Summary (n=500)</p>
                  {loading ? (
                    <ChartSkeleton />
                  ) : (
                    <div className="space-y-2.5">
                      {[
                        {
                          label: "Adopted insurance",
                          value: Number(data?.survey?.adoption_pct ?? 0),
                          max: 100,
                          note: `${data?.survey?.adoption_pct ?? "--"}%`,
                        },
                        {
                          label: "Climate awareness",
                          value: Number(data?.survey?.climate_awareness ?? 0),
                          max: 5,
                          note: `${data?.survey?.climate_awareness ?? "--"}/5`,
                        },
                        {
                          label: "Trust in insurer",
                          value: Number(data?.survey?.trust_score ?? 0),
                          max: 4,
                          note: `${data?.survey?.trust_score ?? "--"}/4`,
                        },
                      ].map((row) => {
                        const width = row.max > 0 ? Math.max(0, Math.min(100, (row.value / row.max) * 100)) : 0;
                        return (
                          <div key={row.label}>
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-[12px] text-[#555]">{row.label}</span>
                              <span className="text-[10px] text-[#999]">{row.note}</span>
                            </div>
                            <div className="h-1.5 bg-[#f5f5f5] rounded-full overflow-hidden">
                              <div className="h-full bg-[#0f0f0f] rounded-full" style={{ width: `${width}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[#fafafa] border border-[#f0f0f0] rounded-[12px] p-4">
                <p className="text-[10px] font-semibold text-[#999] uppercase tracking-wider mb-3">Key Research Findings</p>
                {loading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-4 bg-[#ececec] rounded animate-pulse" />
                    ))}
                  </div>
                ) : findings.length === 0 ? (
                  <p className="text-center text-[#ccc] text-[12px] py-8">No records match the current filters</p>
                ) : (
                  <div className="space-y-2">
                    {findings.map((f: any, i: number) => (
                      <p key={i} className="text-[12px] text-[#555] leading-relaxed flex gap-2">
                        <span className="text-[#999] mt-0.5">·</span>
                        {f.text}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
