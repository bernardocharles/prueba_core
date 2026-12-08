/**
 * Microservicio `fetcher`: descarga una sola vez lo que los demás servicios necesitan
 * (HTML, cabeceras, robots.txt, llms.txt) para no golpear el sitio N veces.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { PageContext } from "@/lib/types";

export const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

const TIMEOUT = Number(process.env.CRAWLER_TIMEOUT_MS ?? 12000);
const MAX_HTML = 3_000_000;

export function normalizeUrl(raw: string): URL {
  const s = raw.trim();
  const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("Solo se admiten URLs http(s)");
  assertPublicHost(u.hostname);
  u.hash = "";
  return u;
}

/** Defensa SSRF: no permitimos hosts locales ni IPs privadas (se valida tras resolver DNS). */
function isPrivateIp(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
  if (isIP(v) === 4) {
    const [a, b] = v.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224
    );
  }
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

export function assertPublicHost(host: string) {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || /\.(localhost|local|internal)$/.test(h) || (isIP(h) && isPrivateIp(h))) {
    throw new Error(`Host no permitido: ${host}`);
  }
}

async function assertPublicResolved(host: string) {
  assertPublicHost(host);
  const h = host.replace(/^\[|\]$/g, "");
  if (isIP(h)) return;
  const addrs = await lookup(h, { all: true });
  if (addrs.some((a) => isPrivateIp(a.address))) throw new Error(`Host no permitido: ${host}`);
}

/** fetch que sigue redirecciones a mano validando cada salto. */
export async function safeFetch(url: string, init: RequestInit & { ua?: string } = {}, timeout = TIMEOUT) {
  let current = url;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublicResolved(new URL(current).hostname);
    const res = await fetchWithTimeout(current, { ...init, redirect: "manual" }, timeout);
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current).toString();
      continue;
    }
    Object.defineProperty(res, "url", { value: current });
    return res;
  }
  throw new Error("Demasiadas redirecciones");
}

export async function fetchWithTimeout(url: string, opts: RequestInit & { ua?: string } = {}, timeout = TIMEOUT) {
  const { ua, ...init } = opts;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    return await fetch(url, {
      redirect: "follow",
      ...init,
      signal: ctrl.signal,
      headers: {
        "user-agent": ua ?? process.env.CRAWLER_USER_AGENT ?? BROWSER_UA,
        accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
        "accept-language": "es-MX,es;q=0.9,en;q=0.8",
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  } finally {
    clearTimeout(t);
  }
}

async function readText(res: Response, max = MAX_HTML) {
  const buf = await res.arrayBuffer();
  return new TextDecoder("utf-8").decode(buf.byteLength > max ? buf.slice(0, max) : buf);
}

async function getOptional(url: string) {
  try {
    const res = await safeFetch(url, { ua: BROWSER_UA }, 8000);
    const body = res.ok ? await readText(res, 500_000) : "";
    return { status: res.status, body, contentType: res.headers.get("content-type") ?? "" };
  } catch {
    return null;
  }
}

export async function buildContext(rawUrl: string, socialText?: string): Promise<PageContext> {
  const u = normalizeUrl(rawUrl);
  const t0 = Date.now();
  const res = await safeFetch(u.toString(), { ua: BROWSER_UA });
  const html = await readText(res);
  const fetchMs = Date.now() - t0;
  const final = new URL(res.url || u.toString());
  const origin = final.origin;

  const [robots, llms, llmsFull] = await Promise.all([
    getOptional(`${origin}/robots.txt`),
    getOptional(`${origin}/llms.txt`),
    (async () => {
      try {
        const r = await safeFetch(`${origin}/llms-full.txt`, { method: "HEAD", ua: BROWSER_UA }, 6000);
        return { status: r.status, bytes: Number(r.headers.get("content-length") ?? 0) };
      } catch {
        return null;
      }
    })(),
  ]);

  const headers: Record<string, string> = {};
  res.headers.forEach((v, k) => (headers[k] = v));

  return {
    inputUrl: u.toString(),
    finalUrl: final.toString(),
    origin,
    status: res.status,
    headers,
    html,
    fetchMs,
    robotsTxt: robots ? { status: robots.status, body: robots.body } : null,
    llmsTxt: llms,
    llmsFullTxt: llmsFull,
    socialText,
  };
}
