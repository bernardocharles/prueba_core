"use client";
/**
 * Gráficas SVG ligeras siguiendo el método dataviz:
 * marcas delgadas, extremos redondeados de 4px anclados a la base, grid recesivo,
 * tooltip en hover por defecto, texto siempre en tintas de texto (nunca color de serie).
 */
import { useId, useMemo, useRef, useState } from "react";
import type { CheckStatus } from "@/lib/types";
import { gradeOf } from "@/lib/grade";


// ── Tooltip ────────────────────────────────────────────────────────────────────
type Tip = { x: number; y: number; title: string; lines: string[] } | null;

function TooltipLayer({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-20 min-w-[140px] -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-xl bg-card/95 px-3 py-2 text-[12px] shadow-lg ring-1 ring-line/70 backdrop-blur"
      style={{ left: tip.x, top: tip.y }}
    >
      <div className="font-semibold text-ink">{tip.title}</div>
      {tip.lines.map((l) => (
        <div key={l} className="tabular-nums text-ink2">{l}</div>
      ))}
    </div>
  );
}

function useTip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip>(null);
  const show = (e: React.MouseEvent | React.FocusEvent, title: string, lines: string[]) => {
    const box = ref.current?.getBoundingClientRect();
    const t = (e.currentTarget as Element).getBoundingClientRect();
    if (!box) return;
    const x = "clientX" in e && e.clientX ? e.clientX - box.left : t.left + t.width / 2 - box.left;
    setTip({ x, y: t.top - box.top, title, lines });
  };
  return { ref, tip, show, hide: () => setTip(null) };
}

// ── Estado (reservado: good/warning/critical, siempre con icono + etiqueta) ───
export const STATUS_META: Record<CheckStatus, { label: string; color: string; icon: string }> = {
  pass: { label: "Correcto", color: "var(--good)", icon: "✓" },
  warn: { label: "Mejorable", color: "var(--warning)", icon: "!" },
  fail: { label: "Falla", color: "var(--critical)", icon: "✕" },
  info: { label: "Info", color: "rgb(var(--ink2))", icon: "i" },
};

export function StatusDot({ status, size = 18 }: { status: CheckStatus; size?: number }) {
  const m = STATUS_META[status];
  return (
    <span
      aria-label={m.label}
      className="inline-grid shrink-0 place-items-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: m.color, fontSize: size * 0.58, lineHeight: 1 }}
    >
      {m.icon}
    </span>
  );
}

export function StatusChip({ status, label }: { status: CheckStatus; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink">
      <StatusDot status={status} size={14} />
      {label ?? STATUS_META[status].label}
    </span>
  );
}

