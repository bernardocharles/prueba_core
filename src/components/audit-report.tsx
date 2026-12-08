"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { AccessData, Audit, Check, InsightsData, ServiceName } from "@/lib/types";
import { SCORED_SERVICES, SERVICE_META, SERVICE_NAMES } from "@/lib/types";
import { BarList, DivergingMeter, HeroScore, StatusChip, StatusDot } from "./charts";

const PURPOSE: Record<string, string> = { search: "Búsqueda IA", user: "Navegación del usuario", training: "Entrenamiento", classic: "Buscador clásico" };

export function AuditReport({ initial, brand }: { initial: Audit; brand: { id: string; name: string } | null }) {
  const [audit, setAudit] = useState(initial);
  const [tab, setTab] = useState<ServiceName>("access");
  const running = audit.status === "queued" || audit.status === "running";

  useEffect(() => {
    if (!running) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/audits/${audit.id}`, { cache: "no-store" });
      if (r.ok) setAudit((await r.json()).audit);
    }, 1200);
    return () => clearInterval(t);
  }, [running, audit.id]);

  const url = new URL(audit.finalUrl ?? audit.url);
  const access = audit.results.access?.data as AccessData | undefined;
  const insights = audit.results.insights?.data as InsightsData | undefined;

  const priorities = useMemo(() => {
    const out: (Check & { service: ServiceName })[] = [];
    for (const s of SCORED_SERVICES) {
      for (const c of audit.results[s]?.checks ?? []) {
        if (c.status === "fail" || (c.status === "warn" && (c.weight ?? 1) >= 1.5)) out.push({ ...c, service: s });
      }
    }
    const rank = (c: Check) => (c.status === "fail" ? 2 : 1) * (c.weight ?? 1) * SERVICE_META[(c as Check & { service: ServiceName }).service].weight;
    return out.sort((a, b) => rank(b) - rank(a)).slice(0, 6);
  }, [audit.results]);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="rise flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="eyebrow">{brand ? <Link href={`/brands/${brand.id}`} className="hover:text-ink">{brand.name}</Link> : "Auditoría"}</div>
          <h1 className="h-display mt-1 truncate text-[32px] leading-tight sm:text-[40px]">{url.host}</h1>
          <a href={url.toString()} target="_blank" rel="noreferrer" className="block max-w-full truncate text-[14px] text-tint hover:underline">{url.toString()}</a>
        </div>
        <div className="text-right text-[12px] text-ink2">
          {new Date(audit.createdAt).toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" })}
          <div className="mt-1">{running ? <Progress audit={audit} /> : audit.status === "error" ? <StatusChip status="fail" label="Error" /> : null}</div>
        </div>
      </div>

      {audit.status === "error" && (
        <div className="card p-5 text-[14px]">
          <StatusChip status="fail" label="No se pudo auditar" />
          <p className="mt-2 text-ink2">{audit.error}</p>
        </div>
      )}

      {/* Fila principal */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1.25fr)]">
        <section className="card p-6">
          <HeroScore score={audit.score} label="GEO score" caption={running ? "calculando…" : "promedio ponderado de 7 pilares"} />
          {insights?.available && insights.citability !== undefined && (
            <div className="mt-6 border-t border-line/60 pt-4">
              <div className="eyebrow">Citabilidad estimada por IA</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="h-display text-[34px] tabular-nums">{insights.citability}</span>
                <span className="text-ink2">/100</span>
              </div>
            </div>
          )}
        </section>

        <section className="card p-6">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-[17px] font-semibold">Pilares</h2>
            <span className="text-[12px] text-ink2">Toca un pilar para ver el detalle</span>
          </div>
          <BarList
            rows={SCORED_SERVICES.map((s) => ({
              key: s,
              label: SERVICE_META[s].short,
              value: audit.results[s] ? (audit.pillarScores[s] ?? null) : null,
              hint: SERVICE_META[s].blurb,
            }))}
            onSelect={(k) => {
              setTab(k as ServiceName);
              document.getElementById("detalle")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            selected={tab}
          />
        </section>

        <section className="card p-6">
          <h2 className="text-[17px] font-semibold">Así te describiría una IA</h2>
          {insights?.available ? (
            <>
              <p className="mt-3 text-[15px] leading-relaxed">{insights.aiSummary}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                <div><dt className="text-ink2">Marca</dt><dd className="font-medium">{insights.brand}</dd></div>
                <div><dt className="text-ink2">Categoría</dt><dd className="font-medium">{insights.category}</dd></div>
                <div className="col-span-2"><dt className="text-ink2">Audiencia</dt><dd className="font-medium">{insights.audience}</dd></div>
              </dl>
            </>
          ) : audit.results.insights ? (
            <p className="mt-3 text-[14px] text-ink2">{insights?.reason ?? audit.results.insights.error ?? "No disponible"}</p>
          ) : (
            <Skeleton lines={4} />
          )}
        </section>
      </div>

      {/* Prioridades */}
      {priorities.length > 0 && (
        <section className="card p-6">
          <h2 className="text-[17px] font-semibold">Prioridades</h2>
          <p className="text-[13px] text-ink2">Lo que más limita tu visibilidad en motores generativos, ordenado por impacto.</p>
          <ol className="mt-4 grid gap-3 md:grid-cols-2">
            {priorities.map((c, i) => (
              <li key={`${c.service}-${c.id}`} className="flex gap-3 rounded-xl bg-fill/60 p-4">
                <span className="h-display text-[20px] tabular-nums text-ink2">{i + 1}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[14px] font-medium"><StatusDot status={c.status} size={14} />{c.label}</div>
                  <div className="mt-0.5 text-[12px] text-ink2">{SERVICE_META[c.service].short} · {c.detail}</div>
                  {c.fix && <div className="mt-1.5 text-[13px]">{c.fix}</div>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Matriz de bots */}
      <section className="card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold">Acceso de rastreadores de IA</h2>
          <span className="text-[12px] text-ink2">robots.txt + respuesta del servidor con el User-Agent de cada bot</span>
        </div>
        {access ? <BotMatrix data={access} /> : <Skeleton lines={6} />}
      </section>

      {/* Insights */}
      {insights?.available && <InsightsPanel data={insights} />}

      {/* Detalle por pilar */}
      <section id="detalle" className="card scroll-mt-20 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold">Detalle</h2>
          <div className="seg overflow-x-auto" role="tablist">
            {SERVICE_NAMES.map((s) => (
              <button key={s} role="tab" aria-pressed={tab === s} aria-selected={tab === s} onClick={() => setTab(s)}>
                {SERVICE_META[s].short}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-[13px] text-ink2">{SERVICE_META[tab].blurb}</p>
        <ChecksList result={audit.results[tab]} running={running} />
      </section>
    </div>
  );
}

function Progress({ audit }: { audit: Audit }) {
  const n = Object.keys(audit.results).length;
  return (
    <span className="inline-flex items-center gap-2 text-ink2">
      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-fill">
        <span className="block h-full rounded-full transition-[width]" style={{ width: `${(n / SERVICE_NAMES.length) * 100}%`, background: "var(--series-1)" }} />
      </span>
      {n}/{SERVICE_NAMES.length} servicios
    </span>
  );
}

function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="mt-4 space-y-2.5">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton h-3.5 rounded" style={{ width: `${90 - i * 9}%` }} />
      ))}
    </div>
  );
}

function ChecksList({ result, running }: { result: Audit["results"][ServiceName]; running: boolean }) {
  if (!result) return running ? <Skeleton lines={5} /> : <p className="mt-4 text-[14px] text-ink2">Sin resultados.</p>;
  if (result.error) return <p className="mt-4 text-[14px]" style={{ color: "var(--critical-ink)" }}>Error del servicio: {result.error}</p>;
  return (
    <>
      <ul className="mt-4 divide-y divide-line/60">
        {result.checks.map((c) => (
          <li key={c.id} className="flex gap-3 py-3">
            <StatusDot status={c.status} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[14px] font-medium">{c.label}</span>
                {(c.weight ?? 1) >= 2 && c.status !== "info" && <span className="text-[11px] text-ink2">alto impacto</span>}
              </div>
              <div className="break-words text-[13px] text-ink2">{c.detail}</div>
              {c.fix && c.status !== "pass" && <div className="mt-1 text-[13px]">→ {c.fix}</div>}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2 text-right text-[11px] text-ink2">
        {result.score !== null ? `Puntaje ${result.score}/100 · ` : ""}
        {result.durationMs} ms
      </div>
    </>
  );
}

function BotMatrix({ data }: { data: AccessData }) {
  const order = ["search", "user", "classic", "training"];
  const bots = [...data.bots].sort((a, b) => order.indexOf(a.purpose) - order.indexOf(b.purpose));
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <thead className="text-[11px] uppercase tracking-wide text-ink2">
          <tr>
            <th className="py-2 pr-4 font-medium">Bot</th>
            <th className="py-2 pr-4 font-medium">Empresa</th>
            <th className="py-2 pr-4 font-medium">Uso</th>
            <th className="py-2 pr-4 font-medium">robots.txt</th>
            <th className="py-2 font-medium">Servidor / CDN</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {bots.map((b) => {
            const training = b.purpose === "training";
            const rs = b.robots === "allowed" ? "pass" : training ? "info" : b.robots === "partial" ? "warn" : "fail";
            return (
              <tr key={b.bot}>
                <td className="py-2.5 pr-4 font-medium">{b.bot}</td>
                <td className="py-2.5 pr-4 text-ink2">{b.vendor}</td>
                <td className="py-2.5 pr-4 text-ink2">{PURPOSE[b.purpose]}</td>
                <td className="py-2.5 pr-4" title={b.robotsRule}>
                  <StatusChip status={rs} label={b.robots === "allowed" ? "Permitido" : b.robots === "partial" ? "Parcial" : "Bloqueado"} />
                </td>
                <td className="py-2.5">
                  {b.http ? (
                    <span title={b.http.note}>
                      <StatusChip status={b.http.blocked ? "fail" : "pass"} label={b.http.blocked ? (b.http.note ?? `HTTP ${b.http.status}`) : `HTTP ${b.http.status}`} />
                    </span>
                  ) : (
                    <span className="text-ink2">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-[12px] text-ink2">
        Bloquear bots de entrenamiento es una decisión de negocio y no afecta la aparición en respuestas de búsqueda. El sondeo usa el User-Agent del bot; no reproduce sus IPs verificadas.
      </p>
    </div>
  );
}

function Chips({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className="rounded-full bg-fill px-2.5 py-1 text-[12px]">{t}</span>
      ))}
    </div>
  );
}

const IMPACT_ORDER = { alto: 0, medio: 1, bajo: 2 } as const;

function InsightsPanel({ data }: { data: InsightsData }) {
  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="h-display text-[26px]">Interpretación de marca</h2>
        <span className="text-[12px] text-ink2">{data.model}</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <h3 className="text-[15px] font-semibold">Temas que la IA asocia a tu contenido</h3>
          <p className="mb-4 text-[12px] text-ink2">Peso relativo en el texto analizado (0–100)</p>
          <BarList rows={(data.topics ?? []).map((t) => ({ key: t.name, label: t.name, value: t.weight }))} />
        </div>
        <div className="card space-y-5 p-6">
          <div>
            <h3 className="mb-2 text-[15px] font-semibold">Sentimiento</h3>
            <DivergingMeter value={data.sentiment ?? 0} />
          </div>
          <div>
            <h3 className="mb-2 text-[15px] font-semibold">Tono de voz</h3>
            <Chips items={data.tone ?? []} />
          </div>
          {data.socialAlignment && (
            <div>
              <h3 className="text-[15px] font-semibold">Coherencia web ↔ redes</h3>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="h-display text-[28px] tabular-nums">{data.socialAlignment.score}</span>
                <span className="text-ink2">/100</span>
              </div>
              <p className="text-[13px] text-ink2">{data.socialAlignment.note}</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold">Entidades detectadas</h3>
          <ul className="mt-3 space-y-1.5 text-[13px]">
            {(data.entities ?? []).map((e) => (
              <li key={e.name} className="flex justify-between gap-3"><span className="font-medium">{e.name}</span><span className="text-ink2">{e.type}</span></li>
            ))}
          </ul>
        </div>
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold">Prompts que esta página responde</h3>
          <ul className="mt-3 space-y-2 text-[13px]">
            {(data.questionsAnswered ?? []).map((q) => <li key={q} className="rounded-lg bg-fill/60 px-3 py-2">“{q}”</li>)}
          </ul>
        </div>
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold">Brechas para ser recomendado</h3>
          <ul className="mt-3 space-y-2 text-[13px]">
            {(data.gaps ?? []).map((g) => <li key={g} className="flex gap-2"><StatusDot status="warn" size={14} /><span>{g}</span></li>)}
          </ul>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold">Propuestas de valor y afirmaciones</h3>
          <div className="mt-3"><Chips items={data.valueProps ?? []} /></div>
          <ul className="mt-4 space-y-2 text-[13px]">
            {(data.claims ?? []).map((c) => (
              <li key={c.text} className="flex gap-2">
                <StatusDot status={c.verifiable ? "pass" : "warn"} size={14} />
                <span>{c.text} <span className="text-ink2">— {c.verifiable ? "verificable" : "sin respaldo"}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-6">
          <h3 className="text-[15px] font-semibold">Recomendaciones</h3>
          <ul className="mt-3 space-y-3">
            {[...(data.recommendations ?? [])].sort((a, b) => IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact]).map((r) => (
              <li key={r.title} className="rounded-xl bg-fill/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-medium">{r.title}</span>
                  <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-ink2">impacto {r.impact}</span>
                </div>
                <p className="mt-1 text-[13px] text-ink2">{r.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
