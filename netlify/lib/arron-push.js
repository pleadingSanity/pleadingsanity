// Arron can push — pure validation + GitHub API payload builders (11 Dec 2026).
//
// This module reads NO environment variables and holds NO secrets. The token
// lives only in the Netlify env var ARRON_GITHUB_TOKEN, read by the handler
// (netlify/functions/arron-push.mts). Nothing here ever sees it.
//
// Guardrails (non-negotiable):
//   - branches only, NEVER main or master
//   - draft PRs only, NEVER merge (draft: true is always set)
//   - never delete anything (no DELETE calls anywhere in this feature)
//   - Arron must say plainly what he is pushing and why (why is required)
//   - without the token the endpoint fails safely (the handler returns 503)
export const ARRON_PUSH_REPO = { owner: "pleadingSanity", repo: "pleadingsanity" };
export const ARRON_PUSH_BASE = "main";
export const PUSH_LIMITS = {
  MAX_FILES: 10,
  MAX_FILE_BYTES: 100000,
  MAX_BRANCH_LEN: 100,
  MAX_TITLE_LEN: 200,
  MAX_MESSAGE_LEN: 500,
  MAX_WHY_LEN: 1000,
};

const FORBIDDEN_BRANCHES = new Set(["main", "master"]);
// Same shape as the probe sanitizer in netlify/functions/arron-health.mts,
// plus github_pat_ (fine-grained tokens). A redaction pattern, not a secret.
const TOKENISH =
  /(sk-[a-zA-Z0-9_-]{16,}|xai-[a-zA-Z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|nfp_[a-zA-Z0-9]{16,}|ghp_[a-zA-Z0-9]{16,}|github_pat_[a-zA-Z0-9_]{16,}|xox[a-zA-Z]-[a-zA-Z0-9]{8,}|Bearer [A-Za-z0-9._-]{16,})/g;

export function isValidBranchName(branch) {
  if (typeof branch !== "string") return false;
  if (branch.length < 1 || branch.length > PUSH_LIMITS.MAX_BRANCH_LEN) return false;
  if (FORBIDDEN_BRANCHES.has(branch.toLowerCase())) return false;
  if (branch.startsWith("/") || branch.endsWith("/") || branch.endsWith(".lock")) return false;
  if (branch.includes("..") || branch.includes("//")) return false;
  if (/[\s~^:?*[\]\\]/.test(branch)) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(branch)) return false;
  return true;
}

export function isValidFilePath(path) {
  if (typeof path !== "string") return false;
  if (path.length < 1 || path.length > 200) return false;
  if (path.startsWith("/") || path.startsWith("\\")) return false;
  if (path.includes("\\")) return false;
  if (path.split("/").includes("..")) return false;
  if (/[\0-\x1f\x7f]/.test(path)) return false;
  return true;
}

export function validatePushRequest(body) {
  const errors = [];
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["body must be a JSON object"] };
  }
  const { branch, files, message, title, why } = body;
  if (!isValidBranchName(branch)) {
    errors.push("branch must be a valid new branch name (never main or master)");
  }
  if (typeof title !== "string" || !title.trim() || title.length > PUSH_LIMITS.MAX_TITLE_LEN) {
    errors.push("title is required (max 200 chars)");
  }
  if (typeof message !== "string" || !message.trim() || message.length > PUSH_LIMITS.MAX_MESSAGE_LEN) {
    errors.push("message is required (max 500 chars)");
  }
  if (typeof why !== "string" || !why.trim() || why.length > PUSH_LIMITS.MAX_WHY_LEN) {
    errors.push("why is required: say plainly what you are pushing and why (max 1000 chars)");
  }
  if (!Array.isArray(files) || files.length < 1) {
    errors.push("files must be a non-empty array");
  } else if (files.length > PUSH_LIMITS.MAX_FILES) {
    errors.push(`at most ${PUSH_LIMITS.MAX_FILES} files per push`);
  } else {
    const seen = new Set();
    for (const f of files) {
      if (!f || typeof f !== "object") {
        errors.push("each file must be an object { path, content }");
        continue;
      }
      if (!isValidFilePath(f.path)) {
        errors.push(`bad file path: ${String(f.path)}`);
      } else if (seen.has(f.path)) {
        errors.push(`duplicate file path: ${f.path}`);
      } else {
        seen.add(f.path);
      }
      if (typeof f.content !== "string") {
        errors.push(`file ${String(f.path)} needs string content`);
      } else if (Buffer.byteLength(f.content, "utf8") > PUSH_LIMITS.MAX_FILE_BYTES) {
        errors.push(`file ${String(f.path)} is over ${PUSH_LIMITS.MAX_FILE_BYTES} bytes`);
      }
    }
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    errors: [],
    request: {
      branch: branch.trim(),
      title: title.trim(),
      message: message.trim(),
      why: why.trim(),
      files: files.map((f) => ({ path: f.path, content: f.content })),
    },
  };
}

export function encodeRepoPath(path) {
  return path
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

export function buildBranchRefPayload({ branch, baseSha }) {
  return { ref: `refs/heads/${branch}`, sha: baseSha };
}

export function buildFilePutPayload({ path, content, message, branch, sha }) {
  const payload = {
    message,
    content: Buffer.from(content, "utf8").toString("base64"),
    branch,
  };
  // sha is required when the file already exists on the branch, and must be
  // left out for a new file. The handler fetches it first when it exists.
  if (sha) payload.sha = sha;
  return payload;
}

export function buildPullRequestPayload({ title, body, head }) {
  return { title, body, head, base: ARRON_PUSH_BASE, draft: true };
}

export function buildPushBody({ title, why, branch }) {
  return (
    `Arron pushed this from the site.\n\nWhat: ${title}\nWhy: ${why}\nBranch: ${branch}\n\n` +
    `Draft only — Shane merges. Arron never merges, and never pushes to main.`
  );
}

export function buildPlainResult({ branch, prUrl, title, why }) {
  return {
    ok: true,
    pushed: true,
    branch,
    prUrl,
    title,
    why,
    note: `Pushed "${title}" to branch ${branch} and opened a draft pull request. Shane merges — Arron never merges.`,
  };
}

export function sanitizeForLog(value) {
  return String(value).replace(TOKENISH, "[redacted]");
}
