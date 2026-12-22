/**
 * VORTEXA CLAW — Colored Interactive Terminal Setup Wizard (Arrow-Key Navigation + OpenClaw-Style Icons)
 * Uses native arrow-key menus (↑/↓ + Enter) with zero external dependencies.
 * Supports [Auto-Detect] (API Key only — NO Base URL & NO Model required),
 * manual providers (incl. Custom / API Key Beli), optional Custom Base URL, and Model presets.
 * Writes config.js safely without printing secrets.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { AI_PROVIDERS, autoDetectFromApiKey } from "./src/providers/aiProvider.js";
import { initAllStores } from "./src/core/jsonStore.js";
import { ui, ICONS, printBanner, printBox, askSelect } from "./src/core/termUi.js";

const CONFIG_PATH = path.resolve("./config.js");

/** Create & immediately close a readline interface per text prompt so raw-mode arrow menus never collide. */
async function askText(promptText) {
  const rl = readline.createInterface({ input, output });
  try {
    return (await rl.question(promptText)).trim();
  } finally {
    rl.close();
  }
}

function askMasked(promptText) {
  return new Promise((resolve) => {
    process.stdout.write(promptText);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();

    let value = "";
    const finish = () => {
      stdin.removeListener("data", onData);
      if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
      process.stdout.write("\n");
      const cleaned = value
        .replace(/\x1b\[20[01]~/g, "")
        .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .trim();
      resolve(cleaned);
    };

    const onData = (chunk) => {
      // Strip bracketed paste wrappers & ANSI escape sequences so Ctrl+V / paste works cleanly
      let s = chunk
        .toString("utf8")
        .replace(/\x1b\[20[01]~/g, "")
        .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "");

      if (!s) return;

      for (const ch of s) {
        if (ch === "\u0003") {
          stdin.removeListener("data", onData);
          if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
          process.stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\n" || ch === "\r" || ch === "\u0004") {
          finish();
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        // Append printable characters only (ignores stray control bytes during paste)
        if (ch >= " " && ch !== "\u007f") {
          value += ch;
          process.stdout.write(ui.magenta("•"));
        }
      }
    };
    stdin.on("data", onData);
  });
}

async function promptSecret(label) {
  if (process.stdin.isTTY) {
    return askMasked(label);
  }
  return askText(label);
}

const PROVIDER_ICONS = {
  openai: "🟢",
  gemini: "🔵",
  deepseek: "🟣",
  openrouter: "🟠",
  groq: "⚡",
  custom: "🛒",
};

const GEMINI_API_SETUP_TEMPLATE = [
  "Set up my Gemini API project using the Interactions API and the latest models.",
  "Read https://aistudio.google.com/docs/get-started.md first (every page under",
  "https://aistudio.google.com/docs/ is available as Markdown when you add `.md`,",
  "or via https://aistudio.google.com/llms.txt).",
  "1. Install `google-genai` (Python) or `@google/genai` (JS/TS) for this project.",
  "2. Check `GEMINI_API_KEY`, or prompt me to create one at https://aistudio.google.com/apikey.",
  "3. Ask if I want to add the `gemini-api-dev` skill and Docs MCP server from",
  "   https://aistudio.google.com/docs/coding-agents.md.",
  "4. When we are set up, run one `client.interactions.create` test call,",
  "   show me the reply, and ask what I want to build.",
];

function printGeminiTerminalTemplate() {
  console.log("");
  printBox(
    "GOOGLE GEMINI API SETUP TEMPLATE (TERMINAL ONLY)",
    GEMINI_API_SETUP_TEMPLATE.map((line) => ui.cyan(line)),
    { accent: "cyan", icon: "🔵" }
  );
  console.log("");
}

export async function runSetupWizard() {
  printBanner("Interactive Setup Wizard", "NO .ENV • JSON ONLY");
  console.log(`  ${ICONS.lock} ${ui.gray("Secrets are masked and saved only to")} ${ui.cyan("config.js")} ${ui.gray("(chmod 600)")}`);
  console.log(`  ${ICONS.arrow} ${ui.gray("Gunakan tombol panah")} ${ui.white("↑ / ↓")} ${ui.gray("dan")} ${ui.white("Enter")} ${ui.gray("untuk memilih opsi.")}\n`);

  // 1. TELEGRAM
  console.log(`  ${ui.bgCyan(`${ICONS.bot} 1/3 TELEGRAM`)}`);
  let botToken = "";
  while (!botToken) {
    botToken = await promptSecret(`  ${ICONS.key} ${ui.white("Bot Token")} ${ui.gray("(hidden)")}: `);
    if (!/^\d{6,15}:[A-Za-z0-9_-]{25,}$/.test(botToken)) {
      console.log(`    ${ICONS.error} ${ui.amber("Invalid Telegram bot token format. Try again.")}`);
      botToken = "";
    }
  }

  let ownerId = "";
  while (!ownerId) {
    ownerId = await askText(`  ${ICONS.user} ${ui.white("Owner Telegram ID")} ${ui.gray("(numeric)")}: `);
    if (!/^\d{5,15}$/.test(ownerId)) {
      console.log(`    ${ICONS.error} ${ui.amber("Owner Telegram ID must be numeric.")}`);
      ownerId = "";
    }
  }

  // 2. AI PROVIDER (arrow-key menu)
  console.log(`\n  ${ui.bgOrange(`${ICONS.brain} 2/3 AI PROVIDER`)}`);
  const providerList = Object.values(AI_PROVIDERS);
  const providerOptions = [
    {
      value: "__auto__",
      icon: ICONS.bolt,
      label: "Auto-Detect (API Key saja)",
      hint: "— tanpa Base URL & tanpa Model",
    },
    ...providerList.map((p) => ({
      value: p.id,
      icon: PROVIDER_ICONS[p.id] || ICONS.brain,
      label: p.name,
      hint: `(${p.defaultModel})`,
    })),
  ];

  const chosenProvider = await askSelect("Pilih Provider AI", providerOptions, {
    defaultIndex: 0,
    icon: ICONS.brain,
  });

  let providerId = "openai";
  let providerName = "Auto-Detect";
  let baseUrl = "auto";
  let apiKey = "";
  let model = "auto";
  let useCustomBaseUrl = false;
  let autoDetect = false;

  if (chosenProvider === "__auto__") {
    autoDetect = true;
    console.log(`  ${ICONS.bolt} ${ui.green("Mode Auto-Detect aktif:")} ${ui.gray("Cukup masukkan API Key saja.")}`);
    while (!apiKey) {
      apiKey = await promptSecret(`  ${ICONS.lock} ${ui.white("API Key")} ${ui.gray("(hidden)")}: `);
      if (!apiKey) console.log(`    ${ICONS.error} ${ui.amber("API Key wajib diisi untuk mode Auto-Detect.")}`);
    }

    console.log(`  ${ICONS.spin} ${ui.cyan("Mendeteksi provider, Base URL & model dari API Key...")}`);
    const detected = await autoDetectFromApiKey(apiKey);
    providerId = detected.provider;
    providerName = detected.providerName;
    baseUrl = detected.baseUrl;
    model = detected.model;

    if (detected.detected) {
      console.log(`    ${ICONS.ok} ${ui.green("Terdeteksi otomatis!")} ${ui.white(providerName)} ${ui.gray("•")} ${ui.cyan(model)}`);
      console.log(`    ${ICONS.globe} ${ui.gray("Base URL:")} ${ui.sky(baseUrl)}`);
    } else {
      console.log(`    ${ICONS.warn} ${ui.amber(`Deteksi online belum berhasil (${detected.reason}). Tebakan awal: ${providerName} / ${model}`)}`);
      console.log(`    ${ICONS.globe} ${ui.gray("Bot akan mencoba deteksi ulang otomatis saat chat pertama.")}`);
    }
  } else {
    const selected = AI_PROVIDERS[chosenProvider];
    const isCustomProvider = selected.id === "custom";
    providerId = selected.id;
    providerName = selected.name;

    // Base URL Mode (arrow-key menu)
    const urlModeOptions = isCustomProvider
      ? [
          { value: "custom", icon: "🌐", label: "Pakai Base URL custom", hint: "(API Key beli / proxy / reseller)" },
          { value: "auto", icon: ICONS.bolt, label: "Tidak pakai Base URL", hint: "(auto-detect dari API Key)" },
        ]
      : [
          { value: "default", icon: "✅", label: "Tidak — pakai Base URL default", hint: `(${selected.baseUrl})` },
          { value: "custom", icon: "🌐", label: "Ya — pakai Base URL custom", hint: "(proxy / API Key beli)" },
        ];

    const urlMode = await askSelect("Pilih Mode Base URL", urlModeOptions, {
      defaultIndex: 0,
      icon: ICONS.globe,
    });

    if (urlMode === "custom") {
      useCustomBaseUrl = true;
      let customUrl = "";
      while (!customUrl) {
        customUrl = await askText(`  ${ICONS.globe} ${ui.white("Masukkan Custom Base URL")} ${ui.gray("(contoh: https://api.domain.com/v1)")}: `);
        if (!/^https?:\/\/.+/i.test(customUrl)) {
          console.log(`    ${ICONS.error} ${ui.amber("Base URL harus diawali http:// atau https://")}`);
          customUrl = "";
        }
      }
      baseUrl = customUrl.replace(/\/+$/, "");
    } else if (urlMode === "auto") {
      baseUrl = "auto";
      autoDetect = true;
    } else {
      baseUrl = selected.baseUrl.replace(/\/+$/, "");
    }

    // API Key
    while (!apiKey && !/localhost|127\.0\.0\.1/.test(baseUrl)) {
      apiKey = await promptSecret(`  ${ICONS.lock} ${ui.white("API Key")} ${ui.gray("(hidden)")}: `);
      if (!apiKey) console.log(`    ${ICONS.error} ${ui.amber("API Key wajib diisi untuk endpoint remote.")}`);
    }

    // Model selection (arrow-key menu)
    const suggested = Array.isArray(selected.suggestedModels) && selected.suggestedModels.length > 0
      ? selected.suggestedModels
      : [selected.defaultModel];

    const modelOptions = [
      { value: "__auto__", icon: ICONS.bolt, label: "Auto-Detect Model", hint: "(deteksi otomatis dari API Key)" },
      ...suggested.map((m) => ({
        value: m,
        icon: ICONS.package,
        label: m,
        hint: m === selected.defaultModel ? "(default)" : "",
      })),
      { value: "__custom__", icon: "✏️", label: "Custom — ketik nama model sendiri", hint: "" },
    ];

    const chosenModel = await askSelect("Pilih Model AI", modelOptions, {
      defaultIndex: 0,
      icon: ICONS.package,
    });

    if (chosenModel === "__auto__") {
      autoDetect = true;
      console.log(`  ${ICONS.spin} ${ui.cyan("Mendeteksi model terbaik dari API Key...")}`);
      const detected = await autoDetectFromApiKey(apiKey, { baseUrl: baseUrl !== "auto" ? baseUrl : null });
      if (baseUrl === "auto") {
        baseUrl = detected.baseUrl;
        providerId = detected.provider;
        providerName = detected.providerName;
      }
      model = detected.model;
      if (detected.detected) {
        console.log(`    ${ICONS.ok} ${ui.green("Model terdeteksi:")} ${ui.cyan(model)}`);
      } else {
        console.log(`    ${ICONS.warn} ${ui.amber(`Belum terdeteksi online — menggunakan fallback: ${model}`)}`);
      }
    } else if (chosenModel === "__custom__") {
      let customModel = "";
      while (!customModel) {
        customModel = await askText(`  ${ICONS.package} ${ui.white("Masukkan nama model custom")}: `);
        if (!customModel) console.log(`    ${ICONS.error} ${ui.amber("Nama model tidak boleh kosong.")}`);
      }
      model = customModel;
    } else {
      model = chosenModel;
    }
  }

  // 3. SYSTEM
  console.log(`\n  ${ui.bgViolet(`${ICONS.gear} 3/3 SYSTEM & SECURITY`)}`);
  const agentName = (await askText(`  ${ICONS.claw} ${ui.white("Agent name")} ${ui.gray("(default VORTEXA CLAW)")}: `)) || "VORTEXA CLAW";
  const timezone = (await askText(`  ${ICONS.calendar} ${ui.white("Timezone")} ${ui.gray("(default Asia/Jakarta)")}: `)) || "Asia/Jakarta";
  const language = (await askText(`  ${ICONS.lang} ${ui.white("Default language")} ${ui.gray("(default en)")}: `)) || "en";
  const maxExecSecRaw = await askText(`  ${ICONS.clock} ${ui.white("Max execution time (sec)")} ${ui.gray("(default 60)")}: `);
  const approvalExpSecRaw = await askText(`  ${ICONS.shield} ${ui.white("Approval expiration (sec)")} ${ui.gray("(default 300)")}: `);

  const memoryEnabled = await askSelect(
    "Aktifkan Persistent Memory (JSON lokal)?",
    [
      { value: true, icon: ICONS.ok, label: "Ya — aktifkan memory persisten", hint: "(direkomendasikan)" },
      { value: false, icon: ICONS.stop, label: "Tidak — nonaktifkan", hint: "" },
    ],
    { defaultIndex: 0, icon: ICONS.memory }
  );

  const maxExecutionTimeMs = Math.max(10, parseInt(maxExecSecRaw, 10) || 60) * 1000;
  const approvalExpirationMs = Math.max(30, parseInt(approvalExpSecRaw, 10) || 300) * 1000;

  const configObj = {
    telegram: { botToken, ownerId },
    ai: {
      provider: providerId,
      apiKey,
      baseUrl,
      useCustomBaseUrl,
      autoDetect,
      model,
      temperature: 0.3,
      maxTokens: 2048,
      timeoutMs: maxExecutionTimeMs,
      maxToolIterations: 8,
    },
    system: {
      agentName,
      timezone,
      language,
      maxExecutionTimeMs,
      approvalExpirationMs,
      maxHistoryPerUser: 30,
      maxMemoryItems: 500,
      workspaceDir: "./workspace",
      commandAllowlist: [],
      enableCustomEmojis: true,
      pm2AppName: "vortexa-claw",
    },
    memory: { enabled: memoryEnabled, autoContextLimit: 12, retentionDays: 90 },
    richui: { enabled: true, maxCustomEmojisPerMessage: 60, loadingIntervalMs: 1200, maxBytes: 32000 },
  };

  const fileContent = `/**
 * VORTEXA CLAW — Generated Configuration
 * Generated at: ${new Date().toISOString()}
 * DO NOT commit secrets to public repositories.
 */
export const isConfigured = true;

export const config = ${JSON.stringify(configObj, null, 2)};

export default config;
`;

  fs.writeFileSync(CONFIG_PATH, fileContent, { encoding: "utf8", mode: 0o600 });
  initAllStores("./data");
  fs.mkdirSync(path.resolve("./logs"), { recursive: true });
  fs.mkdirSync(path.resolve("./workspace"), { recursive: true });

  console.log("");
  if (providerId === "gemini") {
    printGeminiTerminalTemplate();
  }

  printBox(
    "CONFIGURATION SAVED",
    [
      `${ICONS.ok} File      : ${ui.cyan("config.js")} ${ui.gray("(secrets masked)")}`,
      `${PROVIDER_ICONS[providerId] || ICONS.brain} Provider  : ${ui.white(providerName)} ${autoDetect ? ui.green("(Auto)") : ""} ${ui.gray("•")} ${ui.cyan(model)}`,
      `${ICONS.globe} Base URL  : ${useCustomBaseUrl ? ui.amber("Custom") : autoDetect ? ui.green("Auto") : ui.green("Default")} ${ui.gray("•")} ${ui.sky(baseUrl)}`,
      `${ICONS.user} Owner ID  : ${ui.white(ownerId)} ${ui.gray("•")} ${ICONS.calendar} ${ui.sky(timezone)}`,
      `${ICONS.memory} Memory    : ${memoryEnabled ? ui.green("Enabled") : ui.amber("Disabled")} ${ui.gray("•")} ${ICONS.shield} Approval ${ui.white(`${approvalExpirationMs / 1000}s`)}`,
      `${ICONS.folder} Storage   : ${ui.emerald("data/ • logs/ • workspace/ initialized")}`,
    ],
    { accent: "green", icon: ICONS.claw }
  );
  console.log("");

  return configObj;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve("./setup.js")) {
  runSetupWizard().catch((err) => {
    console.error(`  ${ICONS.error} ${ui.bgCrimson("FAIL")} ${ui.red(err.message)}`);
    process.exit(1);
  });
}
