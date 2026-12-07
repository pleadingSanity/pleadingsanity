// Firestore rules tests. Runs ONLY against the local emulator (demo project, no network, no cost).
//   cd firebase/tests && npm install && npm test
import { test, before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, addDoc } from "firebase/firestore";

let env;
const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-pleadingsanity",
    firestore: { rules, host: "127.0.0.1", port: 8080 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/alice"), { uid: "alice", createdAt: 1 });
    await setDoc(doc(db, "profiles/alice"), { displayName: "Alice", isCreator: false, verified: false, createdAt: 1 });
    await setDoc(doc(db, "profiles/hidden"), { displayName: "Hid", isPrivate: true, createdAt: 1 });
    await setDoc(doc(db, "profiles/creator"), { displayName: "C", isCreator: true, verified: true, createdAt: 1 });
    await setDoc(doc(db, "posts/pub"), { authorId: "alice", text: "hi", visibility: "public", status: "live", hidden: false, createdAt: 1 });
    await setDoc(doc(db, "posts/priv"), { authorId: "alice", text: "mine", visibility: "private", status: "live", hidden: false, createdAt: 1 });
    await setDoc(doc(db, "posts/held"), { authorId: "alice", text: "x", visibility: "public", status: "held", hidden: false, createdAt: 1 });
    await setDoc(doc(db, "site_content/1"), { status: "published", title: "t", body: "b" });
    await setDoc(doc(db, "site_content/2"), { status: "pending", title: "t", body: "b" });
    await setDoc(doc(db, "showcase/music"), { title: "Original track" });
    await setDoc(doc(db, "sanctuary_notes/alice/notes/n1"), { ownerId: "alice", content: "secret", createdAt: 1 });
    await setDoc(doc(db, "game_progress/alice/games/solitaire"), { state: { level: 2 }, updatedAt: 1 });
  });
});

const as = (uid) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

test("default deny: unknown collections closed", async () => {
  await assertFails(getDoc(doc(as(null), "secrets/x")));
  await assertFails(setDoc(doc(as("alice"), "anything/x"), { a: 1 }));
});

test("users/{uid} private to owner", async () => {
  await assertSucceeds(getDoc(doc(as("alice"), "users/alice")));
  await assertFails(getDoc(doc(as("bob"), "users/alice")));
  await assertFails(getDoc(doc(as(null), "users/alice")));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { uid: "bob" }));
});

test("profiles: public read unless private; no self-promotion to creator", async () => {
  await assertSucceeds(getDoc(doc(as(null), "profiles/alice")));
  await assertFails(getDoc(doc(as(null), "profiles/hidden")));
  await assertSucceeds(getDoc(doc(as("hidden"), "profiles/hidden")));
  await assertFails(updateDoc(doc(as("alice"), "profiles/alice"), { displayName: "A", isCreator: true }));
  await assertFails(setDoc(doc(as("bob"), "profiles/bob"), { displayName: "B", verified: true }));
  await assertSucceeds(setDoc(doc(as("bob"), "profiles/bob"), { displayName: "B" }));
});

test("posts: only live public posts are public; author sees own", async () => {
  await assertSucceeds(getDoc(doc(as(null), "posts/pub")));
  await assertFails(getDoc(doc(as(null), "posts/priv")));
  await assertFails(getDoc(doc(as("bob"), "posts/priv")));
  await assertSucceeds(getDoc(doc(as("alice"), "posts/priv")));
  await assertFails(getDoc(doc(as(null), "posts/held")));
  await assertFails(addDoc(collection(as("bob"), "posts"), { authorId: "alice", text: "spoof" }));
  await assertFails(addDoc(collection(as("bob"), "posts"), { authorId: "bob", text: "x", pinned: true }));
  await assertSucceeds(addDoc(collection(as("bob"), "posts"), { authorId: "bob", text: "x", visibility: "public" }));
  await assertFails(updateDoc(doc(as("alice"), "posts/pub"), { text: "hi", hidden: true }));
  await assertFails(deleteDoc(doc(as("bob"), "posts/pub")));
});

test("site_content & showcase: read-only, published only", async () => {
  await assertSucceeds(getDoc(doc(as(null), "site_content/1")));
  await assertFails(getDoc(doc(as(null), "site_content/2")));
  await assertFails(setDoc(doc(as("alice"), "site_content/3"), { status: "published" }));
  await assertSucceeds(getDoc(doc(as(null), "showcase/music")));
  await assertFails(setDoc(doc(as("alice"), "showcase/music"), { title: "x" }));
});

