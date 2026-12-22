/**
 * VORTEXA CLAW — Smart API Cost & Token Tracker
 * Tracks token consumption, estimated USD costs, daily/monthly stats, and budget alerts.
 */
const MODEL_PRICING_PER_1M = {
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "gpt-4o": { input: 2.5, output: 10.0 },
  "gpt-4.1-mini": { input: 0.4, output: 1.6 },
  "gpt-4.1": { input: 2.0, output: 8.0 },
  "gemini-2.5-flash": { input: 0.15, output: 0.6 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "gemini-2.0-flash": { input: 0.1, output: 0.4 },
  "deepseek-chat": { input: 0.27, output: 1.1 },
  "deepseek-reasoner": { input: 0.55, output: 2.19 },
  "llama-3.3-70b-versatile": { input: 0.59, output: 0.79 },
  "llama-3.1-8b-instant": { input: 0.05, output: 0.08 },
};

export function estimateCostUsd(model, promptTokens = 0, completionTokens = 0) {
  const key = String(model || "").toLowerCase().split("/").pop();
  const pricing = MODEL_PRICING_PER_1M[key] || { input: 0.5, output: 1.5 };
  return (
    (Number(promptTokens) / 1_000_000) * pricing.input +
    (Number(completionTokens) / 1_000_000) * pricing.output
  );
}

export class CostTracker {
  constructor({ store, settingsStore, logger = null, onBudgetAlert = null }) {
    this.store = store;
    this.settingsStore = settingsStore;
    this.logger = logger;
    this.onBudgetAlert = onBudgetAlert;
  }

  recordUsage({ provider, model, agent = "MAIN", usage = null }) {
    const promptTokens = Number(usage?.prompt_tokens || 0);
    const completionTokens = Number(usage?.completion_tokens || 0);
    const totalTokens = Number(usage?.total_tokens || promptTokens + completionTokens);
    const costUsd = estimateCostUsd(model, promptTokens, completionTokens);
    const now = new Date();
    const dayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);

    let monthTotal = 0;

    this.store.update((db) => {
      if (!Array.isArray(db.records)) db.records = [];
      if (!db.daily) db.daily = {};
      if (!db.monthly) db.monthly = {};
      if (!db.totals) db.totals = { calls: 0, promptTokens: 0, completionTokens: 0, costUsd: 0 };

      db.records.unshift({
        ts: now.toISOString(),
        provider: String(provider || "unknown"),
        model: String(model || "unknown"),
        agent: String(agent || "MAIN"),
        promptTokens,
        completionTokens,
        totalTokens,
        costUsd,
      });
      if (db.records.length > 500) db.records = db.records.slice(0, 500);

      if (!db.daily[dayKey]) db.daily[dayKey] = { calls: 0, tokens: 0, costUsd: 0 };
      db.daily[dayKey].calls += 1;
      db.daily[dayKey].tokens += totalTokens;
      db.daily[dayKey].costUsd += costUsd;

      if (!db.monthly[monthKey]) db.monthly[monthKey] = { calls: 0, tokens: 0, costUsd: 0 };
      db.monthly[monthKey].calls += 1;
      db.monthly[monthKey].tokens += totalTokens;
      db.monthly[monthKey].costUsd += costUsd;
      monthTotal = db.monthly[monthKey].costUsd;

      db.totals.calls += 1;
      db.totals.promptTokens += promptTokens;
      db.totals.completionTokens += completionTokens;
      db.totals.costUsd += costUsd;

      return db;
    });

    const budget = Number(this.settingsStore?.read?.()?.monthlyBudgetUsd || 25);
    if (budget > 0 && monthTotal >= budget * 0.8 && typeof this.onBudgetAlert === "function") {
      this.onBudgetAlert({ monthKey, monthTotal, budget }).catch?.(() => {});
    }

    return { promptTokens, completionTokens, totalTokens, costUsd };
  }

  getSummary() {
    const db = this.store.read();
    const now = new Date();
    const dayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);
    const byModel = {};

    for (const r of db.records || []) {
      if (!byModel[r.model]) byModel[r.model] = { calls: 0, tokens: 0, costUsd: 0 };
      byModel[r.model].calls += 1;
      byModel[r.model].tokens += r.totalTokens || 0;
      byModel[r.model].costUsd += r.costUsd || 0;
    }

    return {
      today: db.daily?.[dayKey] || { calls: 0, tokens: 0, costUsd: 0 },
      month: db.monthly?.[monthKey] || { calls: 0, tokens: 0, costUsd: 0 },
      totals: db.totals || { calls: 0, promptTokens: 0, completionTokens: 0, costUsd: 0 },
      budgetUsd: Number(this.settingsStore?.read?.()?.monthlyBudgetUsd || 25),
      byModel,
    };
  }
}
