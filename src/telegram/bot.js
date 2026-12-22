/**
 * VORTEXA CLAW — Expanded grammY Telegram Bot Controller
 * Full Control Center with 21+ commands, 8-agent swarm, VPS monitoring, browser intel,
 * GitHub analyzer, API cost dashboard, skill marketplace, activity timeline,
 * self-diagnostics, and strict central Owner Approval Center.
 */
import { Bot } from "grammy";
import { VORTEXA_BRAND } from "../../assets/emojis.js";
import { listAgents, getAgentProfile } from "../agents/agentRegistry.js";
import { AI_PROVIDERS } from "../providers/aiProvider.js";
import { PERSONALITIES } from "../core/modelRouter.js";
import { escapeHtml, isOwner, truncate } from "../core/security.js";
import { EmojifyService } from "./emojify.js";
import { getDevelopmentToolsPage, getUiFrontendToolsPage, getAiCodingAgentsPage, getCodingToolById } from "../tools/codingToolsCatalog.js";
import {
  RichUI,
  buildCard,
  buildApprovalCard,
  buildColoredKeyboard,
  markdownToSafeHtml,
} from "./richui.js";

function controlCenterMarkup() {
  return buildColoredKeyboard([
    [
      { text: "🤖 AI CHAT", callback_data: "menu:chat", style: "primary" },
      { text: "🧠 MEMORY", callback_data: "menu:memory", style: "primary" },
    ],
    [
      { text: "🔬 RESEARCH", callback_data: "menu:research", style: "primary" },
      { text: "🌐 BROWSER", callback_data: "menu:browser", style: "primary" },
    ],
    [
      { text: "💻 TERMINAL", callback_data: "menu:terminal", style: "primary" },
      { text: "📁 FILE MANAGER", callback_data: "menu:files", style: "primary" },
    ],
    [
      { text: "⚙️ AGENTS", callback_data: "menu:agents", style: "primary" },
      { text: "🧩 SKILLS", callback_data: "menu:skills", style: "primary" },
    ],
    [
      { text: "📋 TASKS", callback_data: "menu:tasks", style: "primary" },
      { text: "🔐 APPROVALS", callback_data: "menu:approvals", style: "danger" },
    ],
    [
      { text: "📊 MONITORING", callback_data: "menu:monitoring", style: "success" },
      { text: "💰 API COST", callback_data: "menu:cost", style: "primary" },
    ],
    [
      { text: "🩺 DIAGNOSTICS", callback_data: "menu:diagnostics", style: "success" },
      { text: "⚙️ SETTINGS", callback_data: "menu:settings", style: "primary" },
    ],
    [
      { text: "🛠️ INSTALL TOOLS CODING", callback_data: "menu:coding_tools", style: "primary" },
      { text: "🎨 UI & FRONTEND", callback_data: "coding:ui:1", style: "primary" },
    ],
    [
      { text: "🤖 AI CODING AGENTS & CLI (6)", callback_data: "coding:agents:1", style: "success" },
    ],
    [
      { text: "👨‍💻 DEVELOPER", url: "https://t.me/AlfianGanteng", style: "primary" },
    ],
  ]);
}

const backHomeBtn = () =>
  buildColoredKeyboard([[{ text: "◈ CONTROL CENTER", callback_data: "menu:home", style: "primary" }]]);

