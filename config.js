/**
 * VORTEXA CLAW — Default Configuration
 * Generated/updated interactively by setup.js (never edit manually unless desired).
 * NO .env files are used. Keep your API keys and Bot Token private.
 */
export const isConfigured = false;

export const config = {
  telegram: {
    botToken: "",
    ownerId: "",
  },
  ai: {
    provider: "openai",
    apiKey: "",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    temperature: 0.3,
    maxTokens: 2048,
    timeoutMs: 60000,
    maxToolIterations: 8,
  },
  system: {
    agentName: "VORTEXA CLAW",
    timezone: "Asia/Jakarta",
    language: "en",
    maxExecutionTimeMs: 60000,
    approvalExpirationMs: 300000,
    maxHistoryPerUser: 30,
    maxMemoryItems: 500,
    workspaceDir: "./workspace",
    commandAllowlist: [],
    enableCustomEmojis: true,
    pm2AppName: "vortexa-claw",
  },
  memory: {
    enabled: true,
    autoContextLimit: 12,
    retentionDays: 90,
  },
  richui: {
    enabled: true,
    maxCustomEmojisPerMessage: 60,
    loadingIntervalMs: 1200,
    maxBytes: 32000,
  },
};

export default config;
