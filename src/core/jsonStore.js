/**
 * VORTEXA CLAW — Safe Atomic JSON Store
 * Provides atomic write-via-temp-rename, rolling backups, write serialization,
 * and automatic corruption recovery without any external database.
 */
import fs from "node:fs";
import path from "node:path";

export class JsonStore {
  constructor(filePath, defaultData = {}, logger = null) {
    this.filePath = path.resolve(filePath);
    this.backupPath = `${this.filePath}.bak`;
    this.defaultData = defaultData;
    this.logger = logger;
    this._queue = Promise.resolve();
    this._ensureDir();
    this._ensureInitialized();
  }

  _ensureDir() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  _clone(val) {
    return JSON.parse(JSON.stringify(val));
  }

  _ensureInitialized() {
    if (!fs.existsSync(this.filePath)) {
      this._atomicWriteSync(this.defaultData);
    }
  }

  _tryReadJson(targetPath) {
    if (!fs.existsSync(targetPath)) return { ok: false, data: null };
    try {
      const raw = fs.readFileSync(targetPath, "utf8").trim();
      if (!raw) return { ok: false, data: null };
      const parsed = JSON.parse(raw);
      return { ok: true, data: parsed };
    } catch (err) {
      return { ok: false, data: null, error: err };
    }
  }

  _atomicWriteSync(data) {
    this._ensureDir();
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    const serialized = JSON.stringify(data, null, 2);

    if (fs.existsSync(this.filePath)) {
      const check = this._tryReadJson(this.filePath);
      if (check.ok) {
        try {
          fs.copyFileSync(this.filePath, this.backupPath);
        } catch {
          // non-fatal
        }
      }
    }

    const fd = fs.openSync(tmpPath, "w", 0o600);
    try {
      fs.writeFileSync(fd, serialized, "utf8");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmpPath, this.filePath);
  }

  read() {
    const primary = this._tryReadJson(this.filePath);
    if (primary.ok) return primary.data;

    this.logger?.warn("JsonStore", `Primary JSON invalid, trying backup: ${path.basename(this.filePath)}`);
    const backup = this._tryReadJson(this.backupPath);
    if (backup.ok) {
      try {
        if (fs.existsSync(this.filePath)) {
          fs.copyFileSync(this.filePath, `${this.filePath}.corrupted.${Date.now()}`);
        }
        this._atomicWriteSync(backup.data);
      } catch {
        // ignore recovery copy error
      }
      return backup.data;
    }

    const fresh = this._clone(this.defaultData);
    try {
      if (fs.existsSync(this.filePath)) {
        fs.copyFileSync(this.filePath, `${this.filePath}.corrupted.${Date.now()}`);
      }
      this._atomicWriteSync(fresh);
    } catch {
      // ignore
    }
    return fresh;
  }

  validateIntegrity() {
    const primary = this._tryReadJson(this.filePath);
    return {
      file: path.basename(this.filePath),
      exists: fs.existsSync(this.filePath),
      valid: primary.ok,
      hasBackup: fs.existsSync(this.backupPath),
      sizeBytes: fs.existsSync(this.filePath) ? fs.statSync(this.filePath).size : 0,
    };
  }

  write(data) {
    this._atomicWriteSync(data);
    return data;
  }

  update(updaterFn) {
    const current = this.read();
    const next = updaterFn(current);
    const toWrite = next === undefined ? current : next;
    this._atomicWriteSync(toWrite);
    return toWrite;
  }

  updateAsync(updaterFn) {
    const run = this._queue.then(async () => {
      const current = this.read();
      const next = await updaterFn(current);
      const toWrite = next === undefined ? current : next;
      this._atomicWriteSync(toWrite);
      return toWrite;
    });
    this._queue = run.catch(() => {});
    return run;
  }
}

export function initAllStores(dataDir = "./data", logger = null) {
  const dir = path.resolve(dataDir);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  return {
    users: new JsonStore(path.join(dir, "users.json"), { users: {} }, logger),
    memory: new JsonStore(path.join(dir, "memory.json"), { items: [], versions: [], updatedAt: null }, logger),
    tasks: new JsonStore(path.join(dir, "tasks.json"), { tasks: [], schedules: [] }, logger),
    approvals: new JsonStore(
      path.join(dir, "approvals.json"),
      { pending: {}, history: [], usedCodes: [] },
      logger
    ),
    settings: new JsonStore(
      path.join(dir, "settings.json"),
      {
        activeAgent: "MAIN",
        activeModel: null,
        personality: "professional",
        language: "en",
        timezone: "Asia/Jakarta",
        customEmojisEnabled: true,
        smartRoutingEnabled: true,
        approvalExpirationMs: 300000,
        maxExecutionTimeMs: 60000,
        memoryEnabled: true,
        monthlyBudgetUsd: 25,
      },
      logger
    ),
    costs: new JsonStore(
      path.join(dir, "costs.json"),
      { records: [], daily: {}, monthly: {}, totals: { calls: 0, promptTokens: 0, completionTokens: 0, costUsd: 0 } },
      logger
    ),
    skills: new JsonStore(
      path.join(dir, "skills.json"),
      { installed: {} },
      logger
    ),
    knowledge: new JsonStore(
      path.join(dir, "knowledge.json"),
      { entries: [], updatedAt: null },
      logger
    ),
    activity: new JsonStore(
      path.join(dir, "activity.json"),
      { timelines: {}, recent: [] },
      logger
    ),
    notifications: new JsonStore(
      path.join(dir, "notifications.json"),
      { items: [] },
      logger
    ),
    browser: new JsonStore(
      path.join(dir, "browser.json"),
      { history: [], monitors: {} },
      logger
    ),
  };
}
