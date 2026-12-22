/**
 * VORTEXA CLAW — Personal Knowledge Vault (Native JSON)
 * Supports saving, categorizing, searching, importing TXT/JSON/MD documents, and exporting.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export class KnowledgeVault {
  constructor({ store, maxEntries = 1000 }) {
    this.store = store;
    this.maxEntries = maxEntries;
  }

  save({ title, content, category = "general", source = "manual", tags = [] }) {
    const cleanTitle = String(title || "Untitled Note").trim();
    const cleanContent = String(content || "").trim();
    if (!cleanContent) throw new Error("Knowledge content cannot be empty.");

    const entry = {
      id: "knw_" + crypto.randomBytes(4).toString("hex"),
      title: cleanTitle.slice(0, 120),
      content: cleanContent.slice(0, 20000),
      category: String(category || "general"),
      source: String(source || "manual"),
      tags: Array.isArray(tags) ? tags.map(String) : [],
      createdAt: new Date().toISOString(),
    };

    this.store.update((db) => {
      if (!Array.isArray(db.entries)) db.entries = [];
      db.entries.unshift(entry);
      if (db.entries.length > this.maxEntries) db.entries = db.entries.slice(0, this.maxEntries);
      db.updatedAt = entry.createdAt;
      return db;
    });

    return entry;
  }

  search({ query = "", category = null, limit = 15 } = {}) {
    const db = this.store.read();
    let entries = Array.isArray(db.entries) ? db.entries : [];
    if (category) {
      const c = String(category).toLowerCase();
      entries = entries.filter((e) => String(e.category || "").toLowerCase() === c);
    }
    const q = String(query || "").trim().toLowerCase();
    if (q) {
      entries = entries.filter((e) =>
        `${e.title} ${e.content} ${e.category} ${(e.tags || []).join(" ")}`.toLowerCase().includes(q)
      );
    }
    return entries.slice(0, limit);
  }

  importFile(filePath, category = "imported") {
    const resolved = path.resolve(filePath);
    if (!fs.existsSync(resolved)) throw new Error(`File not found: ${resolved}`);
    const ext = path.extname(resolved).toLowerCase();
    const allowed = new Set([".txt", ".md", ".json", ".csv", ".log"]);
    if (!allowed.has(ext)) {
      throw new Error(`Unsupported direct text import format: ${ext} (use .txt, .md, .json, .csv, .log)`);
    }
    const content = fs.readFileSync(resolved, "utf8");
    return this.save({
      title: path.basename(resolved),
      content,
      category,
      source: `file:${path.basename(resolved)}`,
    });
  }

  exportToJson(outPath) {
    const db = this.store.read();
    const resolved = path.resolve(outPath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, JSON.stringify(db, null, 2), "utf8");
    return { ok: true, path: resolved, count: (db.entries || []).length };
  }

  count() {
    return (this.store.read().entries || []).length;
  }
}
