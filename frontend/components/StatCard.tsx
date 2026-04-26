interface StatCardProps {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  loading?: boolean;
}

export function StatCard({ label, value, unit, sub, loading }: StatCardProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
        <div className="h-3 w-20 bg-[#f0f0f0] rounded animate-pulse mb-2" />
        <div className="h-7 w-28 bg-[#f0f0f0] rounded animate-pulse mb-2" />
        <div className="h-3 w-32 bg-[#f0f0f0] rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
      <p className="text-[10px] text-[#aaa] font-medium tracking-[.01em] mb-1.5 uppercase">
        {label}
      </p>
      <p className="text-[24px] font-bold text-[#0f0f0f] tracking-[-0.03em] leading-none">
        {value}
        {unit && (
          <span className="text-[13px] font-normal text-[#ccc] ml-0.5">{unit}</span>
        )}
      </p>
      {sub && (
        <p className="text-[10px] text-[#ccc] mt-1.5 font-normal">{sub}</p>
      )}
    </div>
  );
}
