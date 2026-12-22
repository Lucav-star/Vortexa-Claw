/**
 * VORTEXA CLAW — Modular Skill & Plugin Marketplace
 * Supports discovery, installation (from local directory), removal, enable/disable,
 * permissions, and version metadata. ALL skills operate strictly under central ApprovalEngine.
 */
import fs from "node:fs";
import path from "node:path";

export class SkillManager {
  constructor({ store, skillsDir = "./data/skills", logger = null }) {
    this.store = store;
    this.skillsDir = path.resolve(skillsDir);
    this.logger = logger;
    if (!fs.existsSync(this.skillsDir)) {
      fs.mkdirSync(this.skillsDir, { recursive: true });
    }
  }

  discoverLocal() {
    const entries = fs.readdirSync(this.skillsDir, { withFileTypes: true });
    const found = [];
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const manifestPath = path.join(this.skillsDir, e.name, "manifest.json");
      if (!fs.existsSync(manifestPath)) continue;
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        found.push({
          id: manifest.id || e.name,
          name: manifest.name || e.name,
          version: manifest.version || "1.0.0",
          description: manifest.description || "",
          permissions: Array.isArray(manifest.permissions) ? manifest.permissions : ["read"],
          path: path.join(this.skillsDir, e.name),
        });
      } catch {
        // Skip invalid manifests
      }
    }
    return found;
  }

  install({ id, name, version = "1.0.0", description = "", permissions = ["read"], sourcePath = "" }) {
    const cleanId = String(id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (!cleanId) throw new Error("Invalid skill ID.");

    const record = {
      id: cleanId,
      name: String(name || cleanId),
      version: String(version || "1.0.0"),
      description: String(description || ""),
      permissions: Array.isArray(permissions) ? permissions.map(String) : ["read"],
      sourcePath: String(sourcePath || ""),
      enabled: true,
      installedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.store.update((db) => {
      if (!db.installed) db.installed = {};
      db.installed[cleanId] = record;
      return db;
    });

    this.logger?.audit("SKILL_INSTALLED", { id: cleanId, version: record.version });
    return record;
  }

  remove(id) {
    let removed = null;
    this.store.update((db) => {
      if (db.installed?.[id]) {
        removed = db.installed[id];
        delete db.installed[id];
      }
      return db;
    });
    if (removed) this.logger?.audit("SKILL_REMOVED", { id });
    return removed;
  }

  setEnabled(id, enabled) {
    let updated = null;
    this.store.update((db) => {
      if (db.installed?.[id]) {
        db.installed[id].enabled = Boolean(enabled);
        db.installed[id].updatedAt = new Date().toISOString();
        updated = db.installed[id];
      }
      return db;
    });
    return updated;
  }

  list() {
    const db = this.store.read();
    return Object.values(db.installed || {});
  }

  get(id) {
    const db = this.store.read();
    return db.installed?.[id] || null;
  }
}
