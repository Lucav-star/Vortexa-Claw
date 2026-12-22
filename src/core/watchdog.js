/**
 * VORTEXA CLAW — VPS Watchdog, Crash Guard, Log Rotation & Daily Backup
 * Keeps the agent healthy 24/7 on VPS under PM2 or systemd.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { redactSecrets } from "./logger.js";

export class Watchdog {
  constructor({
    dataDir = "./data",
    logsDir = "./logs",
    logRetentionDays = 14,
    heartbeatIntervalMs = 30000,
    backupIntervalMs = 24 * 60 * 60 * 1000,
    hourlyReportIntervalMs = 60 * 60 * 1000,
    onHourlyReport = null,
    logger = null,
  } = {}) {
    this.dataDir = path.resolve(dataDir);
    this.logsDir = path.resolve(logsDir);
    this.logRetentionDays = Math.max(1, Number(logRetentionDays) || 14);
    this.heartbeatIntervalMs = Math.max(10000, Number(heartbeatIntervalMs) || 30000);
    this.backupIntervalMs = Math.max(60000, Number(backupIntervalMs) || 86400000);
    this.hourlyReportIntervalMs = Math.max(60000, Number(hourlyReportIntervalMs) || 3600000);
    this.onHourlyReport = typeof onHourlyReport === "function" ? onHourlyReport : null;
    this.logger = logger;
    this.heartbeatTimer = null;
    this.backupTimer = null;
    this.hourlyTimer = null;
    this.startedAt = Date.now();
  }

  start() {
    fs.mkdirSync(this.logsDir, { recursive: true });
    this._installCrashGuards();
    this.writeHeartbeat();
    this.rotateOldLogs();
    this.createDataBackup();

    this.heartbeatTimer = setInterval(() => {
      this.writeHeartbeat();
    }, this.heartbeatIntervalMs);
    this.heartbeatTimer.unref?.();

    this.backupTimer = setInterval(() => {
      this.rotateOldLogs();
      this.createDataBackup();
    }, this.backupIntervalMs);
    this.backupTimer.unref?.();

    if (this.onHourlyReport) {
      this.hourlyTimer = setInterval(() => {
        Promise.resolve(this.onHourlyReport(this.writeHeartbeat())).catch((err) => {
          this.logger?.warn?.("Core", `Hourly VPS report failed: ${err?.message || err}`);
        });
      }, this.hourlyReportIntervalMs);
      this.hourlyTimer.unref?.();
    }

    this.logger?.info?.("Core", "Watchdog active (heartbeat, hourly VPS report, log rotation, daily backup & crash guard)");
  }

  stop() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.backupTimer) {
      clearInterval(this.backupTimer);
      this.backupTimer = null;
    }
    if (this.hourlyTimer) {
      clearInterval(this.hourlyTimer);
      this.hourlyTimer = null;
    }
  }

  writeHeartbeat() {
    const mem = process.memoryUsage();
    const payload = {
      status: "ONLINE",
      pid: process.pid,
      uptimeSec: Math.round((Date.now() - this.startedAt) / 1000),
      rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
      loadAvg: os.loadavg().map((n) => Math.round(n * 100) / 100),
      updatedAt: new Date().toISOString(),
    };
    const file = path.join(this.logsDir, "heartbeat.json");
    try {
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), "utf8");
      fs.renameSync(tmp, file);
    } catch {
      // ignore non-fatal heartbeat write errors
    }
    return payload;
  }

  rotateOldLogs() {
    try {
      const cutoffMs = Date.now() - this.logRetentionDays * 24 * 60 * 60 * 1000;
      let removed = 0;
      for (const name of fs.readdirSync(this.logsDir)) {
        if (!/^vortexa-\d{4}-\d{2}-\d{2}\.jsonl$/.test(name)) continue;
        const full = path.join(this.logsDir, name);
        const st = fs.statSync(full);
        if (st.mtimeMs < cutoffMs) {
          fs.unlinkSync(full);
          removed++;
        }
      }
      if (removed > 0) {
        this.logger?.info?.("Core", `Log rotation removed ${removed} old log file(s)`);
      }
    } catch {
      // ignore
    }
  }

  createDataBackup() {
    try {
      if (!fs.existsSync(this.dataDir)) return null;
      const backupRoot = path.join(this.dataDir, "backups");
      const dayKey = new Date().toISOString().slice(0, 10);
      const targetDir = path.join(backupRoot, dayKey);
      fs.mkdirSync(targetDir, { recursive: true });

      let copied = 0;
      for (const name of fs.readdirSync(this.dataDir)) {
        if (!name.endsWith(".json")) continue;
        fs.copyFileSync(path.join(this.dataDir, name), path.join(targetDir, name));
        copied++;
      }

      // Keep only last 7 daily backup folders
      const dirs = fs
        .readdirSync(backupRoot)
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort();
      while (dirs.length > 7) {
        const oldest = dirs.shift();
        fs.rmSync(path.join(backupRoot, oldest), { recursive: true, force: true });
      }
      return { dayKey, copied };
    } catch {
      return null;
    }
  }

  _recordCrash(type, err) {
    const entry = {
      ts: new Date().toISOString(),
      type,
      message: redactSecrets(String(err?.message || err || "Unknown error")),
      stack: redactSecrets(String(err?.stack || "").slice(0, 1500)),
    };
    try {
      fs.appendFileSync(path.join(this.logsDir, "crash.jsonl"), JSON.stringify(entry) + "\n", "utf8");
    } catch {
      // ignore
    }
    this.logger?.error?.("Core", `${type}: ${entry.message}`);
  }

  _installCrashGuards() {
    if (this._guardsInstalled) return;
    this._guardsInstalled = true;

    process.on("unhandledRejection", (reason) => {
      this._recordCrash("UNHANDLED_REJECTION", reason);
    });

    process.on("uncaughtException", (err) => {
      this._recordCrash("UNCAUGHT_EXCEPTION", err);
      // Exit non-zero so PM2 / systemd cleanly restarts the process
      setTimeout(() => process.exit(1), 300).unref?.();
    });
  }
}
