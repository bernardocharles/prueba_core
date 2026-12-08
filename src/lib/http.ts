import { NextResponse } from "next/server";
import { z } from "zod";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T> | NextResponse> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }
  const r = schema.safeParse(raw);
  return r.success ? r.data : json({ error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, 400);
}

export const UrlInput = z.string().trim().min(3).max(2048);
