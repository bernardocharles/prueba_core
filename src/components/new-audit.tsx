"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type BrandOpt = { id: string; name: string; domain: string };

export function NewAudit({ brands, defaultBrandId }: { brands: BrandOpt[]; defaultBrandId?: string }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [brandId, setBrandId] = useState(defaultBrandId ?? "");
  const [social, setSocial] = useState("");
  const [showSocial, setShowSocial] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/audits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, brandId: brandId || null, socialText: social || undefined }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "No se pudo iniciar");
      router.push(`/audits/${j.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card rise mx-auto max-w-3xl p-3 sm:p-4" style={{ animationDelay: "80ms" }}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="url">URL a auditar</label>
        <input
          id="url"
          className="input flex-1"
          placeholder="https://tumarca.com/producto"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          inputMode="url"
          autoComplete="url"
          required
        />
        <button className="btn-primary h-12 px-6" disabled={busy || url.length < 3}>
          {busy ? "Iniciando…" : "Auditar"}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 px-1 text-[13px]">
        {brands.length > 0 && (
          <select
            aria-label="Marca"
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className="h-8 rounded-full bg-fill px-3 text-[13px] outline-none"
          >
            <option value="">Sin marca</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        )}
        <button type="button" onClick={() => setShowSocial((s) => !s)} className="h-8 rounded-full bg-fill px-3 text-ink2 hover:text-ink" aria-expanded={showSocial}>
          {showSocial ? "− Ocultar posts sociales" : "+ Añadir posts de redes"}
        </button>
        <span className="text-ink2">Bots, indexación, schema, llms.txt, contenido e interpretación IA.</span>
      </div>
      {showSocial && (
        <textarea
          className="input mt-3 h-32 py-3 text-[14px]"
          placeholder="Pega aquí copies de posts de Instagram, TikTok, LinkedIn o X para comparar el mensaje social con la web…"
          value={social}
          onChange={(e) => setSocial(e.target.value)}
          maxLength={20000}
        />
      )}
      {err && <p className="mt-2 px-1 text-[13px]" style={{ color: "var(--critical-ink)" }}>{err}</p>}
    </form>
  );
}
