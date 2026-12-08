"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function NewBrand() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      className="card flex flex-col gap-2 p-3 sm:flex-row"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const r = await fetch("/api/brands", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, domain }) });
        const j = await r.json();
        setBusy(false);
        if (!r.ok) return setErr(j.error);
        router.push(`/brands/${j.brand.id}`);
      }}
    >
      <input className="input flex-1" placeholder="Nombre de la marca" value={name} onChange={(e) => setName(e.target.value)} required aria-label="Nombre" />
      <input className="input flex-1" placeholder="dominio.com" value={domain} onChange={(e) => setDomain(e.target.value)} required aria-label="Dominio" />
      <button className="btn-primary h-12" disabled={busy}>Crear marca</button>
      {err && <p className="text-[13px]" style={{ color: "var(--critical-ink)" }}>{err}</p>}
    </form>
  );
}
