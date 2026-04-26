interface TopbarProps {
  title: string;
  tag?: string;
  right?: React.ReactNode;
}

export function Topbar({ title, tag, right }: TopbarProps) {
  return (
    <header className="h-12 bg-white border-b border-[#f0f0f0] flex items-center justify-between px-5 shrink-0">
      <div className="flex items-center gap-2.5">
        <h1 className="text-[13px] font-semibold text-[#0f0f0f]">{title}</h1>
        {tag && (
          <span className="text-[10px] font-medium text-[#999] bg-[#f5f5f5] px-2 py-0.5 rounded-full">
            {tag}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">{right}</div>
    </header>
  );
}
