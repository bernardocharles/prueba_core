import { json } from "@/lib/http";
import { repo } from "@/lib/repo";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = repo();
  const brand = await db.getBrand(id);
  if (!brand) return json({ error: "No encontrada" }, 404);
  return json({ brand, audits: await db.listAudits({ brandId: id, limit: 100 }) });
}
