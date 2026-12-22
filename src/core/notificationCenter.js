/**
 * VORTEXA CLAW — Notification Center
 * Stores alerts, diagnostics warnings, budget warnings, and approval notices in JSON.
 */
import crypto from "node:crypto";

export class NotificationCenter {
  constructor({ store, maxItems = 100 }) {
    this.store = store;
    this.maxItems = maxItems;
  }

  push({ level = "INFO", title, message, source = "SYSTEM" }) {
    const item = {
      id: "ntf_" + crypto.randomBytes(4).toString("hex"),
      ts: new Date().toISOString(),
      level: String(level).toUpperCase(),
      source: String(source),
      title: String(title || "Notice"),
      message: String(message || "").slice(0, 500),
      read: false,
    };

    this.store.update((db) => {
      if (!Array.isArray(db.items)) db.items = [];
      db.items.unshift(item);
      if (db.items.length > this.maxItems) db.items = db.items.slice(0, this.maxItems);
      return db;
    });

    return item;
  }

  list(limit = 15) {
    const db = this.store.read();
    return (db.items || []).slice(0, limit);
  }

  markAllRead() {
    this.store.update((db) => {
      for (const item of db.items || []) item.read = true;
      return db;
    });
  }
}
