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

export function buildCard({
  title,
  subtitle = "",
  sections = [],
  rows = null,
  details = null,
  footer = "",
}) {
  const parts = [];
  parts.push(`<b>${VORTEXA_BRAND.symbol} ${escapeHtml(VORTEXA_BRAND.name)}</b>`);
  parts.push(VORTEXA_BRAND.separator);
  if (title) {
    parts.push("");
    parts.push(`<b>${VORTEXA_BRAND.diamond} ${escapeHtml(title)}</b>`);
  }
  if (subtitle) parts.push(`<i>${escapeHtml(subtitle)}</i>`);

  if (Array.isArray(rows) && rows.length) {
    const trs = rows
      .map(([k, v]) => `<tr><td>${escapeHtml(String(k ?? "-"))}</td><td align="right">${escapeHtml(String(v ?? "-"))}</td></tr>`)
      .join("");
    parts.push(`<table bordered striped><tr><th>Item</th><th align="right">Detail</th></tr>${trs}</table>`);
  }

  for (const sec of sections) {
    if (!sec) continue;
    parts.push("");
    if (sec.heading) parts.push(`<b>${VORTEXA_BRAND.diamond} ${escapeHtml(sec.heading)}</b>`);
    if (Array.isArray(sec.rows) && sec.rows.length) {
      const trs = sec.rows
        .map(([k, v]) => `<tr><td>${escapeHtml(String(k ?? "-"))}</td><td align="right">${escapeHtml(String(v ?? "-"))}</td></tr>`)
        .join("");
      parts.push(`<table bordered striped>${sec.caption ? `<caption>${escapeHtml(sec.caption)}</caption>` : ""}<tr><th>Item</th><th align="right">Detail</th></tr>${trs}</table>`);
    } else if (Array.isArray(sec.orderedList) && sec.orderedList.length) {
      parts.push(`<ol>${sec.orderedList.map((i) => `<li>${i}</li>`).join("")}</ol>`);
    } else if (Array.isArray(sec.list) && sec.list.length) {
      parts.push(`<ul>${sec.list.map((i) => `<li>${i}</li>`).join("")}</ul>`);
    } else if (sec.lines && sec.lines.length) {
      parts.push(...sec.lines);
    } else if (sec.html) {
      parts.push(sec.html);
    }
  }

  if (details && (details.summary || details.html || details.lines)) {
    const body = details.html
      ? details.html
      : Array.isArray(details.lines)
        ? details.lines.join("<br/>")
        : "";
    parts.push(`<details><summary>${escapeHtml(details.summary || "Detail")}</summary>${body}</details>`);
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


// ─── NATIVE RICH BUTTONS (Pill buttons inside message bubble) ───────────────
// Converts inline_keyboard rows into <tg-button-row>/<tg-button> for Telegram
// Rich Messages (`sendRichMessage` / `editMessageText` with `rich_message.html`).
const escAttr = (v) =>
  String(v ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const LEAD_EMOJI_RE = /^\s*(\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;

export function nativeRichButton(btn, emojify = null) {
  if (!btn || typeof btn.text !== "string") return null;
  let type;
  let attr;
  if (btn.callback_data !== undefined) {
    type = "callback_data";
    attr = `data="${escAttr(btn.callback_data)}"`;
  } else if (btn.url) {
    type = "url";
    attr = `url="${escAttr(btn.url)}"`;
  } else {
    return null;
  }

  const raw = btn.text;
  const m = raw.match(LEAD_EMOJI_RE);
  const emoji = m ? m[1] : "";
  const label = (m ? raw.slice(m[0].length) : raw).trim();
  const iconId =
    btn.icon_custom_emoji_id && emojify?.isValid?.(btn.icon_custom_emoji_id)
      ? String(btn.icon_custom_emoji_id)
      : emoji && emojify?.idFor
        ? emojify.idFor(emoji) || ""
        : "";
  const lead =
    iconId && emoji
      ? `<tg-emoji emoji-id="${escAttr(iconId)}">${escapeHtml(emoji)}</tg-emoji>`
      : emoji
        ? escapeHtml(emoji)
        : "";
  const content = [lead, label ? `<b>${escapeHtml(label)}</b>` : ""].filter(Boolean).join(" ");
  if (!content) return null;
  const style = VALID_STYLES.has(String(btn.style || "").toLowerCase())
    ? ` style="${String(btn.style).toLowerCase()}"`
    : "";
  return `<tg-button type="${type}" ${attr}${style}>${content}</tg-button>`;
}

export function nativeRichRows(markup, emojify = null) {
  if (!markup?.inline_keyboard || !Array.isArray(markup.inline_keyboard)) return "";
  const out = [];
  for (const row of markup.inline_keyboard) {
    if (!Array.isArray(row) || !row.length) continue;
    const rendered = row.map((b) => nativeRichButton(b, emojify));
    if (rendered.some((x) => !x)) return "";
    for (let i = 0; i < rendered.length; i += 8) {
      out.push(`<tg-button-row align="center">${rendered.slice(i, i + 8).join("")}</tg-button-row>`);
    }
  }
  return out.join("");
}

const RICH_MAX_BYTES = 32000;

export function progressBarHtml(pct, width = 18) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  const filled = Math.round((p / 100) * width);
  return `<p><code>${"█".repeat(filled)}${"░".repeat(width - filled)} ${p}%</code></p>`;
}

export function normalizeRichHtml(html = "") {
  let h = stripBlockquotes(String(html || ""));
  h = h.replace(/<table\b[^>]*>/gi, (m) => (/compact/i.test(m) ? "<table bordered striped compact>" : "<table bordered striped>"));
  h = h.replace(/<(td|th)\b([^>]*)>/gi, (_, tag, attrs) => {
    const keep = [];
    const a = attrs.match(/\balign="(left|right|center)"/i);
    if (a) keep.push(`align="${a[1].toLowerCase()}"`);
    const c = attrs.match(/\bcolspan="(\d+)"/i);
    if (c) keep.push(`colspan="${c[1]}"`);
    const r = attrs.match(/\browspan="(\d+)"/i);
    if (r) keep.push(`rowspan="${r[1]}"`);
    return `<${tag}${keep.length ? " " + keep.join(" ") : ""}>`;
  });
  if (Buffer.byteLength(h, "utf8") > RICH_MAX_BYTES) {
    const bodyEnd = h.lastIndexOf("</body>");
    let cut = h.slice(0, bodyEnd > 0 ? bodyEnd : h.length);
    while (Buffer.byteLength(cut, "utf8") > RICH_MAX_BYTES - 200) {
      const i = Math.max(
        cut.lastIndexOf("</p>"),
        cut.lastIndexOf("</table>"),
        cut.lastIndexOf("</details>"),
        cut.lastIndexOf("</h2>")
      );
      if (i <= 0) {
        cut = cut.slice(0, RICH_MAX_BYTES - 400);
        break;
      }
      cut = cut.slice(0, i);
    }
    h = cut + "<p><i>… (dipotong)</i></p></body></html>";
  }
  return h;
}

export function richToPlainHtml(html = "") {
  return stripBlockquotes(
    String(html || "")
      .replace(/<head[\s\S]*?<\/head>/gi, "")
      .replace(/<tg-button-row[\s\S]*?<\/tg-button-row>/gi, "")
      .replace(/<tg-thinking[\s\S]*?<\/tg-thinking>/gi, "")
      .replace(/<img[^>]*>/gi, "")
      .replace(/<audio\b[^>]*>(?:[\s\S]*?<\/audio>)?/gi, "")
      .replace(/<hr\s*\/?>/gi, "\n━━━━━━━━━━━━━━━━━━━━\n")
      .replace(/<summary[^>]*>([\s\S]*?)<\/summary>/gi, "<b>▸ $1</b>\n")
      .replace(/<\/?(html|body|details|thead|tbody|table|ul|ol|mark|footer|small)[^>]*>/gi, "")
      .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, "<b>$1</b>\n")
      .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "✦ $1\n")
      .replace(/<\/t[dh]>\s*<t[dh][^>]*>/gi, " │ ")
      .replace(/<\/tr>/gi, "\n")
      .replace(/<\/?(tr|td|th)[^>]*>/gi, "")
      .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, "$1\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/**
 * Convert VORTEXA CLAW card HTML into a full Rich Message HTML document using
 * headings (<h2>/<h3>), tables (<table bordered striped>), lists (<ul>/<ol>),
 * dividers (<hr/>), expandable <details>, <mark>, and <footer> — strictly NO <blockquote>.
 */
export function toRichDocumentHtml(html = "") {
  const clean = stripBlockquotes(String(html || "")).trim();
  if (/^\s*<html[\s>]/i.test(clean)) return normalizeRichHtml(clean);

  const out = [];
  const kvBuffer = [];
  let headingCount = 0;

  const flushKv = () => {
    if (kvBuffer.length >= 2) {
      const trs = kvBuffer
        .map(([k, v]) => `<tr><td>${k}</td><td align="right">${v}</td></tr>`)
        .join("");
      out.push(`<table bordered striped><tr><th>Parameter</th><th align="right">Value</th></tr>${trs}</table>`);
    } else if (kvBuffer.length === 1) {
      out.push(`<p>${VORTEXA_BRAND.symbol} ${kvBuffer[0][0]}: ${kvBuffer[0][1]}</p>`);
    }
    kvBuffer.length = 0;
  };

  const chunks = clean.split(/(<pre[\s\S]*?<\/pre>|<table[\s\S]*?<\/table>|<details[\s\S]*?<\/details>|<ul[\s\S]*?<\/ul>|<ol[\s\S]*?<\/ol>)/gi);
  for (const chunk of chunks) {
    if (!chunk) continue;
    if (/^<(pre|table|details|ul|ol)[\s>]/i.test(chunk)) {
      flushKv();
      out.push(chunk);
      continue;
    }

    const lines = chunk.split("\n");
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushKv();
        continue;
      }
      if (/^[\s━─═\-_=]{6,}$/.test(line)) {
        flushKv();
        out.push("<hr/>");
        continue;
      }
      // Match card brand / section headings
      const hMatch = line.match(/^<b>([✦◈]\s*[^<]{1,90})<\/b>$/);
      if (hMatch) {
        flushKv();
        headingCount++;
        out.push(headingCount === 1 ? `<h2>${hMatch[1]}</h2>` : `<h3>${hMatch[1]}</h3>`);
        continue;
      }
      // Auto-convert consecutive `✦ Key: Value` lines into a Rich striped table
      const kvMatch = line.match(/^✦\s+([^:<]{1,36}):\s+(.+)$/);
      if (kvMatch) {
        kvBuffer.push([kvMatch[1].trim(), kvMatch[2].trim()]);
        continue;
      }
      flushKv();
      if (line.startsWith("<i>") && line.endsWith("</i>")) {
        out.push(`<p>${line}</p>`);
      } else {
        out.push(`<p>${line}</p>`);
      }
    }
    flushKv();
  }

  return normalizeRichHtml(`<html><head><meta charset="UTF-8"></head><body>${out.join("")}</body></html>`);
}

export function composeRichHtml(html, markup, emojify = null) {
  const buttons = nativeRichRows(markup, emojify);
  const doc = toRichDocumentHtml(html);
  if (!buttons) return { html: doc, nativeButtons: false };
  const closeBody = doc.toLowerCase().lastIndexOf("</body>");
  if (closeBody >= 0) {
    return {
      html: doc.slice(0, closeBody) + buttons + doc.slice(closeBody),
      nativeButtons: true,
    };
  }
  return { html: `${doc}${buttons}`, nativeButtons: true };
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

  async _callRichEndpoint(method, payload) {
    const token = this.api?.token || this.emojify?.botToken || "";
    if (!token) throw new Error("Bot token unavailable for Rich API.");
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data?.ok) {
      const desc = data?.description || `${method} failed`;
      throw Object.assign(new Error(desc), { description: desc });
    }
    return data.result;
  }

  async _tryRichSend(chatId, html, replyMarkup = null) {
    const prepared = this._prepare(html);
    const composed = composeRichHtml(prepared, replyMarkup, this.emojify);
    const payload = { chat_id: chatId, rich_message: { html: composed.html } };
    if (replyMarkup && !composed.nativeButtons) payload.reply_markup = replyMarkup;
    return this._callRichEndpoint("sendRichMessage", payload);
  }

  async _tryRichEdit(chatId, messageId, html, replyMarkup = null) {
    const prepared = this._prepare(html);
    const composed = composeRichHtml(prepared, replyMarkup, this.emojify);
    const payload = { chat_id: chatId, message_id: messageId, rich_message: { html: composed.html } };
    if (replyMarkup && !composed.nativeButtons) payload.reply_markup = replyMarkup;
    return this._callRichEndpoint("editMessageText", payload);
  }

  async sendRichDraft(chatId, draftId, html) {
    const doc = normalizeRichHtml(html);
    const emojified = this.emojify ? this.emojify.emojify(doc) : doc;
    return this._callRichEndpoint("sendRichMessageDraft", {
      chat_id: chatId,
      draft_id: draftId,
      rich_message: { html: emojified },
      can_stop: false,
      keep_on_stop: false,
    });
  }

  async sendSafe(chatId, html, replyMarkup = null) {
    // Stage 0: Native Rich Message with pill-shaped <tg-button-row>/<tg-button> inside bubble
    {
      try {
        return await this._tryRichSend(chatId, html, replyMarkup);
      } catch (err) {
        const desc = String(err?.description || err?.message || "");
        if (/bot was blocked|chat not found|user is deactivated/i.test(desc)) throw err;
        this.logger?.warn("RichUI", `sendRichMessage fallback to inline_keyboard (${desc.slice(0, 90)})`);
      }
    }

    const prepared = this._prepare(richToPlainHtml(html));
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

    // Stage 0: Native Rich Message edit with pill-shaped <tg-button-row>/<tg-button> inside bubble
    {
      try {
        return await this._tryRichEdit(chatId, messageId, html, replyMarkup);
      } catch (err) {
        const desc = String(err?.description || err?.message || "");
        if (/message is not modified/i.test(desc)) return null;
        if (/Too Many Requests|429/i.test(desc)) return null;
        this.logger?.warn("RichUI", `editRichMessage fallback to inline_keyboard (${desc.slice(0, 90)})`);
      }
    }

    const prepared = this._prepare(richToPlainHtml(html));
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

    const draftId = Math.floor(Math.random() * 2147483646) + 1;
    let draftSupported = true;
    let draftPct = 15;

    const renderRichLoading = (statusNote = initialLine) => {
      const topIcon = currentFrameIcon();
      const visible = steps.slice(-6);
      const listItems = visible
        .map((s, idx) => {
          const isLast = idx === visible.length - 1;
          const icon = !isLast ? doneIcon() : currentFrameIcon();
          return `<li>${icon} <code>[${escapeHtml(s.phase)}]</code> ${escapeHtml(s.text)}</li>`;
        })
        .join("");
      return stripBlockquotes(
        `<html><head><meta charset="UTF-8"></head><body>` +
          `<h3>${topIcon} ${VORTEXA_BRAND.symbol} ${escapeHtml(title)}</h3>` +
          `<hr/>` +
          `<ul>${listItems}</ul>` +
          `${progressBarHtml(draftPct)}` +
          `<tg-thinking>${escapeHtml(statusNote)}</tg-thinking>` +
          `</body></html>`
      );
    };

    const render = (state = "running", finalLine = null) => {
      const topIcon = state === "done" ? doneIcon() : state === "error" ? errorIcon() : currentFrameIcon();
      const header = `${topIcon} <b>${VORTEXA_BRAND.symbol} ${escapeHtml(title)}</b>`;
      const visible = steps.slice(-6);
      const lines = visible.map((s, idx) => {
        const isLast = idx === visible.length - 1;
        const icon = state === "error" && isLast ? errorIcon() : state === "done" || !isLast ? doneIcon() : currentFrameIcon();
        return `${icon} <code>[${escapeHtml(s.phase)}]</code> ${escapeHtml(s.text)}`;
      });
      if (state === "running") {
        lines.push("", `<code>${"█".repeat(Math.round((draftPct / 100) * 16))}${"░".repeat(16 - Math.round((draftPct / 100) * 16))} ${draftPct}%</code>`);
      }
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

    // Try native Rich loading draft (`sendRichMessageDraft` + `<tg-thinking>`) first
    try {
      await this.sendRichDraft(chatId, draftId, renderRichLoading(initialLine));
    } catch {
      draftSupported = false;
    }

    const msg = await this.sendSafe(chatId, render("running"));
    const messageId = msg?.message_id;

    if (autoAnimate && messageId) {
      timer = setInterval(async () => {
        if (stopped) return;
        const now = Date.now();
        if (now - lastEditAt < this.loadingIntervalMs - 100) return;
        frameIdx = (frameIdx + 1) % LOADING_FRAMES.length;
        draftPct = Math.min(92, draftPct + 12);
        lastEditAt = now;
        if (draftSupported) {
          this.sendRichDraft(chatId, draftId, renderRichLoading(steps[steps.length - 1]?.text || initialLine)).catch(() => {
            draftSupported = false;
          });
        }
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
        draftPct = Math.min(95, draftPct + 15);
        const now = Date.now();
        if (now - lastEditAt < 900) return;
        lastEditAt = now;
        if (draftSupported) {
          this.parent.sendRichDraft(chatId, draftId, renderRichLoading(text)).catch(() => {
            draftSupported = false;
          });
        }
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
