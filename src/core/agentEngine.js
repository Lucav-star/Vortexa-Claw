/**
 * VORTEXA CLAW — Core Autonomous AI Agent Engine (Expanded)
 * Supports smart model routing, customizable personalities, cost tracking,
 * real-time activity timeline logging, and strict approval interception.
 */
import { getAgentProfile } from "../agents/agentRegistry.js";
import { selectSmartModel, getPersonalityInstruction } from "./modelRouter.js";
import { isOwner } from "./security.js";

export class AgentEngine {
  constructor({
    config,
    provider,
    tools,
    approvalEngine,
    memory,
    usersStore,
    taskTracker,
    costTracker = null,
    activityTimeline = null,
    settingsStore = null,
    logger,
  }) {
    this.config = config;
    this.provider = provider;
    this.tools = tools;
    this.approvalEngine = approvalEngine;
    this.memory = memory;
    this.usersStore = usersStore;
    this.taskTracker = taskTracker;
    this.costTracker = costTracker;
    this.activityTimeline = activityTimeline;
    this.settingsStore = settingsStore;
    this.logger = logger;
  }

  _getUserHistory(userId) {
    const db = this.usersStore.read();
    const u = db.users?.[String(userId)];
    return Array.isArray(u?.history) ? u.history : [];
  }

  _saveUserHistory(userId, history, meta = {}) {
    const maxLen = Number(this.config.system.maxHistoryPerUser || 30);
    this.usersStore.update((db) => {
      if (!db.users) db.users = {};
      const key = String(userId);
      const existing = db.users[key] || { id: key, createdAt: new Date().toISOString() };
      db.users[key] = {
        ...existing,
        ...meta,
        history: history.slice(-maxLen),
        lastActiveAt: new Date().toISOString(),
      };
      return db;
    });
  }

  clearHistory(userId) {
    this.usersStore.update((db) => {
      const key = String(userId);
      if (db.users?.[key]) db.users[key].history = [];
      return db;
    });
  }

  _buildSystemMessage(agentProfile, userId) {
    const settings = this.settingsStore?.read?.() || {};
    const memEnabled = settings.memoryEnabled !== false && this.config.memory?.enabled !== false;
    const memSnippet = memEnabled
      ? this.memory.getContextSnippet(this.config.memory?.autoContextLimit || 12)
      : "Memory disabled.";
    const personality = getPersonalityInstruction(settings.personality || "professional");
    const ownerFlag = isOwner(userId, this.config.telegram.ownerId);

    return `${agentProfile.systemPrompt}

IDENTITY: ${this.config.system.agentName || "VORTEXA CLAW"}
ACTIVE AGENT: ${agentProfile.name} (${agentProfile.role})
PERSONALITY: ${personality}
TIMEZONE: ${this.config.system.timezone || "Asia/Jakarta"}
USER AUTHORIZATION: ${ownerFlag ? "OWNER (verified Telegram ID)" : "STANDARD USER (read-only; cannot authorize approvals)"}
LANGUAGE: Respond in the same language the user writes in (default: ${this.config.system.language || "en"}).
FORMATTING: Keep answers clear, concise, and structured. NEVER use Markdown blockquotes (>). Never print secrets or tokens.

PERSISTENT MEMORY:
${memSnippet}`;
  }

