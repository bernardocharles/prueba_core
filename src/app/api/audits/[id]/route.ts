import { json } from "@/lib/http";
import { repo } from "@/lib/repo";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const audit = await repo().getAudit(id);
  return audit ? json({ audit }) : json({ error: "No encontrada" }, 404);
}
