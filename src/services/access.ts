/**
 * Microservicio `access`: ¿pueden los bots de IA leer la URL?
 * 1) robots.txt por token de bot.  2) Sondeo HTTP con el User-Agent del bot para detectar
 * bloqueos de servidor/CDN/WAF (403, retos JS). El sondeo es por UA: no verifica IPs del bot.
 */
import type { AccessData, BotAccess, Check, PageContext } from "@/lib/types";
import { safeFetch } from "./fetcher";
import { groupFor, isAllowed, parseRobots } from "./robots";

interface BotDef {
  token: string;
  vendor: string;
  purpose: BotAccess["purpose"];
  ua?: string; // si existe, se sondea por HTTP
  critical?: boolean; // determina visibilidad en buscadores de IA
}

export const AI_BOTS: BotDef[] = [
  { token: "OAI-SearchBot", vendor: "OpenAI", purpose: "search", critical: true, ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot" },
  { token: "ChatGPT-User", vendor: "OpenAI", purpose: "user", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot" },
  { token: "GPTBot", vendor: "OpenAI", purpose: "training", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.3; +https://openai.com/gptbot" },
  { token: "Claude-SearchBot", vendor: "Anthropic", purpose: "search", critical: true, ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; Claude-SearchBot/1.0; +https://www.anthropic.com" },
  { token: "Claude-User", vendor: "Anthropic", purpose: "user" },
  { token: "ClaudeBot", vendor: "Anthropic", purpose: "training", ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com" },
  { token: "PerplexityBot", vendor: "Perplexity", purpose: "search", critical: true, ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)" },
  { token: "Perplexity-User", vendor: "Perplexity", purpose: "user" },
  { token: "Googlebot", vendor: "Google", purpose: "classic", critical: true, ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
  { token: "Google-Extended", vendor: "Google", purpose: "training" },
  { token: "Bingbot", vendor: "Microsoft", purpose: "classic", critical: true, ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0 Safari/537.36" },
  { token: "Applebot", vendor: "Apple", purpose: "search" },
  { token: "Applebot-Extended", vendor: "Apple", purpose: "training" },
  { token: "Meta-ExternalAgent", vendor: "Meta", purpose: "training" },
  { token: "CCBot", vendor: "Common Crawl", purpose: "training" },
];

const CHALLENGE = /(cf-chl|challenge-platform|just a moment\.\.\.|attention required|captcha|px-captcha|access denied|request unsuccessful)/i;

async function probe(ctx: PageContext, ua: string): Promise<BotAccess["http"]> {
  try {
    const res = await safeFetch(ctx.finalUrl, { ua }, 8000);
    const text = (await res.text()).slice(0, 60_000);
    const challenge = CHALLENGE.test(text) && !CHALLENGE.test(ctx.html.slice(0, 60_000));
    const blockedStatus = [401, 403, 406, 429, 503].includes(res.status) && res.status !== ctx.status;
    const blocked = blockedStatus || challenge;
    return {
      status: res.status,
      blocked,
      note: challenge ? "Reto anti-bot (CDN/WAF)" : blockedStatus ? `HTTP ${res.status} solo para este bot` : undefined,
    };
  } catch (e) {
    return { status: 0, blocked: true, note: e instanceof Error ? e.message : "Error de red" };
  }
}

export async function accessService(ctx: PageContext) {
  const path = new URL(ctx.finalUrl).pathname + new URL(ctx.finalUrl).search;
  const hasRobots = !!ctx.robotsTxt && ctx.robotsTxt.status === 200;
  const parsed = parseRobots(hasRobots ? ctx.robotsTxt!.body : "");

  const bots: BotAccess[] = await Promise.all(
    AI_BOTS.map(async (b) => {
      const g = groupFor(parsed, b.token);
      const target = isAllowed(g, path || "/");
      const root = isAllowed(g, "/");
      const robots: BotAccess["robots"] = !target.allowed ? "blocked" : !root.allowed ? "partial" : "allowed";
      return {
        bot: b.token,
        vendor: b.vendor,
        purpose: b.purpose,
        robots,
        robotsRule: target.rule ?? root.rule,
        http: b.ua ? await probe(ctx, b.ua) : null,
      };
    }),
  );

  const checks: Check[] = [];
  checks.push({
    id: "robots-present",
    label: "robots.txt disponible",
    status: hasRobots ? "pass" : "warn",
    detail: hasRobots ? `${parsed.groups.length} grupos de user-agent` : `Sin robots.txt (HTTP ${ctx.robotsTxt?.status ?? "—"}). Todo se permite por defecto.`,
    fix: hasRobots ? undefined : "Publica /robots.txt con reglas explícitas para bots de IA y la ruta del sitemap.",
  });

  for (const b of bots) {
    const def = AI_BOTS.find((d) => d.token === b.bot)!;
    if (def.purpose === "training") {
      checks.push({
        id: `robots-${b.bot}`,
        label: `${b.bot} (entrenamiento)`,
        status: "info",
        detail: b.robots === "blocked" ? `Bloqueado (${b.robotsRule}). Decisión de negocio: no afecta la visibilidad en búsqueda IA.` : "Permitido",
      });
      continue;
    }
    const weight = def.critical ? 2 : 1;
    checks.push({
      id: `robots-${b.bot}`,
      label: `${b.bot} en robots.txt`,
      status: b.robots === "allowed" ? "pass" : b.robots === "partial" ? "warn" : "fail",
      detail: b.robots === "allowed" ? "Puede rastrear esta URL" : `${b.robots === "blocked" ? "Bloqueado" : "Raíz bloqueada"} — ${b.robotsRule}`,
      weight,
      fix: b.robots === "allowed" ? undefined : `Agrega "User-agent: ${b.bot}" con "Allow: /" (o elimina el Disallow que lo afecta).`,
    });
    if (b.http) {
      checks.push({
        id: `http-${b.bot}`,
        label: `${b.bot} recibe el contenido`,
        status: b.http.blocked ? "fail" : "pass",
        detail: b.http.blocked ? (b.http.note ?? `HTTP ${b.http.status}`) : `HTTP ${b.http.status}, sin retos anti-bot`,
        weight,
        fix: b.http.blocked ? "Revisa reglas del CDN/WAF (Cloudflare Bot Fight, Akamai, etc.) y permite los bots verificados de IA." : undefined,
      });
    }
  }

  checks.push({
    id: "sitemap",
    label: "Sitemap declarado",
    status: parsed.sitemaps.length ? "pass" : "warn",
    detail: parsed.sitemaps.length ? parsed.sitemaps.slice(0, 3).join(", ") : "robots.txt no declara Sitemap:",
    fix: parsed.sitemaps.length ? undefined : "Añade 'Sitemap: https://tu-dominio/sitemap.xml' a robots.txt.",
  });

  const data: AccessData = { bots, hasRobots, sitemaps: parsed.sitemaps };
  return { checks, data };
}
