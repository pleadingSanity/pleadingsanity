// Postgres (Neon) health check — tests the path the site actually uses
// (Drizzle via @netlify/database) AND the legacy direct-pg DATABASE_URL
// path, and reports each separately. Never echoes credentials.
// GET /api/supabase-health
import type { Config, Context } from "@netlify/functions";
import { sql } from "drizzle-orm";
import { initSupabaseSchema, supabaseConfigured, supabasePool } from "../lib/supabase.js";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Safe error class only: the Node error code (ENOTFOUND, ECONNREFUSED,
// ETIMEDOUT, …) says where the connection died without leaking the host,
// user, or any credential. Never include e.message — pg messages can
// embed the connection string.
const classify = (e: unknown): string => {
  const msg = e instanceof Error ? e.message : String(e);
  if (/password|authentication|auth/i.test(msg)) return "auth_failed";
  const code = (e as { code?: unknown })?.code;
  if (typeof code === "string" && /^[A-Z_]+$/.test(code)) return code.toLowerCase();
  return "connect_failed";
};

// The real Neon path: Drizzle over the Netlify Database integration pool.
// Imported lazily so a missing/broken integration is reported as a failed
// check instead of crashing the function at load.
async function checkDrizzle(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { db } = await import("../../db/index.js");
    await db.execute(sql`SELECT 1`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: classify(e) };
  }
}

// Legacy path: raw pg pool on DATABASE_URL. Nothing the site serves reads
// this any more — it is reported here only so a stale DATABASE_URL stays
// visible instead of silently masking the healthy Drizzle path.
async function checkLegacyPg(): Promise<{ configured: boolean; ok: boolean; error?: string }> {
  if (!supabaseConfigured()) return { configured: false, ok: false };
  try {
    await initSupabaseSchema();
    const r = await supabasePool().query("SELECT 1 as ok");
    const ok = r.rows.length === 1 && Number(r.rows[0].ok) === 1;
    return { configured: true, ok };
  } catch (e) {
    return { configured: true, ok: false, error: classify(e) };
  }
}

export default async (req: Request, _context: Context) => {
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const neon = await checkDrizzle();
  const legacyPg = await checkLegacyPg();
  return json(
    {
      ok: neon.ok,
      configured: true,
      tables: "arron_memories",
      driver: "drizzle/netlify-db",
      neon: neon.ok ? { ok: true } : { ok: false, error: neon.error },
      legacy_pg: legacyPg,
    },
    neon.ok ? 200 : 502,
  );
};

export const config: Config = { path: "/api/supabase-health" };
