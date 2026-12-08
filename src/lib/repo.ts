/**
 * Persistencia no relacional. Producción: Firestore (firebase-admin).
 * Sin credenciales: almacén local en archivo (.data/geo-store.json) con la misma interfaz,
 * para poder desarrollar y hacer demo sin proyecto de Firebase.
 *
 * Colecciones:
 *   brands/{brandId}   → Brand
 *   audits/{auditId}   → Audit (results.{service} embebido; < 1 MB por documento)
 */
import "server-only";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Audit, Brand, ServiceResult } from "./types";

export type AuditSummary = Omit<Audit, "results">;

export interface Repo {
  kind: "firestore" | "local";
  createBrand(input: { name: string; domain: string }): Promise<Brand>;
  listBrands(): Promise<Brand[]>;
  getBrand(id: string): Promise<Brand | null>;
  touchBrand(id: string, score: number | null): Promise<void>;
  createAudit(input: { url: string; brandId: string | null; socialText?: string }): Promise<Audit>;
  getAudit(id: string): Promise<Audit | null>;
  updateAudit(id: string, patch: Partial<Audit>): Promise<void>;
  setServiceResult(id: string, r: ServiceResult): Promise<void>;
  listAudits(opts?: { brandId?: string; limit?: number }): Promise<AuditSummary[]>;
}

const SUMMARY_FIELDS = ["brandId", "url", "finalUrl", "status", "createdAt", "finishedAt", "score", "pillarScores", "error"] as const;

function newAudit(input: { url: string; brandId: string | null; socialText?: string }): Audit {
  return {
    id: randomUUID().replace(/-/g, "").slice(0, 20),
    url: input.url,
    brandId: input.brandId,
    socialText: input.socialText || undefined,
    status: "queued",
    createdAt: Date.now(),
    score: null,
    pillarScores: {},
    results: {},
  };
}

// ── Firestore ────────────────────────────────────────────────────────────────
async function firestoreRepo(): Promise<Repo> {
  const { initializeApp, getApps, cert, applicationDefault } = await import("firebase-admin/app");
  const { getFirestore, FieldValue } = await import("firebase-admin/firestore");
  if (!getApps().length) {
    const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_B64;
    initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || "demo-geo-insights",
      credential: b64 ? cert(JSON.parse(Buffer.from(b64, "base64").toString("utf8"))) : process.env.FIRESTORE_EMULATOR_HOST ? undefined : applicationDefault(),
    });
  }
  const db = getFirestore();
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    /* ya configurado (hot reload) */
  }
  const brands = db.collection("brands");
  const audits = db.collection("audits");

  return {
    kind: "firestore",
    async createBrand({ name, domain }) {
      const ref = brands.doc();
      const b: Brand = { id: ref.id, name, domain, createdAt: Date.now(), auditCount: 0, lastScore: null };
      await ref.set(b);
      return b;
    },
    async listBrands() {
      const s = await brands.orderBy("createdAt", "desc").limit(200).get();
      return s.docs.map((d) => d.data() as Brand);
    },
    async getBrand(id) {
      const d = await brands.doc(id).get();
      return d.exists ? (d.data() as Brand) : null;
    },
    async touchBrand(id, score) {
      await brands.doc(id).update({ lastScore: score, lastAuditAt: Date.now(), auditCount: FieldValue.increment(1) });
    },
    async createAudit(input) {
      const a = newAudit(input);
      await audits.doc(a.id).set(a);
      return a;
    },
    async getAudit(id) {
      const d = await audits.doc(id).get();
      return d.exists ? (d.data() as Audit) : null;
    },
    async updateAudit(id, patch) {
      await audits.doc(id).update(patch);
    },
    async setServiceResult(id, r) {
      // JSON round-trip: elimina undefined/funciones y garantiza documentos planos
      await audits.doc(id).update({ [`results.${r.service}`]: JSON.parse(JSON.stringify(r)), [`pillarScores.${r.service}`]: r.score });
    },
    async listAudits({ brandId, limit = 50 } = {}) {
      let q = audits.orderBy("createdAt", "desc");
      if (brandId) q = audits.where("brandId", "==", brandId).orderBy("createdAt", "desc");
      const s = await q.select(...SUMMARY_FIELDS).limit(limit).get();
      return s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditSummary, "id">) }));
    },
  };
}

// ── Local (archivo JSON) ───────────────────────────────────────────────────────
function localRepo(): Repo {
  const file = path.join(process.cwd(), ".data", "geo-store.json");
  type Store = { brands: Record<string, Brand>; audits: Record<string, Audit> };
  const g = globalThis as unknown as { __geoStore?: Store };
  const load = (): Store => {
    if (!g.__geoStore) {
      try {
        g.__geoStore = JSON.parse(fs.readFileSync(file, "utf8"));
      } catch {
        g.__geoStore = { brands: {}, audits: {} };
      }
    }
    return g.__geoStore!;
  };
  let timer: NodeJS.Timeout | null = null;
  const save = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(load()));
    }, 150);
  };
  const strip = (a: Audit): AuditSummary => {
    const { results: _r, socialText: _s, ...rest } = a;
    return rest;
  };

  return {
    kind: "local",
    async createBrand({ name, domain }) {
      const b: Brand = { id: randomUUID().slice(0, 8), name, domain, createdAt: Date.now(), auditCount: 0, lastScore: null };
      load().brands[b.id] = b;
      save();
      return b;
    },
    async listBrands() {
      return Object.values(load().brands).sort((a, b) => b.createdAt - a.createdAt);
    },
    async getBrand(id) {
      return load().brands[id] ?? null;
    },
    async touchBrand(id, score) {
      const b = load().brands[id];
      if (!b) return;
      Object.assign(b, { lastScore: score, lastAuditAt: Date.now(), auditCount: (b.auditCount ?? 0) + 1 });
      save();
    },
    async createAudit(input) {
      const a = newAudit(input);
      load().audits[a.id] = a;
      save();
      return a;
    },
    async getAudit(id) {
      const a = load().audits[id];
      return a ? structuredClone(a) : null;
    },
    async updateAudit(id, patch) {
      const a = load().audits[id];
      if (a) Object.assign(a, patch);
      save();
    },
    async setServiceResult(id, r) {
      const a = load().audits[id];
      if (!a) return;
      a.results[r.service] = JSON.parse(JSON.stringify(r));
      a.pillarScores[r.service] = r.score;
      save();
    },
    async listAudits({ brandId, limit = 50 } = {}) {
      return Object.values(load().audits)
        .filter((a) => !brandId || a.brandId === brandId)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, limit)
        .map(strip);
    },
  };
}

let instance: Promise<Repo> | Repo | null = null;
export function useFirestore() {
  return !!(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_SERVICE_ACCOUNT_B64 || process.env.K_SERVICE || process.env.FIREBASE_CONFIG);
}

/** Devuelve un proxy síncrono cuyas llamadas esperan a que el repo esté listo. */
export function repo(): Repo {
  if (!instance) instance = useFirestore() ? firestoreRepo() : localRepo();
  const ready = Promise.resolve(instance);
  return new Proxy({} as Repo, {
    get(_t, prop: keyof Repo) {
      if (prop === "kind") return useFirestore() ? "firestore" : "local";
      return async (...args: unknown[]) => {
        const r = await ready;
        return (r[prop] as (...a: unknown[]) => unknown)(...args);
      };
    },
  });
}
