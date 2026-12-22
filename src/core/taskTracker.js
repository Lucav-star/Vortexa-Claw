/**
 * VORTEXA CLAW — Task Registry (history & active execution cancellation)
 */
import crypto from "node:crypto";

export class TaskTracker {
  constructor({ store, maxTasks = 200 }) {
    this.store = store;
    this.maxTasks = maxTasks;
    this._activeControllers = new Map(); // userId -> { taskId, controller }
  }

  startTask({ userId, chatId, agent, prompt }) {
    const id = "tsk_" + crypto.randomBytes(4).toString("hex");
    const controller = new AbortController();
    const record = {
      id,
      userId: String(userId || ""),
      chatId: String(chatId || ""),
      agent: String(agent || "MAIN"),
      prompt: String(prompt || "").slice(0, 300),
      status: "RUNNING",
      steps: [],
      startedAt: new Date().toISOString(),
      finishedAt: null,
      error: null,
    };

    this._activeControllers.set(String(userId), { taskId: id, controller });

    this.store.update((db) => {
      if (!Array.isArray(db.tasks)) db.tasks = [];
      db.tasks.unshift(record);
      if (db.tasks.length > this.maxTasks) db.tasks = db.tasks.slice(0, this.maxTasks);
      return db;
    });

    return { id, signal: controller.signal };
  }

  addStep(taskId, phase, detail) {
    this.store.update((db) => {
      const t = (db.tasks || []).find((x) => x.id === taskId);
      if (t) {
        t.steps.push({ ts: new Date().toISOString(), phase, detail: String(detail || "").slice(0, 200) });
        if (t.steps.length > 30) t.steps = t.steps.slice(-30);
      }
      return db;
    });
  }

  finishTask(taskId, userId, status = "COMPLETED", error = null) {
    const active = this._activeControllers.get(String(userId));
    if (active?.taskId === taskId) {
      this._activeControllers.delete(String(userId));
    }

    this.store.update((db) => {
      const t = (db.tasks || []).find((x) => x.id === taskId);
      if (t) {
        t.status = status;
        t.finishedAt = new Date().toISOString();
        if (error) t.error = String(error).slice(0, 400);
      }
      return db;
    });
  }

  cancelUserTask(userId) {
    const active = this._activeControllers.get(String(userId));
    if (!active) return false;
    active.controller.abort();
    this.finishTask(active.taskId, userId, "CANCELLED", "Cancelled by user.");
    return true;
  }

  isRunning(userId) {
    return this._activeControllers.has(String(userId));
  }

  listTasks(limit = 15) {
    const db = this.store.read();
    return (db.tasks || []).slice(0, limit);
  }
}
