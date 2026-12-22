/**
 * VORTEXA CLAW — OpenAI-Compatible Multi-Provider Registry & Client
 * Supports OpenAI, Google Gemini, DeepSeek, OpenRouter, Groq, and Custom endpoints.
 */
export const AI_PROVIDERS = {
  openai: {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    suggestedModels: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1"],
  },
  gemini: {
    id: "gemini",
    name: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-2.5-flash",
    suggestedModels: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    suggestedModels: ["deepseek-chat", "deepseek-reasoner"],
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    suggestedModels: [
      "openai/gpt-4o-mini",
      "anthropic/claude-3.5-sonnet",
      "google/gemini-2.5-flash",
      "deepseek/deepseek-chat",
    ],
  },
  groq: {
    id: "groq",
    name: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
    suggestedModels: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "qwen-qwq-32b"],
  },
  custom: {
    id: "custom",
    name: "Custom / API Key Beli (OpenAI-Compatible)",
    baseUrl: "http://localhost:11434/v1",
    defaultModel: "gpt-4o-mini",
    suggestedModels: [
      "gpt-4o-mini",
      "gpt-4o",
      "claude-3.5-sonnet",
      "gemini-2.5-flash",
      "deepseek-chat",
      "llama3.2",
    ],
  },
};


/**
 * Guess candidate providers ordered by well-known API key prefixes.
 * Returns an ordered array of provider IDs from AI_PROVIDERS.
 */
export function detectProviderFromKey(apiKey = "") {
  const key = String(apiKey || "").trim();
  if (/^AIza[A-Za-z0-9_-]{10,}/.test(key)) return ["gemini"];
  if (/^gsk_[A-Za-z0-9_-]{10,}/.test(key)) return ["groq"];
  if (/^sk-or-[A-Za-z0-9_-]{10,}/.test(key)) return ["openrouter"];
  if (/^sk-(proj|svcacct)-[A-Za-z0-9_-]{10,}/.test(key)) return ["openai"];
  if (/^sk-[A-Za-z0-9_-]{10,}/.test(key)) return ["openai", "deepseek", "openrouter"];
  return ["openai", "openrouter", "groq", "gemini", "deepseek"];
}

function pickBestChatModel(providerMeta, modelIds = []) {
  const ids = modelIds.filter((id) => typeof id === "string" && id.trim().length > 0);
  if (ids.length === 0) return providerMeta.defaultModel;

  // Prefer provider's default or suggested models if available
  for (const preferred of [providerMeta.defaultModel, ...(providerMeta.suggestedModels || [])]) {
    const exact = ids.find((m) => m === preferred || m.endsWith(`/${preferred}`));
    if (exact) return exact;
  }

  // Otherwise pick the first likely chat/text model
  const nonChat = /embedding|whisper|tts|dall-e|moderation|audio|image|rerank|babbage|davinci/i;
  const chatCandidate = ids.find((m) => !nonChat.test(m));
  return chatCandidate || ids[0];
}

/**
 * Probe candidate provider `/models` endpoints using only an API key
 * (and optional custom baseUrl) to auto-detect provider, baseUrl, and best model.
 */
export async function autoDetectFromApiKey(apiKey, { baseUrl = null, timeoutMs = 7000 } = {}) {
  const key = String(apiKey || "").trim();
  const candidates = baseUrl
    ? [{ id: "custom", name: "Custom / API Key Beli (OpenAI-Compatible)", baseUrl: String(baseUrl).replace(/\/+$/, ""), defaultModel: "gpt-4o-mini", suggestedModels: AI_PROVIDERS.custom.suggestedModels }]
    : detectProviderFromKey(key).map((id) => AI_PROVIDERS[id]).filter(Boolean);

  let lastError = "No matching endpoint responded.";

  for (const prov of candidates) {
    const endpoint = `${prov.baseUrl.replace(/\/+$/, "")}/models`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = {};
      if (key) headers.Authorization = `Bearer ${key}`;
      const res = await fetch(endpoint, { method: "GET", headers, signal: controller.signal });
      if (!res.ok) {
        lastError = `${prov.name}: HTTP ${res.status}`;
        continue;
      }
      const data = await res.json();
      const rawList = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : [];
      const modelIds = rawList.map((m) => (typeof m === "string" ? m : m?.id || m?.name || "")).filter(Boolean);
      const model = pickBestChatModel(prov, modelIds);
      return {
        detected: true,
        provider: prov.id,
        providerName: prov.name,
        baseUrl: prov.baseUrl.replace(/\/+$/, ""),
        model,
        availableModels: modelIds.slice(0, 20),
      };
    } catch (err) {
      lastError = `${prov.name}: ${err?.name === "AbortError" ? "timeout" : err.message}`;
    } finally {
      clearTimeout(timer);
    }
  }

  const fallback = candidates[0] || AI_PROVIDERS.openai;
  return {
    detected: false,
    provider: fallback.id,
    providerName: fallback.name,
    baseUrl: fallback.baseUrl.replace(/\/+$/, ""),
    model: fallback.defaultModel,
    availableModels: fallback.suggestedModels || [],
    reason: lastError,
  };
}

