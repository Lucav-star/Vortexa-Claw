/**
 * VORTEXA CLAW — Input Validation, Security Guards, and Safe HTML Escaping
 */
import path from "node:path";

export function escapeHtml(str = "") {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function isOwner(userId, ownerId) {
  if (!userId || !ownerId) return false;
  return String(userId).trim() === String(ownerId).trim();
}

/**
 * Dangerous shell patterns that are hard-blocked even if someone attempts to propose them.
 */
const CATASTROPHIC_PATTERNS = [
  /\brm\s+-rf\s+\/(\s|$|\*)/i,
  /\bmkfs(\.[a-z0-9]+)?\b/i,
  /\bdd\s+if=.*\bof=\/dev\/[sh]d[a-z]/i,
  /:\(\)\s*\{\s*:\|:&\s*\};:/,
  />\s*\/dev\/[sh]d[a-z]/i,
  /\bchmod\s+-R\s+777\s+\/(\s|$)/i,
  /\bchown\s+-R\s+.*\s+\/(\s|$)/i,
  /\bcurl\s+.*\|\s*(sh|bash|zsh)\b/i,
  /\bwget\s+.*\|\s*(sh|bash|zsh)\b/i,
  /\bshutdown\b|\breboot\b|\bhalt\b|\bpoweroff\b/i,
];

export function assessCommandRisk(command = "") {
  const cmd = String(command ?? "").trim();
  if (!cmd) return { blocked: true, risk: "CRITICAL", reason: "Empty command." };

  for (const re of CATASTROPHIC_PATTERNS) {
    if (re.test(cmd)) {
      return {
        blocked: true,
        risk: "CRITICAL",
        reason: "Command matches a destructive system-level pattern and is blocked.",
      };
    }
  }

  if (/\b(rm|rmdir|unlink|del|apt|apt-get|yum|dnf|npm\s+install|pip\s+install|systemctl|service|pm2|docker|kill|pkill|chmod|chown|mv|cp)\b/i.test(cmd)) {
    return { blocked: false, risk: "HIGH", reason: "Modifies files, packages, or system services." };
  }

  if (/\b(echo|tee|touch|mkdir|node|python|python3|git|curl|wget)\b/i.test(cmd)) {
    return { blocked: false, risk: "MEDIUM", reason: "Executes scripts, network requests, or writes output." };
  }

  return { blocked: false, risk: "MEDIUM", reason: "Executes a shell command on the host." };
}

/**
 * Prevent path traversal outside allowed root when workspace restriction is active.
 */
export function resolveSafePath(inputPath, baseDir = process.cwd(), restrictToBase = false) {
  const resolvedBase = path.resolve(baseDir);
  const resolved = path.isAbsolute(inputPath)
    ? path.resolve(inputPath)
    : path.resolve(resolvedBase, inputPath);

  if (restrictToBase && !resolved.startsWith(resolvedBase + path.sep) && resolved !== resolvedBase) {
    throw new Error(`Path escapes allowed directory: ${inputPath}`);
  }
  return resolved;
}

/**
 * Truncate very long strings cleanly for Telegram display or AI tool results.
 */
export function truncate(text = "", maxLen = 3500) {
  const s = String(text ?? "");
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen - 20) + "\n... [truncated]";
}

/**
 * Strip any accidental blockquote tags to enforce VORTEXA CLAW Rich UI rules.
 */
export function stripBlockquotes(html = "") {
  return String(html ?? "")
    .replace(/<blockquote\b[^>]*>/gi, "")
    .replace(/<\/blockquote>/gi, "");
}
