/** Utilidades de parsing compartidas (cheerio sobre el HTML crudo, sin ejecutar JS). */
import * as cheerio from "cheerio";

export type Doc = cheerio.CheerioAPI;
let last: { html: string; $: Doc } | null = null;

/** Carga con caché de un solo elemento: los servicios de una misma auditoría comparten el árbol. */
export function load(html: string): Doc {
  if (last && last.html === html) return last.$;
  const $ = cheerio.load(html);
  last = { html, $ };
  return $;
}

/** Texto visible del HTML inicial (sin scripts/estilos/plantillas). */
export function visibleText(html: string): string {
  const $ = cheerio.load(html);
  $("script,style,noscript,template,svg,iframe").remove();
  return $("body").text().replace(/\s+/g, " ").trim();
}

export function words(text: string): number {
  return text ? text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
}

export function meta($: Doc, name: string): string | undefined {
  return (
    $(`meta[name="${name}" i]`).attr("content") ??
    $(`meta[property="${name}" i]`).attr("content") ??
    undefined
  )?.trim();
}
