// Copy PUBLIC, already-published content from Netlify Database (Postgres) into Firestore.
//
// SAFE BY DESIGN
// - Dry run by default: prints counts only, writes nothing.
// - Allowlist only: site_content rows with status = 'published'. No users, emails,
//   profiles, journals, notes, Arron memory, messages, game progress or payments.
// - Strips author IDs and review notes; anonymous rows keep no credit name.
// - Never prints row contents, connection strings or credentials.
// - Idempotent: document IDs are the Postgres row IDs, so re-runs overwrite, not duplicate.
//
// Usage (only with Shane's yes, from a trusted machine — never in CI):
//   NETLIFY_DATABASE_URL=...  node scripts/firebase/migrate-public-content.mjs            # dry run
//   GOOGLE_APPLICATION_CREDENTIALS=... FIREBASE_PROJECT_ID=pleading-sanity-36bfa \
//   NETLIFY_DATABASE_URL=...  node scripts/firebase/migrate-public-content.mjs --write    # copy
// Requires: npm i --no-save firebase-admin   (only for --write)

import pg from "pg";

const WRITE = process.argv.includes("--write");
const dbUrl = process.env.NETLIFY_DATABASE_URL || process.env.DATABASE_URL;
if (!dbUrl) { console.error("Set NETLIFY_DATABASE_URL (not printed)."); process.exit(1); }

const ALLOWED_KINDS = null; // null = every kind; or e.g. ["quote", "story"]

function toDoc(row) {
  return {
    kind: String(row.kind || "").slice(0, 40),
    title: String(row.title || "").slice(0, 200),
    body: String(row.body || "").slice(0, 10000),
    truthTag: String(row.truth_tag || "").slice(0, 40),
    credit: row.anonymous ? "" : String(row.credit || "").slice(0, 80),
    status: "published",
    publishedAt: row.published_at ? new Date(row.published_at) : null,
    source: "netlify-db:site_content",
  };
}

const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: true } });
await client.connect();
try {
  const { rows } = await client.query(
    `select id, kind, title, body, truth_tag, credit, anonymous, published_at
       from site_content where status = 'published' order by id`);
  const picked = ALLOWED_KINDS ? rows.filter((r) => ALLOWED_KINDS.includes(r.kind)) : rows;
  console.log(`site_content published rows: ${picked.length}`);
  if (!WRITE) { console.log("Dry run only. Nothing written. Add --write to copy."); process.exit(0); }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) { console.error("Set FIREBASE_PROJECT_ID."); process.exit(1); }
  const { initializeApp, applicationDefault } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const db = getFirestore(initializeApp({ credential: applicationDefault(), projectId }));

  let written = 0;
  for (let i = 0; i < picked.length; i += 400) {
    const batch = db.batch();
    for (const row of picked.slice(i, i + 400)) batch.set(db.doc(`site_content/${row.id}`), toDoc(row));
    await batch.commit();
    written += Math.min(400, picked.length - i);
  }
  console.log(`Written to Firestore site_content: ${written}`);
} finally {
  await client.end();
}
