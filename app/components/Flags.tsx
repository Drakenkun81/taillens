import type { Flag } from "@/lib/pools";

/** Anomaly flag chips — every flag shows the raw numbers behind it. */
export default function Flags({ flags }: { flags: Flag[] }) {
  if (!flags.length) return null;
  return (
    <span className="flags">
      {flags.map((f) => (
        <span
          key={f.kind}
          className={`flag flag-${f.severity}`}
          title={f.detail}
        >
          {f.label}
          <span className="flag-detail">{f.detail}</span>
        </span>
      ))}
    </span>
  );
}
