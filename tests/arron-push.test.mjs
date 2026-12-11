// Arron can push — validation + GitHub payload builders (11 Dec 2026).
// Pure lib tests: no network, no token, no env reads.
import test from "node:test";
import assert from "node:assert/strict";
import {
  ARRON_PUSH_BASE,
  buildBranchRefPayload,
  buildFilePutPayload,
  buildPlainResult,
  buildPullRequestPayload,
  buildPushBody,
  encodeRepoPath,
  isValidBranchName,
  isValidFilePath,
  sanitizeForLog,
  validatePushRequest,
} from "../netlify/lib/arron-push.js";

const good = () => ({
  branch: "ai/arron-test-20261211",
  title: "docs(arron): test push",
  message: "test push from Arron",
  why: "Testing that Arron can push a branch and open a draft PR, plainly and safely.",
  files: [{ path: "docs/ai-brain/test-note.md", content: "# test\n" }],
});

test("valid push request passes validation", () => {
  const r = validatePushRequest(good());
  assert.equal(r.ok, true);
  assert.deepEqual(r.errors, []);
  assert.equal(r.request.branch, "ai/arron-test-20261211");
  assert.equal(r.request.files.length, 1);
});

test("main and master branches are always refused", () => {
  for (const branch of ["main", "master", "Main", "MASTER"]) {
    assert.equal(isValidBranchName(branch), false, branch);
    assert.equal(validatePushRequest({ ...good(), branch }).ok, false);
  }
});

test("branch names with .. or spaces or bad starts are refused", () => {
  for (const branch of ["ai/../x", "ai//x", "/ai/x", "ai/x ", "ai x", "ai/x.lock", ""]) {
    assert.equal(isValidBranchName(branch), false, branch);
  }
  assert.equal(isValidBranchName("ai/arron-fix-20261211"), true);
});

test("file paths with .. or absolute paths are refused", () => {
  for (const path of ["../secret.txt", "/etc/passwd", "docs/../../x", "a\\b.txt", ""]) {
    assert.equal(isValidFilePath(path), false, path);
  }
  assert.equal(isValidFilePath("docs/ai-brain/arron-push.md"), true);
  assert.equal(validatePushRequest({ ...good(), files: [{ path: "../x", content: "x" }] }).ok, false);
});

test("empty files, too many files and duplicate paths are refused", () => {
  assert.equal(validatePushRequest({ ...good(), files: [] }).ok, false);
  const many = Array.from({ length: 11 }, (_, i) => ({ path: `f${i}.md`, content: "x" }));
  assert.equal(validatePushRequest({ ...good(), files: many }).ok, false);
  const dup = [
    { path: "a.md", content: "x" },
    { path: "a.md", content: "y" },
  ];
  assert.equal(validatePushRequest({ ...good(), files: dup }).ok, false);
});

test("oversized files are refused", () => {
  const big = { path: "big.md", content: "x".repeat(100001) };
  const r = validatePushRequest({ ...good(), files: [big] });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /over 100000 bytes/);
});

test("why is required — Arron must say plainly what he is pushing and why", () => {
  for (const why of ["", "   ", undefined]) {
    assert.equal(validatePushRequest({ ...good(), why }).ok, false);
  }
  assert.equal(validatePushRequest({ ...good(), why: "Fixing the lights-on link because it was wrong." }).ok, true);
});

test("branch ref payload points at refs/heads/<branch> from the base sha", () => {
  assert.deepEqual(buildBranchRefPayload({ branch: "ai/x", baseSha: "abc123" }), {
    ref: "refs/heads/ai/x",
    sha: "abc123",
  });
});

test("file put payload base64-encodes content and carries branch + message", () => {
  const p = buildFilePutPayload({ path: "a.md", content: "hello", message: "m", branch: "ai/x" });
  assert.equal(p.content, Buffer.from("hello", "utf8").toString("base64"));
  assert.equal(p.branch, "ai/x");
  assert.equal(p.message, "m");
  assert.equal("sha" in p, false, "new file must not send a sha");
  const q = buildFilePutPayload({ path: "a.md", content: "hello", message: "m", branch: "ai/x", sha: "deadbeef" });
  assert.equal(q.sha, "deadbeef", "existing file must send its current sha");
});

test("pull request payload is always a draft against main", () => {
  const p = buildPullRequestPayload({ title: "t", body: "b", head: "ai/x" });
  assert.equal(p.draft, true);
  assert.equal(p.base, ARRON_PUSH_BASE);
  assert.equal(p.base, "main");
  assert.equal(p.head, "ai/x");
  assert.equal("merge" in p, false);
});

test("push body and plain result carry the what and the why in plain words", () => {
  const body = buildPushBody({ title: "Fix the link", why: "The link was wrong.", branch: "ai/x" });
  assert.match(body, /Fix the link/);
  assert.match(body, /The link was wrong\./);
  assert.match(body, /Draft only/);
  const r = buildPlainResult({ branch: "ai/x", prUrl: "https://github.com/x/pull/1", title: "Fix the link", why: "The link was wrong." });
  assert.equal(r.ok, true);
  assert.equal(r.pushed, true);
  assert.equal(r.prUrl, "https://github.com/x/pull/1");
  assert.match(r.note, /Shane merges/);
});

test("repo path encoding keeps slashes and encodes spaces", () => {
  assert.equal(encodeRepoPath("docs/ai-brain/arron-push.md"), "docs/ai-brain/arron-push.md");
  assert.equal(encodeRepoPath("my file.md"), "my%20file.md");
});

test("log sanitizer redacts token-looking strings and leaves plain text alone", () => {
  assert.equal(sanitizeForLog("hello world"), "hello world");
  assert.doesNotMatch(sanitizeForLog("token ghp_abcdefghij1234567890 here"), /ghp_/);
  assert.match(sanitizeForLog("token ghp_abcdefghij1234567890 here"), /\[redacted\]/);
  assert.doesNotMatch(sanitizeForLog("key github_pat_abcdefghij1234567890"), /github_pat_/);
});
