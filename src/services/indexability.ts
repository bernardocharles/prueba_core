/**
 * Microservicio `indexability`: señales que Google/Bing (y por extensión AI Overviews / Copilot)
 * usan para decidir si la URL es indexable y apta para fragmentos/citas.
 */
import type { Check, PageContext } from "@/lib/types";
import { load, meta } from "./html";

export function indexabilityService(ctx: PageContext) {
  const $ = load(ctx.html);
  const checks: Check[] = [];
  const xrt = (ctx.headers["x-robots-tag"] ?? "").toLowerCase();
  const metaRobots = [meta($, "robots"), meta($, "googlebot"), meta($, "bingbot")].filter(Boolean).join(", ").toLowerCase();
  const all = `${xrt} ${metaRobots}`;

  checks.push({
    id: "status",
    label: "Respuesta HTTP 200",
    status: ctx.status === 200 ? "pass" : ctx.status < 400 ? "warn" : "fail",
    detail: `HTTP ${ctx.status} en ${ctx.fetchMs} ms${ctx.finalUrl !== ctx.inputUrl ? ` (redirigida a ${ctx.finalUrl})` : ""}`,
    weight: 2,
  });

  const noindex = /\b(noindex|none)\b/.test(all);
  checks.push({
    id: "noindex",
    label: "Indexable (sin noindex)",
    status: noindex ? "fail" : "pass",
    detail: noindex ? `Directiva encontrada: ${all.trim()}` : "Sin noindex en meta robots ni X-Robots-Tag",
    weight: 3,
    fix: noindex ? "Quita noindex si quieres que la página aparezca en buscadores y respuestas de IA." : undefined,
  });

  const nosnippet = /\bnosnippet\b/.test(all);
  const maxSnippet = all.match(/max-snippet\s*:\s*(-?\d+)/);
  const snippetLimited = nosnippet || (maxSnippet && Number(maxSnippet[1]) >= 0 && Number(maxSnippet[1]) < 50);
  checks.push({
    id: "snippet",
    label: "Apta para fragmentos",
    status: snippetLimited ? "fail" : "pass",
    detail: nosnippet
      ? "nosnippet impide que el texto se use en resultados y Vistas creadas con IA"
      : maxSnippet
        ? `max-snippet:${maxSnippet[1]}`
        : "Sin restricciones de snippet",
    weight: 2,
    fix: snippetLimited ? "Elimina nosnippet / sube max-snippet (o usa max-snippet:-1)." : undefined,
  });

  const dataNoSnippet = $("[data-nosnippet]").length;
  if (dataNoSnippet) {
    checks.push({ id: "data-nosnippet", label: "Bloques data-nosnippet", status: "info", detail: `${dataNoSnippet} elementos excluidos de fragmentos` });
  }

  const canonical = $('link[rel="canonical"]').attr("href");
  let canonStatus: Check["status"] = "warn";
  let canonDetail = "Sin <link rel=canonical>";
  if (canonical) {
    try {
      const c = new URL(canonical, ctx.finalUrl);
      const f = new URL(ctx.finalUrl);
      const same = c.host === f.host && c.pathname.replace(/\/$/, "") === f.pathname.replace(/\/$/, "");
      canonStatus = same ? "pass" : "warn";
      canonDetail = same ? `Autorreferente: ${c}` : `Apunta a otra URL: ${c} — esta página no será la versión principal`;
    } catch {
      canonStatus = "fail";
      canonDetail = `Canónica inválida: ${canonical}`;
    }
  }
  checks.push({
    id: "canonical",
    label: "Canónica principal",
    status: canonStatus,
    detail: canonDetail,
    weight: 2,
    fix: canonStatus === "pass" ? undefined : "Declara una canónica absoluta y autorreferente en la versión principal.",
  });

  const title = $("title").first().text().trim();
  checks.push({
    id: "title",
    label: "Título",
    status: title.length >= 15 && title.length <= 65 ? "pass" : title ? "warn" : "fail",
    detail: title ? `"${title}" (${title.length} car.)` : "Sin <title>",
  });
  const desc = meta($, "description") ?? "";
  checks.push({
    id: "description",
    label: "Meta description",
    status: desc.length >= 70 && desc.length <= 170 ? "pass" : desc ? "warn" : "fail",
    detail: desc ? `${desc.length} car.` : "Sin meta description",
    fix: desc ? undefined : "Escribe un resumen de 1–2 frases: los motores de IA lo usan como contexto.",
  });

  const lang = $("html").attr("lang");
  checks.push({ id: "lang", label: "Idioma declarado", status: lang ? "pass" : "warn", detail: lang ? `lang="${lang}"` : "Falta atributo lang en <html>", weight: 0.5 });

  const hreflang = $('link[rel="alternate"][hreflang]').length;
  checks.push({ id: "hreflang", label: "Alternativas hreflang", status: "info", detail: hreflang ? `${hreflang} variantes` : "Ninguna" });

  checks.push({
    id: "gsc",
    label: "Search Console",
    status: "info",
    detail: "Verifica en GSC (Inspección de URL) que esté indexada y qué canónica eligió Google.",
  });

  return { checks, data: { canonical: canonical ?? null, title, description: desc, lang: lang ?? null, robots: all.trim() } };
}
