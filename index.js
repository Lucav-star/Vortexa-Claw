#!/usr/bin/env node
/**
 * VORTEXA CLAW — Main Entry Point (Expanded Ecosystem)
 */
import fs from "node:fs";
import path from "node:path";
import { config as defaultConfig, isConfigured } from "./config.js";
import { runSetupWizard } from "./setup.js";
import { Logger } from "./src/core/logger.js";
import { initAllStores } from "./src/core/jsonStore.js";
import { ApprovalEngine } from "./src/approval/approvalEngine.js";
import { MemoryManager } from "./src/memory/memoryManager.js";
import { TaskTracker } from "./src/core/taskTracker.js";
import { CostTracker } from "./src/core/costTracker.js";
import { ActivityTimeline } from "./src/core/activityTimeline.js";
import { NotificationCenter } from "./src/core/notificationCenter.js";
import { SkillManager } from "./src/core/skillManager.js";
import { KnowledgeVault } from "./src/core/knowledgeVault.js";
import { BrowserManager } from "./src/browser/browserManager.js";
import { GitHubAnalyzer } from "./src/github/githubAnalyzer.js";
import { VpsMonitor } from "./src/monitoring/vpsMonitor.js";
import { SelfDiagnostics } from "./src/diagnostics/selfDiagnostics.js";
import { OpenAICompatibleProvider } from "./src/providers/aiProvider.js";
import { createToolRegistry } from "./src/tools/toolRegistry.js";
import { TaskScheduler } from "./src/scheduler/taskScheduler.js";
import { AgentEngine } from "./src/core/agentEngine.js";
import { createTelegramBot } from "./src/telegram/bot.js";
import { buildCard, buildApprovalCard } from "./src/telegram/richui.js";
import { listAgents } from "./src/agents/agentRegistry.js";
import { Watchdog } from "./src/core/watchdog.js";
import { ui, ICONS, printBanner, printBox } from "./src/core/termUi.js";

