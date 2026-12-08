import Link from "next/link";
import { repo } from "@/lib/repo";
import { NewBrand } from "@/components/new-brand";
import { StatusChip } from "@/components/charts";
import { gradeOf } from "@/lib/grade";

export const dynamic = "force-dynamic";

export default async function BrandsPage() {
  const brands = await repo().listBrands();
  return (
    <div className="space-y-8">
      <div className="rise">
        <p className="eyebrow">Portafolio</p>
        <h1 className="h-display mt-1 text-[40px]">Marcas</h1>
        <p className="text-[15px] text-ink2">Agrupa auditorías por marca para seguir su evolución y comparar páginas.</p>
      </div>
      <NewBrand />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brands.map((b) => {
          const g = gradeOf(b.lastScore);
          return (
            <Link key={b.id} href={`/brands/${b.id}`} className="card group p-5 transition hover:-translate-y-0.5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[17px] font-semibold">{b.name}</div>
                  <div className="text-[13px] text-ink2">{b.domain}</div>
                </div>
                <div className="h-display text-[30px] tabular-nums">{b.lastScore ?? "—"}</div>
              </div>
              <div className="mt-4 flex items-center justify-between text-[12px] text-ink2">
                <StatusChip status={g.status} label={g.label} />
                <span>{b.auditCount ?? 0} auditorías</span>
              </div>
            </Link>
          );
        })}
        {brands.length === 0 && <p className="text-[14px] text-ink2">Crea tu primera marca para empezar.</p>}
      </div>
    </div>
  );
}
