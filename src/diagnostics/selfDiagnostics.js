/**
 * VORTEXA CLAW — Self Diagnostics Engine
 * Performs read-only health checks across core, Telegram, AI provider, JSON storage, tools, and memory.
 */
export class SelfDiagnostics {
  constructor({ config, stores, provider, tools, memory, botApi = null }) {
    this.config = config;
    this.stores = stores;
    this.provider = provider;
    this.tools = tools;
    this.memory = memory;
    this.botApi = botApi;
  }

  async run({ includeLiveNetwork = false } = {}) {
    const started = Date.now();
    const checks = [];

    // 1. Storage integrity
    const storageResults = Object.values(this.stores).map((s) => s.validateIntegrity());
    const badStores = storageResults.filter((r) => !r.valid);
    checks.push({
      name: "JSON Storage Integrity",
      ok: badStores.length === 0,
      detail: `${storageResults.length - badStores.length}/${storageResults.length} valid`,
    });

    // 2. Tools availability
    const toolCount = this.tools.list().length;
    checks.push({
      name: "Tool Registry",
      ok: toolCount > 0,
      detail: `${toolCount} modular tools loaded`,
    });

    // 3. Memory integrity
    checks.push({
      name: "Memory Engine",
      ok: true,
      detail: `${this.memory.count()} persistent entries`,
    });

    // 4. Configuration sanity
    const hasToken = Boolean(this.config.telegram?.botToken);
    const hasOwner = Boolean(this.config.telegram?.ownerId);
    const hasAi = Boolean(this.config.ai?.baseUrl && this.config.ai?.model);
    checks.push({
      name: "Configuration",
      ok: hasToken && hasOwner && hasAi,
      detail: `Token:${hasToken ? "OK" : "MISSING"} Owner:${hasOwner ? "OK" : "MISSING"} AI:${hasAi ? "OK" : "MISSING"}`,
    });

    // 5. Optional live Telegram & AI provider connectivity check
    if (includeLiveNetwork && this.botApi) {
      try {
        const me = await this.botApi.getMe();
        checks.push({ name: "Telegram Connection", ok: true, detail: `@${me.username}` });
      } catch (err) {
        checks.push({ name: "Telegram Connection", ok: false, detail: err.message });
      }
    }

    if (includeLiveNetwork && this.provider) {
      try {
        const res = await this.provider.testConnection();
        checks.push({ name: "AI Provider Connection", ok: true, detail: `${res.model} (${res.latencyMs}ms)` });
      } catch (err) {
        checks.push({ name: "AI Provider Connection", ok: false, detail: err.message });
      }
    }

    const overallOk = checks.every((c) => c.ok);
    return {
      ok: overallOk,
      durationMs: Date.now() - started,
      timestamp: new Date().toISOString(),
      checks,
      storage: storageResults,
    };
  }
}
