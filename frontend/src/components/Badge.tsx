type Props = {
  value: string;
};

function className(value: string): string {
  const normalized = value.toLowerCase();
  if (["sustainable", "pass", "no issue", "stationary", "acceptable", "normal resid.", "no autocorr."].includes(normalized)) return "b-ok";
  if (["watch", "warning"].includes(normalized)) return "b-warn";
  if (["unsustainable", "fail"].includes(normalized)) return "b-bad";
  if (["critical"].includes(normalized)) return "b-crit";
  if (["ns"].includes(normalized)) return "b-ns";
  return "b-neutral";
}

export default function Badge({ value }: Props) {
  return <span className={`badge ${className(value)}`}>{value}</span>;
}
