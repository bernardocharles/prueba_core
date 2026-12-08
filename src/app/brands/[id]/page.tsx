import { notFound } from "next/navigation";
import { repo } from "@/lib/repo";
import { SCORED_SERVICES, SERVICE_META } from "@/lib/types";
import { NewAudit } from "@/components/new-audit";
import { AuditRow } from "@/components/audit-row";
import { BrandCharts } from "@/components/brand-charts";

export const dynamic = "force-dynamic";

export default async function BrandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = repo();
  const brand = await db.getBrand(id);
  if (!brand) notFound();
  const audits = await db.listAudits({ brandId: id, limit: 100 });
  const done = audits.filter((a) => a.status === "done").reverse(); // cronológico
  const avg = (k: (typeof SCORED_SERVICES)[number]) => {
    const v = done.map((a) => a.pillarScores[k]).filter((x): x is number => typeof x === "number");
    return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null;
  };
  const weakest = SCORED_SERVICES.map((s) => ({ s, v: avg(s) })).filter((x) => x.v !== null).sort((a, b) => a.v! - b.v!)[0];

  return (
    <div className="space-y-6">
      <div className="rise">
        <p className="eyebrow">{brand.domain}</p>
        <h1 className="h-display mt-1 text-[40px]">{brand.name}</h1>
      </div>
      <NewAudit brands={[{ id: brand.id, name: brand.name, domain: brand.domain }]} defaultBrandId={brand.id} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><div className="eyebrow">Último GEO score</div><div className="h-display mt-1 text-[34px] tabular-nums">{brand.lastScore ?? "—"}</div></div>
        <div className="card p-5"><div className="eyebrow">Auditorías</div><div className="h-display mt-1 text-[34px] tabular-nums">{done.length}</div></div>
        <div className="card p-5"><div className="eyebrow">Pilar más débil</div><div className="h-display mt-1 text-[26px]">{weakest ? `${SERVICE_META[weakest.s].short} · ${weakest.v}` : "—"}</div></div>
      </div>
      <BrandCharts
        audits={done.map((a) => ({ id: a.id, createdAt: a.createdAt, url: a.finalUrl ?? a.url, score: a.score, pillarScores: a.pillarScores }))}
      />
      <section className="card overflow-hidden">
        <h2 className="px-5 pb-2 pt-5 text-[17px] font-semibold">Historial</h2>
        {audits.length ? (
          <ul className="divide-y divide-line/60">{audits.map((a) => <AuditRow key={a.id} audit={a} />)}</ul>
        ) : (
          <p className="px-5 pb-6 text-[14px] text-ink2">Sin auditorías todavía.</p>
        )}
      </section>
    </div>
  );
}
