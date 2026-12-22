/**
 * VORTEXA CLAW — Rich UI Presentation Engine (grammY InlineKeyboard + Luxury Minimalist Identity)
 * ZERO blockquotes, mandatory ✦ mark, colored inline buttons via `new InlineKeyboard()`,
 * animated custom emoji loading frames, and multi-stage fallbacks.
 */
import { VORTEXA_BRAND, LOADING_FRAMES, LOADING_STATUS_EMOJIS } from "../../assets/emojis.js";
import { escapeHtml, stripBlockquotes, truncate } from "../core/security.js";

// Load grammY's real InlineKeyboard class (with minimal offline fallback only before `npm install`)
let InlineKeyboard;
try {
  ({ InlineKeyboard } = await import("grammy"));
} catch {
  InlineKeyboard = class InlineKeyboardFallback {
    constructor() {
      this.inline_keyboard = [[]];
    }
    text(text, callback_data) {
      this.inline_keyboard[this.inline_keyboard.length - 1].push({ text, callback_data });
      return this;
    }
    url(text, url) {
      this.inline_keyboard[this.inline_keyboard.length - 1].push({ text, url });
      return this;
    }
    row() {
      if (this.inline_keyboard[this.inline_keyboard.length - 1].length > 0) {
        this.inline_keyboard.push([]);
      }
      return this;
    }
  };
}

const VALID_STYLES = new Set(["primary", "success", "danger"]);

