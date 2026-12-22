/**
 * VORTEXA CLAW — Emojify Layer (adapted from telegram-richui-premium-engineer)
 *
 * - Validates custom emoji IDs live against Telegram's getCustomEmojiStickers API.
 * - Caches validated IDs in data/emoji_valid.json for fast restarts.
 * - Protects <code>, <pre>, <tg-emoji>, and HTML attributes from corruption.
 * - Never invents custom emoji IDs; gracefully falls back to standard emojis.
 */
import fs from "node:fs";
import path from "node:path";
import { PREMIUM_EMOJI_POOL, EMOJI_ALIASES } from "../../assets/emojis.js";

const norm = (s) => String(s || "").replace(/\uFE0F/g, "");
const EMOJI_RE = /\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;
const SKIP_TAGS = new Set(["code", "pre", "tg-emoji", "head", "title", "style", "script"]);

export class EmojifyService {
  constructor({ botToken = "", cachePath = "./data/emoji_valid.json", enabled = true, maxPerMessage = 60, logger = null }) {
    this.botToken = botToken;
    this.cachePath = path.resolve(cachePath);
    this.enabled = enabled;
    this.maxPerMessage = maxPerMessage;
    this.logger = logger;

    this.validIds = new Set();
    this.validByChar = new Map();
    this.validEntries = [];
    this.validated = false;

    this._loadCache();
  }

  _addValid(id, emojiChar) {
    const strId = String(id);
    if (!strId || this.validIds.has(strId)) return;
    this.validIds.add(strId);
    const ch = emojiChar || "✨";
    this.validEntries.push({ id: strId, fallback: ch });
    const k = norm(ch);
    if (k && !this.validByChar.has(k)) this.validByChar.set(k, strId);
  }

  _loadCache() {
    try {
      if (!fs.existsSync(this.cachePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.cachePath, "utf8"));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item?.id) this._addValid(item.id, item.emoji);
        }
      }
    } catch {
      // Safe fallback to standard emojis
    }
  }

  async validateWithTelegram() {
    if (!this.enabled || !this.botToken) return;
    const ids = [...new Set(PREMIUM_EMOJI_POOL.map((e) => String(e.id)))];
    if (!ids.length) return;

    const found = [];
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      try {
        const res = await fetch(`https://api.telegram.org/bot${this.botToken}/getCustomEmojiStickers`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ custom_emoji_ids: chunk }),
          signal: AbortSignal.timeout(15000),
        });
        const data = await res.json();
        if (!data?.ok) {
          this.logger?.warn("Emojify", `Validation returned: ${data?.description || "unknown error"}`);
          return;
        }
        for (const st of data.result || []) {
          if (st.custom_emoji_id) {
            found.push({ id: String(st.custom_emoji_id), emoji: st.emoji || "" });
          }
        }
      } catch (err) {
        this.logger?.warn("Emojify", `Custom emoji validation skipped: ${err.message}`);
        return;
      }
    }

    for (const c of found) this._addValid(c.id, c.emoji);
    this.validated = true;

    try {
      fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
      fs.writeFileSync(this.cachePath, JSON.stringify(found, null, 2), "utf8");
    } catch {
      // non-fatal
    }

    this.logger?.info("Emojify", `Validated ${found.length}/${ids.length} Telegram custom emoji IDs.`);
  }

  isValid(id) {
    return !!id && this.validIds.has(String(id));
  }

  idFor(ch) {
    if (!this.enabled || !ch) return null;
    const k = norm(ch);
    if (this.validByChar.has(k)) return this.validByChar.get(k);
    const alias = EMOJI_ALIASES[ch] || EMOJI_ALIASES[k];
    if (alias && this.validByChar.has(norm(alias))) return this.validByChar.get(norm(alias));
    return null;
  }

  emojify(html) {
    if (!this.enabled || typeof html !== "string" || !html || this.validIds.size === 0) {
      return html;
    }

    let count = 0;
    const skipStack = [];
    const parts = html.split(/(<[^>]*>)/g);

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;

      if (part.startsWith("<") && part.endsWith(">")) {
        const m = part.match(/^<\s*(\/?)\s*([a-zA-Z0-9-]+)/);
        if (m) {
          const closing = m[1] === "/";
          const name = m[2].toLowerCase();
          if (SKIP_TAGS.has(name)) {
            if (closing) {
              const idx = skipStack.lastIndexOf(name);
              if (idx !== -1) skipStack.splice(idx, 1);
            } else if (!/\/\s*>$/.test(part)) {
              skipStack.push(name);
            }
          }
        }
        continue;
      }

      if (skipStack.length) continue;

      parts[i] = part.replace(EMOJI_RE, (ch) => {
        if (count >= this.maxPerMessage) return ch;
        const id = this.idFor(ch);
        if (!id) return ch;
        count++;
        return `<tg-emoji emoji-id="${id}">${ch}</tg-emoji>`;
      });
    }

    return parts.join("");
  }

  stripCustomEmoji(html) {
    return typeof html === "string"
      ? html.replace(/<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi, "$1")
      : html;
  }

  iconOrFallback(ch) {
    const id = this.idFor(ch);
    return id ? `<tg-emoji emoji-id="${id}">${ch}</tg-emoji>` : ch;
  }
}
