/** Parser de robots.txt (RFC 9309): grupos por user-agent, regla más larga gana, allow gana empates. */

export interface RobotsGroup {
  agents: string[];
  rules: { allow: boolean; path: string }[];
}
export interface ParsedRobots {
  groups: RobotsGroup[];
  sitemaps: string[];
}

export function parseRobots(body: string): ParsedRobots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let cur: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], rules: [] };
        groups.push(cur);
      }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else if (key === "allow" || key === "disallow") {
      lastWasAgent = false;
      if (!cur) continue;
      if (key === "disallow" && val === "") continue; // Disallow vacío = permite todo
      cur.rules.push({ allow: key === "allow", path: val });
    } else if (key === "sitemap") {
      sitemaps.push(val);
    } else {
      lastWasAgent = false;
    }
  }
  return { groups, sitemaps };
}

/** Grupo aplicable: el que nombra al bot (token más específico); si no, `*`. */
export function groupFor(parsed: ParsedRobots, botToken: string): RobotsGroup | null {
  const token = botToken.toLowerCase();
  const named = parsed.groups.filter((g) => g.agents.some((a) => a !== "*" && token.startsWith(a)));
  if (named.length) {
    // Fusiona todos los grupos que nombran al bot (RFC 9309 §2.2.1)
    return { agents: [token], rules: named.flatMap((g) => g.rules) };
  }
  const star = parsed.groups.filter((g) => g.agents.includes("*"));
  return star.length ? { agents: ["*"], rules: star.flatMap((g) => g.rules) } : null;
}

function patternToRegex(p: string): RegExp {
  const anchored = p.endsWith("$");
  const body = (anchored ? p.slice(0, -1) : p)
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

export function isAllowed(group: RobotsGroup | null, path: string): { allowed: boolean; rule?: string } {
  if (!group) return { allowed: true };
  let best: { allow: boolean; path: string } | null = null;
  for (const r of group.rules) {
    if (!patternToRegex(r.path).test(path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  if (!best) return { allowed: true };
  return { allowed: best.allow, rule: `${best.allow ? "Allow" : "Disallow"}: ${best.path}` };
}
