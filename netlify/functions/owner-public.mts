// ==============================================================
// 👑 OWNER-PUBLIC — who runs this place (public profile fields only)
//   GET  /api/owner-public  →  { owner: { username, displayName, avatar,
//   bio, country, mood, interests, … } }  or  { owner: null }
//
// Guest-safe: it returns exactly what GET /api/profiles/:username
// already shows guests. No email, no ids, no roles, nothing private.
// Used by js/ps-autofollow.js so a new member's friend request to
// Shane goes to the right profile without hard-coding a username
// in client code (see js/ps-autofollow.js). If the owner has no onboarded profile yet, or
// the database is down, it answers { owner: null } and the client
// simply retries on the next sign-in.
// ==============================================================

import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { memberRoles, profiles } from "../../db/schema.js";
import { json, logReason, publicProfile } from "../lib/social.js";

export default async (_req: Request) => {
  try {
    const [ownerRow] = await db
      .select({ userId: memberRoles.userId })
      .from(memberRoles)
      .where(eq(memberRoles.role, "owner"))
      .limit(1);
    if (!ownerRow) return json({ owner: null }, 404);
    const [row] = await db.select().from(profiles).where(eq(profiles.userId, ownerRow.userId));
    if (!row) return json({ owner: null }, 404);
    return json({ owner: publicProfile(row) });
  } catch (error) {
    console.error("Owner lookup failed:", logReason(error));
    return json({ owner: null, error: "Community is unreachable just now." }, 503);
  }
};

export const config: Config = {
  path: ["/api/owner-public"],
};
