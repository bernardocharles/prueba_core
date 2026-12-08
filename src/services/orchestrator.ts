/**
 * Orquestador: construye el contexto una vez, lanza los microservicios en paralelo
 * y persiste cada resultado en cuanto llega (la UI hace polling y los ve "encenderse").
 */
import { repo } from "@/lib/repo";
import type { Audit, ServiceName } from "@/lib/types";
import { SERVICE_NAMES } from "@/lib/types";
import { buildContext } from "./fetcher";
import { runOne } from "./index";
import { overallScore } from "./score";

export async function runAudit(audit: Audit): Promise<void> {
  const db = repo();
  try {
    await db.updateAudit(audit.id, { status: "running" });
    const ctx = await buildContext(audit.url, audit.socialText);
    await db.updateAudit(audit.id, { finalUrl: ctx.finalUrl });

    const pillarScores: Audit["pillarScores"] = {};
    await Promise.all(
      SERVICE_NAMES.map(async (name: ServiceName) => {
        const r = await runOne(name, ctx);
        pillarScores[name] = r.score;
        await db.setServiceResult(audit.id, r);
      }),
    );

    const score = overallScore(pillarScores);
    await db.updateAudit(audit.id, { status: "done", finishedAt: Date.now(), score, pillarScores });
    if (audit.brandId) await db.touchBrand(audit.brandId, score);
  } catch (e) {
    await db.updateAudit(audit.id, {
      status: "error",
      finishedAt: Date.now(),
      error: e instanceof Error ? e.message : String(e),
    });
  }
}
