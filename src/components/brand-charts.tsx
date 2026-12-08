"use client";
import { useState } from "react";
import type { ServiceName } from "@/lib/types";
import { SCORED_SERVICES, SERVICE_META } from "@/lib/types";
import { Heatmap, TrendLine } from "./charts";

type Row = { id: string; createdAt: number; url: string; score: number | null; pillarScores: Partial<Record<ServiceName, number | null>> };

export function BrandCharts({ audits }: { audits: Row[] }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const recent = audits.slice(-12);
  const path = (u: string) => {
    const p = new URL(u).pathname;
    return p.length > 18 ? p.slice(0, 17) + "…" : p;
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[17px] font-semibold">GEO score en el tiempo</h2>
          <div className="seg">
            <button aria-pressed={view === "chart"} onClick={() => setView("chart")}>Gráfica</button>
            <button aria-pressed={view === "table"} onClick={() => setView("table")}>Tabla</button>
          </div>
        </div>
        {view === "chart" ? (
          <TrendLine points={audits.filter((a) => a.score !== null).map((a) => ({ t: a.createdAt, v: a.score!, label: a.url }))} />
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11px] uppercase text-ink2"><tr><th className="py-1">Fecha</th><th>URL</th><th className="text-right">Score</th></tr></thead>
            <tbody className="divide-y divide-line/60">
              {[...audits].reverse().map((a) => (
                <tr key={a.id}>
                  <td className="py-1.5 text-ink2">{new Date(a.createdAt).toLocaleDateString("es-MX")}</td>
                  <td className="max-w-[220px] truncate">{a.url}</td>
                  <td className="text-right tabular-nums">{a.score ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="card p-6">
        <h2 className="text-[17px] font-semibold">Pilares por auditoría</h2>
        <p className="mb-3 text-[12px] text-ink2">Últimas {recent.length} · más contraste = mejor puntaje</p>
        {recent.length ? (
          <Heatmap
            rows={SCORED_SERVICES.map((s) => ({ key: s, label: SERVICE_META[s].short }))}
            cols={recent.map((a) => ({ key: a.id, label: new Date(a.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) }))}
            value={(r, c) => recent.find((a) => a.id === c)?.pillarScores[r as ServiceName] ?? null}
            colLabel={(c) => path(recent.find((a) => a.id === c)!.url)}
          />
        ) : (
          <p className="text-[13px] text-ink2">Sin datos aún.</p>
        )}
      </section>
    </div>
  );
}
