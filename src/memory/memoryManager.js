/**
 * VORTEXA CLAW — Persistent Native JSON Memory Manager
 */
import crypto from "node:crypto";

export class MemoryManager {
  constructor({ store, maxItems = 500, logger = null }) {
    this.store = store;
    this.maxItems = maxItems;
    this.logger = logger;
  }

  _id() {
    return "mem_" + crypto.randomBytes(4).toString("hex");
  }

  save({ key, value, category = "general", tags = [] }) {
    const cleanKey = String(key || "").trim();
    const cleanVal = String(value || "").trim();
    if (!cleanKey || !cleanVal) {
      throw new Error("Memory key and value are required.");
    }

    let saved;
    this.store.update((db) => {
      if (!Array.isArray(db.items)) db.items = [];
      const existingIdx = db.items.findIndex(
        (m) => m.key.toLowerCase() === cleanKey.toLowerCase()
      );
      const now = new Date().toISOString();

      if (existingIdx !== -1) {
        saved = {
          ...db.items[existingIdx],
          key: cleanKey,
          value: cleanVal,
          category: String(category || db.items[existingIdx].category || "general"),
          tags: Array.isArray(tags) ? tags.map(String) : db.items[existingIdx].tags || [],
          updatedAt: now,
        };
        db.items[existingIdx] = saved;
      } else {
        saved = {
          id: this._id(),
          key: cleanKey,
          value: cleanVal,
          category: String(category || "general"),
          tags: Array.isArray(tags) ? tags.map(String) : [],
          createdAt: now,
          updatedAt: now,
        };
        db.items.unshift(saved);
        if (db.items.length > this.maxItems) {
          db.items = db.items.slice(0, this.maxItems);
        }
      }
      db.updatedAt = now;
      return db;
    });

    this.logger?.info("Memory", `Saved memory key: ${cleanKey}`);
    return saved;
  }

  retrieve({ query = "", category = null, limit = 20 } = {}) {
    const db = this.store.read();
    let items = Array.isArray(db.items) ? db.items : [];

    if (category) {
      const cat = String(category).toLowerCase();
      items = items.filter((m) => String(m.category || "").toLowerCase() === cat);
    }

    const q = String(query || "").trim().toLowerCase();
    if (q) {
      items = items.filter((m) => {
        const hay = `${m.key} ${m.value} ${m.category} ${(m.tags || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      });
    }

    return items.slice(0, limit);
  }

  updateByIdOrKey(target, newValue, newCategory = null) {
    const t = String(target || "").trim().toLowerCase();
    let updated = null;

    this.store.update((db) => {
      if (!Array.isArray(db.items)) db.items = [];
      const idx = db.items.findIndex(
        (m) => m.id.toLowerCase() === t || m.key.toLowerCase() === t
      );
      if (idx === -1) return db;
      updated = {
        ...db.items[idx],
        value: String(newValue),
        category: newCategory ? String(newCategory) : db.items[idx].category,
        updatedAt: new Date().toISOString(),
      };
      db.items[idx] = updated;
      db.updatedAt = updated.updatedAt;
      return db;
    });

    return updated;
  }

  forget(target) {
    const t = String(target || "").trim().toLowerCase();
    let removed = null;

    this.store.update((db) => {
      if (!Array.isArray(db.items)) db.items = [];
      const idx = db.items.findIndex(
        (m) => m.id.toLowerCase() === t || m.key.toLowerCase() === t
      );
      if (idx !== -1) {
        removed = db.items.splice(idx, 1)[0];
        db.updatedAt = new Date().toISOString();
      }
      return db;
    });

    return removed;
  }

  getContextSnippet(limit = 12) {
    const items = this.retrieve({ limit });
    if (!items.length) return "No persistent memory entries yet.";
    return items.map((m) => `- [${m.category}] ${m.key}: ${m.value}`).join("\n");
  }

  count() {
    const db = this.store.read();
    return Array.isArray(db.items) ? db.items.length : 0;
  }
}
