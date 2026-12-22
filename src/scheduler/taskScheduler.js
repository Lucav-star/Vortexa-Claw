/**
 * VORTEXA CLAW — Node.js Native Persistent Scheduler
 * Persists scheduled actions in data/tasks.json. Every scheduled creation MUST pass Owner approval.
 * When a scheduled action fires, it executes safely or queues a fresh approval request.
 */
import crypto from "node:crypto";

export class TaskScheduler {
  constructor({ store, logger, onTrigger }) {
    this.store = store;
    this.logger = logger;
    this.onTrigger = onTrigger;
    this._timer = null;
    this._running = false;
  }

  start(intervalMs = 15000) {
    if (this._timer) return;
    this._timer = setInterval(() => this.tick(), intervalMs);
    this._timer.unref?.();
    this.logger?.info("Scheduler", "Node.js scheduler started.");
  }

  stop() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
      this.logger?.info("Scheduler", "Node.js scheduler stopped.");
    }
  }

  addSchedule({ name, intervalSec, prompt, chatId, agent = "MAIN", createdBy }) {
    const cleanInterval = Math.max(60, Number(intervalSec) || 3600);
    const id = "sch_" + crypto.randomBytes(4).toString("hex");
    const now = Date.now();
    const record = {
      id,
      name: String(name || "Scheduled Task").slice(0, 80),
      intervalSec: cleanInterval,
      prompt: String(prompt || ""),
      chatId: String(chatId || ""),
      agent: String(agent || "MAIN"),
      createdBy: String(createdBy || ""),
      enabled: true,
      nextRunAt: now + cleanInterval * 1000,
      lastRunAt: null,
      runCount: 0,
      createdAt: new Date(now).toISOString(),
    };

    this.store.update((db) => {
      if (!Array.isArray(db.schedules)) db.schedules = [];
      db.schedules.push(record);
      return db;
    });

    this.logger?.audit("SCHEDULE_CREATED", { id, name: record.name, intervalSec: cleanInterval });
    return record;
  }

  removeSchedule(id) {
    let removed = null;
    this.store.update((db) => {
      if (!Array.isArray(db.schedules)) db.schedules = [];
      const idx = db.schedules.findIndex((s) => s.id === id);
      if (idx !== -1) removed = db.schedules.splice(idx, 1)[0];
      return db;
    });
    return removed;
  }

  listSchedules() {
    const db = this.store.read();
    return Array.isArray(db.schedules) ? db.schedules : [];
  }

  async tick() {
    if (this._running) return;
    this._running = true;
    try {
      const now = Date.now();
      const due = [];

      this.store.update((db) => {
        if (!Array.isArray(db.schedules)) db.schedules = [];
        for (const s of db.schedules) {
          if (s.enabled && now >= s.nextRunAt) {
            due.push({ ...s });
            s.lastRunAt = new Date(now).toISOString();
            s.nextRunAt = now + s.intervalSec * 1000;
            s.runCount = (s.runCount || 0) + 1;
          }
        }
        return db;
      });

      for (const item of due) {
        try {
          if (typeof this.onTrigger === "function") {
            await this.onTrigger(item);
          }
        } catch (err) {
          this.logger?.error("Scheduler", `Failed triggering ${item.id}: ${err.message}`);
        }
      }
    } finally {
      this._running = false;
    }
  }
}
