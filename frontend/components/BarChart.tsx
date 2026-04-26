interface BarRow {
  label: string;
  value: number;
  maxValue?: number;
  badge?: string;
  note?: string;
}

interface BarChartProps {
  rows: BarRow[];
  loading?: boolean;
}

export function BarChart({ rows, loading }: BarChartProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <div key={i}>
            <div className="h-3 w-24 bg-[#f0f0f0] rounded animate-pulse mb-1" />
            <div className="h-2 bg-[#f0f0f0] rounded animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row, i) => {
        const pct = row.maxValue
          ? Math.min(100, (row.value / row.maxValue) * 100)
          : row.value;
        return (
          <div key={i}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[12px] text-[#555]">{row.label}</span>
              <div className="flex items-center gap-1.5">
                {row.badge && (
                  <span className="text-[9px] font-semibold bg-[#0f0f0f] text-white px-1.5 py-0.5 rounded-full">
                    {row.badge}
                  </span>
                )}
                <span className="text-[11px] text-[#999]">{row.note}</span>
              </div>
            </div>
            <div className="h-1.5 bg-[#f5f5f5] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0f0f0f] rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
