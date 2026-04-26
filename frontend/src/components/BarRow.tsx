type Props = {
  label: string;
  value: string;
  width: number;
  fillClass?: string;
  badge?: string;
};

export default function BarRow({ label, value, width, fillClass, badge }: Props) {
  return (
    <div className="bar-row">
      <span className="bar-label">
        {label} {badge ? <span className="badge b-neutral">{badge}</span> : null}
      </span>
      <div className="bar-track">
        <div className={`bar-fill ${fillClass ?? ""}`} style={{ width: `${Math.max(0, Math.min(100, width))}%` }} />
      </div>
      <span className="bar-val">{value}</span>
    </div>
  );
}
