import { describe, expect, it } from "vitest";
import { groupFor, isAllowed, parseRobots } from "@/services/robots";

const TXT = `
User-agent: *
Disallow: /admin
Allow: /admin/public

User-agent: GPTBot
User-agent: CCBot
Disallow: /

User-agent: PerplexityBot
Disallow: /*.pdf$

Sitemap: https://ej.com/sitemap.xml
`;

describe("robots.txt", () => {
  const p = parseRobots(TXT);
  it("lee sitemaps y grupos", () => {
    expect(p.sitemaps).toEqual(["https://ej.com/sitemap.xml"]);
    expect(p.groups).toHaveLength(3);
  });
  it("grupo con varios user-agent bloquea a ambos", () => {
    expect(isAllowed(groupFor(p, "GPTBot"), "/blog").allowed).toBe(false);
    expect(isAllowed(groupFor(p, "CCBot"), "/").allowed).toBe(false);
  });
  it("bot sin grupo propio usa *", () => {
    expect(isAllowed(groupFor(p, "ClaudeBot"), "/admin/x").allowed).toBe(false);
    expect(isAllowed(groupFor(p, "ClaudeBot"), "/admin/public/a").allowed).toBe(true);
    expect(isAllowed(groupFor(p, "ClaudeBot"), "/").allowed).toBe(true);
  });
  it("comodines y $", () => {
    const g = groupFor(p, "PerplexityBot");
    expect(isAllowed(g, "/docs/a.pdf").allowed).toBe(false);
    expect(isAllowed(g, "/docs/a.pdf?x=1").allowed).toBe(true);
  });
  it("Disallow vacío permite todo", () => {
    const q = parseRobots("User-agent: *\nDisallow:\n");
    expect(isAllowed(groupFor(q, "OAI-SearchBot"), "/x").allowed).toBe(true);
  });
});
