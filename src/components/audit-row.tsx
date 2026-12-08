import Link from "next/link";
import type { AuditSummary } from "@/lib/repo";
import { StatusChip } from "./charts";
import { gradeOf } from "@/lib/grade";

export function AuditRow({ audit, brandName }: { audit: AuditSummary; brandName?: string }) {
  const u = new URL(audit.finalUrl ?? audit.url);
  const g = gradeOf(audit.score);
  return (
    <li>
      <Link href={`/audits/${audit.id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-fill/50">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-fill text-[17px] font-semibold tabular-nums">
          {audit.status === "done" ? (audit.score ?? "—") : audit.status === "error" ? "!" : <span className="skeleton h-4 w-6 rounded" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-medium">
            {u.host}
            <span className="text-ink2">{u.pathname === "/" ? "" : u.pathname}</span>
          </div>
          <div className="text-[12px] text-ink2">
            {brandName ? `${brandName} · ` : ""}
            {new Date(audit.createdAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}
          </div>
        </div>
        {audit.status === "done" ? (
          <StatusChip status={g.status} label={g.label} />
        ) : audit.status === "error" ? (
          <StatusChip status="fail" label="Error" />
        ) : (
          <span className="text-[12px] text-ink2">Analizando…</span>
        )}
        <span aria-hidden className="text-ink2">›</span>
      </Link>
    </li>
  );
}
