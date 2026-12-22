/**
 * VORTEXA CLAW — Structured JSON Logger (secret-redacting, colored terminal + icons)
 */
import fs from "node:fs";
import path from "node:path";
import { ui, ICONS, scopeMeta } from "./termUi.js";

const SECRET_PATTERNS = [
  /\b\d{8,12}:[A-Za-z0-9_-]{30,50}\b/g, // Telegram Bot tokens
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,        // OpenAI / OpenRouter / DeepSeek keys
  /\bAIza[A-Za-z0-9_-]{25,}\b/g,       // Gemini API keys
  /\bgsk_[A-Za-z0-9_-]{20,}\b/g,       // Groq API keys
];

const SECRET_KEYS = new Set([
  "apiKey",
  "api_key",
  "botToken",
  "bot_token",
  "token",
  "authorization",
  "password",
  "secret",
]);

export function redactSecrets(input) {
  if (typeof input === "string") {
    let out = input;
    for (const re of SECRET_PATTERNS) {
      out = out.replace(re, "[REDACTED]");
    }
    return out;
  }
  if (Array.isArray(input)) {
    return input.map(redactSecrets);
  }
  if (input && typeof input === "object") {
    const out = {};
    for (const [k, v] of Object.entries(input)) {
      if (SECRET_KEYS.has(k) || /token|secret|apikey|api_key|password/i.test(k)) {
        out[k] = v ? "[REDACTED]" : v;
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out;
  }
  return input;
}

export class Logger {
  constructor(logsDir = "./logs") {
    this.logsDir = path.resolve(logsDir);
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true });
    }
  }

  _write(level, scope, message, meta = null) {
    const entry = {
      ts: new Date().toISOString(),
      level,
      scope,
      message: redactSecrets(String(message ?? "")),
      ...(meta ? { meta: redactSecrets(meta) } : {}),
    };

    const dateKey = entry.ts.slice(0, 10);
    const logFile = path.join(this.logsDir, `vortexa-${dateKey}.jsonl`);
    try {
      fs.appendFileSync(logFile, JSON.stringify(entry) + "\n", "utf8");
    } catch {
      // Never crash the agent on log write failure
    }

    const timeText = ui.gray(entry.ts.slice(11, 19));
    const sm = scopeMeta(scope);
    const levelBadge =
      level === "error"
        ? `${ICONS.error} ${ui.bgCrimson("ERR")}`
        : level === "warn"
        ? `${ICONS.warn} ${ui.bgOrange("WRN")}`
        : `${ui.emerald(ICONS.dot)} ${ui.bgCyan("INF")}`;

    const scopeTag = sm.color(`${sm.icon} ${scope}`);
    const msgText =
      level === "error"
        ? ui.red(entry.message)
        : level === "warn"
        ? ui.amber(entry.message)
        : ui.white(entry.message);

    const line = `  ${levelBadge} ${ui.gray("│")} ${timeText} ${ui.gray("│")} ${scopeTag} ${ui.gray("▸")} ${msgText}`;
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  }

  info(scope, message, meta) {
    this._write("info", scope, message, meta);
  }

  warn(scope, message, meta) {
    this._write("warn", scope, message, meta);
  }

  error(scope, message, meta) {
    this._write("error", scope, message, meta);
  }

  audit(event, meta) {
    const entry = {
      ts: new Date().toISOString(),
      event,
      ...redactSecrets(meta || {}),
    };
    const auditFile = path.join(this.logsDir, "audit.jsonl");
    try {
      fs.appendFileSync(auditFile, JSON.stringify(entry) + "\n", "utf8");
    } catch {
      // ignore
    }
  }
}
