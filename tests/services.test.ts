import { describe, expect, it } from "vitest";
import type { PageContext } from "@/lib/types";
import { contentService } from "@/services/content";
import { indexabilityService } from "@/services/indexability";
import { llmsService } from "@/services/llms";
import { renderService } from "@/services/render";
import { overallScore, scoreChecks } from "@/services/score";
import { structuredService } from "@/services/structured";
import { assertPublicHost } from "@/services/fetcher";

const para = "Nuestra cafetería tuesta granos de especialidad en Ciudad de México desde 2015 y entrega en 24 horas a toda la ciudad con empaques compostables.";
const html = `<!doctype html><html lang="es"><head><title>Café de especialidad en CDMX | Tostador</title>
<meta name="description" content="Tostamos café de especialidad en CDMX y lo enviamos fresco a tu casa en 24 horas, con suscripción flexible y origen trazable.">
<meta name="robots" content="max-snippet:-1">
<link rel="canonical" href="https://cafe.mx/">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"Café MX","sameAs":["https://instagram.com/cafemx","https://tiktok.com/@cafemx"]},{"@type":"FAQPage"}]}</script>
</head><body><main><h1>Café recién tostado</h1><p>${para}</p>
<h2>¿Cómo funciona la suscripción?</h2><p>${para.repeat(3)}</p><ul><li>a</li><li>b</li><li>c</li></ul>
<h2>¿Qué orígenes tienen?</h2><p>${para.repeat(4)}</p><h3>Precios</h3><p>${para.repeat(3)}</p></main></body></html>`;

const ctx: PageContext = {
  inputUrl: "https://cafe.mx/", finalUrl: "https://cafe.mx/", origin: "https://cafe.mx", status: 200,
  headers: {}, html, fetchMs: 100, robotsTxt: null,
  llmsTxt: { status: 200, contentType: "text/plain", body: "# Café MX\n\n> Tostadores en CDMX\n\n## Productos\n- [Suscripción](https://cafe.mx/s)" },
  llmsFullTxt: null,
};

describe("servicios", () => {
  it("indexability detecta canónica autorreferente y snippets permitidos", () => {
    const r = indexabilityService(ctx);
    expect(r.checks.find((c) => c.id === "canonical")!.status).toBe("pass");
    expect(r.checks.find((c) => c.id === "snippet")!.status).toBe("pass");
    expect(r.checks.find((c) => c.id === "noindex")!.status).toBe("pass");
  });
  it("noindex/nosnippet en cabecera fallan", () => {
    const r = indexabilityService({ ...ctx, headers: { "x-robots-tag": "noindex, nosnippet" } });
    expect(r.checks.find((c) => c.id === "noindex")!.status).toBe("fail");
    expect(r.checks.find((c) => c.id === "snippet")!.status).toBe("fail");
  });
  it("structured encuentra Organization, sameAs y FAQ en @graph", () => {
    const r = structuredService(ctx);
    expect(r.data.organization?.name).toBe("Café MX");
    expect(r.data.sameAs).toHaveLength(2);
    expect(r.checks.find((c) => c.id === "faq")!.status).toBe("pass");
  });
  it("llms.txt bien formado", () => {
    const r = llmsService(ctx);
    expect(r.data.present).toBe(true);
    expect(r.checks.every((c) => c.status !== "fail")).toBe(true);
  });
  it("llms.txt que devuelve HTML no cuenta", () => {
    const r = llmsService({ ...ctx, llmsTxt: { status: 200, contentType: "text/html", body: "<!doctype html>" } });
    expect(r.data.present).toBe(false);
  });
  it("render detecta app shell vacío", () => {
    const r = renderService({ ...ctx, html: '<html><body><div id="root"></div><script src="/app.js"></script></body></html>' });
    expect(r.data.shell).toBe(true);
    expect(r.checks.find((c) => c.id === "text-in-html")!.status).toBe("fail");
  });
  it("content: respuesta directa y preguntas", () => {
    const r = contentService(ctx);
    expect(r.checks.find((c) => c.id === "answer-first")!.status).toBe("pass");
    expect(r.data.questions.length).toBe(2);
  });
  it("scoring", () => {
    expect(scoreChecks([{ id: "a", label: "", detail: "", status: "pass" }, { id: "b", label: "", detail: "", status: "fail" }, { id: "c", label: "", detail: "", status: "info" }])).toBe(50);
    expect(overallScore({ access: 100, llms: 0 })).toBe(75);
  });
  it("bloquea hosts privados (SSRF)", () => {
    for (const h of ["localhost", "127.0.0.1", "10.0.0.2", "192.168.1.1", "169.254.169.254", "metadata.google.internal", "::1"]) {
      expect(() => assertPublicHost(h)).toThrow();
    }
    expect(() => assertPublicHost("example.com")).not.toThrow();
  });
});