export class OpenAICompatibleProvider {
  constructor({ apiKey, baseUrl, model, temperature = 0.3, maxTokens = 2048, timeoutMs = 60000, logger = null }) {
    this.apiKey = String(apiKey || "").trim();
    const rawUrl = String(baseUrl || "").trim();
    this.baseUrl = rawUrl && rawUrl.toLowerCase() !== "auto" ? rawUrl.replace(/\/+$/, "") : "auto";
    const rawModel = String(model || "").trim();
    this.model = rawModel && rawModel.toLowerCase() !== "auto" ? rawModel : "auto";
    this.temperature = Number(temperature ?? 0.3);
    this.maxTokens = Number(maxTokens ?? 2048);
    this.timeoutMs = Number(timeoutMs ?? 60000);
    this.logger = logger;
  }

  setModel(modelName) {
    this.model = String(modelName || this.model).trim();
    return this.model;
  }

  async chat({ messages, tools = null, toolChoice = "auto", signal = null }) {
    if (this.baseUrl === "auto" || this.model === "auto") {
      const detected = await autoDetectFromApiKey(this.apiKey, {
        baseUrl: this.baseUrl !== "auto" ? this.baseUrl : null,
      });
      if (this.baseUrl === "auto") this.baseUrl = detected.baseUrl;
      if (this.model === "auto") this.model = detected.model;
      this.logger?.info?.("Provider", `Auto-detected ${detected.providerName} • model ${this.model}`);
    }

    if (!this.apiKey && !/localhost|127\.0\.0\.1/.test(this.baseUrl)) {
      throw new Error("AI API key is missing. Run `npm run setup` to configure.");
    }

    const endpoint = `${this.baseUrl}/chat/completions`;
    const body = {
      model: this.model,
      messages,
      temperature: this.temperature,
      max_tokens: this.maxTokens,
    };

    if (Array.isArray(tools) && tools.length > 0) {
      body.tools = tools;
      body.tool_choice = toolChoice;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener("abort", onExternalAbort, { once: true });
    }

    try {
      const headers = {
        "Content-Type": "application/json",
      };
      if (this.apiKey) {
        headers.Authorization = `Bearer ${this.apiKey}`;
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const rawText = await res.text();
      let data = null;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Provider returned non-JSON response (HTTP ${res.status}).`);
      }

      if (!res.ok) {
        const msg = data?.error?.message || data?.message || `HTTP ${res.status}`;
        throw new Error(`AI provider error: ${msg}`);
      }

      const choice = data?.choices?.[0];
      if (!choice?.message) {
        throw new Error("AI provider returned an empty response.");
      }

      return {
        message: choice.message,
        finishReason: choice.finish_reason || "stop",
        usage: data?.usage || null,
        model: data?.model || this.model,
      };
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error(signal?.aborted ? "Task cancelled by user." : `AI request timed out after ${this.timeoutMs}ms.`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onExternalAbort);
    }
  }

  /**
   * Lightweight connection verification used during setup or /status.
   */
  async testConnection() {
    const start = Date.now();
    const res = await this.chat({
      messages: [{ role: "user", content: "Reply with exactly: READY" }],
      tools: null,
    });
    return {
      ok: true,
      latencyMs: Date.now() - start,
      model: res.model,
      reply: String(res.message?.content || "").trim().slice(0, 60),
    };
  }
}
