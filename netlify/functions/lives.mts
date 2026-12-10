// ==============================================================
// 📺 LIVES — scheduled live sessions (ported from Firebase `lives`, PR #452)
//   GET    /api/lives?tab=live|upcoming|past   public schedule
//   POST   /api/lives                          creator only: schedule one
//   PUT    /api/lives/:id                      creator only: edit own session
//   DELETE /api/lives/:id                      creator only: cancel own session
// No video is ingested or relayed: the creator streams on YouTube/Twitch and
// pastes the public URL. Native broadcast stays "Coming Soon" (see
// docs/CREATOR-PLATFORM-STATUS.md). Past sessions keep their replay link.
// ==============================================================

import type { Config } from "@netlify/functions";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "../../db/index.js";
import { lives, profiles } from "../../db/schema.js";
import {
  currentUser,
  isCreator,
  isOwner,
  json,
  logActivity,
  logReason,
  readBody,
  str,
  unauthorized,
} from "../lib/social.js";
import { allow, slowDown } from "../lib/rate-limit.js";

const STATUSES = ["scheduled", "live", "ended"] as const;

const shape = (row: typeof lives.$inferSelect, creator: { username: string; displayName: string; avatar: string } | null) => ({
  id: row.id,
  title: row.title,
  streamUrl: row.streamUrl,
  startsAt: row.startsAt,
  status: row.status,
  replayUrl: row.replayUrl,
  creator,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export default async (req: Request) => {
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean); // ["api","lives",id?]
    const viewer = await currentUser().catch(() => null);

    if (req.method === "GET" && parts.length === 2) {
      const tab = url.searchParams.get("tab") ?? "upcoming";
      const now = new Date();
      const where =
        tab === "live"
          ? eq(lives.status, "live")
          : tab === "past"
            ? eq(lives.status, "ended")
            : and(eq(lives.status, "scheduled"), gte(lives.startsAt, now));
      const rows = await db
        .select()
        .from(lives)
        .where(where)
        .orderBy(tab === "past" ? desc(lives.startsAt) : asc(lives.startsAt))
        .limit(50);
      const creatorIds = [...new Set(rows.map((r) => r.creatorId))];
      const creators = creatorIds.length
        ? await db
            .select({ userId: profiles.userId, username: profiles.username, displayName: profiles.displayName, avatar: profiles.avatar })
            .from(profiles)
            .where(inArray(profiles.userId, creatorIds))
        : [];
      const byId = new Map(creators.map((c) => [c.userId, c]));
      return json({ lives: rows.map((r) => shape(r, byId.get(r.creatorId) ?? null)) });
    }

    if (!viewer) return unauthorized();
    if (!isCreator(viewer.roles)) return json({ error: "Creators only." }, 403);

    if (req.method === "POST" && parts.length === 2) {
      if (!(await allow("write", undefined, viewer.id))) return slowDown();
      const body = await readBody(req);
      const title = str(body.title, 120);
      const streamUrl = str(body.streamUrl, 500);
      const startsAt = typeof body.startsAt === "string" && Number.isFinite(Date.parse(body.startsAt))
        ? new Date(body.startsAt)
        : null;
      if (!title) return json({ error: "Give the session a title." }, 400);
      if (!streamUrl) return json({ error: "Add the public stream link (YouTube or Twitch)." }, 400);
      const [row] = await db
        .insert(lives)
        .values({ creatorId: viewer.id, title, streamUrl, startsAt, status: "scheduled" })
        .returning();
      await logActivity(viewer.id, "live.schedule", "live", row.id);
      return json({ live: shape(row, null) }, 201);
    }

    const id = Number(parts[2]);
    const [row] = Number.isInteger(id) && parts.length === 3
      ? await db.select().from(lives).where(eq(lives.id, id))
      : [];
    if (!row) return json({ error: "Session not found." }, 404);
    if (row.creatorId !== viewer.id && !isOwner(viewer.roles))
      return json({ error: "Only the creator can change this session." }, 403);

    if (req.method === "PUT") {
      const body = await readBody(req);
      const status = typeof body.status === "string" && (STATUSES as readonly string[]).includes(body.status)
        ? body.status
        : row.status;
      const [saved] = await db
        .update(lives)
        .set({
          title: "title" in body ? str(body.title, 120) || row.title : row.title,
          streamUrl: "streamUrl" in body ? str(body.streamUrl, 500) : row.streamUrl,
          startsAt:
            "startsAt" in body && typeof body.startsAt === "string" && Number.isFinite(Date.parse(body.startsAt))
              ? new Date(body.startsAt)
              : row.startsAt,
          replayUrl: "replayUrl" in body ? str(body.replayUrl, 500) : row.replayUrl,
          status,
          updatedAt: new Date(),
        })
        .where(eq(lives.id, row.id))
        .returning();
      await logActivity(viewer.id, "live.update", "live", row.id);
      return json({ live: shape(saved, null) });
    }

    if (req.method === "DELETE") {
      await db.delete(lives).where(eq(lives.id, row.id));
      await logActivity(viewer.id, "live.cancel", "live", row.id);
      return json({ ok: true });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    console.error("Lives API error:", logReason(error));
    return json({ error: "The live schedule could not open just then — please try again." }, 500);
  }
};

export const config: Config = { path: ["/api/lives", "/api/lives/:id"] };