export function createTelegramBot({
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
}) {
  const bot = new Bot(config.telegram.botToken);
  const emojify = new EmojifyService({
    botToken: config.telegram.botToken,
    cachePath: "./data/emoji_valid.json",
    enabled: config.system.enableCustomEmojis !== false,
    maxPerMessage: config.richui?.maxCustomEmojisPerMessage || 60,
    logger,
  });

  const rich = new RichUI({
    api: bot.api,
    emojify,
    logger,
    loadingIntervalMs: config.richui?.loadingIntervalMs || 1200,
  });

  const getSettings = () => stores.settings.read();
  const getActiveAgentId = () => getSettings().activeAgent || "MAIN";

  const registerUser = (from) => {
    if (!from?.id) return;
    stores.users.update((db) => {
      if (!db.users) db.users = {};
      const key = String(from.id);
      if (!db.users[key]) {
        db.users[key] = {
          id: key,
          username: from.username || "",
          firstName: from.first_name || "",
          history: [],
          createdAt: new Date().toISOString(),
        };
      } else {
        db.users[key].username = from.username || db.users[key].username;
        db.users[key].firstName = from.first_name || db.users[key].firstName;
      }
      return db;
    });
  };

  bot.catch((err) => {
    logger?.error("Telegram", `Bot error: ${err.message}`);
  });

  // ─── View Renderers ───────────────────────────────────────────────────────
  function renderControlCenter(from) {
    const ownerFlag = isOwner(from?.id, config.telegram.ownerId);
    const agent = getAgentProfile(getActiveAgentId());
    const pendingCount = approvalEngine.getPending().length;

    const html = buildCard({
      title: "CONTROL CENTER",
      subtitle: `${config.system.agentName || "VORTEXA CLAW"} • Autonomous AI Ecosystem`,
      sections: [
        {
          lines: [
            `${VORTEXA_BRAND.symbol} Operator: <b>${escapeHtml(from?.first_name || "User")}</b> (${ownerFlag ? "🟢 OWNER" : "🟡 STANDARD"})`,
            `${VORTEXA_BRAND.symbol} Active Agent: <b>${escapeHtml(agent.name)}</b>`,
            `${VORTEXA_BRAND.symbol} Model: <code>${escapeHtml(provider.model)}</code>`,
            `${VORTEXA_BRAND.symbol} Pending Approvals: <b>${pendingCount}</b>`,
          ],
        },
      ],
      footer: `<b>${VORTEXA_BRAND.symbol} SYSTEM STATUS: ONLINE</b>`,
    });

    return { html, markup: controlCenterMarkup() };
  }

  function renderAgentsMenu() {
    const active = getActiveAgentId();
    const agents = listAgents();
    const lines = agents.map(
      (a) =>
        `${a.id === active ? "🟢" : "✦"} <b>${escapeHtml(a.name)}</b> — ${escapeHtml(a.role)}\n   <i>${escapeHtml(a.description)}</i>`
    );

    const html = buildCard({
      title: "AGENT SWARM (8 AGENTS)",
      subtitle: "All agents share central Owner approval enforcement.",
      sections: [{ heading: "SPECIALIZED AGENTS", lines }],
    });

    const rows = [];
    for (let i = 0; i < agents.length; i += 2) {
      rows.push(
        agents.slice(i, i + 2).map((a) => ({
          text: `${a.id === active ? "🟢" : "🔵"} ${a.id}`,
          callback_data: `agent:set:${a.id}`,
          style: a.id === active ? "success" : "primary",
        }))
      );
    }
    rows.push([{ text: "◈ CONTROL CENTER", callback_data: "menu:home", style: "primary" }]);
    return { html, markup: buildColoredKeyboard(rows) };
  }

  function renderCodingToolsMenu() {
    const html = buildCard({
      title: "INSTALL TOOLS CODING",
      subtitle: "Curated GitHub coding repositories with Owner Approval Gate.",
      sections: [
        {
          heading: "CATEGORIES",
          lines: [
            `${VORTEXA_BRAND.symbol} <b>Development (15)</b> — 3 halaman (5 repo per halaman)`,
            `${VORTEXA_BRAND.symbol} <b>UI &amp; Frontend (15)</b> — 3 halaman (5 repo per halaman)`,
            `${VORTEXA_BRAND.symbol} <b>AI Coding Agents &amp; CLI (6)</b> — 1 halaman`,
            `<i>Setiap proses install selalu meminta persetujuan Owner terlebih dahulu.</i>`,
          ],
        },
      ],
    });

    const markup = buildColoredKeyboard([
      [{ text: "🧰 DEVELOPMENT (15)", callback_data: "coding:dev:1", style: "success" }],
      [{ text: "🎨 UI & FRONTEND (15)", callback_data: "coding:ui:1", style: "primary" }],
      [{ text: "🤖 AI CODING AGENTS & CLI (6)", callback_data: "coding:agents:1", style: "success" }],
      [{ text: "◈ CONTROL CENTER", callback_data: "menu:home", style: "primary" }],
    ]);

    return { html, markup };
  }

  function renderCategoryToolsPage(category = "dev", page = 1) {
    const isUi = category === "ui";
    const isAgents = category === "agents";
    const { items, currentPage, totalPages, totalItems, startIndex } = isAgents
      ? getAiCodingAgentsPage(page, 6)
      : isUi
        ? getUiFrontendToolsPage(page, 5)
        : getDevelopmentToolsPage(page, 5);
    const label = isAgents ? "AI CODING AGENTS & CLI" : isUi ? "UI & FRONTEND" : "DEVELOPMENT";
    const itemIcon = isAgents ? "🤖" : isUi ? "🎨" : "🛠️";

    const lines = items.map(
      (t, idx) =>
        `${startIndex + idx + 1}. <b>${escapeHtml(t.name)}</b> — <a href="${t.url}">${escapeHtml(t.repo)}</a>\n   <i>${escapeHtml(t.description)}</i>\n   <code>${escapeHtml(t.installCmd)}</code>`
    );

    const html = buildCard({
      title: totalPages > 1 ? `${label} (${totalItems}) — BAGIAN ${currentPage}/${totalPages}` : `${label} (${totalItems})`,
      subtitle: "Pilih tool di bawah untuk mengirim permintaan install (Approval Owner).",
      sections: [{ heading: `TOOLS ${startIndex + 1}–${startIndex + items.length}`, lines }],
    });

    const rows = items.map((t, idx) => [
      {
        text: `${itemIcon} ${startIndex + idx + 1}. ${t.name}`,
        callback_data: `coding:install:${t.id}`,
        style: "primary",
      },
    ]);

    // Pagination row only when there are multiple pages
    if (totalPages > 1) {
      const pageButtons = [];
      for (let pNum = 1; pNum <= totalPages; pNum++) {
        pageButtons.push({
          text: pNum === currentPage ? `🟢 ${pNum}/${totalPages}` : `${pNum}/${totalPages}`,
          callback_data: `coding:${category}:${pNum}`,
          style: pNum === currentPage ? "success" : "primary",
        });
      }
      rows.push(pageButtons);
    }

    rows.push([
      { text: "◈ TOOLS CODING", callback_data: "menu:coding_tools", style: "primary" },
      { text: "◈ HOME", callback_data: "menu:home", style: "primary" },
    ]);

    return { html, markup: buildColoredKeyboard(rows) };
  }

  async function renderMonitoringView() {
    const snap = await vpsMonitor.getSnapshot();
    const svc = await vpsMonitor.checkServices();
    const svcLines = Object.entries(svc.services).map(
      ([k, v]) => `${v.available ? "🟢" : "🟡"} <b>${k.toUpperCase()}</b>: ${v.available ? "available" : "not detected"}`
    );

    return buildCard({
      title: "VPS MONITORING DASHBOARD",
      sections: [
        {
          heading: "HOST RESOURCES",
          lines: [
            `${VORTEXA_BRAND.symbol} Host: <code>${escapeHtml(snap.hostname)}</code>`,
            `${VORTEXA_BRAND.symbol} OS: <code>${escapeHtml(snap.platform)}</code>`,
            `${VORTEXA_BRAND.symbol} CPU: <b>${snap.cpus} cores</b> | Load: <code>${snap.loadAvg.join(", ")}</code>`,
            `${VORTEXA_BRAND.symbol} RAM: <b>${snap.memoryUsedGb}/${snap.memoryTotalGb} GB</b> (${snap.memoryPct}%)`,
            `${VORTEXA_BRAND.symbol} Disk (/): <code>${escapeHtml(snap.disk)}</code>`,
            `${VORTEXA_BRAND.symbol} Network: <code>${escapeHtml(snap.networkInterfaces.join(", ") || "loopback")}</code>`,
            `${VORTEXA_BRAND.symbol} OS Uptime: <code>${snap.osUptimeHours}h</code> | RSS: <code>${snap.processRssMb} MB</code>`,
          ],
        },
        { heading: "SERVICES", lines: svcLines },
        {
          heading: "CHECKS",
          lines: [
            "<code>/monitoring ssl example.com</code>",
            "<code>/monitoring uptime https://example.com</code>",
          ],
        },
      ],
    });
  }

  function renderCostView() {
    const sum = costTracker.getSummary();
    const modelLines = Object.entries(sum.byModel).slice(0, 6).map(
      ([m, v]) => `${VORTEXA_BRAND.symbol} <code>${escapeHtml(m)}</code> — ${v.calls} calls | ${v.tokens} tok | \$${v.costUsd.toFixed(4)}`
    );

    return buildCard({
      title: "SMART API COST TRACKER",
      sections: [
        {
          heading: "CONSUMPTION",
          lines: [
            `${VORTEXA_BRAND.symbol} Today: <b>${sum.today.calls}</b> calls | <code>${sum.today.tokens}</code> tok | <b>\$${sum.today.costUsd.toFixed(4)}</b>`,
            `${VORTEXA_BRAND.symbol} Month: <b>${sum.month.calls}</b> calls | <code>${sum.month.tokens}</code> tok | <b>\$${sum.month.costUsd.toFixed(4)}</b>`,
            `${VORTEXA_BRAND.symbol} All-Time: <b>${sum.totals.calls}</b> calls | <b>\$${sum.totals.costUsd.toFixed(4)}</b>`,
            `${VORTEXA_BRAND.symbol} Monthly Budget: <code>\$${sum.budgetUsd.toFixed(2)}</code>`,
          ],
        },
        {
          heading: "BY MODEL",
          lines: modelLines.length ? modelLines : ["<i>No API usage recorded yet.</i>"],
        },
      ],
    });
  }

  function renderSkillsView() {
    const installed = skillManager.list();
    const discovered = skillManager.discoverLocal();
    const lines = installed.length
      ? installed.map(
          (s) => `${s.enabled ? "🟢" : "🔴"} <b>${escapeHtml(s.name)}</b> v${escapeHtml(s.version)} — <code>${escapeHtml(s.id)}</code>`
        )
      : ["<i>No skills installed yet.</i>"];

    const discLines = discovered.length
      ? discovered.map((d) => `${VORTEXA_BRAND.symbol} <code>${escapeHtml(d.id)}</code> — ${escapeHtml(d.description || d.name)}`)
      : ["<i>Place custom skill manifests in data/skills/&lt;name&gt;/manifest.json</i>"];

    return buildCard({
      title: "SKILL MARKETPLACE",
      subtitle: "All skills run strictly under central Owner approval.",
      sections: [
        { heading: "INSTALLED", lines },
        { heading: "LOCAL DISCOVERY", lines: discLines },
      ],
    });
  }

  function renderActivityView() {
    const recent = activityTimeline.getRecent(12);
    const lines = recent.length
      ? recent.map(
          (e) =>
            `${e.status === "OK" ? "✔" : e.status === "PENDING" ? "◐" : "✕"} <code>[${escapeHtml(e.phase)}]</code> <b>${escapeHtml(e.agent)}</b> — ${escapeHtml(truncate(e.detail, 60))}`
        )
      : ["<i>No agent activity recorded yet.</i>"];

    return buildCard({
      title: "AGENT ACTIVITY TIMELINE",
      sections: [{ heading: "RECENT EVENTS", lines }],
    });
  }

  async function renderDiagnosticsView(includeLive = false) {
    const report = await selfDiagnostics.run({ includeLiveNetwork: includeLive });
    const lines = report.checks.map(
      (c) => `${c.ok ? "✔" : "✕"} <b>${escapeHtml(c.name)}</b>: <code>${escapeHtml(c.detail)}</code>`
    );

    return buildCard({
      title: "SELF DIAGNOSTICS",
      subtitle: `Completed in ${report.durationMs}ms • Overall: ${report.ok ? "HEALTHY" : "ATTENTION"}`,
      sections: [{ heading: "CHECK RESULTS", lines }],
    });
  }

  function renderModelsMenu() {
    const provInfo = AI_PROVIDERS[config.ai.provider] || AI_PROVIDERS.custom;
    const suggested = provInfo.suggestedModels || [];
    const html = buildCard({
      title: "MULTI-MODEL BRAIN",
      sections: [
        {
          lines: [
            `${VORTEXA_BRAND.symbol} Provider: <b>${escapeHtml(provInfo.name)}</b>`,
            `${VORTEXA_BRAND.symbol} Active Model: <code>${escapeHtml(provider.model)}</code>`,
            `${VORTEXA_BRAND.symbol} Smart Routing: <b>${getSettings().smartRoutingEnabled ? "🟢 ON" : "🔴 OFF"}</b>`,
          ],
        },
      ],
    });

    const rows = suggested.map((m) => [
      {
        text: `${m === provider.model ? "🟢" : "🔵"} ${m}`,
        callback_data: `model:set:${m.slice(0, 48)}`,
        style: m === provider.model ? "success" : "primary",
      },
    ]);
    rows.push([{ text: "◈ CONTROL CENTER", callback_data: "menu:home", style: "primary" }]);
    return { html, markup: buildColoredKeyboard(rows) };
  }

  function renderMemoryView(query = "") {
    const items = memory.retrieve({ query, limit: 15 });
    const lines = items.length
      ? items.map((m) => `${VORTEXA_BRAND.symbol} <code>${escapeHtml(m.id)}</code> <b>${escapeHtml(m.key)}</b>: ${escapeHtml(truncate(m.value, 90))}`)
      : ["<i>No matching memory entries stored.</i>"];

    return buildCard({
      title: "MEMORY & KNOWLEDGE VAULT",
      subtitle: `Memory: ${memory.count()} | Knowledge Vault: ${knowledgeVault.count()}`,
      sections: [
        { heading: query ? `SEARCH: ${query}` : "RECENT ENTRIES", lines },
        {
          heading: "USAGE",
          lines: [
            "<code>/memory save key | value</code>",
            "<code>/memory search query</code>",
            "<code>/memory forget key_or_id</code> (approval)",
          ],
        },
      ],
    });
  }

  function renderTasksView() {
    const tasks = taskTracker.listTasks(10);
    const schedules = scheduler.listSchedules();
    const taskLines = tasks.length
      ? tasks.map(
          (t) =>
            `${t.status === "COMPLETED" ? "✔" : t.status === "FAILED" ? "✕" : "◐"} <b>${escapeHtml(t.agent)}</b> [${escapeHtml(t.status)}] — ${escapeHtml(truncate(t.prompt, 55))}`
        )
      : ["<i>No tasks executed yet.</i>"];

    const schedLines = schedules.length
      ? schedules.map((s) => `${VORTEXA_BRAND.symbol} <code>${escapeHtml(s.id)}</code> <b>${escapeHtml(s.name)}</b> (every ${s.intervalSec}s)`)
      : ["<i>No scheduled actions.</i>"];

    return buildCard({
      title: "TASKS & SCHEDULER",
      sections: [
        { heading: "RECENT TASKS", lines: taskLines },
        { heading: "ACTIVE SCHEDULES", lines: schedLines },
      ],
    });
  }

  function renderApprovalsView() {
    const pending = approvalEngine.getPending();
    const history = approvalEngine.getHistory(6);

    const pendingLines = pending.length
      ? pending.map(
          (p) =>
            `🟡 <code>${escapeHtml(p.code)}</code> <b>${escapeHtml(p.agent)}</b> / ${escapeHtml(p.actionType)}\n   <code>${escapeHtml(truncate(p.detail, 70))}</code>`
        )
      : ["✔ <i>No pending approvals.</i>"];

    const histLines = history.length
      ? history.map(
          (h) =>
            `${h.status === "EXECUTED" ? "🟢" : h.status === "DENIED" ? "🔴" : "🟡"} <code>${escapeHtml(h.code)}</code> <b>${escapeHtml(h.status)}</b> — ${escapeHtml(h.tool)}`
        )
      : ["<i>No approval history yet.</i>"];

    return buildCard({
      title: "CENTRAL OWNER APPROVAL CENTER",
      sections: [
        { heading: "PENDING", lines: pendingLines },
        { heading: "AUDIT LOG", lines: histLines },
      ],
    });
  }

  function renderSettingsView() {
    const s = getSettings();
    const html = buildCard({
      title: "INTERACTIVE SETTINGS",
      sections: [
        {
          lines: [
            `${VORTEXA_BRAND.symbol} Timezone: <code>${escapeHtml(s.timezone || config.system.timezone)}</code>`,
            `${VORTEXA_BRAND.symbol} Personality: <code>${escapeHtml(s.personality || "professional")}</code>`,
            `${VORTEXA_BRAND.symbol} Memory: <b>${s.memoryEnabled !== false ? "🟢 ON" : "🔴 OFF"}</b>`,
            `${VORTEXA_BRAND.symbol} Smart Routing: <b>${s.smartRoutingEnabled ? "🟢 ON" : "🔴 OFF"}</b>`,
            `${VORTEXA_BRAND.symbol} Custom Emojis: <b>${s.customEmojisEnabled !== false ? "🟢 ON" : "🔴 OFF"}</b>`,
          ],
        },
      ],
    });

    const markup = buildColoredKeyboard([
      [
        {
          text: s.memoryEnabled !== false ? "🟢 Memory: ON" : "🔴 Memory: OFF",
          callback_data: "setting:toggle:memoryEnabled",
          style: s.memoryEnabled !== false ? "success" : "danger",
        },
        {
          text: s.smartRoutingEnabled ? "🟢 Routing: ON" : "🔴 Routing: OFF",
          callback_data: "setting:toggle:smartRoutingEnabled",
          style: s.smartRoutingEnabled ? "success" : "danger",
        },
      ],
      [
        {
          text: s.customEmojisEnabled !== false ? "🟢 Emojis: ON" : "🔴 Emojis: OFF",
          callback_data: "setting:toggle:customEmojisEnabled",
          style: s.customEmojisEnabled !== false ? "success" : "danger",
        },
        {
          text: "🔵 Cycle Personality",
          callback_data: "setting:cycle:personality",
          style: "primary",
        },
      ],
      [{ text: "◈ CONTROL CENTER", callback_data: "menu:home", style: "primary" }],
    ]);

    return { html, markup };
  }

  // ─── Core Prompt Execution ────────────────────────────────────────────────
  async function handlePrompt(ctx, promptText, forcedAgent = null) {
    registerUser(ctx.from);
    const userId = ctx.from.id;
    const chatId = ctx.chat.id;

    if (taskTracker.isRunning(userId)) {
      await rich.sendSafe(
        chatId,
        buildCard({ title: "TASK IN PROGRESS", sections: [{ lines: ["Use <code>/cancel</code> to stop the current task first."] }] })
      );
      return;
    }

    const activeAgentId = forcedAgent || getActiveAgentId();
    const loader = await rich.startLoader(chatId, `${activeAgentId} AGENT PROCESSING`, "Initializing intelligence...");

    try {
      const result = await agentEngine.runTurn({
        userId,
        chatId,
        username: ctx.from.username || "",
        firstName: ctx.from.first_name || "",
        prompt: promptText,
        agentId: activeAgentId,
        onProgress: async (phase, detail) => loader.update(phase, detail),
        onApprovalRequired: async (approvalRecord) => {
          const card = buildApprovalCard(approvalRecord);
          await rich.sendSafe(config.telegram.ownerId || chatId, card.html, card.markup);
        },
      });

      const toolsSummary = result.toolsUsed.length
        ? `\n\n<b>${VORTEXA_BRAND.diamond} TOOLS</b>\n` +
          result.toolsUsed
            .map((t) => `${t.status === "OK" ? "✔" : t.status === "AWAITING_APPROVAL" ? "◐" : "✕"} <code>${escapeHtml(t.name)}</code> — <b>${escapeHtml(t.status)}</b>`)
            .join("\n")
        : "";

      const finalHtml = [
        `<b>${VORTEXA_BRAND.symbol} ${escapeHtml(result.agent.name)}</b>`,
        VORTEXA_BRAND.separator,
        "",
        markdownToSafeHtml(result.reply),
        toolsSummary,
        "",
        VORTEXA_BRAND.separator,
        `<i>${VORTEXA_BRAND.symbol} Task <code>${escapeHtml(result.taskId)}</code> • Model <code>${escapeHtml(result.model || provider.model)}</code></i>`,
      ].join("\n");

      await loader.finish(finalHtml);
    } catch (err) {
      logger?.error("Agent", `Turn error: ${err.message}`);
      await loader.finish(buildCard({ title: "EXECUTION FAILED", sections: [{ lines: [`✕ ${escapeHtml(err.message)}`] }] }));
    }
  }

  // ─── Commands ─────────────────────────────────────────────────────────────
  bot.command(["start", "menu"], async (ctx) => {
    registerUser(ctx.from);
    const { html, markup } = renderControlCenter(ctx.from);
    await rich.sendSafe(ctx.chat.id, html, markup);
  });

  bot.command("help", async (ctx) => {
    registerUser(ctx.from);
    const html = buildCard({
      title: "COMMAND DIRECTORY",
      sections: [
        {
          heading: "INTELLIGENCE & AGENTS",
          lines: [
            "<code>/start</code>, <code>/menu</code> — Control Center",
            "<code>/chat &lt;prompt&gt;</code> — Chat with active agent",
            "<code>/research &lt;topic/url&gt;</code> — Research agent",
            "<code>/agent [NAME]</code> — 8-agent swarm selector",
            "<code>/models [name]</code> — Multi-model brain",
            "<code>/cancel</code> — Cancel running task",
          ],
        },
        {
          heading: "OPERATIONS & SECURITY",
          lines: [
            "<code>/terminal &lt;cmd&gt;</code> — Propose shell command (approval)",
            "<code>/files [path]</code> — Browse workspace files",
            "<code>/browser &lt;url&gt;</code> — Extract webpage info",
            "<code>/github &lt;owner/repo&gt;</code> — Analyze GitHub repo",
            "<code>/monitoring [ssl|uptime]</code> — VPS & SSL dashboard",
            "<code>/approvals</code> — Central approval center",
            "<code>/activity</code> — Real-time agent timeline",
            "<code>/tasks</code>, <code>/scheduler</code> — Tasks & schedules",
            "<code>/memory</code>, <code>/cost</code>, <code>/skills</code>, <code>/diagnostics</code>, <code>/settings</code>",
          ],
        },
      ],
    });
    await rich.sendSafe(ctx.chat.id, html, backHomeBtn());
  });

  bot.command("agent", async (ctx) => {
    registerUser(ctx.from);
    const arg = String(ctx.match || "").trim().toUpperCase();
    if (arg) {
      const target = getAgentProfile(arg);
      stores.settings.update((s) => ({ ...s, activeAgent: target.id }));
      await rich.sendSafe(
        ctx.chat.id,
        buildCard({ title: "AGENT SWITCHED", sections: [{ lines: [`🟢 Active agent: <b>${escapeHtml(target.name)}</b> (${escapeHtml(target.role)})`] }] })
      );
      return;
    }
    const { html, markup } = renderAgentsMenu();
    await rich.sendSafe(ctx.chat.id, html, markup);
  });

  bot.command("chat", async (ctx) => {
    const prompt = String(ctx.match || "").trim();
    if (!prompt) return rich.sendSafe(ctx.chat.id, buildCard({ title: "CHAT", sections: [{ lines: ["Usage: <code>/chat your prompt</code>"] }] }));
    await handlePrompt(ctx, prompt);
  });

  bot.command("research", async (ctx) => {
    const topic = String(ctx.match || "").trim();
    if (!topic) return rich.sendSafe(ctx.chat.id, buildCard({ title: "RESEARCH", sections: [{ lines: ["Usage: <code>/research URL or topic</code>"] }] }));
    await handlePrompt(ctx, topic, "RESEARCH");
  });

  bot.command("browser", async (ctx) => {
    const url = String(ctx.match || "").trim();
    if (!url) {
      const hist = browserManager.getHistory(6);
      const lines = hist.length
        ? hist.map((h) => `${VORTEXA_BRAND.symbol} <code>${escapeHtml(truncate(h.url, 55))}</code> — ${escapeHtml(h.mode)}`)
        : ["<i>No browser history yet.</i>"];
      return rich.sendSafe(ctx.chat.id, buildCard({ title: "BROWSER INTELLIGENCE", sections: [{ heading: "RECENT HISTORY", lines }, { lines: ["Usage: <code>/browser https://example.com</code>"] }] }), backHomeBtn());
    }
    const loader = await rich.startLoader(ctx.chat.id, "BROWSER EXTRACT", `Opening ${url}...`);
    const res = await browserManager.extract(url);
    if (!res.ok) return loader.finish(buildCard({ title: "BROWSER ERROR", sections: [{ lines: [`✕ ${escapeHtml(res.error)}`] }] }));
    await loader.finish(
      buildCard({
        title: "PAGE EXTRACTED",
        sections: [
          { lines: [`${VORTEXA_BRAND.symbol} Title: <b>${escapeHtml(res.title || "Untitled")}</b>`, `${VORTEXA_BRAND.symbol} Mode: <code>${res.mode}</code> | Hash: <code>${res.hash}</code>`] },
          { heading: "EXCERPT", html: `<pre><code>${escapeHtml(truncate(res.excerpt, 1500))}</code></pre>` },
        ],
      }),
      backHomeBtn()
    );
  });

  bot.command("terminal", async (ctx) => {
    const command = String(ctx.match || "").trim();
    if (!command) {
      return rich.sendSafe(ctx.chat.id, buildCard({ title: "TERMINAL", sections: [{ lines: ["Usage: <code>/terminal &lt;command&gt;</code>", "Every command requires explicit Owner approval."] }] }), backHomeBtn());
    }
    await handlePrompt(ctx, `Execute this terminal command using run_terminal: ${command}`, "SYSTEM");
  });

  bot.command("files", async (ctx) => {
    const dir = String(ctx.match || ".").trim();
    await handlePrompt(ctx, `List files in directory "${dir}" using list_directory.`, "FILES");
  });

  bot.command("github", async (ctx) => {
    const repo = String(ctx.match || "").trim();
    if (!repo) {
      return rich.sendSafe(ctx.chat.id, buildCard({ title: "GITHUB ANALYZER", sections: [{ lines: ["Usage: <code>/github owner/repo</code>"] }] }), backHomeBtn());
    }
    const loader = await rich.startLoader(ctx.chat.id, "GITHUB ANALYSIS", `Inspecting ${repo}...`);
    const res = await githubAnalyzer.analyzeRepo(repo);
    if (!res.ok) return loader.finish(buildCard({ title: "GITHUB ERROR", sections: [{ lines: [`✕ ${escapeHtml(res.error)}`] }] }));
    const commitLines = (res.recentCommits || []).map((c) => `<code>${c.sha}</code> ${escapeHtml(c.message)}`);
    await loader.finish(
      buildCard({
        title: res.fullName,
        subtitle: res.description,
        sections: [
          {
            lines: [
              `${VORTEXA_BRAND.symbol} Language: <b>${escapeHtml(res.language)}</b> | Stars: <b>${res.stars}</b> | Forks: <b>${res.forks}</b>`,
              `${VORTEXA_BRAND.symbol} Branch: <code>${escapeHtml(res.defaultBranch)}</code> | Open Issues: <b>${res.openIssues}</b>`,
            ],
          },
          { heading: "RECENT COMMITS", lines: commitLines.length ? commitLines : ["<i>None</i>"] },
          { heading: "TOP FILES", lines: [escapeHtml((res.topFiles || []).slice(0, 10).join("  "))] },
        ],
      }),
      backHomeBtn()
    );
  });

  bot.command("monitoring", async (ctx) => {
    const raw = String(ctx.match || "").trim();
    if (raw.toLowerCase().startsWith("ssl ")) {
      const host = raw.slice(4).trim();
      const res = await vpsMonitor.checkSslCert(host);
      if (!res.ok) return rich.sendSafe(ctx.chat.id, buildCard({ title: "SSL CHECK FAILED", sections: [{ lines: [`✕ ${escapeHtml(res.error)}`] }] }));
      return rich.sendSafe(
        ctx.chat.id,
        buildCard({
          title: "SSL CERTIFICATE",
          sections: [
            {
              lines: [
                `${VORTEXA_BRAND.symbol} Host: <code>${escapeHtml(res.host)}</code>`,
                `${VORTEXA_BRAND.symbol} Issuer: <b>${escapeHtml(res.issuer)}</b>`,
                `${VORTEXA_BRAND.symbol} Days Left: <b>${res.warning ? "🟡" : "🟢"} ${res.daysLeft} days</b>`,
              ],
            },
          ],
        }),
        backHomeBtn()
      );
    }
    if (raw.toLowerCase().startsWith("uptime ")) {
      const url = raw.slice(7).trim();
      const res = await vpsMonitor.checkWebsiteUptime(url);
      return rich.sendSafe(
        ctx.chat.id,
        buildCard({
          title: "UPTIME CHECK",
          sections: [
            {
              lines: [
                `${res.up ? "🟢 UP" : "🔴 DOWN"} — <code>${escapeHtml(res.url)}</code>`,
                `${VORTEXA_BRAND.symbol} Status: <code>${res.status || "ERR"}</code> | Latency: <code>${res.latencyMs}ms</code>`,
              ],
            },
          ],
        }),
        backHomeBtn()
      );
    }
    await rich.sendSafe(ctx.chat.id, await renderMonitoringView(), backHomeBtn());
  });

  bot.command("memory", async (ctx) => {
    registerUser(ctx.from);
    const raw = String(ctx.match || "").trim();
    if (!raw) return rich.sendSafe(ctx.chat.id, renderMemoryView(""), backHomeBtn());
    if (raw.toLowerCase().startsWith("save ")) {
      const body = raw.slice(5);
      const sep = body.indexOf("|");
      if (sep === -1) return rich.sendSafe(ctx.chat.id, buildCard({ title: "MEMORY SAVE", sections: [{ lines: ["Format: <code>/memory save key | value</code>"] }] }));
      const saved = memory.save({ key: body.slice(0, sep).trim(), value: body.slice(sep + 1).trim(), category: "user" });
      return rich.sendSafe(ctx.chat.id, buildCard({ title: "MEMORY SAVED", sections: [{ lines: [`✔ <code>${escapeHtml(saved.id)}</code> <b>${escapeHtml(saved.key)}</b>`, escapeHtml(saved.value)] }] }), backHomeBtn());
    }
    if (raw.toLowerCase().startsWith("search ")) return rich.sendSafe(ctx.chat.id, renderMemoryView(raw.slice(7).trim()), backHomeBtn());
    if (raw.toLowerCase().startsWith("forget ")) {
      const target = raw.slice(7).trim();
      const req = approvalEngine.createRequest({
        agent: "MEMORY",
        tool: "memory_forget",
        actionType: "MEMORY DELETE",
        summary: "Delete persistent memory entry",
        detail: `Forget memory: ${target}`,
        risk: "MEDIUM",
        args: { target },
        requestedBy: ctx.from.id,
        chatId: ctx.chat.id,
        executeFn: async () => {
          const removed = memory.forget(target);
          return removed ? { ok: true, removed } : { ok: false, error: `Memory not found: ${target}` };
        },
      });
      const card = buildApprovalCard(req);
      return rich.sendSafe(config.telegram.ownerId || ctx.chat.id, card.html, card.markup);
    }
    return rich.sendSafe(ctx.chat.id, renderMemoryView(raw), backHomeBtn());
  });

  bot.command(["tasks", "scheduler"], async (ctx) => rich.sendSafe(ctx.chat.id, renderTasksView(), backHomeBtn()));
  bot.command("approvals", async (ctx) => rich.sendSafe(ctx.chat.id, renderApprovalsView(), backHomeBtn()));
  bot.command("activity", async (ctx) => rich.sendSafe(ctx.chat.id, renderActivityView(), backHomeBtn()));
  bot.command("cost", async (ctx) => rich.sendSafe(ctx.chat.id, renderCostView(), backHomeBtn()));
  bot.command("skills", async (ctx) => rich.sendSafe(ctx.chat.id, renderSkillsView(), backHomeBtn()));
  bot.command("diagnostics", async (ctx) => {
    const loader = await rich.startLoader(ctx.chat.id, "SELF DIAGNOSTICS", "Checking storage, tools, and connections...");
    const html = await renderDiagnosticsView(true);
    await loader.finish(html, backHomeBtn());
  });

  bot.command("status", async (ctx) => {
    await rich.sendSafe(ctx.chat.id, await renderMonitoringView(), backHomeBtn());
  });

  bot.command("models", async (ctx) => {
    const arg = String(ctx.match || "").trim();
    if (arg) {
      if (!isOwner(ctx.from.id, config.telegram.ownerId)) {
        return rich.sendSafe(ctx.chat.id, buildCard({ title: "ACCESS DENIED", sections: [{ lines: ["🔴 Owner authorization required."] }] }));
      }
      provider.setModel(arg);
      stores.settings.update((s) => ({ ...s, activeModel: arg }));
      return rich.sendSafe(ctx.chat.id, buildCard({ title: "MODEL UPDATED", sections: [{ lines: [`🟢 Model set to <code>${escapeHtml(arg)}</code>`] }] }), backHomeBtn());
    }
    const { html, markup } = renderModelsMenu();
    await rich.sendSafe(ctx.chat.id, html, markup);
  });

  bot.command("hourlyreport", async (ctx) => {
    if (!isOwner(ctx.from?.id, config.telegram.ownerId)) return;
    const arg = String(ctx.match || "").trim().toLowerCase();
    if (arg === "on" || arg === "off") {
      const enabled = arg === "on";
      stores.settings.update((s) => ({ ...s, hourlyReportEnabled: enabled }));
      await rich.sendSafe(
        ctx.chat.id,
        buildCard({
          title: "HOURLY VPS REPORT",
          rows: [["Status Jadwal", enabled ? "🟢 AKTIF (tiap 1 jam)" : "🔴 NONAKTIF"]],
        })
      );
      return;
    }
    const snap = await vpsMonitor.getSnapshot();
    const enabled = getSettings().hourlyReportEnabled !== false;
    const tz = config.system.timezone || "Asia/Jakarta";
    const stamp = new Date().toLocaleString("id-ID", { timeZone: tz });
    const upMin = Math.floor(process.uptime() / 60);
    const html = buildCard({
      title: "VPS STATUS REPORT (NOW)",
      subtitle: `Jadwal 1 Jam: ${enabled ? "AKTIF" : "NONAKTIF"} • ${stamp}`,
      rows: [
        ["Status Bot", "🟢 ONLINE (Aktif)"],
        ["Bot Uptime", `${Math.floor(upMin / 60)}j ${upMin % 60}m (PID ${process.pid})`],
        ["Host", snap.hostname],
        ["OS / Platform", snap.platform],
        ["CPU", `${snap.cpus} cores (Load: ${snap.loadAvg.join(", ")})`],
        ["RAM", `${snap.memoryUsedGb} / ${snap.memoryTotalGb} GB (${snap.memoryPct}%)`],
        ["Disk (/)", snap.disk],
        ["Process RSS", `${snap.processRssMb} MB`],
        ["OS Uptime", `${snap.osUptimeHours} jam`],
        ["Network", snap.networkInterfaces.join(", ") || "loopback"],
      ],
      details: { summary: "Kontrol Jadwal", lines: ["<code>/hourlyreport on</code> — aktifkan tiap 1 jam", "<code>/hourlyreport off</code> — matikan laporan otomatis"] },
    });
    await rich.sendSafe(ctx.chat.id, html, backHomeBtn());
  });

  bot.command("codingtools", async (ctx) => {
    const { html, markup } = renderCodingToolsMenu();
    await rich.sendSafe(ctx.chat.id, html, markup);
  });

  bot.command("settings", async (ctx) => {
    if (!isOwner(ctx.from.id, config.telegram.ownerId)) {
      return rich.sendSafe(ctx.chat.id, buildCard({ title: "ACCESS DENIED", sections: [{ lines: ["🔴 Owner authorization required."] }] }));
    }
    const { html, markup } = renderSettingsView();
    await rich.sendSafe(ctx.chat.id, html, markup);
  });

  bot.command("cancel", async (ctx) => {
    const cancelled = taskTracker.cancelUserTask(ctx.from.id);
    await rich.sendSafe(ctx.chat.id, buildCard({ title: "TASK CANCELLATION", sections: [{ lines: [cancelled ? "🟢 Active task cancelled." : "✦ No running task."] }] }));
  });

  // ─── Multimodal Input Handlers (Safe — NEVER auto-authorizes approvals) ───
  bot.on("message:voice", async (ctx) => {
    await rich.sendSafe(
      ctx.chat.id,
      buildCard({
        title: "VOICE INPUT RECEIVED",
        sections: [
          {
            lines: [
              `Duration: <code>${ctx.message.voice.duration}s</code>`,
              "Voice transcription requires an STT endpoint (e.g. OpenAI Whisper / Groq Whisper) configured via your provider.",
              "<i>Security: Voice input is never accepted as Owner approval authorization.</i>",
            ],
          },
        ],
      })
    );
  });

  bot.on("message:document", async (ctx) => {
    const doc = ctx.message.document;
    const caption = String(ctx.message.caption || "").trim();
    await rich.sendSafe(
      ctx.chat.id,
      buildCard({
        title: "DOCUMENT RECEIVED",
        sections: [
          {
            lines: [
              `File: <code>${escapeHtml(doc.file_name || "unknown")}</code> (${Math.round((doc.file_size || 0) / 1024)} KB)`,
              caption ? `Note: ${escapeHtml(caption)}` : "Save to Knowledge Vault via <code>/memory save title | content</code>.",
            ],
          },
        ],
      })
    );
  });

  // ─── Inline Callback Handler ──────────────────────────────────────────────
  bot.on("callback_query:data", async (ctx) => {
    const data = ctx.callbackQuery.data || "";
    const fromId = ctx.from.id;
    const chatId = ctx.chat?.id;
    const msgId = ctx.callbackQuery.message?.message_id;

    if (data.startsWith("appr:details:")) {
      const id = data.slice("appr:details:".length);
      const rec = approvalEngine.getById(id);
      if (!rec) {
        return ctx.answerCallbackQuery({ text: "Approval record not found.", show_alert: true });
      }
      await ctx.answerCallbackQuery();
      return rich.sendSafe(
        chatId,
        buildCard({
          title: "APPROVAL FULL DETAILS",
          sections: [
            {
              lines: [
                `ID: <code>${escapeHtml(rec.id)}</code>`,
                `Code: <code>${escapeHtml(rec.code)}</code>`,
                `Agent: <b>${escapeHtml(rec.agent)}</b> | Tool: <code>${escapeHtml(rec.tool)}</code>`,
                `Risk: <b>${escapeHtml(rec.risk)}</b> | Status: <b>${escapeHtml(rec.status)}</b>`,
                `Requested: <code>${escapeHtml(rec.createdAt)}</code>`,
                `Expires: <code>${escapeHtml(rec.expiresAt)}</code>`,
              ],
            },
            { heading: "PAYLOAD", html: `<pre><code>${escapeHtml(truncate(JSON.stringify(rec.args, null, 2), 1800))}</code></pre>` },
          ],
        })
      );
    }

    if (data.startsWith("appr:")) {
      const [, decisionRaw, approvalId, code] = data.split(":");
      const decision = decisionRaw === "allow" ? "ALLOW" : "DENY";

      if (!isOwner(fromId, config.telegram.ownerId)) {
        await ctx.answerCallbackQuery({ text: "UNAUTHORIZED: Owner ID required.", show_alert: true });
        logger?.audit("UNAUTHORIZED_CALLBACK", { fromId, data });
        return;
      }

      await ctx.answerCallbackQuery({ text: decision === "ALLOW" ? "Authorizing..." : "Denying..." });

      const outcome = await approvalEngine.resolveDecision({
        id: approvalId,
        code,
        decision,
        actorId: fromId,
        ownerId: config.telegram.ownerId,
      });

      if (!outcome.ok) {
        return rich.editSafe(chatId, msgId, buildCard({ title: "APPROVAL REJECTED", sections: [{ lines: [`🔴 ${escapeHtml(outcome.message)}`] }] }));
      }

      const rec = outcome.record;
      activityTimeline.logEvent("approval", {
        phase: outcome.status,
        agent: rec.agent,
        detail: `${rec.tool} (${rec.code})`,
        status: outcome.status === "EXECUTED" ? "OK" : "ERROR",
      });

      const resultBlock = outcome.execution
        ? `<pre><code>${escapeHtml(truncate(JSON.stringify(outcome.execution, null, 2), 1800))}</code></pre>`
        : "";

      const statusEmoji =
        outcome.status === "EXECUTED" ? "🟢 EXECUTED" : outcome.status === "DENIED" ? "🔴 DENIED" : "🟡 FAILED EXECUTION";

      return rich.editSafe(
        chatId,
        msgId,
        buildCard({
          title: `APPROVAL ${statusEmoji}`,
          sections: [
            {
              lines: [
                `${VORTEXA_BRAND.symbol} Agent: <b>${escapeHtml(rec.agent)}</b>`,
                `${VORTEXA_BRAND.symbol} Action: <b>${escapeHtml(rec.actionType)}</b>`,
                `${VORTEXA_BRAND.symbol} Code: <code>${escapeHtml(rec.code)}</code>`,
              ],
            },
            ...(resultBlock ? [{ heading: "EXECUTION RESULT", html: resultBlock }] : []),
          ],
        })
      );
    }

    await ctx.answerCallbackQuery().catch(() => {});

    if (data === "menu:home") {
      const { html, markup } = renderControlCenter(ctx.from);
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data === "menu:agents") {
      const { html, markup } = renderAgentsMenu();
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data === "menu:memory") {
      await rich.editSafe(chatId, msgId, renderMemoryView(""), backHomeBtn());
    } else if (data === "menu:tasks") {
      await rich.editSafe(chatId, msgId, renderTasksView(), backHomeBtn());
    } else if (data === "menu:approvals") {
      await rich.editSafe(chatId, msgId, renderApprovalsView(), backHomeBtn());
    } else if (data === "menu:monitoring") {
      await rich.editSafe(chatId, msgId, await renderMonitoringView(), backHomeBtn());
    } else if (data === "menu:cost") {
      await rich.editSafe(chatId, msgId, renderCostView(), backHomeBtn());
    } else if (data === "menu:skills") {
      await rich.editSafe(chatId, msgId, renderSkillsView(), backHomeBtn());
    } else if (data === "menu:diagnostics") {
      await rich.editSafe(chatId, msgId, await renderDiagnosticsView(false), backHomeBtn());
    } else if (data === "menu:chat") {
      await rich.editSafe(chatId, msgId, buildCard({ title: "AI CHAT", sections: [{ lines: ["Send any message or use <code>/chat &lt;prompt&gt;</code>."] }] }), backHomeBtn());
    } else if (data === "menu:research") {
      await rich.editSafe(chatId, msgId, buildCard({ title: "DEEP RESEARCH", sections: [{ lines: ["Use <code>/research &lt;topic or URL&gt;</code>."] }] }), backHomeBtn());
    } else if (data === "menu:browser") {
      await rich.editSafe(chatId, msgId, buildCard({ title: "BROWSER INTELLIGENCE", sections: [{ lines: ["Use <code>/browser https://example.com</code>."] }] }), backHomeBtn());
    } else if (data === "menu:terminal") {
      await rich.editSafe(chatId, msgId, buildCard({ title: "TERMINAL", sections: [{ lines: ["Use <code>/terminal &lt;command&gt;</code> (Owner approval required)."] }] }), backHomeBtn());
    } else if (data === "menu:files") {
      await rich.editSafe(chatId, msgId, buildCard({ title: "FILE MANAGER", sections: [{ lines: ["Use <code>/files [path]</code>."] }] }), backHomeBtn());
    } else if (data === "menu:coding_tools") {
      const { html, markup } = renderCodingToolsMenu();
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data.startsWith("coding:dev:")) {
      const pageNum = parseInt(data.split(":")[2], 10) || 1;
      const { html, markup } = renderCategoryToolsPage("dev", pageNum);
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data.startsWith("coding:ui:")) {
      const pageNum = parseInt(data.split(":")[2], 10) || 1;
      const { html, markup } = renderCategoryToolsPage("ui", pageNum);
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data.startsWith("coding:agents:")) {
      const { html, markup } = renderCategoryToolsPage("agents", 1);
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data.startsWith("coding:install:")) {
      if (!isOwner(fromId, config.telegram.ownerId)) {
        await rich.sendSafe(
          chatId,
          buildCard({
            title: "ACCESS DENIED",
            sections: [{ lines: ["🔴 Hanya Owner yang dapat meminta instalasi coding tools."] }],
          })
        );
        return;
      }
      const toolId = data.slice("coding:install:".length);
      const tool = getCodingToolById(toolId);
      if (!tool) {
        await rich.sendSafe(
          chatId,
          buildCard({ title: "NOT FOUND", sections: [{ lines: ["Tool tidak ditemukan di katalog."] }] })
        );
        return;
      }
      const req = approvalEngine.createRequest({
        agent: "CODING",
        tool: "run_terminal",
        actionType: `INSTALL ${tool.name.toUpperCase()}`,
        detail: `Repo: ${tool.url}\nCommand: ${tool.installCmd}`,
        risk: "MEDIUM",
        args: { command: tool.installCmd },
        requestedBy: String(fromId),
        chatId: String(chatId),
        executeFn: async () => agentEngine.tools.run("run_terminal", { command: tool.installCmd }, { userId: String(fromId), chatId: String(chatId) }),
      });
      const card = buildApprovalCard(req);
      await rich.sendSafe(config.telegram.ownerId, card.html, card.markup);
    } else if (data === "menu:settings") {
      if (!isOwner(fromId, config.telegram.ownerId)) return;
      const { html, markup } = renderSettingsView();
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data.startsWith("agent:set:")) {
      const profile = getAgentProfile(data.split(":")[2]);
      stores.settings.update((s) => ({ ...s, activeAgent: profile.id }));
      const { html, markup } = renderAgentsMenu();
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data.startsWith("model:set:")) {
      if (!isOwner(fromId, config.telegram.ownerId)) return;
      const model = data.slice("model:set:".length);
      provider.setModel(model);
      stores.settings.update((s) => ({ ...s, activeModel: model }));
      const { html, markup } = renderModelsMenu();
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data.startsWith("setting:toggle:")) {
      if (!isOwner(fromId, config.telegram.ownerId)) return;
      const key = data.split(":")[2];
      stores.settings.update((s) => ({ ...s, [key]: !(s[key] !== false) }));
      const updated = stores.settings.read();
      if (key === "customEmojisEnabled") emojify.enabled = updated.customEmojisEnabled !== false;
      if (key === "memoryEnabled") config.memory.enabled = updated.memoryEnabled !== false;
      const { html, markup } = renderSettingsView();
      await rich.editSafe(chatId, msgId, html, markup);
    } else if (data === "setting:cycle:personality") {
      if (!isOwner(fromId, config.telegram.ownerId)) return;
      const keys = Object.keys(PERSONALITIES);
      const cur = getSettings().personality || "professional";
      const next = keys[(keys.indexOf(cur) + 1) % keys.length];
      stores.settings.update((s) => ({ ...s, personality: next }));
      const { html, markup } = renderSettingsView();
      await rich.editSafe(chatId, msgId, html, markup);
    }
  });

  // ─── Natural Language Message Handler ─────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    const text = String(ctx.message.text || "").trim();
    if (!text || text.startsWith("/")) return;
    await handlePrompt(ctx, text);
  });

  return { bot, rich, emojify };
}