export function markdownToSafeHtml(md = "") {
  let s = String(md ?? "").replace(/\r/g, "");
  s = s.replace(/^\s*>\s?/gm, "");
  s = escapeHtml(s);

  const codeBlocks = [];
  s = s.replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const cls = lang ? ` class="language-${lang}"` : "";
    codeBlocks.push(`<pre><code${cls}>${code.replace(/\n$/, "")}</code></pre>`);
    return `\u0000CB${codeBlocks.length - 1}\u0000`;
  });

  const inlineCodes = [];
  s = s.replace(/`([^`\n]+)`/g, (_, code) => {
    inlineCodes.push(`<code>${code}</code>`);
    return `\u0000IC${inlineCodes.length - 1}\u0000`;
  });

  s = s.replace(/^\s{0,3}#{1,3}\s+(.+)$/gm, (_, title) => `<b>◈ ${title.trim()}</b>`);

  s = s
    .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
    .replace(/__([^_\n]+)__/g, "<u>$1</u>")
    .replace(/~~([^~\n]+)~~/g, "<s>$1</s>")
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, "$1<i>$2</i>")
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');

  s = s.replace(/^\s*[-*]\s+/gm, "✦ ");

  s = s.replace(/\u0000IC(\d+)\u0000/g, (_, i) => inlineCodes[Number(i)]);
  s = s.replace(/\u0000CB(\d+)\u0000/g, (_, i) => codeBlocks[Number(i)]);

  return stripBlockquotes(s);
}

export function buildCard({ title, subtitle = "", sections = [], footer = "" }) {
  const parts = [];
  parts.push(`<b>${VORTEXA_BRAND.symbol} ${escapeHtml(VORTEXA_BRAND.name)}</b>`);
  parts.push(VORTEXA_BRAND.separator);
  if (title) {
    parts.push("");
    parts.push(`<b>${VORTEXA_BRAND.diamond} ${escapeHtml(title)}</b>`);
  }
  if (subtitle) parts.push(`<i>${escapeHtml(subtitle)}</i>`);

  for (const sec of sections) {
    if (!sec) continue;
    parts.push("");
    if (sec.heading) parts.push(`<b>${VORTEXA_BRAND.diamond} ${escapeHtml(sec.heading)}</b>`);
    if (sec.lines && sec.lines.length) parts.push(...sec.lines);
    else if (sec.html) parts.push(sec.html);
  }

  parts.push("");
  parts.push(VORTEXA_BRAND.separator);
  parts.push(footer || `<b>${VORTEXA_BRAND.symbol} ${escapeHtml(VORTEXA_BRAND.tagline)}</b>`);

  return stripBlockquotes(parts.join("\n"));
}

export function buildApprovalCard(record) {
  const expiresSec = Math.max(0, Math.round((record.expiresAtMs - Date.now()) / 1000));
  const riskBadge =
    record.risk === "CRITICAL"
      ? "🔴 CRITICAL"
      : record.risk === "HIGH"
        ? "🔴 HIGH"
        : "🟡 MEDIUM";

  const html = buildCard({
    title: "OWNER APPROVAL REQUEST",
    sections: [
      {
        lines: [
          `${VORTEXA_BRAND.symbol} Agent: <b>${escapeHtml(record.agent)}</b>`,
          `${VORTEXA_BRAND.symbol} Action: <b>${escapeHtml(record.actionType)}</b>`,
          `${VORTEXA_BRAND.symbol} Risk: <b>${riskBadge}</b>`,
          `${VORTEXA_BRAND.symbol} Expires in: <code>${expiresSec}s</code>`,
        ],
      },
      {
        heading: "VERIFICATION",
        lines: [
          `Approval Code: <code>${escapeHtml(record.code)}</code>`,
          `ID: <code>${escapeHtml(record.id)}</code>`,
          `Status: <b>${escapeHtml(record.status)}</b>`,
        ],
      },
      {
        heading: "CODE / COMMAND TO EXECUTE",
        html: `<code>${escapeHtml(
          truncate(
            record.args?.command ||
              record.args?.code ||
              record.args?.content ||
              record.detail,
            1500
          )
        )}</code>`,
      },
    ],
    footer: `<b>${VORTEXA_BRAND.symbol} OWNER AUTHORIZATION REQUIRED</b>`,
  });

  const markup = buildColoredKeyboard([
    [
      {
        text: "🟢 ✦ APPROVE",
        callback_data: `appr:allow:${record.id}:${record.code}`,
        style: "success",
      },
      {
        text: "🔴 ✕ REJECT",
        callback_data: `appr:deny:${record.id}:${record.code}`,
        style: "danger",
      },
    ],
    [
      {
        text: "🔵 ◈ VIEW DETAILS",
        callback_data: `appr:details:${record.id}`,
        style: "primary",
      },
    ],
  ]);

  return { html, markup };
}

/**
 * Build a genuine grammY `new InlineKeyboard()` instance with optional Bot API
 * button `style` (`primary` | `success` | `danger`) and `icon_custom_emoji_id`.
 */
export function buildColoredKeyboard(rows = []) {
  const keyboard = new InlineKeyboard();
  rows.forEach((row, rowIdx) => {
    if (!Array.isArray(row) || row.length === 0) return;
    if (rowIdx > 0) keyboard.row();

    for (const btn of row) {
      const text = String(btn.text || "Button");
      if (btn.url) {
        keyboard.url(text, String(btn.url));
      } else {
        keyboard.text(text, String(btn.callback_data || "noop"));
      }

      const currentRow = keyboard.inline_keyboard[keyboard.inline_keyboard.length - 1];
      const pushed = currentRow?.[currentRow.length - 1];
      if (pushed) {
        const s = String(btn.style || "").toLowerCase();
        if (VALID_STYLES.has(s)) pushed.style = s;
        if (btn.icon_custom_emoji_id) pushed.icon_custom_emoji_id = String(btn.icon_custom_emoji_id);
      }
    }
  });
  return keyboard;
}

function stripKeyboardExtensions(markup) {
  if (!markup?.inline_keyboard) return undefined;
  const clean = new InlineKeyboard();
  markup.inline_keyboard.forEach((row, rowIdx) => {
    if (!Array.isArray(row) || row.length === 0) return;
    if (rowIdx > 0) clean.row();
    for (const b of row) {
      if (b.url) clean.url(b.text, b.url);
      else clean.text(b.text, b.callback_data || "noop");
    }
  });
  return clean;
}

export class RichUI {
  constructor({ api, emojify, logger = null, loadingIntervalMs = 1200 }) {
    this.api = api;
    this.emojify = emojify;
    this.logger = logger;
    this.loadingIntervalMs = Math.max(900, Number(loadingIntervalMs) || 1200);
  }

  /**
   * Render a Telegram custom emoji tag when validated by `emojify`,
   * otherwise return the standard emoji fallback character safely.
   */
  renderEmoji(entry) {
    if (!entry) return "";
    const fallback = String(entry.fallback || "✨");
    if (!this.emojify || !this.emojify.enabled) return fallback;
    if (entry.id && typeof this.emojify.isValid === "function" && this.emojify.isValid(entry.id)) {
      return `<tg-emoji emoji-id="${escapeHtml(entry.id)}">${escapeHtml(fallback)}</tg-emoji>`;
    }
    if (typeof this.emojify.idFor === "function") {
      const altId = this.emojify.idFor(fallback);
      if (altId) {
        return `<tg-emoji emoji-id="${escapeHtml(altId)}">${escapeHtml(fallback)}</tg-emoji>`;
      }
    }
    return fallback;
  }

  _prepare(html) {
    const clean = stripBlockquotes(String(html || ""));
    const emojified = this.emojify ? this.emojify.emojify(clean) : clean;
    return truncate(emojified, 3950);
  }

  async sendSafe(chatId, html, replyMarkup = null) {
    const prepared = this._prepare(html);
    const strippedEmoji = this.emojify ? this.emojify.stripCustomEmoji(prepared) : prepared;
    const plain = strippedEmoji.replace(/<[^>]+>/g, "").slice(0, 3950);

    const attempts = [
      { text: prepared, parse_mode: "HTML", reply_markup: replyMarkup || undefined },
      { text: strippedEmoji, parse_mode: "HTML", reply_markup: stripKeyboardExtensions(replyMarkup) },
      { text: plain, reply_markup: stripKeyboardExtensions(replyMarkup) },
    ];

    let lastErr = null;
    for (const opt of attempts) {
      try {
        const extra = {};
        if (opt.parse_mode) extra.parse_mode = opt.parse_mode;
        if (opt.reply_markup) extra.reply_markup = opt.reply_markup;
        return await this.api.sendMessage(chatId, opt.text, extra);
      } catch (err) {
        lastErr = err;
        const desc = String(err?.description || err?.message || "");
        if (/bot was blocked|chat not found|user is deactivated/i.test(desc)) throw err;
        this.logger?.warn("RichUI", `sendSafe retry (${desc.slice(0, 90)})`);
      }
    }
    throw lastErr || new Error("Failed to send Telegram message.");
  }

  async editSafe(chatId, messageId, html, replyMarkup = null) {
    if (!messageId) return this.sendSafe(chatId, html, replyMarkup);
    const prepared = this._prepare(html);
    const strippedEmoji = this.emojify ? this.emojify.stripCustomEmoji(prepared) : prepared;
    const plain = strippedEmoji.replace(/<[^>]+>/g, "").slice(0, 3950);

    const attempts = [
      { text: prepared, parse_mode: "HTML", reply_markup: replyMarkup || undefined },
      { text: strippedEmoji, parse_mode: "HTML", reply_markup: stripKeyboardExtensions(replyMarkup) },
      { text: plain, reply_markup: stripKeyboardExtensions(replyMarkup) },
    ];

    let lastErr = null;
    for (const opt of attempts) {
      try {
        const extra = {};
        if (opt.parse_mode) extra.parse_mode = opt.parse_mode;
        if (opt.reply_markup) extra.reply_markup = opt.reply_markup;
        return await this.api.editMessageText(chatId, messageId, opt.text, extra);
      } catch (err) {
        const desc = String(err?.description || err?.message || "");
        if (/message is not modified/i.test(desc)) return null;
        if (/Too Many Requests|429/i.test(desc)) return null;
        lastErr = err;
      }
    }
    this.logger?.warn("RichUI", `editSafe failed: ${lastErr?.message || "unknown"}`);
    return null;
  }

  /**
   * Animated custom emoji loader.
   * Cycles through validated Telegram custom emoji frames (`LOADING_FRAMES`),
   * automatically falling back to standard emoji characters when unvalidated.
   * Rate-limit safe and automatically cleans up its timer on finish/error.
   */
  async startLoader(chatId, title = "PROCESSING REQUEST", initialLine = "Initializing agent core...", { autoAnimate = true } = {}) {
    const steps = [{ phase: "INIT", text: initialLine }];
    let frameIdx = 0;
    let lastEditAt = Date.now();
    let stopped = false;
    let timer = null;

    const currentFrameIcon = () => this.renderEmoji(LOADING_FRAMES[frameIdx % LOADING_FRAMES.length]);
    const doneIcon = () => this.renderEmoji(LOADING_STATUS_EMOJIS.done);
    const errorIcon = () => this.renderEmoji(LOADING_STATUS_EMOJIS.error);
    const headerIcon = () => this.renderEmoji(LOADING_STATUS_EMOJIS.header);

    const render = (state = "running", finalLine = null) => {
      const topIcon = state === "done" ? doneIcon() : state === "error" ? errorIcon() : currentFrameIcon();
      const header = `${topIcon} <b>${VORTEXA_BRAND.symbol} ${escapeHtml(title)}</b>`;
      const visible = steps.slice(-6);
      const lines = visible.map((s, idx) => {
        const isLast = idx === visible.length - 1;
        const icon = state === "error" && isLast ? errorIcon() : state === "done" || !isLast ? doneIcon() : currentFrameIcon();
        return `${icon} <code>[${escapeHtml(s.phase)}]</code> ${escapeHtml(s.text)}`;
      });
      if (finalLine) {
        lines.push("", `${headerIcon()} ${escapeHtml(finalLine)}`);
      }
      return stripBlockquotes([header, VORTEXA_BRAND.shortSeparator, ...lines].join("\n"));
    };

    const stopTimer = () => {
      stopped = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const msg = await this.sendSafe(chatId, render("running"));
    const messageId = msg?.message_id;

    if (autoAnimate && messageId) {
      timer = setInterval(async () => {
        if (stopped) return;
        const now = Date.now();
        if (now - lastEditAt < this.loadingIntervalMs - 100) return;
        frameIdx = (frameIdx + 1) % LOADING_FRAMES.length;
        lastEditAt = now;
        await this.editSafe(chatId, messageId, render("running")).catch(() => {});
      }, this.loadingIntervalMs);
      timer.unref?.();
    }

    return {
      messageId,
      parent: this,
      render,
      stop: stopTimer,
      async update(phase, text) {
        if (stopped) return;
        steps.push({ phase, text });
        frameIdx = (frameIdx + 1) % LOADING_FRAMES.length;
        const now = Date.now();
        if (now - lastEditAt < 900) return;
        lastEditAt = now;
        await this.edit(render("running"));
      },
      async edit(html, markup = null) {
        if (!messageId) return;
        await this.parent.editSafe(chatId, messageId, html, markup);
      },
      async finish(html, markup = null) {
        stopTimer();
        if (!messageId) return this.parent.sendSafe(chatId, html, markup);
        const res = await this.parent.editSafe(chatId, messageId, html, markup);
        if (res === null) return this.parent.sendSafe(chatId, html, markup);
        return res;
      },
      async finishError(errorText) {
        stopTimer();
        const errHtml = render("error", String(errorText || "Task failed."));
        if (!messageId) return this.parent.sendSafe(chatId, errHtml);
        const res = await this.parent.editSafe(chatId, messageId, errHtml);
        if (res === null) return this.parent.sendSafe(chatId, errHtml);
        return res;
      },
    };
  }
}

export { InlineKeyboard };
