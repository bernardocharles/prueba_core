/** Microservicio `social`: cómo se ve la marca al compartirse y qué perfiles conecta. */
import type { Check, PageContext } from "@/lib/types";
import { load, meta } from "./html";

export const NETWORKS: { id: string; name: string; re: RegExp }[] = [
  { id: "instagram", name: "Instagram", re: /instagram\.com\/[^/?#]+/i },
  { id: "tiktok", name: "TikTok", re: /tiktok\.com\/@[^/?#]+/i },
  { id: "x", name: "X", re: /(twitter|x)\.com\/[^/?#]+/i },
  { id: "facebook", name: "Facebook", re: /facebook\.com\/[^/?#]+/i },
  { id: "youtube", name: "YouTube", re: /youtube\.com\/(@|c\/|channel\/|user\/)[^/?#]+/i },
  { id: "linkedin", name: "LinkedIn", re: /linkedin\.com\/(company|in|school)\/[^/?#]+/i },
  { id: "pinterest", name: "Pinterest", re: /pinterest\.[a-z.]+\/[^/?#]+/i },
  { id: "threads", name: "Threads", re: /threads\.(net|com)\/@[^/?#]+/i },
  { id: "whatsapp", name: "WhatsApp", re: /(wa\.me|api\.whatsapp\.com)\//i },
];

export function socialService(ctx: PageContext) {
  const $ = load(ctx.html);
  const og = {
    title: meta($, "og:title"),
    description: meta($, "og:description"),
    image: meta($, "og:image"),
    type: meta($, "og:type"),
    siteName: meta($, "og:site_name"),
  };
  const twitter = { card: meta($, "twitter:card"), site: meta($, "twitter:site") };
  const hrefs = $("a[href]").map((_, el) => $(el).attr("href")!).get();
  const profiles = NETWORKS.map((n) => ({ ...n, url: hrefs.find((h) => n.re.test(h)) ?? null }))
    .filter((p) => p.url)
    .map(({ id, name, url }) => ({ id, name, url: url! }));

  const ogCount = [og.title, og.description, og.image].filter(Boolean).length;
  const checks: Check[] = [
    {
      id: "og",
      label: "Open Graph completo",
      status: ogCount === 3 ? "pass" : ogCount ? "warn" : "fail",
      detail: ogCount === 3 ? `"${og.title}"` : `Faltan: ${[!og.title && "og:title", !og.description && "og:description", !og.image && "og:image"].filter(Boolean).join(", ")}`,
      weight: 2,
    },
    { id: "og-site", label: "og:site_name (nombre de marca)", status: og.siteName ? "pass" : "warn", detail: og.siteName ?? "Sin og:site_name" },
    { id: "twitter", label: "Tarjeta para X/Twitter", status: twitter.card ? "pass" : "warn", detail: twitter.card ? `${twitter.card}${twitter.site ? ` · ${twitter.site}` : ""}` : "Sin twitter:card" },
    {
      id: "profiles",
      label: "Perfiles sociales enlazados",
      status: profiles.length >= 3 ? "pass" : profiles.length ? "warn" : "fail",
      detail: profiles.length ? profiles.map((p) => p.name).join(", ") : "No se enlazan perfiles oficiales",
      weight: 1.5,
      fix: profiles.length >= 3 ? undefined : "Enlaza tus perfiles oficiales en el footer y en Organization.sameAs.",
    },
  ];
  return { checks, data: { og, twitter, profiles } };
}
