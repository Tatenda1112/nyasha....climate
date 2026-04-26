type Props = {
  label: string;
  value: string;
  unit?: string;
  sub: string;
};

export default function KpiCard({ label, value, unit, sub }: Props) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit ? <span className="stat-unit">{unit}</span> : null}
      </div>
      <div className="stat-sub">{sub}</div>
    </div>
  );
}
