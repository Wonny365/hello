import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const base =
  "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const btn = {
  primary: `${base} bg-pencil px-4 py-2.5 text-sm text-white hover:bg-pencil-dark`,
  secondary: `${base} border border-line bg-white px-4 py-2.5 text-sm text-ink hover:border-pencil/40 hover:bg-pencil-tint`,
  danger: `${base} bg-alert px-4 py-2.5 text-sm text-white hover:brightness-95`,
  ghost: "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-sm text-ink-soft hover:bg-pencil-tint hover:text-ink",
  marker: `${base} bg-marker px-5 py-3 text-base text-ink hover:brightness-95`,
};

export const input =
  "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] text-ink placeholder:text-ink-faint focus:border-pencil focus:outline-none focus:ring-4 focus:ring-pencil/15";

export function PageTitle({ children, action, hint }: { children: ReactNode; action?: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl text-ink">{children}</h1>
        {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

/** 구획: 테두리 대신 흰 바탕 한 장. 그림자는 쓰지 않는다. */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-white p-5 ${className}`}>{children}</section>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <h2 className="text-base font-bold text-ink">{children}</h2>
      {aside && <span className="text-sm text-ink-soft">{aside}</span>}
    </div>
  );
}

const badgeTone = {
  red: "bg-alert-tint text-alert",
  amber: "bg-marker-tint text-[#8a6a00]",
  slate: "bg-paper-deep text-ink-soft",
  green: "bg-mint-tint text-mint",
  indigo: "bg-pencil-tint text-pencil",
};
export function Badge({ tone = "slate", children }: { tone?: keyof typeof badgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeTone[tone]}`}>
      {children}
    </span>
  );
}

export function Field({ label, hint, children }: { label: ReactNode; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && <span className="block text-xs leading-relaxed text-ink-soft">{hint}</span>}
    </label>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-ink-soft">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function BackLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} className="mb-3 inline-block text-sm text-ink-soft hover:text-ink" />;
}
