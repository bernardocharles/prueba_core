/**
 * Contratos compartidos entre microservicios, orquestador, API y UI.
 * Todo lo que se persiste en Firestore cumple estas formas (documentos planos, sin refs).
 */

export type CheckStatus = "pass" | "warn" | "fail" | "info";

export interface Check {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  /** Peso relativo dentro del servicio (default 1). Los "info" no puntúan. */
  weight?: number;
  /** Sugerencia accionable cuando no pasa. */
  fix?: string;
}

export const SERVICE_NAMES = [
  "access",
  "indexability",
  "render",
  "structured",
  "llms",
  "content",
  "social",
  "insights",
] as const;
export type ServiceName = (typeof SERVICE_NAMES)[number];

/** Servicios técnicos que componen el GEO score. `insights` es interpretación, no puntúa. */
export const SCORED_SERVICES: ServiceName[] = [
  "access",
  "indexability",
  "render",
  "structured",
  "llms",
  "content",
  "social",
];

export const SERVICE_META: Record<ServiceName, { title: string; short: string; weight: number; blurb: string }> = {
  access: { title: "Acceso de rastreadores IA", short: "Acceso", weight: 3, blurb: "robots.txt y respuesta del servidor/CDN para cada bot de IA." },
  indexability: { title: "Indexabilidad y fragmentos", short: "Indexación", weight: 2.5, blurb: "Canónica, meta robots, X-Robots-Tag y aptitud para snippets." },
  render: { title: "Lectura sin JavaScript", short: "Render", weight: 2, blurb: "¿El contenido existe en el HTML inicial o depende de JS?" },
  structured: { title: "Datos estructurados", short: "Schema", weight: 2, blurb: "JSON-LD válido, entidades de marca y tipos citables." },
  llms: { title: "llms.txt", short: "llms.txt", weight: 1, blurb: "Índice curado para modelos de lenguaje." },
  content: { title: "Respuesta directa", short: "Contenido", weight: 2, blurb: "Estructura editorial: respuesta al inicio, preguntas, listas, autoría." },
  social: { title: "Señales sociales y de marca", short: "Social", weight: 1, blurb: "Open Graph, tarjetas y perfiles enlazados (sameAs)." },
  insights: { title: "Interpretación IA de la marca", short: "Insights", weight: 0, blurb: "Cómo un modelo entiende y resume tu contenido." },
};

export interface ServiceResult<T = unknown> {
  service: ServiceName;
  /** 0–100; null si el servicio no puntúa o falló. */
  score: number | null;
  checks: Check[];
  data: T;
  durationMs: number;
  error?: string;
}

export type AuditStatus = "queued" | "running" | "done" | "error";

export interface Audit {
  id: string;
  brandId: string | null;
  url: string;
  finalUrl?: string;
  /** Texto de posts sociales pegado por el usuario para interpretar junto con la página. */
  socialText?: string;
  status: AuditStatus;
  createdAt: number;
  finishedAt?: number;
  score: number | null;
  pillarScores: Partial<Record<ServiceName, number | null>>;
  results: Partial<Record<ServiceName, ServiceResult>>;
  error?: string;
}

export interface Brand {
  id: string;
  name: string;
  domain: string;
  createdAt: number;
  lastScore?: number | null;
  lastAuditAt?: number;
  auditCount?: number;
}

/** Contexto que el servicio `fetcher` construye una sola vez y comparten los demás. */
export interface PageContext {
  inputUrl: string;
  finalUrl: string;
  origin: string;
  status: number;
  headers: Record<string, string>;
  html: string;
  fetchMs: number;
  robotsTxt: { status: number; body: string } | null;
  llmsTxt: { status: number; body: string; contentType: string } | null;
  llmsFullTxt: { status: number; bytes: number } | null;
  socialText?: string;
}

// ── Formas de `data` por servicio (las consume la UI) ─────────────────────────

export interface BotAccess {
  bot: string;
  vendor: string;
  purpose: "search" | "training" | "user" | "classic";
  robots: "allowed" | "blocked" | "partial";
  robotsRule?: string;
  http?: { status: number; blocked: boolean; note?: string } | null;
}
export interface AccessData {
  bots: BotAccess[];
  hasRobots: boolean;
  sitemaps: string[];
}

export interface InsightsData {
  available: boolean;
  model?: string;
  reason?: string;
  brand?: string;
  aiSummary?: string;
  category?: string;
  audience?: string;
  tone?: string[];
  sentiment?: number;
  topics?: { name: string; weight: number }[];
  entities?: { name: string; type: string }[];
  valueProps?: string[];
  claims?: { text: string; verifiable: boolean }[];
  questionsAnswered?: string[];
  gaps?: string[];
  recommendations?: { title: string; impact: "alto" | "medio" | "bajo"; detail: string }[];
  citability?: number;
  socialAlignment?: { score: number; note: string } | null;
}
