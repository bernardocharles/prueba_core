/**
 * Microservicio `content`: preparación editorial para respuestas generativas.
 * Las IA citan fragmentos que responden directo, con estructura clara, datos y autoría.
 */
import type { Check, PageContext } from "@/lib/types";
import { load, meta, words } from "./html";

const QUESTION = /(\?$|^¿|^(qué|que|cómo|como|cuál|cual|cuánto|cuanto|por qué|dónde|donde|cuándo|quién|what|how|why|which|when|where|who|can|is|does)\b)/i;

/** Sílabas aproximadas (es/en) contando grupos vocálicos. */
function syllables(word: string) {
  const g = word.toLowerCase().match(/[aeiouáéíóúüy]+/g);
  return Math.max(1, g ? g.length : 1);
}

/** Legibilidad: Fernández-Huerta (es) o Flesch Reading Ease (en). 0–100, más alto = más fácil. */
export function readability(text: string, lang: string) {
  const sentences = Math.max(1, (text.match(/[.!?¡¿]+(\s|$)/g) ?? []).length);
  const ws = text.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (ws.length < 30) return null;
  const syl = ws.reduce((a, w) => a + syllables(w), 0);
  const spw = syl / ws.length;
  const wps = ws.length / sentences;
  const score = lang.startsWith("es") ? 206.84 - 60 * spw - 1.02 * wps : 206.835 - 84.6 * spw - 1.015 * wps;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function contentService(ctx: PageContext) {
  const $ = load(ctx.html);
  const lang = ($("html").attr("lang") ?? "es").toLowerCase();
  const root = $("main").length ? $("main").first() : $("article").length ? $("article").first() : $("body");
  const scope = root.clone();
  scope.find("script,style,noscript,nav,footer,header,aside,form").remove();

  const h1s = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean);
  const headings = scope.find("h2,h3").map((_, el) => $(el).text().replace(/\s+/g, " ").trim()).get().filter(Boolean);
  const questions = headings.filter((h) => QUESTION.test(h));
  const paragraphs = scope.find("p").map((_, el) => $(el).text().replace(/\s+/g, " ").trim()).get().filter((p) => words(p) >= 12);
  const lead = paragraphs[0] ?? "";
  const leadWords = words(lead);
  const bodyText = paragraphs.join(" ");
  const totalWords = words(scope.text().replace(/\s+/g, " "));
  const lists = scope.find("ul,ol").filter((_, el) => $(el).children("li").length >= 3).length;
  const tables = scope.find("table").length;
  const numbers = (bodyText.match(/\b\d+([.,]\d+)?\s?(%|mil|millones|k|usd|mxn|\$)?/gi) ?? []).length;
  const host = new URL(ctx.finalUrl).host;
  const outbound = new Set(
    scope.find("a[href^='http']").map((_, el) => {
      try { return new URL($(el).attr("href")!).host; } catch { return host; }
    }).get().filter((h) => h !== host),
  ).size;
  const author = meta($, "author") ?? $('[rel="author"]').first().text().trim() ?? "";
  const published = meta($, "article:published_time") ?? $("time[datetime]").first().attr("datetime") ?? null;
  const modified = meta($, "article:modified_time") ?? meta($, "og:updated_time") ?? null;
  const read = readability(bodyText, lang);

  const checks: Check[] = [
    {
      id: "h1",
      label: "Un H1 claro",
      status: h1s.length === 1 ? "pass" : h1s.length ? "warn" : "fail",
      detail: h1s.length ? `${h1s.length} H1: "${h1s[0].slice(0, 90)}"` : "Sin H1",
    },
    {
      id: "answer-first",
      label: "Respuesta directa al inicio",
      status: leadWords >= 15 && leadWords <= 70 ? "pass" : leadWords ? "warn" : "fail",
      detail: lead ? `Primer párrafo de ${leadWords} palabras: "${lead.slice(0, 160)}${lead.length > 160 ? "…" : ""}"` : "No hay un párrafo introductorio",
      weight: 2,
      fix: leadWords >= 15 && leadWords <= 70 ? undefined : "Abre con 1–2 frases (≈40–60 palabras) que respondan la intención principal sin rodeos.",
    },
    {
      id: "structure",
      label: "Estructura escaneable",
      status: headings.length >= 3 && (lists || tables) ? "pass" : headings.length >= 2 ? "warn" : "fail",
      detail: `${headings.length} subtítulos, ${lists} listas, ${tables} tablas`,
      weight: 1.5,
    },
    {
      id: "questions",
      label: "Subtítulos en forma de pregunta",
      status: questions.length >= 2 ? "pass" : questions.length ? "warn" : "info",
      detail: questions.length ? questions.slice(0, 4).join(" · ") : "Ninguno — útil para coincidir con prompts conversacionales",
    },
    {
      id: "depth",
      label: "Profundidad",
      status: totalWords >= 400 ? "pass" : totalWords >= 150 ? "warn" : "fail",
      detail: `${totalWords.toLocaleString("es-MX")} palabras en el contenido principal`,
    },
    {
      id: "facts",
      label: "Datos concretos y fuentes",
      status: numbers >= 3 && outbound >= 1 ? "pass" : numbers >= 1 || outbound >= 1 ? "warn" : "fail",
      detail: `${numbers} cifras, ${outbound} dominios externos citados`,
      fix: "Incluye cifras verificables y enlaza fuentes: aumenta la probabilidad de ser citado.",
    },
    {
      id: "author",
      label: "Autoría (E-E-A-T)",
      status: author ? "pass" : "warn",
      detail: author || "Sin autor visible ni meta author",
      weight: 0.75,
    },
    {
      id: "freshness",
      label: "Fecha de publicación/actualización",
      status: published || modified ? "pass" : "warn",
      detail: [published && `publicado ${published.slice(0, 10)}`, modified && `actualizado ${modified.slice(0, 10)}`].filter(Boolean).join(", ") || "Sin fechas legibles por máquina",
      weight: 0.75,
    },
    {
      id: "readability",
      label: "Legibilidad",
      status: read === null ? "info" : read >= 55 ? "pass" : read >= 35 ? "warn" : "fail",
      detail: read === null ? "Texto insuficiente para medir" : `${read}/100 (${lang.startsWith("es") ? "Fernández-Huerta" : "Flesch"})`,
      weight: 0.75,
    },
  ];

  return {
    checks,
    data: { h1: h1s[0] ?? null, headings: headings.slice(0, 30), questions, lead, leadWords, totalWords, lists, tables, numbers, outbound, author: author || null, published, modified, readability: read },
  };
}
