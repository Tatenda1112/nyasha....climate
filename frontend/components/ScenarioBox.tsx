interface ScenarioBoxProps {
  label: string;
  yield: number;
  rainfall: number;
  spei: number;
  highlight?: boolean;
}

export function ScenarioBox({ label, yield: yld, rainfall, spei, highlight }: ScenarioBoxProps) {
  return (
    <div
      className={`bg-[#fafafa] border rounded-[10px] p-4 ${
        highlight ? "border-[#0f0f0f]" : "border-[#f0f0f0]"
      }`}
    >
      <p className="text-[10px] font-semibold text-[#999] uppercase tracking-wider mb-2">
        {label}
      </p>
      <p className="text-[22px] font-bold text-[#0f0f0f] tracking-tight leading-none mb-3">
        {yld.toFixed(2)}{" "}
        <span className="text-[12px] font-normal text-[#aaa]">t/ha</span>
      </p>
      <div className="space-y-1">
        <p className="text-[11px] text-[#888]">
          Rainfall: <span className="text-[#444] font-medium">{rainfall} mm</span>
        </p>
        <p className="text-[11px] text-[#888]">
          SPEI: <span className="text-[#444] font-medium">{spei >= 0 ? `+${spei}` : spei}</span>
        </p>
      </div>
    </div>
  );
}
