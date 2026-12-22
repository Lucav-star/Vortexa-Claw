/**
 * VORTEXA CLAW — Comprehensive Offline Self-Validation Suite (Colored + Icons)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { initAllStores, JsonStore } from "../src/core/jsonStore.js";
import { ApprovalEngine } from "../src/approval/approvalEngine.js";
import { MemoryManager } from "../src/memory/memoryManager.js";
import { CostTracker } from "../src/core/costTracker.js";
import { ActivityTimeline } from "../src/core/activityTimeline.js";
import { NotificationCenter } from "../src/core/notificationCenter.js";
import { selectSmartModel } from "../src/core/modelRouter.js";
import { SkillManager } from "../src/core/skillManager.js";
import { KnowledgeVault } from "../src/core/knowledgeVault.js";
import { VpsMonitor } from "../src/monitoring/vpsMonitor.js";
import { SelfDiagnostics } from "../src/diagnostics/selfDiagnostics.js";
import { Logger, redactSecrets } from "../src/core/logger.js";
import { assessCommandRisk, escapeHtml, stripBlockquotes } from "../src/core/security.js";
import { markdownToSafeHtml, buildApprovalCard } from "../src/telegram/richui.js";
import { listAgents } from "../src/agents/agentRegistry.js";
import { createToolRegistry } from "../src/tools/toolRegistry.js";
import { TaskScheduler } from "../src/scheduler/taskScheduler.js";
import { ui, ICONS, printBanner, printBox } from "../src/core/termUi.js";

const root = path.resolve(".");
const pass = (icon, label, detail = "") =>
  console.log(`  ${ICONS.ok} ${icon} ${ui.green(label)}${detail ? ` ${ui.gray(`— ${detail}`)}` : ""}`);

printBanner("Offline Self-Validation Suite", "DIAGNOSTICS");

function collectJsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectJsFiles(full));
    else if (entry.name.endsWith(".js") || entry.name.endsWith(".cjs")) out.push(full);
  }
  return out;
}

const files = collectJsFiles(root);
for (const file of files) {
  execFileSync(process.execPath, ["--check", file]);
}
pass(ICONS.file, "Syntax Check", `${files.length} JS/CJS files valid`);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vortexa-expanded-"));
let toolCount = 0;
try {
  const logger = new Logger(path.join(tmpDir, "logs"));
  const stores = initAllStores(path.join(tmpDir, "data"), logger);

  // Secret redaction
  const redacted = redactSecrets("Token 123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg and sk-1234567890abcdef12345");
  assert.ok(!redacted.includes("ABCDEFGHIJ") && !redacted.includes("sk-1234567890"));
  pass(ICONS.lock, "Secret Redaction", "tokens & API keys masked");

  // Atomic JSON write & corruption recovery
  const testFile = path.join(tmpDir, "data", "recover_test.json");
  const recoverStore = new JsonStore(testFile, { ok: true, items: [] }, logger);
  recoverStore.write({ ok: true, items: ["alpha"] });
  recoverStore.write({ ok: true, items: ["alpha", "beta"] });
  fs.writeFileSync(testFile, "{broken json!!!", "utf8");
  assert.deepEqual(recoverStore.read().items, ["alpha"]);
  pass(ICONS.folder, "JSON Store Recovery", "atomic write & backup restore");

  // MemoryManager
  const memory = new MemoryManager({ store: stores.memory, logger });
  memory.save({ key: "server_os", value: "Ubuntu 24.04", category: "infra" });
  assert.equal(memory.retrieve({ query: "Ubuntu" }).length, 1);
  memory.forget("server_os");
  assert.equal(memory.count(), 0);
  pass(ICONS.memory, "MemoryManager", "save, query & forget");

  // CostTracker
  const cost = new CostTracker({ store: stores.costs, settingsStore: stores.settings, logger });
  cost.recordUsage({
    provider: "openai",
    model: "gpt-4o-mini",
    agent: "CODING",
    usage: { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 1500 },
  });
  assert.equal(cost.getSummary().today.calls, 1);
  assert.equal(cost.getSummary().today.tokens, 1500);
  pass(ICONS.chart, "CostTracker", "token & cost aggregation");

  // ActivityTimeline & NotificationCenter
  const timeline = new ActivityTimeline({ store: stores.activity });
  timeline.logEvent("tsk_1", { phase: "PLANNING", agent: "MAIN", detail: "Started" });
  assert.equal(timeline.getTimeline("tsk_1").length, 1);
  const notifs = new NotificationCenter({ store: stores.notifications });
  notifs.push({ level: "INFO", title: "Test", message: "Hello" });
  assert.equal(notifs.list().length, 1);
  pass(ICONS.clock, "Timeline & Notifications", "event stream verified");

  // Smart Model Router
  const routedComplex = selectSmartModel({ prompt: "Perform a deep security audit", agentId: "SECURITY", providerId: "openai", fallbackModel: "gpt-4o-mini" });
  assert.equal(routedComplex, "gpt-4o");
  pass(ICONS.brain, "Smart Model Router", "complex task routing verified");

  // SkillManager
  const skills = new SkillManager({ store: stores.skills, skillsDir: path.join(tmpDir, "skills"), logger });
  skills.install({ id: "audit-pack", name: "Audit Pack", version: "1.0.0", permissions: ["read"] });
  assert.equal(skills.list().length, 1);
  skills.setEnabled("audit-pack", false);
  assert.equal(skills.get("audit-pack").enabled, false);
  skills.remove("audit-pack");
  assert.equal(skills.list().length, 0);
  pass(ICONS.package, "SkillManager", "install, toggle & remove");

  // KnowledgeVault
  const vault = new KnowledgeVault({ store: stores.knowledge });
  vault.save({ title: "Runbook", content: "Restart nginx safely after config check", category: "ops" });
  assert.equal(vault.search({ query: "nginx" }).length, 1);
  pass(ICONS.search, "KnowledgeVault", "index & search");

  // VpsMonitor & SelfDiagnostics
  const vps = new VpsMonitor();
  const snap = await vps.getSnapshot();
  assert.ok(snap.ok && snap.cpus >= 1);
  const scheduler = new TaskScheduler({ store: stores.tasks, logger });
  const tools = createToolRegistry({
    config: { system: { workspaceDir: path.join(tmpDir, "ws"), maxExecutionTimeMs: 5000 } },
    memory,
    scheduler,
    vpsMonitor: vps,
    knowledgeVault: vault,
    logger,
  });
  toolCount = tools.list().length;
  const diag = new SelfDiagnostics({
    config: { telegram: { botToken: "x", ownerId: "1" }, ai: { baseUrl: "http://localhost", model: "m" } },
    stores,
    provider: null,
    tools,
    memory,
  });
  const diagRes = await diag.run({ includeLiveNetwork: false });
  assert.equal(diagRes.ok, true);
  pass(ICONS.tools, "VpsMonitor & Diagnostics", `${toolCount} tools loaded`);

  // ApprovalEngine strict security
  const approval = new ApprovalEngine({ store: stores.approvals, logger, defaultExpirationMs: 5000 });
  const OWNER = "111222333";
  const ATTACKER = "999888777";
  let execCount = 0;

  const req1 = approval.createRequest({
    agent: "SYSTEM",
    tool: "run_terminal",
    actionType: "TERMINAL EXECUTION",
    detail: "ls -la",
    risk: "MEDIUM",
    args: { command: "ls -la" },
    requestedBy: OWNER,
    chatId: OWNER,
    executeFn: async () => { execCount++; return { ok: true }; },
  });

  assert.equal((await approval.resolveDecision({ id: req1.id, code: req1.code, decision: "ALLOW", actorId: ATTACKER, ownerId: OWNER })).error, "UNAUTHORIZED");
  assert.equal((await approval.resolveDecision({ id: req1.id, code: "VX-0000-0000", decision: "ALLOW", actorId: OWNER, ownerId: OWNER })).error, "INVALID_CODE");
  assert.equal((await approval.resolveDecision({ id: req1.id, code: req1.code, decision: "ALLOW", actorId: OWNER, ownerId: OWNER })).status, "EXECUTED");
  assert.equal((await approval.resolveDecision({ id: req1.id, code: req1.code, decision: "ALLOW", actorId: OWNER, ownerId: OWNER })).ok, false);
  assert.equal(execCount, 1);

  const reqExp = approval.createRequest({
    agent: "SYSTEM",
    tool: "run_terminal",
    actionType: "TERMINAL EXECUTION",
    detail: "whoami",
    risk: "MEDIUM",
    args: { command: "whoami" },
    requestedBy: OWNER,
    chatId: OWNER,
    expirationMs: -10,
    executeFn: async () => { execCount++; return { ok: true }; },
  });
  assert.equal((await approval.resolveDecision({ id: reqExp.id, code: reqExp.code, decision: "ALLOW", actorId: OWNER, ownerId: OWNER })).ok, false);
  assert.equal(execCount, 1);
  pass(ICONS.shield, "ApprovalEngine", "owner auth, code, replay & expiry");

  // RichUI & Agents
  assert.equal(assessCommandRisk("rm -rf /").blocked, true);
  assert.ok(!markdownToSafeHtml("> quote\n<script>").includes("<blockquote>"));
  const card = buildApprovalCard(req1);
  assert.ok(card.html.includes("✦ VORTEXA CLAW") && !card.html.includes("<blockquote"));
  assert.equal(card.markup.inline_keyboard[0][0].style, "success");
  assert.equal(card.markup.inline_keyboard[0][1].style, "danger");
  assert.equal(card.markup.inline_keyboard[1][0].style, "primary");
  assert.equal(listAgents().length, 8);
  assert.equal(stripBlockquotes("<blockquote>x</blockquote>"), "x");
  assert.equal(escapeHtml("<a>"), "&lt;a&gt;");
  pass(ICONS.bot, "RichUI & 8-Agent Swarm", "colored InlineKeyboard, zero blockquotes");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log("");
printBox(
  "ALL EXPANDED VALIDATION CHECKS PASSED",
  [
    `${ICONS.file} Files Validated : ${ui.cyan(`${files.length} JS/CJS`)}`,
    `${ICONS.tools} Modular Tools   : ${ui.emerald(`${toolCount} loaded`)}`,
    `${ICONS.agents} Swarm Agents    : ${ui.violet("8 active")}`,
    `${ICONS.shield} Security Gates  : ${ui.green("Owner Approval & Redaction OK")}`,
  ],
  { accent: "green", icon: ICONS.claw }
);
console.log("");