async function bootstrap() {
  let config = defaultConfig;

  if (!isConfigured || !config.telegram?.botToken || !config.telegram?.ownerId) {
    printBanner("First-Run Setup Detected", "WIZARD");
    console.log(`  ${ICONS.warn} ${ui.amber("VORTEXA CLAW is not configured yet. Starting interactive setup...")}\n`);
    config = await runSetupWizard();
  }

  printBanner(config.system.agentName || "VORTEXA CLAW", "SWARM ONLINE");

  const logger = new Logger("./logs");
  logger.info("Store", "Initializing native JSON stores (no database)...");
  const stores = initAllStores("./data", logger);
  fs.mkdirSync(path.resolve(config.system.workspaceDir || "./workspace"), { recursive: true });

  const settings = stores.settings.read();
  const activeModel = settings.activeModel || config.ai.model;

  logger.info("Provider", `Connecting ${config.ai.provider || "openai"} • model ${activeModel}`);
  const provider = new OpenAICompatibleProvider({
    apiKey: config.ai.apiKey,
    baseUrl: config.ai.baseUrl,
    model: activeModel,
    temperature: config.ai.temperature,
    maxTokens: config.ai.maxTokens,
    timeoutMs: config.ai.timeoutMs,
    logger,
  });

  const memory = new MemoryManager({ store: stores.memory, maxItems: config.system.maxMemoryItems || 500, logger });
  const knowledgeVault = new KnowledgeVault({ store: stores.knowledge });
  const activityTimeline = new ActivityTimeline({ store: stores.activity });
  const notificationCenter = new NotificationCenter({ store: stores.notifications });
  const skillManager = new SkillManager({ store: stores.skills, logger });
  const browserManager = new BrowserManager({ store: stores.browser, logger });
  const githubAnalyzer = new GitHubAnalyzer({ logger });
  const vpsMonitor = new VpsMonitor();

  const costTracker = new CostTracker({
    store: stores.costs,
    settingsStore: stores.settings,
    logger,
    onBudgetAlert: async ({ monthKey, monthTotal, budget }) => {
      notificationCenter.push({
        level: "WARNING",
        source: "COST_TRACKER",
        title: "Monthly Budget Alert",
        message: `${monthKey}: \$${monthTotal.toFixed(2)} / \$${budget.toFixed(2)}`,
      });
    },
  });

  const approvalEngine = new ApprovalEngine({
    store: stores.approvals,
    logger,
    defaultExpirationMs: config.system.approvalExpirationMs || 300000,
  });

  const taskTracker = new TaskTracker({ store: stores.tasks });

  let telegramRef = null;
  let agentEngine = null;

  const scheduler = new TaskScheduler({
    store: stores.tasks,
    logger,
    onTrigger: async (sched) => {
      if (!telegramRef || !agentEngine) return;
      const targetChat = sched.chatId || config.telegram.ownerId;
      activityTimeline.logEvent(sched.id, { phase: "SCHEDULE", agent: sched.agent || "MAIN", detail: sched.name });
      await telegramRef.rich.sendSafe(
        targetChat,
        buildCard({ title: "SCHEDULED TASK TRIGGERED", sections: [{ lines: [`✦ <b>${sched.name}</b>`, `<code>${sched.prompt}</code>`] }] })
      );
      const res = await agentEngine.runTurn({
        userId: config.telegram.ownerId,
        chatId: targetChat,
        prompt: sched.prompt,
        agentId: sched.agent || "MAIN",
        onApprovalRequired: async (appr) => {
          const card = buildApprovalCard(appr);
          await telegramRef.rich.sendSafe(config.telegram.ownerId, card.html, card.markup);
        },
      });
      await telegramRef.rich.sendSafe(targetChat, buildCard({ title: "SCHEDULED TASK RESULT", sections: [{ lines: [res.reply.slice(0, 1500)] }] }));
    },
  });

  const tools = createToolRegistry({
    config,
    memory,
    scheduler,
    browserManager,
    githubAnalyzer,
    vpsMonitor,
    knowledgeVault,
    logger,
  });

  const selfDiagnostics = new SelfDiagnostics({
    config,
    stores,
    provider,
    tools,
    memory,
  });

  agentEngine = new AgentEngine({
    config,
    provider,
    tools,
    approvalEngine,
    memory,
    usersStore: stores.users,
    taskTracker,
    costTracker,
    activityTimeline,
    settingsStore: stores.settings,
    logger,
  });

  telegramRef = createTelegramBot({
    config,
    stores,
    provider,
    agentEngine,
    approvalEngine,
    memory,
    taskTracker,
    scheduler,
    costTracker,
    activityTimeline,
    notificationCenter,
    skillManager,
    knowledgeVault,
    browserManager,
    githubAnalyzer,
    vpsMonitor,
    selfDiagnostics,
    logger,
  });

  selfDiagnostics.botApi = telegramRef.bot.api;

  logger.info("Core", `Booting ${config.system.agentName || "VORTEXA CLAW"} • ${listAgents().length} agents • ${tools.list().length} tools`);
  telegramRef.emojify.validateWithTelegram().catch(() => {});

  const expireTimer = setInterval(() => approvalEngine.expireStale(), 30000);
  expireTimer.unref?.();

  const sendHourlyVpsReport = async (hb = null) => {
    const curSettings = stores.settings.read();
    if (curSettings.hourlyReportEnabled === false) return;
    if (!telegramRef) return;
    const snap = await vpsMonitor.getSnapshot();
    const tz = config.system.timezone || "Asia/Jakarta";
    const stamp = new Date().toLocaleString("id-ID", { timeZone: tz });
    const botUptimeMin = Math.floor((hb?.uptimeSec ?? process.uptime()) / 60);
    const botUptimeStr = `${Math.floor(botUptimeMin / 60)}j ${botUptimeMin % 60}m`;
    const html = buildCard({
      title: "HOURLY VPS STATUS REPORT",
      subtitle: `Laporan Otomatis Tiap 1 Jam • ${stamp}`,
      rows: [
        ["Status Bot", "🟢 ONLINE (Aktif)"],
        ["Bot Uptime", `${botUptimeStr} (PID ${process.pid})`],
        ["Host", snap.hostname],
        ["OS / Platform", snap.platform],
        ["CPU", `${snap.cpus} cores (Load: ${snap.loadAvg.join(", ")})`],
        ["RAM", `${snap.memoryUsedGb} / ${snap.memoryTotalGb} GB (${snap.memoryPct}%)`],
        ["Disk (/)", snap.disk],
        ["Process RSS", `${snap.processRssMb} MB`],
        ["OS Uptime", `${snap.osUptimeHours} jam`],
        ["Network", snap.networkInterfaces.join(", ") || "loopback"],
      ],
      footer: "<b>✦ VORTEXA CLAW • AUTO MONITORING 24/7</b>",
    });
    await telegramRef.rich.sendSafe(config.telegram.ownerId, html);
  };

  const watchdog = new Watchdog({
    dataDir: "./data",
    logsDir: "./logs",
    hourlyReportIntervalMs: 60 * 60 * 1000,
    onHourlyReport: sendHourlyVpsReport,
    logger,
  });
  watchdog.start();

  logger.info("Scheduler", "Starting autonomous task scheduler (15s tick)...");
  scheduler.start(15000);

  const shutdown = async (signal) => {
    console.log("");
    logger.warn("Core", `${ICONS.stop} Received ${signal}. Shutting down gracefully...`);
    watchdog.stop();
    scheduler.stop();
    await tools.close().catch(() => {});
    await telegramRef.bot.stop();
    logger.info("Core", `${ICONS.ok} Shutdown complete.`);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  await telegramRef.bot.start({
    onStart: (botInfo) => {
      console.log("");
      printBox(
        "SYSTEM READY • VORTEXA CLAW",
        [
          `${ICONS.bot} Bot        : ${ui.cyan(`@${botInfo.username}`)}`,
          `${ICONS.user} Owner ID   : ${ui.white(config.telegram.ownerId)}`,
          `${ICONS.brain} Provider   : ${ui.orange(config.ai.provider || "openai")} ${ui.gray("•")} ${ui.cyan(activeModel)}`,
          `${ICONS.agents} Swarm      : ${ui.violet(`${listAgents().length} specialized agents`)}`,
          `${ICONS.tools} Tools      : ${ui.emerald(`${tools.list().length} modular tools`)}`,
          `${ICONS.shield} Approval   : ${ui.green("Strict Owner Gate Active")}`,
          `${ICONS.memory} Storage    : ${ui.sky("Native JSON (No DB / No .env)")}`,
        ],
        { accent: "green", icon: ICONS.rocket }
      );
      console.log("");
      logger.info("Telegram", `Listening for commands & updates as @${botInfo.username}`);
    },
  });
}

bootstrap().catch((err) => {
  console.error(`\n  ${ICONS.error} ${ui.bgCrimson("FATAL")} ${ui.red(err.message)}\n`);
  process.exit(1);
});
