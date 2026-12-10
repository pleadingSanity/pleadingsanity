// ==============================================================
// 🤝 IDENTITY-SIGNUP — auto-follow Shane when a member joins
// Netlify runs this function (name-matched event trigger) when a
// member confirms an email+password sign-up. It inserts one
// pending friend request from the new member to Shane, so Shane
// can accept them into the family.
//
// HARD RULES — this function must NEVER block a sign-up:
// • Always return 200, whatever happens. A non-200 from an
//   identity event function BLOCKS the sign-up in Netlify.
// • Every step is try/catch. If the database is down (the Neon
//   Postgres path is unhealthy — see docs/BACKEND.md), the request
//   is simply skipped; the client-side auto-follow in
//   js/ps-autofollow.js retries it on the next sign-in.
// • This hook fires ONLY for email+password sign-ups, NOT for
//   sign-ups via Google/Facebook/GitHub — that is a Netlify
//   limit, not a bug. OAuth sign-ups are covered client-side.
// • The friends table references users.id, so the new member's
//   users row is created first (same as netlify/lib/social.ts
//   currentUser does on first API call).
// • The owner is found by the "owner" role in member_roles —
//   never by a hard-coded email or username in code.
// ==============================================================

import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { friends, memberRoles, users } from "../../db/schema.js";
import { logActivity, logReason } from "../lib/social.js";

export default async (req: Request) => {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      event?: string;
      user?: { id?: string; email?: string };
    };
    const user = body.user ?? {};
    if (!user.id) return Response.json({}, { status: 200 });

    const [ownerRow] = await db
      .select({ userId: memberRoles.userId })
      .from(memberRoles)
      .where(eq(memberRoles.role, "owner"))
      .limit(1);
    if (!ownerRow || ownerRow.userId === user.id) return Response.json({}, { status: 200 });

    // The friends table points at users.id — make sure the row exists.
    await db
      .insert(users)
      .values({ id: user.id, email: user.email ?? "" })
      .onConflictDoNothing();
    await db
      .insert(friends)
      .values({ requesterId: user.id, addresseeId: ownerRow.userId })
      .onConflictDoNothing();
    await logActivity(user.id, "friend.request", "user", ownerRow.userId, "auto-follow on signup");
  } catch (error) {
    // Fail open, always: a broken database must never block joining.
    console.error("identity-signup auto-follow skipped:", logReason(error));
  }
  return Response.json({}, { status: 200 });
};
