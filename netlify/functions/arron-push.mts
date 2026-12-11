// Arron can push — secure endpoint: branch + draft PR via the GitHub API.
// Token lives only in the Netlify env var ARRON_GITHUB_TOKEN (never in the
// repo, never in code, never echoed back). Branches only, NEVER main/master.
// Draft PRs only, NEVER merge. Never delete anything. Arron must say plainly
// what he is pushing and why (why is required). Without the token the
// endpoint fails safely and Arron says the GitHub link isn't set up yet.
//
// Call this ONLY from Arron's server-side code (netlify/functions) — never
// from the browser and never from client JS. A shared-secret / owner check is
// the follow-up hardening before any client wiring. No live-chat wiring in
// this PR: the endpoint and the documented call contract are the deliverable.
import type { Config, Context } from "@netlify/functions";
import {
  ARRON_PUSH_BASE,
  ARRON_PUSH_REPO,
  buildBranchRefPayload,
  buildFilePutPayload,
  buildPlainResult,
  buildPullRequestPayload,
  buildPushBody,
  encodeRepoPath,
  sanitizeForLog,
  validatePushRequest,
} from "../lib/arron-push.js";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const GH = "https://api.github.com";

async function gh(token: string, path: string, init: RequestInit = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${GH}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.headers || {}),
      },
    });
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data, text };
  } catch (error) {
    return { ok: false, status: 0, data: null, text: sanitizeForLog(String(error).slice(0, 120)) };
  } finally {
    clearTimeout(t);
  }
}

export default async (req: Request, _context: Context) => {
  if (req.method !== "POST") return json({ error: "Method not allowed — POST only" }, 405);
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    return json({ error: "body must be JSON" }, 400);
  }
  const check = validatePushRequest(body);
  if (!check.ok) return json({ ok: false, error: "Push refused", reasons: check.errors }, 400);
  const { branch, files, message, title, why } = check.request;
  const token = (process.env.ARRON_GITHUB_TOKEN || "").trim();
  if (!token) {
    return json(
      {
        ok: false,
        error:
          "The GitHub link isn't set up yet — Arron can't push until Shane adds the ARRON_GITHUB_TOKEN env var in Netlify. Nothing was pushed.",
        setup:
          "Create a fine-grained token scoped to pleadingSanity/pleadingsanity (contents:write + pull_requests:write) and add it as ARRON_GITHUB_TOKEN in Netlify.",
      },
      503,
    );
  }
  const { owner, repo } = ARRON_PUSH_REPO;
  // 1. Main SHA — the new branch starts here.
  const main = await gh(token, `/repos/${owner}/${repo}/git/ref/heads/${ARRON_PUSH_BASE}`);
  if (!main.ok || !main.data?.object?.sha) {
    return json(
      {
        ok: false,
        error: "GitHub did not give the main branch — nothing was pushed.",
        detail: sanitizeForLog(String(main.text || "").slice(0, 120)),
      },
      502,
    );
  }
  const baseSha = main.data.object.sha as string;
  // 2. Create the branch.
  const ref = await gh(token, `/repos/${owner}/${repo}/git/refs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildBranchRefPayload({ branch, baseSha })),
  });
  if (!ref.ok) {
    const detail = sanitizeForLog(String(ref.text || "").slice(0, 120));
    if (ref.status === 422) {
      return json(
        { ok: false, error: `Branch ${branch} already exists — pick a new branch name. Nothing was pushed.`, detail },
        409,
      );
    }
    return json({ ok: false, error: "GitHub refused the new branch — nothing was pushed.", detail }, 502);
  }
  // 3. Put each file. A file that already exists on the branch needs its
  // current sha; a new file must not send one. Fetch it first when it exists.
  for (const file of files) {
    const encoded = encodeRepoPath(file.path);
    const current = await gh(token, `/repos/${owner}/${repo}/contents/${encoded}?ref=${encodeURIComponent(branch)}`);
    const sha = current.ok && current.data?.sha ? (current.data.sha as string) : undefined;
    const put = await gh(token, `/repos/${owner}/${repo}/contents/${encoded}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildFilePutPayload({ path: file.path, content: file.content, message, branch, sha })),
    });
    if (!put.ok) {
      return json(
        {
          ok: false,
          error: `GitHub refused the file ${file.path} — the branch ${branch} was created but the push did not finish.`,
          detail: sanitizeForLog(String(put.text || "").slice(0, 120)),
          branch,
        },
        502,
      );
    }
  }
  // 4. Open the draft PR. Draft only — Arron never merges.
  const pr = await gh(token, `/repos/${owner}/${repo}/pulls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      buildPullRequestPayload({ title, body: buildPushBody({ title, why, branch }), head: branch }),
    ),
  });
  if (!pr.ok || !pr.data?.html_url) {
    return json(
      {
        ok: false,
        error: `Files are on branch ${branch} but the draft PR did not open — Shane can open it by hand from the branch.`,
        detail: sanitizeForLog(String(pr.text || "").slice(0, 120)),
        branch,
      },
      502,
    );
  }
  return json(buildPlainResult({ branch, prUrl: pr.data.html_url as string, title, why }));
};

export const config: Config = { path: "/api/ops/arron-push" };
