/**
 * Microservicio `structured`: JSON-LD. Los motores de IA lo usan para resolver entidades
 * (quién es la marca, qué vende, preguntas frecuentes) y para atribuir citas.
 */
import type { Check, PageContext } from "@/lib/types";
import { load } from "./html";

type Node = Record<string, unknown>;

function flatten(v: unknown, out: Node[] = []): Node[] {
  if (Array.isArray(v)) v.forEach((x) => flatten(x, out));
  else if (v && typeof v === "object") {
    const n = v as Node;
    if (n["@graph"]) flatten(n["@graph"], out);
    if (n["@type"]) out.push(n);
    for (const [k, val] of Object.entries(n)) if (k !== "@graph" && typeof val === "object") flatten(val, out);
  }
  return out;
}

const typesOf = (n: Node) => ([] as unknown[]).concat(n["@type"]).map(String);

export function structuredService(ctx: PageContext) {
  const $ = load(ctx.html);
  const blocks = $('script[type="application/ld+json"]');
  const nodes: Node[] = [];
  let invalid = 0;
  blocks.each((_, el) => {
    try {
      flatten(JSON.parse($(el).contents().text().trim()), nodes);
    } catch {
      invalid++;
    }
  });
  const types = new Map<string, number>();
  nodes.forEach((n) => typesOf(n).forEach((t) => types.set(t, (types.get(t) ?? 0) + 1)));
  const has = (...ts: string[]) => ts.some((t) => types.has(t));
  const org = nodes.find((n) => typesOf(n).some((t) => ["Organization", "Corporation", "LocalBusiness", "Brand", "OnlineStore", "Store"].includes(t)));
  const sameAs = org ? ([] as unknown[]).concat(org.sameAs ?? []).map(String) : [];
  const microdata = $("[itemscope]").length;

  const checks: Check[] = [
    {
      id: "jsonld",
      label: "JSON-LD presente",
      status: blocks.length ? "pass" : microdata ? "warn" : "fail",
      detail: blocks.length ? `${blocks.length} bloques, ${nodes.length} entidades` : microdata ? `Solo microdata (${microdata} itemscope)` : "Sin datos estructurados",
      weight: 2,
      fix: blocks.length ? undefined : "Agrega JSON-LD con al menos Organization + WebSite + el tipo principal de la página.",
    },
    {
      id: "jsonld-valid",
      label: "JSON-LD sintácticamente válido",
      status: invalid ? "fail" : blocks.length ? "pass" : "info",
      detail: invalid ? `${invalid} bloques no se pudieron parsear` : "Todos los bloques parsean",
    },
    {
      id: "org",
      label: "Entidad de marca (Organization)",
      status: org ? "pass" : "fail",
      detail: org ? `${typesOf(org).join("/")}: ${String(org.name ?? "sin nombre")}` : "No se declara la organización / marca",
      weight: 2,
      fix: org ? undefined : "Declara Organization con name, url, logo y sameAs hacia perfiles oficiales.",
    },
    {
      id: "sameas",
      label: "sameAs a perfiles oficiales",
      status: sameAs.length >= 2 ? "pass" : sameAs.length ? "warn" : "fail",
      detail: sameAs.length ? sameAs.slice(0, 6).join(" · ") : "Sin sameAs: los modelos no pueden unir tu web con tus redes",
      weight: 1.5,
    },
    {
      id: "page-type",
      label: "Tipo de página citable",
      status: has("Article", "NewsArticle", "BlogPosting", "Product", "FAQPage", "HowTo", "Service", "Recipe", "Event", "Course", "QAPage") ? "pass" : "warn",
      detail: [...types.keys()].filter((t) => !["WebSite", "WebPage", "Organization", "ImageObject", "ListItem"].includes(t)).slice(0, 8).join(", ") || "Solo tipos genéricos",
    },
    {
      id: "breadcrumbs",
      label: "BreadcrumbList",
      status: has("BreadcrumbList") ? "pass" : "warn",
      detail: has("BreadcrumbList") ? "Presente" : "Ayuda a ubicar la página en la jerarquía del sitio",
      weight: 0.5,
    },
    {
      id: "faq",
      label: "Preguntas frecuentes estructuradas",
      status: has("FAQPage", "QAPage") ? "pass" : "info",
      detail: has("FAQPage", "QAPage") ? "FAQPage/QAPage presente" : "Opcional: útil si la página responde preguntas concretas",
    },
  ];

  return {
    checks,
    data: {
      types: [...types.entries()].sort((a, b) => b[1] - a[1]).map(([type, count]) => ({ type, count })),
      organization: org ? { name: org.name ?? null, url: org.url ?? null, logo: typeof org.logo === "string" ? org.logo : null } : null,
      sameAs,
      invalid,
    },
  };
}
