/**
 * VORTEXA CLAW — Browser Intelligence Manager (Playwright + Fetch Fallback)
 * Handles navigation, content extraction, screenshot capture, history, and change detection.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { truncate } from "../core/security.js";

export class BrowserManager {
  constructor({ store, screenshotDir = "./workspace/screenshots", logger = null }) {
    this.store = store;
    this.screenshotDir = path.resolve(screenshotDir);
    this.logger = logger;
    this._browser = null;
    if (!fs.existsSync(this.screenshotDir)) {
      fs.mkdirSync(this.screenshotDir, { recursive: true });
    }
  }

  async _getBrowser() {
    if (this._browser && this._browser.isConnected()) return this._browser;
    const pw = await import("playwright");
    this._browser = await pw.chromium.launch({ headless: true });
    return this._browser;
  }

  _recordHistory(url, title, mode, changed = null) {
    this.store.update((db) => {
      if (!Array.isArray(db.history)) db.history = [];
      db.history.unshift({
        ts: new Date().toISOString(),
        url,
        title: String(title || "").slice(0, 120),
        mode,
        changed,
      });
      if (db.history.length > 100) db.history = db.history.slice(0, 100);
      return db;
    });
  }

  async extract(url) {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      return { ok: false, error: "Only http/https URLs are supported." };
    }

    let page = null;
    try {
      const browser = await this._getBrowser();
      page = await browser.newPage();
      await page.goto(cleanUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
      const title = await page.title();
      const text = await page.evaluate(() => document.body?.innerText || "");
      const cleaned = text.replace(/\s+/g, " ").trim();
      const hash = crypto.createHash("sha256").update(cleaned).digest("hex").slice(0, 16);

      const prevHash = this.store.read().monitors?.[cleanUrl]?.hash || null;
      const changed = prevHash ? prevHash !== hash : null;

      this.store.update((db) => {
        if (!db.monitors) db.monitors = {};
        db.monitors[cleanUrl] = { hash, title, checkedAt: new Date().toISOString() };
        return db;
      });
      this._recordHistory(cleanUrl, title, "playwright", changed);

      return { ok: true, url: cleanUrl, title, mode: "playwright", changed, hash, excerpt: truncate(cleaned, 3200) };
    } catch (err) {
      // Fallback to native HTTP fetch if Playwright Chromium binary isn't installed
      try {
        const res = await fetch(cleanUrl, { signal: AbortSignal.timeout(15000) });
        const html = await res.text();
        const title = ((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "").trim();
        const cleaned = html
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        const hash = crypto.createHash("sha256").update(cleaned).digest("hex").slice(0, 16);
        const prevHash = this.store.read().monitors?.[cleanUrl]?.hash || null;
        const changed = prevHash ? prevHash !== hash : null;

        this.store.update((db) => {
          if (!db.monitors) db.monitors = {};
          db.monitors[cleanUrl] = { hash, title, checkedAt: new Date().toISOString() };
          return db;
        });
        this._recordHistory(cleanUrl, title, "fetch-fallback", changed);

        return {
          ok: true,
          url: cleanUrl,
          title,
          mode: "fetch-fallback",
          changed,
          hash,
          note: "Playwright browser binary unavailable; used HTTP fetch fallback.",
          excerpt: truncate(cleaned, 3000),
        };
      } catch (fbErr) {
        return { ok: false, error: `Browser error: ${err.message}; fallback: ${fbErr.message}` };
      }
    } finally {
      if (page) await page.close().catch(() => {});
    }
  }

  async screenshot(url) {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      return { ok: false, error: "Only http/https URLs are supported." };
    }
    let page = null;
    try {
      const browser = await this._getBrowser();
      page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await page.goto(cleanUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
      const fileName = `shot_${Date.now()}.png`;
      const outPath = path.join(this.screenshotDir, fileName);
      await page.screenshot({ path: outPath, fullPage: false });
      const title = await page.title();
      this._recordHistory(cleanUrl, title, "screenshot");
      return { ok: true, url: cleanUrl, title, path: outPath };
    } catch (err) {
      return { ok: false, error: `Screenshot failed (ensure Chromium is installed via 'npx playwright install chromium'): ${err.message}` };
    } finally {
      if (page) await page.close().catch(() => {});
    }
  }

  async submitAction({ url, selector, fillValue, clickSubmit = false }) {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) return { ok: false, error: "Invalid URL." };
    let page = null;
    try {
      const browser = await this._getBrowser();
      page = await browser.newPage();
      await page.goto(cleanUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
      if (fillValue !== undefined) await page.fill(selector, String(fillValue));
      if (clickSubmit) {
        await page.click(selector);
        await page.waitForTimeout(1500);
      }
      const result = { ok: true, finalUrl: page.url(), title: await page.title() };
      this._recordHistory(cleanUrl, result.title, "submit");
      return result;
    } catch (err) {
      return { ok: false, error: err.message };
    } finally {
      if (page) await page.close().catch(() => {});
    }
  }

  getHistory(limit = 15) {
    return (this.store.read().history || []).slice(0, limit);
  }

  async close() {
    if (this._browser) {
      await this._browser.close().catch(() => {});
      this._browser = null;
    }
  }
}
