import { z } from "zod";
import { body, json } from "@/lib/http";
import { repo } from "@/lib/repo";

const Input = z.object({ name: z.string().trim().min(1).max(80), domain: z.string().trim().min(3).max(253) });

export async function GET() {
  return json({ brands: await repo().listBrands() });
}

export async function POST(req: Request) {
  const input = await body(req, Input);
  if (input instanceof Response) return input;
  const domain = input.domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  return json({ brand: await repo().createBrand({ name: input.name, domain }) }, 201);
}
