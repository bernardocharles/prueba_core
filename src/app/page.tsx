import { repo } from "@/lib/repo";
import { NewAudit } from "@/components/new-audit";
import { AuditRow } from "@/components/audit-row";

export const dynamic = "force-dynamic";

export default async function Home() {
  const db = repo();
  const [brands, audits] = await Promise.all([db.listBrands(), db.listAudits({ limit: 12 })]);
  const done = audits.filter((a) => a.status === "done" && a.score !== null);
  const avg = done.length ? Math.round(done.reduce((s, a) => s + (a.score ?? 0), 0) / done.length) : null;

  return (
    <div className="space-y-10">
      <section className="rise pt-6 text-center">
        <p className="eyebrow">Generative Engine Optimization</p>
        <h1 className="h-display mx-auto mt-3 max-w-3xl text-[44px] leading-[1.05] sm:text-[56px]">
          ¿Qué entiende la IA
          <br />
          <span className="bg-gradient-to-r from-[#0a84ff] via-[#5e5ce6] to-[#bf5af2] bg-clip-text text-transparent">de tu marca?</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-[17px] text-ink2">
          Audita si ChatGPT, Claude, Perplexity y Google pueden leer tu contenido, y descubre cómo lo interpretan.
        </p>
      </section>

      <NewAudit brands={brands.map((b) => ({ id: b.id, name: b.name, domain: b.domain }))} />

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Auditorías recientes", value: audits.length },
          { label: "GEO score promedio", value: avg ?? "—" },
          { label: "Marcas", value: brands.length },
        ].map((k) => (
          <div key={k.label} className="card p-5">
            <div className="eyebrow">{k.label}</div>
            <div className="h-display mt-1 text-[34px] tabular-nums">{k.value}</div>
          </div>
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 pb-2 pt-5">
          <h2 className="text-[19px] font-semibold tracking-tight">Últimas auditorías</h2>
          <span className="text-[12px] text-ink2">Almacén: {db.kind === "firestore" ? "Firestore" : "local (demo)"}</span>
        </div>
        {audits.length === 0 ? (
          <p className="px-5 pb-6 text-[14px] text-ink2">Aún no hay auditorías. Prueba con la URL de una marca arriba.</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {audits.map((a) => (
              <AuditRow key={a.id} audit={a} brandName={brands.find((b) => b.id === a.brandId)?.name} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