  async runTurn({
    userId,
    chatId,
    username = "",
    firstName = "",
    prompt,
    agentId = "MAIN",
    onProgress = async () => {},
    onApprovalRequired = async () => {},
  }) {
    const agentProfile = getAgentProfile(agentId);
    const { id: taskId, signal } = this.taskTracker.startTask({
      userId,
      chatId,
      agent: agentProfile.id,
      prompt,
    });

    const settings = this.settingsStore?.read?.() || {};
    const originalModel = this.provider.model;
    const routedModel = settings.smartRoutingEnabled
      ? selectSmartModel({
          prompt,
          agentId: agentProfile.id,
          providerId: this.config.ai.provider,
          fallbackModel: originalModel,
        })
      : originalModel;

    const recordTimeline = (phase, detail, status = "OK") => {
      this.activityTimeline?.logEvent(taskId, { phase, agent: agentProfile.id, detail, status });
      this.taskTracker.addStep(taskId, phase, detail);
    };

    const history = this._getUserHistory(userId);
    const messages = [
      { role: "system", content: this._buildSystemMessage(agentProfile, userId) },
      ...history.slice(-12),
      { role: "user", content: prompt },
    ];

    const availableTools = this.tools.toOpenAITools(agentProfile.allowedTools);
    const maxIterations = Number(this.config.ai.maxToolIterations || 8);
    const toolsUsed = [];
    const pendingApprovals = [];

    try {
      await onProgress("PLANNING", `Analyzing with ${agentProfile.name} (${routedModel})...`);
      recordTimeline("PLANNING", `Task received by ${agentProfile.id} using ${routedModel}`);

      let finalText = "";

      for (let step = 1; step <= maxIterations; step++) {
        if (signal.aborted) throw new Error("Task cancelled by user.");

        await onProgress("THINKING", `Reasoning step ${step}/${maxIterations}...`);
        // Temporarily apply routed model for this call
        const prevModel = this.provider.model;
        this.provider.setModel(routedModel);
        let aiRes;
        try {
          aiRes = await this.provider.chat({
            messages,
            tools: availableTools,
            toolChoice: "auto",
            signal,
          });
        } finally {
          this.provider.setModel(prevModel);
        }

        if (aiRes.usage && this.costTracker) {
          this.costTracker.recordUsage({
            provider: this.config.ai.provider,
            model: aiRes.model || routedModel,
            agent: agentProfile.id,
            usage: aiRes.usage,
          });
        }

        const msg = aiRes.message;
        const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];

        if (!toolCalls.length) {
          finalText = String(msg.content || "").trim() || "No response generated.";
          recordTimeline("REPORTING", "Final response generated");
          break;
        }

        messages.push({ role: "assistant", content: msg.content || null, tool_calls: toolCalls });

        for (const call of toolCalls) {
          const fnName = call.function?.name;
          let args = {};
          try {
            args = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
          } catch {
            args = {};
          }

          const tool = this.tools.get(fnName);
          if (!tool || !agentProfile.allowedTools.includes(fnName)) {
            messages.push({
              role: "tool",
              tool_call_id: call.id,
              content: JSON.stringify({
                ok: false,
                error: `Tool "${fnName}" is not permitted for ${agentProfile.name}.`,
              }),
            });
            continue;
          }

          if (tool.requiresApproval) {
            const assessment = typeof tool.assess === "function" ? tool.assess(args) : { blocked: false, risk: "HIGH" };
            if (assessment.blocked) {
              recordTimeline("BLOCKED", `${fnName}: ${assessment.reason}`, "BLOCKED");
              messages.push({
                role: "tool",
                tool_call_id: call.id,
                content: JSON.stringify({ ok: false, blocked: true, error: assessment.reason }),
              });
              continue;
            }

            const detail = typeof tool.summarize === "function" ? tool.summarize(args) : JSON.stringify(args);
            const approval = this.approvalEngine.createRequest({
              agent: agentProfile.id,
              tool: fnName,
              actionType: tool.actionType || fnName.toUpperCase(),
              summary: tool.description,
              detail,
              risk: assessment.risk || "HIGH",
              args,
              requestedBy: userId,
              chatId,
              executeFn: async () => tool.execute(args, { userId, chatId, agent: agentProfile.id }),
            });

            pendingApprovals.push(approval);
            toolsUsed.push({ name: fnName, status: "AWAITING_APPROVAL", approvalId: approval.id });
            recordTimeline("APPROVAL_REQUESTED", `${fnName} (${approval.code})`, "PENDING");

            await onProgress("APPROVAL", `Requesting Owner authorization (${approval.code})...`);
            await onApprovalRequired(approval);

            messages.push({
              role: "tool",
              tool_call_id: call.id,
              content: JSON.stringify({
                ok: false,
                status: "PENDING_OWNER_APPROVAL",
                approvalId: approval.id,
                verificationCode: approval.code,
                note: "Action has NOT been executed yet. Awaiting explicit Owner ALLOW/DENY.",
              }),
            });
            continue;
          }

          await onProgress("EXECUTING", `Running ${fnName}...`);
          recordTimeline("EXECUTING", fnName);

          let result;
          try {
            result = await tool.execute(args, { userId, chatId, agent: agentProfile.id });
          } catch (err) {
            result = { ok: false, error: err?.message || String(err) };
          }

          const ok = result?.ok !== false;
          toolsUsed.push({ name: fnName, status: ok ? "OK" : "FAILED" });
          await onProgress("VERIFYING", `Verifying ${fnName} output...`);
          recordTimeline("VERIFYING", `${fnName}: ${ok ? "OK" : "FAILED"}`, ok ? "OK" : "ERROR");

          messages.push({
            role: "tool",
            tool_call_id: call.id,
            content: JSON.stringify(result),
          });
        }

        if (step === maxIterations && !finalText) {
          finalText = pendingApprovals.length
            ? "Execution paused while waiting for Owner approval on the pending action(s) above."
            : "Reached maximum planning steps before completing the response.";
        }
      }

      const newHistory = [
        ...history,
        { role: "user", content: prompt },
        { role: "assistant", content: finalText },
      ];
      this._saveUserHistory(userId, newHistory, { username, firstName });

      this.taskTracker.finishTask(
        taskId,
        userId,
        pendingApprovals.length ? "AWAITING_APPROVAL" : "COMPLETED"
      );

      return { reply: finalText, taskId, pendingApprovals, toolsUsed, agent: agentProfile, model: routedModel };
    } catch (err) {
      const status = /cancel/i.test(err.message) ? "CANCELLED" : "FAILED";
      recordTimeline("ERROR", err.message, "ERROR");
      this.taskTracker.finishTask(taskId, userId, status, err.message);
      throw err;
    }
  }
}
