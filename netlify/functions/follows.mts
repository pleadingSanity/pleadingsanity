// ==============================================================
// 👥 FOLLOWS — one-way follows (ported from Firebase `follows`, PR #452)
//   GET  /api/follows?username=X   counts + follower/following lists
//   POST /api/follows              {username, action: "follow" | "unfollow"}
// The friends system stays mutual (request → accept). Follows are one-way:
// no request, no accept, unfollowing is instant. Blocking either way ends
// a follow, same as it ends a friendship. Lists are public only for public
// profiles; counts are always public.
// ==============================================================

import type { Config } from "@netlify/functions";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../db/index.js";
import { follows, profiles } from "../../db/schema.js";
import {
  currentUser,
  isBlockedEitherWay,
  json,
  logActivity,
  logReason,
  readBody,
  unauthorized,
} from "../lib/social.js";
import { allow, slowDown } from "../lib/rate-limit.js";

const LIST_LIMIT = 50;

async function targetByUsername(username: unknown) {
  if (typeof username !== "string" || !username) return null;
  const [row] = await db.select().from(profiles).where(eq(profiles.username, username.toLowerCase()));
  return row ?? null;
}

async function usernamesFor(ids: string[]) {
  if (!ids.length) return [];
  const rows = await db
    .select({ username: profiles.username, displayName: profiles.displayName, avatar: profiles.avatar })
    .from(profiles)
    .where(inArray(profiles.userId, ids));
  return rows;
}

export default async (req: Request) => {
  try {
    const url = new URL(req.url);
    const viewer = await currentUser().catch(() => null);

    if (req.method === "GET") {
      const target = await targetByUsername(url.searchParams.get("username"));
      if (!target) return json({ error: "Person not found." }, 404);
      const [followerRows, followingRows] = await Promise.all([
        db.select({ id: follows.followerId }).from(follows).where(eq(follows.followingId, target.userId)),
        db.select({ id: follows.followingId }).from(follows).where(eq(follows.followerId, target.userId)),
      ]);
      const listsPublic =
        target.userId === viewer?.id || (target.isPrivate === false && target.pageVisibility === "public");
      const [followers, following] = listsPublic
        ? await Promise.all([
            usernamesFor(followerRows.map((r) => r.id).slice(0, LIST_LIMIT)),
            usernamesFor(followingRows.map((r) => r.id).slice(0, LIST_LIMIT)),
          ])
        : [[], []];
      const isFollowing = viewer
        ? followerRows.some((r) => r.id === viewer.id)
        : false;
      return json({
        username: target.username,
        followers: followerRows.length,
        following: followingRows.length,
        followerList: followers,
        followingList: following,
        isFollowing,
      });
    }

    if (req.method === "POST") {
      if (!viewer) return unauthorized();
      if (!(await allow("write", undefined, viewer.id))) return slowDown();
      const body = await readBody(req);
      const target = await targetByUsername(body.username);
      if (!target || target.userId === viewer.id) return json({ error: "Person not found." }, 404);
      if (await isBlockedEitherWay(viewer.id, target.userId)) return json({ error: "Person not found." }, 404);

      if (body.action === "follow") {
        await db
          .insert(follows)
          .values({ followerId: viewer.id, followingId: target.userId })
          .onConflictDoNothing();
        await logActivity(viewer.id, "follow", "user", target.userId);
        return json({ following: true });
      }
      if (body.action === "unfollow") {
        await db
          .delete(follows)
          .where(and(eq(follows.followerId, viewer.id), eq(follows.followingId, target.userId)));
        await logActivity(viewer.id, "unfollow", "user", target.userId);
        return json({ following: false });
      }
      return json({ error: "Unknown action." }, 400);
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    console.error("Follows API error:", logReason(error));
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
};

export const config: Config = { path: ["/api/follows"] };
