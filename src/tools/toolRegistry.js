/**
 * VORTEXA CLAW — Modular Agent Tools Registry (Expanded)
 * Categories: SYSTEM, VPS, FILES, BROWSER, GITHUB, CODING, MEMORY, KNOWLEDGE, SCHEDULER
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { assessCommandRisk, resolveSafePath, truncate } from "../core/security.js";

const execAsync = promisify(exec);

export function createToolRegistry({
  config,
  memory,
  scheduler,
  browserManager = null,
  githubAnalyzer = null,
  vpsMonitor = null,
  knowledgeVault = null,
  logger,
}) {
  const workspaceDir = path.resolve(config.system.workspaceDir || "./workspace");
  if (!fs.existsSync(workspaceDir)) fs.mkdirSync(workspaceDir, { recursive: true });
  const maxExecMs = Number(config.system.maxExecutionTimeMs || 60000);

  const tools = [
    // ─── SYSTEM & VPS ───────────────────────────────────────────────────────
    {
      name: "system_info",
      category: "SYSTEM",
      requiresApproval: false,
      description: "Read current host OS, CPU, RAM, uptime, and Node.js runtime info.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      async execute() {
        const memTotal = os.totalmem();
        const memFree = os.freemem();
        const usedPct = (((memTotal - memFree) / memTotal) * 100).toFixed(1);
        return {
          ok: true,
          platform: `${os.platform()} ${os.release()} (${os.arch()})`,
          hostname: os.hostname(),
          cpus: os.cpus().length,
          memory: `${((memTotal - memFree) / 1e9).toFixed(2)} GB / ${(memTotal / 1e9).toFixed(2)} GB (${usedPct}%)`,
          uptimeSeconds: Math.floor(os.uptime()),
          processUptimeSeconds: Math.floor(process.uptime()),
          nodeVersion: process.version,
          workspaceDir,
        };
      },
    },
    {
      name: "vps_snapshot",
      category: "VPS",
      requiresApproval: false,
      description: "Get read-only VPS resource snapshot (CPU load, RAM, disk, network interfaces, services).",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      async execute() {
        if (!vpsMonitor) return { ok: false, error: "VPS monitor unavailable." };
        const [snap, svc] = await Promise.all([vpsMonitor.getSnapshot(), vpsMonitor.checkServices()]);
        return { ok: true, ...snap, services: svc.services };
      },
    },
    {
      name: "check_ssl",
      category: "VPS",
      requiresApproval: false,
      description: "Inspect a domain's TLS/SSL certificate expiration and issuer (read-only).",
      parameters: {
        type: "object",
        properties: { hostname: { type: "string", description: "Domain or URL." } },
        required: ["hostname"],
      },
      async execute(args) {
        if (!vpsMonitor) return { ok: false, error: "VPS monitor unavailable." };
        return vpsMonitor.checkSslCert(args.hostname);
      },
    },
    {
      name: "check_uptime",
      category: "VPS",
      requiresApproval: false,
      description: "Check HTTP uptime status and response latency for a website URL.",
      parameters: {
        type: "object",
        properties: { url: { type: "string", description: "HTTP/HTTPS URL." } },
        required: ["url"],
      },
      async execute(args) {
        if (!vpsMonitor) return { ok: false, error: "VPS monitor unavailable." };
        return vpsMonitor.checkWebsiteUptime(args.url);
      },
    },
    {
      name: "run_terminal",
      category: "SYSTEM",
      requiresApproval: true,
      actionType: "TERMINAL EXECUTION",
      description: "Execute a shell command on the host machine. Always requires explicit Owner approval.",
      parameters: {
        type: "object",
        properties: {
          command: { type: "string" },
          cwd: { type: "string" },
        },
        required: ["command"],
      },
      assess: (args) => assessCommandRisk(args.command),
      summarize: (args) => args.command,
      async execute(args) {
        const check = assessCommandRisk(args.command);
        if (check.blocked) return { ok: false, error: check.reason };
        const cwd = args.cwd ? resolveSafePath(args.cwd, workspaceDir, false) : workspaceDir;
        try {
          const { stdout, stderr } = await execAsync(args.command, {
            cwd,
            timeout: maxExecMs,
            maxBuffer: 2 * 1024 * 1024,
            windowsHide: true,
          });
          return { ok: true, command: args.command, stdout: truncate(stdout, 3000), stderr: truncate(stderr, 1500) };
        } catch (err) {
          return {
            ok: false,
            command: args.command,
            exitCode: err.code ?? 1,
            stdout: truncate(err.stdout || "", 2000),
            stderr: truncate(err.stderr || err.message, 1500),
          };
        }
      },
    },
    {
      name: "manage_package",
      category: "SYSTEM",
      requiresApproval: true,
      actionType: "PACKAGE MANAGEMENT",
      description: "Install or uninstall an npm package in the workspace. Requires Owner approval.",
      parameters: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["install", "uninstall"] },
          packageName: { type: "string" },
        },
        required: ["action", "packageName"],
      },
      assess: () => ({ blocked: false, risk: "HIGH", reason: "Installs or removes external packages." }),
      summarize: (args) => `npm ${args.action} ${args.packageName}`,
      async execute(args) {
        const pkg = String(args.packageName || "").trim();
        if (!/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*(@[a-z0-9.-]+)?$/i.test(pkg)) {
          return { ok: false, error: "Invalid package name." };
        }
        const verb = args.action === "uninstall" ? "uninstall" : "install";
        try {
          const { stdout, stderr } = await execAsync(`npm ${verb} --no-audit --no-fund ${pkg}`, {
            cwd: workspaceDir,
            timeout: Math.max(maxExecMs, 120000),
          });
          return { ok: true, stdout: truncate(stdout, 2000), stderr: truncate(stderr, 1000) };
        } catch (err) {
          return { ok: false, error: truncate(err.stderr || err.message, 1500) };
        }
      },
    },
    {
      name: "list_processes",
      category: "SYSTEM",
      requiresApproval: false,
      description: "List top system processes (read-only).",
      parameters: { type: "object", properties: {}, additionalProperties: false },
      async execute() {
        try {
          const cmd = process.platform === "win32" ? "tasklist" : "ps -eo pid,pcpu,pmem,comm --sort=-pcpu | head -n 15";
          const { stdout } = await execAsync(cmd, { timeout: 10000 });
          return { ok: true, processes: truncate(stdout, 2500) };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },

    // ─── FILES ──────────────────────────────────────────────────────────────
    {
      name: "list_directory",
      category: "FILES",
      requiresApproval: false,
      description: "List files and folders inside a directory.",
      parameters: { type: "object", properties: { dirPath: { type: "string" } } },
      async execute(args) {
        try {
          const target = resolveSafePath(args.dirPath || ".", workspaceDir, false);
          if (!fs.existsSync(target)) return { ok: false, error: `Directory not found: ${target}` };
          const entries = fs.readdirSync(target, { withFileTypes: true }).slice(0, 100);
          return { ok: true, path: target, entries: entries.map((e) => ({ name: e.name, type: e.isDirectory() ? "dir" : "file" })) };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },
    {
      name: "read_file",
      category: "FILES",
      requiresApproval: false,
      description: "Read the text contents of a local file.",
      parameters: { type: "object", properties: { filePath: { type: "string" } }, required: ["filePath"] },
      async execute(args) {
        try {
          const target = resolveSafePath(args.filePath, workspaceDir, false);
          if (!fs.existsSync(target)) return { ok: false, error: `File not found: ${target}` };
          const content = fs.readFileSync(target, "utf8");
          return { ok: true, path: target, sizeBytes: Buffer.byteLength(content, "utf8"), content: truncate(content, 4000) };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },
    {
      name: "write_file",
      category: "FILES",
      requiresApproval: true,
      actionType: "FILE WRITE / CREATE",
      description: "Create or overwrite a file on disk. Requires Owner approval.",
      parameters: {
        type: "object",
        properties: { filePath: { type: "string" }, content: { type: "string" } },
        required: ["filePath", "content"],
      },
      assess: () => ({ blocked: false, risk: "MEDIUM", reason: "Creates or overwrites a file on disk." }),
      summarize: (args) => `Write ${Buffer.byteLength(String(args.content || ""), "utf8")} bytes to ${args.filePath}`,
      async execute(args) {
        try {
          const target = resolveSafePath(args.filePath, workspaceDir, false);
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target, String(args.content ?? ""), "utf8");
          return { ok: true, path: target, bytes: Buffer.byteLength(String(args.content ?? ""), "utf8") };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },
    {
      name: "edit_file",
      category: "FILES",
      requiresApproval: true,
      actionType: "FILE EDIT",
      description: "Replace an exact substring inside an existing file. Requires Owner approval.",
      parameters: {
        type: "object",
        properties: { filePath: { type: "string" }, find: { type: "string" }, replace: { type: "string" } },
        required: ["filePath", "find", "replace"],
      },
      assess: () => ({ blocked: false, risk: "MEDIUM", reason: "Modifies an existing file on disk." }),
      summarize: (args) => `Edit ${args.filePath}`,
      async execute(args) {
        try {
          const target = resolveSafePath(args.filePath, workspaceDir, false);
          if (!fs.existsSync(target)) return { ok: false, error: `File not found: ${target}` };
          const current = fs.readFileSync(target, "utf8");
          if (!current.includes(args.find)) return { ok: false, error: "Target text not found in file." };
          fs.writeFileSync(target, current.replace(args.find, args.replace), "utf8");
          return { ok: true, path: target, updated: true };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },
    {
      name: "delete_file",
      category: "FILES",
      requiresApproval: true,
      actionType: "FILE DELETION",
      description: "Delete a file from disk. Requires explicit Owner approval.",
      parameters: { type: "object", properties: { filePath: { type: "string" } }, required: ["filePath"] },
      assess: () => ({ blocked: false, risk: "HIGH", reason: "Permanently deletes a file from disk." }),
      summarize: (args) => `DELETE ${args.filePath}`,
      async execute(args) {
        try {
          const target = resolveSafePath(args.filePath, workspaceDir, false);
          if (!fs.existsSync(target)) return { ok: false, error: `File not found: ${target}` };
          if (fs.statSync(target).isDirectory()) return { ok: false, error: "Refusing to delete a directory." };
          fs.unlinkSync(target);
          return { ok: true, deleted: target };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },

    // ─── BROWSER (Playwright) ───────────────────────────────────────────────
    {
      name: "browser_extract",
      category: "BROWSER",
      requiresApproval: false,
      description: "Open a URL with Playwright (or fetch fallback) and extract title, text, and change hash.",
      parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] },
      async execute(args) {
        if (!browserManager) return { ok: false, error: "Browser manager unavailable." };
        return browserManager.extract(args.url);
      },
    },
    {
      name: "browser_screenshot",
      category: "BROWSER",
      requiresApproval: false,
      description: "Capture a screenshot PNG of a webpage via Playwright.",
      parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] },
      async execute(args) {
        if (!browserManager) return { ok: false, error: "Browser manager unavailable." };
        return browserManager.screenshot(args.url);
      },
    },
    {
      name: "browser_submit",
      category: "BROWSER",
      requiresApproval: true,
      actionType: "BROWSER INTERACTION",
      description: "Fill and click a selector on a web page using Playwright. Requires Owner approval.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string" },
          selector: { type: "string" },
          fillValue: { type: "string" },
          clickSubmit: { type: "boolean" },
        },
        required: ["url", "selector"],
      },
      assess: () => ({ blocked: false, risk: "HIGH", reason: "Submits data on an external website." }),
      summarize: (args) => `${args.url} -> ${args.selector}${args.clickSubmit ? " [SUBMIT]" : ""}`,
      async execute(args) {
        if (!browserManager) return { ok: false, error: "Browser manager unavailable." };
        return browserManager.submitAction(args);
      },
    },

    // ─── GITHUB & CODING ────────────────────────────────────────────────────
    {
      name: "github_analyze",
      category: "GITHUB",
      requiresApproval: false,
      description: "Analyze a public GitHub repository (stars, language, structure, recent commits).",
      parameters: { type: "object", properties: { repo: { type: "string", description: "owner/repo or URL" } }, required: ["repo"] },
      async execute(args) {
        if (!githubAnalyzer) return { ok: false, error: "GitHub analyzer unavailable." };
        return githubAnalyzer.analyzeRepo(args.repo);
      },
    },
    {
      name: "analyze_code",
      category: "CODING",
      requiresApproval: false,
      description: "Inspect a source file for line count and JS syntax validity.",
      parameters: { type: "object", properties: { filePath: { type: "string" } }, required: ["filePath"] },
      async execute(args) {
        try {
          const target = resolveSafePath(args.filePath, workspaceDir, false);
          if (!fs.existsSync(target)) return { ok: false, error: `File not found: ${target}` };
          const code = fs.readFileSync(target, "utf8");
          let syntax = "skipped";
          if (/\.(js|mjs|cjs)$/.test(target)) {
            try {
              await execAsync(`node --check "${target}"`, { timeout: 10000 });
              syntax = "valid";
            } catch (e) {
              syntax = `error: ${truncate(e.stderr || e.message, 400)}`;
            }
          }
          return { ok: true, path: target, lines: code.split("\n").length, syntax, preview: truncate(code, 2200) };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },

    // ─── MEMORY & KNOWLEDGE ─────────────────────────────────────────────────
    {
      name: "memory_save",
      category: "MEMORY",
      requiresApproval: false,
      description: "Save or update a persistent fact in memory.json.",
      parameters: {
        type: "object",
        properties: { key: { type: "string" }, value: { type: "string" }, category: { type: "string" } },
        required: ["key", "value"],
      },
      async execute(args) {
        try {
          return { ok: true, memory: memory.save(args) };
        } catch (err) {
          return { ok: false, error: err.message };
        }
      },
    },
    {
      name: "memory_search",
      category: "MEMORY",
      requiresApproval: false,
      description: "Search persistent facts stored in memory.json.",
      parameters: { type: "object", properties: { query: { type: "string" }, category: { type: "string" } } },
      async execute(args) {
        const items = memory.retrieve({ query: args.query || "", category: args.category || null, limit: 20 });
        return { ok: true, count: items.length, items };
      },
    },
    {
      name: "memory_forget",
      category: "MEMORY",
      requiresApproval: true,
      actionType: "MEMORY DELETE",
      description: "Remove a memory entry by ID or key. Requires Owner approval.",
      parameters: { type: "object", properties: { target: { type: "string" } }, required: ["target"] },
      assess: () => ({ blocked: false, risk: "MEDIUM", reason: "Deletes a persistent memory entry." }),
      summarize: (args) => `Forget memory: ${args.target}`,
      async execute(args) {
        const removed = memory.forget(args.target);
        return removed ? { ok: true, removed } : { ok: false, error: `Memory not found: ${args.target}` };
      },
    },
    {
      name: "knowledge_save",
      category: "KNOWLEDGE",
      requiresApproval: false,
      description: "Save a structured note or document summary to the Knowledge Vault.",
      parameters: {
        type: "object",
        properties: { title: { type: "string" }, content: { type: "string" }, category: { type: "string" } },
        required: ["title", "content"],
      },
      async execute(args) {
        if (!knowledgeVault) return { ok: false, error: "Knowledge vault unavailable." };
        return { ok: true, entry: knowledgeVault.save(args) };
      },
    },
    {
      name: "knowledge_search",
      category: "KNOWLEDGE",
      requiresApproval: false,
      description: "Search saved entries in the Knowledge Vault.",
      parameters: { type: "object", properties: { query: { type: "string" } } },
      async execute(args) {
        if (!knowledgeVault) return { ok: false, error: "Knowledge vault unavailable." };
        const entries = knowledgeVault.search({ query: args.query || "", limit: 10 });
        return { ok: true, count: entries.length, entries };
      },
    },

    // ─── SCHEDULER ──────────────────────────────────────────────────────────
    {
      name: "schedule_task",
      category: "SCHEDULER",
      requiresApproval: true,
      actionType: "SCHEDULE AUTOMATION",
      description: "Schedule a recurring automated agent task. Requires Owner approval.",
      parameters: {
        type: "object",
        properties: { name: { type: "string" }, intervalSec: { type: "number" }, prompt: { type: "string" } },
        required: ["name", "intervalSec", "prompt"],
      },
      assess: () => ({ blocked: false, risk: "HIGH", reason: "Creates a recurring background task." }),
      summarize: (args) => `${args.name} (every ${Math.max(60, Number(args.intervalSec))}s)`,
      async execute(args, ctx) {
        const record = scheduler.addSchedule({
          name: args.name,
          intervalSec: args.intervalSec,
          prompt: args.prompt,
          chatId: ctx?.chatId || "",
          agent: ctx?.agent || "MAIN",
          createdBy: ctx?.userId || "",
        });
        return { ok: true, schedule: record };
      },
    },
  ];

  const byName = new Map(tools.map((t) => [t.name, t]));

  return {
    list: () => tools,
    get: (name) => byName.get(name) || null,
    toOpenAITools(allowedNames = null) {
      const filtered = allowedNames ? tools.filter((t) => allowedNames.includes(t.name)) : tools;
      return filtered.map((t) => ({
        type: "function",
        function: { name: t.name, description: t.description, parameters: t.parameters },
      }));
    },
    async close() {
      if (browserManager) await browserManager.close().catch(() => {});
    },
  };
}
