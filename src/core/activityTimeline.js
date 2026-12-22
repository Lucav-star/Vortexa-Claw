/**
 * VORTEXA CLAW — Agent Activity Timeline
 * Records real-time task steps with timestamps, agent IDs, approval status, and errors.
 */
export class ActivityTimeline {
  constructor({ store, maxTimelines = 100, maxEventsPerTask = 40 }) {
    this.store = store;
    this.maxTimelines = maxTimelines;
    this.maxEventsPerTask = maxEventsPerTask;
  }

  logEvent(taskId, { phase, agent = "MAIN", detail = "", status = "OK" }) {
    const entry = {
      ts: new Date().toISOString(),
      taskId: String(taskId || "system"),
      phase: String(phase || "EVENT"),
      agent: String(agent || "MAIN"),
      detail: String(detail || "").slice(0, 240),
      status: String(status || "OK"),
    };

    this.store.update((db) => {
      if (!db.timelines) db.timelines = {};
      if (!Array.isArray(db.recent)) db.recent = [];

      if (!db.timelines[entry.taskId]) db.timelines[entry.taskId] = [];
      db.timelines[entry.taskId].push(entry);
      if (db.timelines[entry.taskId].length > this.maxEventsPerTask) {
        db.timelines[entry.taskId] = db.timelines[entry.taskId].slice(-this.maxEventsPerTask);
      }

      db.recent.unshift(entry);
      if (db.recent.length > 150) db.recent = db.recent.slice(0, 150);

      const keys = Object.keys(db.timelines);
      if (keys.length > this.maxTimelines) {
        delete db.timelines[keys[0]];
      }
      return db;
    });

    return entry;
  }

  getTimeline(taskId) {
    const db = this.store.read();
    return db.timelines?.[String(taskId)] || [];
  }

  getRecent(limit = 15) {
    const db = this.store.read();
    return (db.recent || []).slice(0, limit);
  }
}
