import React from "react";

type Variant = "ok" | "warn" | "bad" | "critical" | "sig" | "ns" | "neutral";

const styles: Record<Variant, string> = {
  ok:       "bg-[#f0f7f0] text-[#2a6a2a]",
  warn:     "bg-[#fdf5e8] text-[#8a5500]",
  bad:      "bg-[#fdf0f0] text-[#8a1a1a]",
  critical: "bg-[#0f0f0f] text-white",
  sig:      "bg-[#0f0f0f] text-white text-[9px]",
  ns:       "bg-[#f5f5f5] text-[#bbb] text-[9px]",
  neutral:  "bg-[#f0f0f0] text-[#666]",
};

export function Badge({ variant, children }: { variant: Variant; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-[20px] text-[10px] px-[9px] py-[3px] font-semibold ${styles[variant]}`}
    >
      {children}
    </span>
  );
}
