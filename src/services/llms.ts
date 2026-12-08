/** Microservicio `llms`: /llms.txt (propuesta llmstxt.org) y /llms-full.txt. */
import type { Check, PageContext } from "@/lib/types";

export function llmsService(ctx: PageContext) {
  const l = ctx.llmsTxt;
  const ok = !!l && l.status === 200 && !/text\/html/i.test(l.contentType) && !/^\s*<!doctype|^\s*<html/i.test(l.body);
  const body = ok ? l!.body : "";
  const h1 = body.match(/^#\s+(.+)$/m)?.[1] ?? null;
  const summary = body.match(/^>\s+(.+)$/m)?.[1] ?? null;
  const sections = [...body.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1]);
  const links = [...body.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].length;
  const full = ctx.llmsFullTxt?.status === 200;

  const checks: Check[] = [
    {
      id: "llms-present",
      label: "/llms.txt publicado",
      status: ok ? "pass" : "fail",
      detail: ok ? `${Math.round(body.length / 1024)} KB` : l ? `HTTP ${l.status}${/html/i.test(l.contentType) ? " (devuelve HTML, no texto)" : ""}` : "No responde",
      weight: 2,
      fix: ok ? undefined : "Publica /llms.txt en Markdown: # Marca, > resumen, ## secciones con enlaces a tus páginas clave.",
    },
  ];
  if (ok) {
    checks.push(
      { id: "llms-h1", label: "Título H1", status: h1 ? "pass" : "warn", detail: h1 ?? "Falta '# Nombre'" },
      { id: "llms-summary", label: "Resumen (blockquote)", status: summary ? "pass" : "warn", detail: summary ?? "Falta '> resumen de una línea'" },
      { id: "llms-links", label: "Secciones con enlaces", status: sections.length && links ? "pass" : "warn", detail: `${sections.length} secciones, ${links} enlaces` },
    );
  }
  checks.push({ id: "llms-full", label: "/llms-full.txt", status: "info", detail: full ? "Disponible" : "No disponible (opcional)" });

  return { checks, data: { present: ok, h1, summary, sections, links, full, preview: body.slice(0, 1200) } };
}