// ── Hero number ────────────────────────────────────────────────────────────────
export function HeroScore({ score, label, caption }: { score: number | null; label: string; caption?: string }) {
  const g = gradeOf(score);
  return (
    <div>
      <div className="eyebrow">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="h-display text-[72px] leading-none tabular-nums">{score ?? "—"}</span>
        <span className="text-[20px] text-ink2">/100</span>
      </div>
      <div className="mt-3 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-fill" aria-hidden>
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${score ?? 0}%`, background: "var(--series-1)" }} />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <StatusChip status={g.status} label={g.label} />
        {caption && <span className="text-[12px] text-ink2">{caption}</span>}
      </div>
    </div>
  );
}

// ── Barras horizontales (una serie, magnitud) ──────────────────────────────────
export function BarList({
  rows,
  max = 100,
  unit = "",
  onSelect,
  selected,
}: {
  rows: { key: string; label: string; value: number | null; hint?: string }[];
  max?: number;
  unit?: string;
  onSelect?: (key: string) => void;
  selected?: string;
}) {
  const { ref, tip, show, hide } = useTip();
  return (
    <div ref={ref} className="relative">
      <ul className="space-y-2.5">
        {rows.map((r) => {
          const pct = r.value === null ? 0 : Math.max(0, Math.min(100, (r.value / max) * 100));
          const interactive = !!onSelect;
          return (
            <li key={r.key}>
              <button
                type="button"
                disabled={!interactive}
                onClick={() => onSelect?.(r.key)}
                onMouseMove={(e) => show(e, r.label, [r.value === null ? "Sin dato" : `${r.value}${unit}`, ...(r.hint ? [r.hint] : [])])}
                onMouseLeave={hide}
                onFocus={(e) => show(e, r.label, [r.value === null ? "Sin dato" : `${r.value}${unit}`])}
                onBlur={hide}
                className={`group grid w-full grid-cols-[minmax(84px,132px)_1fr_44px] items-center gap-3 rounded-lg px-1 py-0.5 text-left ${interactive ? "hover:bg-fill/60" : ""} ${selected === r.key ? "bg-fill/80" : ""}`}
              >
                <span className="truncate text-[13px] text-ink">{r.label}</span>
                <span className="relative h-2.5 rounded-full bg-fill">
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-[4px] rounded-l-[2px] transition-[width] duration-700"
                    style={{ width: `${pct}%`, background: "var(--series-1)" }}
                  />
                </span>
                <span className="text-right text-[13px] font-medium tabular-nums text-ink">{r.value ?? "—"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <TooltipLayer tip={tip} />
    </div>
  );
}

// ── Medidor divergente (sentimiento −1…1) ──────────────────────────────────────
export function DivergingMeter({ value, negLabel = "Negativo", posLabel = "Positivo" }: { value: number; negLabel?: string; posLabel?: string }) {
  const pct = ((value + 1) / 2) * 100;
  const left = Math.min(50, pct);
  const width = Math.abs(pct - 50);
  return (
    <div>
      <div className="relative h-3 rounded-full" style={{ background: "var(--div-mid)" }} aria-label={`Sentimiento ${value.toFixed(2)}`}>
        <div
          className="absolute inset-y-0 rounded-[4px]"
          style={{ left: `${left}%`, width: `${width}%`, background: value >= 0 ? "var(--div-pos)" : "var(--div-neg)" }}
        />
        <div className="absolute inset-y-[-3px] left-1/2 w-px bg-ink2/60" />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink2">
        <span>{negLabel}</span>
        <span className="font-medium tabular-nums text-ink">{value > 0 ? "+" : ""}{value.toFixed(2)}</span>
        <span>{posLabel}</span>
      </div>
    </div>
  );
}

// ── Línea de tendencia (una serie, crosshair + tooltip) ────────────────────────
export function TrendLine({ points, height = 200 }: { points: { t: number; v: number; label?: string }[]; height?: number }) {
  const W = 640;
  const H = height;
  const pad = { l: 32, r: 12, t: 12, b: 26 };
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const sorted = useMemo(() => [...points].sort((a, b) => a.t - b.t), [points]);
  if (sorted.length === 0) return <div className="grid h-[200px] place-items-center text-[13px] text-ink2">Sin auditorías completadas aún</div>;
  const t0 = sorted[0].t;
  const t1 = sorted[sorted.length - 1].t || t0 + 1;
  const x = (t: number) => (sorted.length === 1 ? (W - pad.l - pad.r) / 2 + pad.l : pad.l + ((t - t0) / (t1 - t0 || 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
  const d = sorted.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const fmt = (t: number) => new Date(t).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
  const h = hover !== null ? sorted[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-labelledby={`${id}-t`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          sorted.forEach((p, i) => Math.abs(x(p.t) - px) < Math.abs(x(sorted[best].t) - px) && (best = i));
          setHover(best);
        }}
      >
        <title id={`${id}-t`}>GEO score por auditoría</title>
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--viz-grid)" strokeWidth={1} />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize={10} fill="var(--viz-axis)">{v}</text>
          </g>
        ))}
        <text x={pad.l} y={H - 6} fontSize={10} fill="var(--viz-axis)">{fmt(t0)}</text>
        {sorted.length > 1 && <text x={W - pad.r} y={H - 6} textAnchor="end" fontSize={10} fill="var(--viz-axis)">{fmt(t1)}</text>}
        <path d={d} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {sorted.map((p, i) => (
          <circle key={i} cx={x(p.t)} cy={y(p.v)} r={hover === i ? 5 : 4} fill="var(--series-1)" stroke="var(--viz-surface)" strokeWidth={2} />
        ))}
        {h && <line x1={x(h.t)} x2={x(h.t)} y1={pad.t} y2={H - pad.b} stroke="var(--viz-axis)" strokeDasharray="3 3" strokeWidth={1} />}
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 rounded-xl bg-card/95 px-3 py-2 text-[12px] shadow-lg ring-1 ring-line/70"
          style={{ left: `${(x(h.t) / W) * 100}%`, top: 0 }}
        >
          <div className="font-semibold">{h.v}/100</div>
          <div className="text-ink2">{new Date(h.t).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</div>
          {h.label && <div className="max-w-[220px] truncate text-ink2">{h.label}</div>}
        </div>
      )}
    </div>
  );
}

// ── Heatmap secuencial (pilares × auditorías) ─────────────────────────────────
const SEQ = ["--seq-1", "--seq-2", "--seq-3", "--seq-4", "--seq-5", "--seq-6", "--seq-7"];
export function seqColor(v: number | null) {
  if (v === null) return "rgb(var(--fill))";
  return `var(${SEQ[Math.min(SEQ.length - 1, Math.floor((v / 100) * SEQ.length))]})`;
}

export function Heatmap({
  rows,
  cols,
  value,
  colLabel,
}: {
  rows: { key: string; label: string }[];
  cols: { key: string; label: string; sub?: string }[];
  value: (row: string, col: string) => number | null;
  colLabel?: (key: string) => string;
}) {
  const { ref, tip, show, hide } = useTip();
  return (
    <div ref={ref} className="relative overflow-x-auto">
      <table className="border-separate" style={{ borderSpacing: 2 }}>
        <thead>
          <tr>
            <th />
            {cols.map((c) => (
              <th key={c.key} className="px-1 pb-1 text-center text-[10px] font-medium text-ink2">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="whitespace-nowrap pr-3 text-left text-[12px] font-normal text-ink">{r.label}</th>
              {cols.map((c) => {
                const v = value(r.key, c.key);
                const dark = v !== null && v >= 58;
                return (
                  <td key={c.key} className="p-0">
                    <div
                      tabIndex={0}
                      onMouseMove={(e) => show(e, r.label, [`${v ?? "—"}/100`, colLabel?.(c.key) ?? c.label])}
                      onMouseLeave={hide}
                      onFocus={(e) => show(e, r.label, [`${v ?? "—"}/100`, colLabel?.(c.key) ?? c.label])}
                      onBlur={hide}
                      className="grid h-8 min-w-[44px] place-items-center rounded-[4px] text-[11px] font-medium tabular-nums outline-none focus:ring-2 focus:ring-tint"
                      style={{ background: seqColor(v), color: dark ? "var(--seq-ink-strong)" : "rgb(var(--ink))" }}
                    >
                      {v ?? "—"}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-ink2">
        <span>0</span>
        <div className="flex">
          {SEQ.map((s) => (
            <span key={s} className="h-2 w-5 first:rounded-l last:rounded-r" style={{ background: `var(${s})` }} />
          ))}
        </div>
        <span>100</span>
      </div>
      <TooltipLayer tip={tip} />
    </div>
  );
}
