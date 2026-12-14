/** 인물 이름표 — 톡서실의 상징. 학교 이름표처럼 위에 끈 구멍이 있다. */
export function NameTag({
  name,
  intro,
  caption,
  tone = "white",
  size = "md",
}: {
  name: string;
  intro?: string | null;
  caption: string;
  tone?: "white" | "marker" | "pencil";
  size?: "sm" | "md" | "lg";
}) {
  const tones = {
    white: "bg-white border-line",
    marker: "bg-marker border-[#f0c900]",
    pencil: "bg-pencil border-pencil-dark text-white",
  };
  const names = { sm: "text-2xl", md: "text-3xl", lg: "text-4xl" };
  return (
    <div className={`nametag rounded-2xl border-2 px-5 pb-4 pt-8 ${tones[tone]}`}>
      <p className={`text-xs font-semibold ${tone === "pencil" ? "text-white/75" : "text-ink-soft"}`}>{caption}</p>
      <p className={`mt-0.5 font-display leading-tight ${names[size]}`}>{name}</p>
      {intro && <p className={`mt-1.5 text-sm leading-relaxed ${tone === "pencil" ? "text-white/90" : "text-ink-soft"}`}>{intro}</p>}
    </div>
  );
}