test("sanctuary notes & game progress: owner only", async () => {
  await assertSucceeds(getDoc(doc(as("alice"), "sanctuary_notes/alice/notes/n1")));
  await assertFails(getDoc(doc(as("bob"), "sanctuary_notes/alice/notes/n1")));
  await assertFails(getDoc(doc(as(null), "sanctuary_notes/alice/notes/n1")));
  await assertSucceeds(getDoc(doc(as("alice"), "game_progress/alice/games/solitaire")));
  await assertFails(getDoc(doc(as("bob"), "game_progress/alice/games/solitaire")));
  await assertSucceeds(setDoc(doc(as("bob"), "game_progress/bob/games/poker"), { state: { chips: 5 }, updatedAt: 2 }));
  await assertFails(setDoc(doc(as("bob"), "game_progress/alice/games/poker"), { state: {}, updatedAt: 2 }));
  await assertFails(setDoc(doc(as("bob"), "game_progress/bob/games/poker"), { state: {}, email: "x" }));
});

test("creator applications: create-only, nobody reads", async () => {
  await assertSucceeds(addDoc(collection(as(null), "creator_applications"), { name: "N", email: "n@example.com", about: "a", status: "pending" }));
  await assertFails(addDoc(collection(as(null), "creator_applications"), { name: "N", email: "n@example.com", about: "a", status: "approved" }));
});

test("studio additions: journals & moods owner-only", async () => {
  await assertSucceeds(setDoc(doc(as("alice"), "users/alice/journals/j1"), { content: "today", createdAt: 1 }));
  await assertFails(getDoc(doc(as("bob"), "users/alice/journals/j1")));
  await assertFails(getDoc(doc(as(null), "users/alice/journals/j1")));
  await assertFails(setDoc(doc(as("bob"), "users/alice/journals/j2"), { content: "x" }));
  await assertSucceeds(setDoc(doc(as("alice"), "users/alice/moods/2026-12-07"), { score: 4 }));
  await assertFails(getDoc(doc(as("bob"), "users/alice/moods/2026-12-07")));
  await assertSucceeds(setDoc(doc(as("alice"), "users/alice/mood_logs/2026-12-07"), { score: 4 }));
  await assertFails(getDoc(doc(as("bob"), "users/alice/mood_logs/2026-12-07")));
});

test("studio additions: feeds/podcasts/products public read, admin-only write", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "roles_admin/boss"), { admin: true });
    await setDoc(doc(db, "feeds/f1"), { title: "t" });
    await setDoc(doc(db, "podcasts/p1"), { title: "t" });
    await setDoc(doc(db, "products/x1"), { title: "t" });
  });
  for (const p of ["feeds/f1", "podcasts/p1", "products/x1"]) await assertSucceeds(getDoc(doc(as(null), p)));
  await assertFails(setDoc(doc(as("alice"), "feeds/f2"), { title: "x" }));
  await assertSucceeds(setDoc(doc(as("boss"), "feeds/f2"), { title: "x" }));
  await assertSucceeds(setDoc(doc(as("boss"), "podcasts/p2"), { title: "x" }));
  await assertFails(setDoc(doc(as("boss"), "products/x2"), { title: "x" }));
});

test("studio additions: reports, tasks, roles_admin locked down; no self-approval", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "roles_admin/boss"), { admin: true }); });
  await assertSucceeds(addDoc(collection(as("alice"), "reports"), { reporterId: "alice", status: "open", reason: "spam" }));
  await assertFails(addDoc(collection(as("alice"), "reports"), { reporterId: "alice", status: "resolved", reason: "spam" }));
  await assertFails(addDoc(collection(as(null), "reports"), { reporterId: "x", status: "open", reason: "spam" }));
  await assertFails(setDoc(doc(as("alice"), "roles_admin/alice"), { admin: true }));
  await assertFails(getDoc(doc(as("alice"), "tasks/t1")));
  await assertSucceeds(getDoc(doc(as("boss"), "tasks/t1")));
  await assertFails(setDoc(doc(as("bob"), "profiles/bob"), { displayName: "B", isFoundingCreator: true }));
  await assertFails(updateDoc(doc(as("alice"), "profiles/alice"), { displayName: "A", isFoundingCreator: true }));
});
