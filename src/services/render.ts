/**
 * Microservicio `render`: la mayoría de crawlers de IA NO ejecutan JavaScript.
 * Medimos cuánto contenido real hay en el HTML inicial y detectamos "app shells" vacíos.
 */
import type { Check, PageContext } from "@/lib/types";
import { load, visibleText, words } from "./html";

export function renderService(ctx: PageContext) {
  const $ = load(ctx.html);
  const text = visibleText(ctx.html);
  const wc = words(text);
  const htmlKb = Math.round(ctx.html.length / 1024);
  const scripts = $("script[src]").length;
  const inlineJsKb = Math.round($("script:not([src])").text().length / 1024);
  const ratio = ctx.html.length ? text.length / ctx.html.length : 0;

  const shell =
    $("#root, #app, #__nuxt, [ng-app], app-root").filter((_, el) => $(el).text().trim().length < 50).length > 0 && wc < 150;
  const ssrFramework = $("#__next").length ? "Next.js" : $("#__nuxt").length ? "Nuxt" : $("[data-reactroot]").length ? "React" : null;
  const hasNoscript = $("noscript").text().trim().length > 40;

  const checks: Check[] = [
    {
      id: "text-in-html",
      label: "Contenido en el HTML inicial",
      status: wc >= 250 ? "pass" : wc >= 80 ? "warn" : "fail",
      detail: `${wc.toLocaleString("es-MX")} palabras legibles sin ejecutar JS`,
      weight: 3,
      fix: wc >= 250 ? undefined : "Renderiza en servidor (SSR/SSG) el contenido principal para que los bots lo lean sin JS.",
    },
    {
      id: "app-shell",
      label: "Sin 'app shell' vacío",
      status: shell ? "fail" : "pass",
      detail: shell ? "El HTML trae un contenedor vacío que se llena con JavaScript" : ssrFramework ? `Renderizado por servidor (${ssrFramework})` : "El marcado trae contenido",
      weight: 2,
    },
    {
      id: "ratio",
      label: "Proporción texto/HTML",
      status: ratio >= 0.1 ? "pass" : ratio >= 0.03 ? "warn" : "fail",
      detail: `${(ratio * 100).toFixed(1)}% del HTML es texto (${htmlKb} KB de HTML, ${inlineJsKb} KB JS inline, ${scripts} scripts)`,
    },
    {
      id: "html-weight",
      label: "Peso del documento",
      status: htmlKb <= 500 ? "pass" : htmlKb <= 1500 ? "warn" : "fail",
      detail: `${htmlKb} KB; documentos muy pesados se truncan al indexar`,
      weight: 0.5,
    },
    {
      id: "noscript",
      label: "Fallback <noscript>",
      status: "info",
      detail: hasNoscript ? "Incluye contenido alternativo" : "Sin contenido noscript relevante",
    },
  ];

  return { checks, data: { words: wc, htmlKb, inlineJsKb, scripts, ratio, shell, framework: ssrFramework, excerpt: text.slice(0, 400) } };
}
