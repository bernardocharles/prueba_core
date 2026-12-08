import { notFound } from "next/navigation";
import { repo } from "@/lib/repo";
import { AuditReport } from "@/components/audit-report";

export const dynamic = "force-dynamic";

export default async function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const audit = await repo().getAudit(id);
  if (!audit) notFound();
  const brand = audit.brandId ? await repo().getBrand(audit.brandId) : null;
  return <AuditReport initial={audit} brand={brand ? { id: brand.id, name: brand.name } : null} />;
}
