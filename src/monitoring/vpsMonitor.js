/**
 * VORTEXA CLAW — VPS System Administration & Monitoring (Read-Only Safe Checks)
 * Monitors CPU, RAM, Disk, Network, Processes, PM2/Docker/Nginx status,
 * SSL certificate expiry, website uptime, and server log analysis.
 */
import fs from "node:fs";
import os from "node:os";
import tls from "node:tls";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { truncate } from "../core/security.js";

const execAsync = promisify(exec);

export class VpsMonitor {
  async getSnapshot() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memPct = ((usedMem / totalMem) * 100).toFixed(1);
    const loadAvg = os.loadavg().map((n) => n.toFixed(2));
    const net = os.networkInterfaces();
    const activeIfaces = Object.entries(net)
      .filter(([, addrs]) => addrs?.some((a) => !a.internal && a.family === "IPv4"))
      .map(([name]) => name);

    let disk = "unavailable";
    try {
      const { stdout } = await execAsync("df -h / | tail -n 1", { timeout: 5000 });
      disk = stdout.trim();
    } catch {
      disk = "unavailable";
    }

    return {
      ok: true,
      hostname: os.hostname(),
      platform: `${os.platform()} ${os.release()} (${os.arch()})`,
      cpus: os.cpus().length,
      loadAvg,
      memoryUsedGb: (usedMem / 1e9).toFixed(2),
      memoryTotalGb: (totalMem / 1e9).toFixed(2),
      memoryPct: memPct,
      disk,
      networkInterfaces: activeIfaces,
      osUptimeHours: (os.uptime() / 3600).toFixed(1),
      processRssMb: (process.memoryUsage().rss / 1e6).toFixed(1),
    };
  }

  async checkServices() {
    const checks = [
      { name: "pm2", cmd: "pm2 jlist" },
      { name: "docker", cmd: "docker ps --format '{{.Names}} ({{.Status}})'" },
      { name: "nginx", cmd: "nginx -v 2>&1" },
    ];
    const results = {};
    for (const c of checks) {
      try {
        const { stdout } = await execAsync(c.cmd, { timeout: 5000 });
        results[c.name] = { available: true, output: truncate(stdout.trim(), 200) };
      } catch {
        results[c.name] = { available: false, output: "not installed or inactive" };
      }
    }
    return { ok: true, services: results };
  }

  async checkWebsiteUptime(url) {
    const clean = String(url || "").trim();
    if (!/^https?:\/\//i.test(clean)) return { ok: false, error: "Invalid URL." };
    const start = Date.now();
    try {
      const res = await fetch(clean, { method: "HEAD", signal: AbortSignal.timeout(10000) });
      return {
        ok: true,
        url: clean,
        status: res.status,
        up: res.status < 500,
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      return { ok: false, url: clean, up: false, latencyMs: Date.now() - start, error: err.message };
    }
  }

  checkSslCert(hostname, port = 443) {
    return new Promise((resolve) => {
      const host = String(hostname || "").replace(/^https?:\/\//i, "").split("/")[0].trim();
      if (!host) return resolve({ ok: false, error: "Invalid hostname." });

      const socket = tls.connect({ host, port, servername: host, timeout: 8000 }, () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        if (!cert || !cert.valid_to) {
          return resolve({ ok: false, host, error: "No certificate returned." });
        }
        const expiresAt = new Date(cert.valid_to);
        const daysLeft = Math.floor((expiresAt.getTime() - Date.now()) / 86400000);
        resolve({
          ok: true,
          host,
          issuer: cert.issuer?.O || cert.issuer?.CN || "Unknown",
          validTo: expiresAt.toISOString(),
          daysLeft,
          warning: daysLeft < 14,
        });
      });

      socket.on("error", (err) => resolve({ ok: false, host, error: err.message }));
      socket.on("timeout", () => {
        socket.destroy();
        resolve({ ok: false, host, error: "TLS connection timed out." });
      });
    });
  }

  analyzeLogFile(logPath, maxLines = 40) {
    try {
      if (!fs.existsSync(logPath)) return { ok: false, error: `Log file not found: ${logPath}` };
      const lines = fs.readFileSync(logPath, "utf8").split("\n").filter(Boolean);
      const tail = lines.slice(-maxLines);
      const errors = tail.filter((l) => /error|fatal|exception|fail/i.test(l)).length;
      const warnings = tail.filter((l) => /warn/i.test(l)).length;
      return {
        ok: true,
        path: logPath,
        totalLines: lines.length,
        inspected: tail.length,
        errors,
        warnings,
        sampleTail: truncate(tail.slice(-10).join("\n"), 1200),
      };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
}
