// ==============================================================
// 🎤 CREATOR APPLICATIONS — (ported from Firebase `creator_applications`, PR #452)
//   POST /api/creator-applications        anyone may apply (signed-in or guest)
//   GET  /api/creator-applications        Owner/admin only: the review queue
//   POST /api/creator-applications/:id    Owner/admin only: {action: "approve" | "reject"}
// Approving flips the status only. Granting the creator role stays with the
// existing admin flow (member_roles) — this endpoint never grants a role.
// ==============================================================

import type { Config } from "@netlify/functions";
import { desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { creatorApplications } from "../../db/schema.js";
import {
  currentUser,
  isOwner,
  json,
  logActivity,
  logReason,
  readBody,
  str,
  unauthorized,
} from "../lib/social.js";
import { allow, slowDown } from "../lib/rate-limit.js";

const isReviewer = (roles: string[]) => isOwner(roles) || roles.includes("admin");

export default async (req: Request) => {
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean); // ["api","creator-applications",id?]
    const viewer = await currentUser().catch(() => null);

    if (req.method === "POST" && parts.length === 2) {
      if (!(await allow("write", undefined, viewer?.id))) return slowDown();
      const body = await readBody(req);
      const name = str(body.name, 80);
      const email = str(body.email, 120);
      const about = str(body.about, 2000);
      if (!name) return json({ error: "Add your name." }, 400);
      if (!email || !email.includes("@")) return json({ error: "Add an email Shane can reply to." }, 400);
      if (!about) return json({ error: "Say a little about what you want to create." }, 400);
      const [saved] = await db
        .insert(creatorApplications)
        .values({ userId: viewer?.id ?? null, name, email, about, status: "pending" })
        .returning();
      await logActivity(viewer?.id ?? null, "creator.apply", "creator_application", saved.id);
      return json({ ok: true, id: saved.id }, 201);
    }

    if (!viewer) return unauthorized();
    if (!isReviewer(viewer.roles)) return json({ error: "Owner only." }, 403);

    if (req.method === "GET" && parts.length === 2) {
      const rows = await db
        .select()
        .from(creatorApplications)
        .orderBy(desc(creatorApplications.createdAt))
        .limit(100);
      return json({ applications: rows });
    }

    const id = Number(parts[2]);
    const [row] = Number.isInteger(id) && parts.length === 3
      ? await db.select().from(creatorApplications).where(eq(creatorApplications.id, id))
      : [];
    if (!row) return json({ error: "Application not found." }, 404);

    if (req.method === "POST") {
      const body = await readBody(req);
      if (body.action !== "approve" && body.action !== "reject")
        return json({ error: "Unknown action." }, 400);
      const status = body.action === "approve" ? "approved" : "rejected";
      const [saved] = await db
        .update(creatorApplications)
        .set({ status, reviewedAt: new Date() })
        .where(eq(creatorApplications.id, row.id))
        .returning();
      await logActivity(viewer.id, `creator.${body.action}`, "creator_application", row.id);
      return json({ application: saved });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    console.error("Creator applications API error:", logReason(error));
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
};

export const config: Config = { path: ["/api/creator-applications", "/api/creator-applications/:id"] };
