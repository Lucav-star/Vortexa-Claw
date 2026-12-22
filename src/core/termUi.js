/**
 * VORTEXA CLAW — Zero-Dependency Terminal UI (ANSI 256-Color + OpenClaw-Style Icons)
 * Respects TTY detection and NO_COLOR automatically.
 */

export const useColor = Boolean(process.stdout?.isTTY) && !process.env.NO_COLOR;

const wrap = (code, s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : String(s));

export const ui = {
  reset: (s) => String(s),
  bold: (s) => wrap("1", s),
  dim: (s) => wrap("2", s),
  crimson: (s) => wrap("38;5;196;1", s),
  red: (s) => wrap("38;5;203", s),
  orange: (s) => wrap("38;5;208;1", s),
  amber: (s) => wrap("38;5;214", s),
  gold: (s) => wrap("38;5;220;1", s),
  green: (s) => wrap("38;5;48;1", s),
  emerald: (s) => wrap("38;5;42", s),
  cyan: (s) => wrap("38;5;51;1", s),
  sky: (s) => wrap("38;5;81", s),
  violet: (s) => wrap("38;5;141;1", s),
  magenta: (s) => wrap("38;5;205;1", s),
  gray: (s) => wrap("38;5;244", s),
  slate: (s) => wrap("38;5;248", s),
  white: (s) => wrap("38;5;255;1", s),
  bgCrimson: (s) => wrap("48;5;160;38;5;255;1", ` ${s} `),
  bgOrange: (s) => wrap("48;5;202;38;5;255;1", ` ${s} `),
  bgGreen: (s) => wrap("48;5;28;38;5;255;1", ` ${s} `),
  bgCyan: (s) => wrap("48;5;24;38;5;255;1", ` ${s} `),
  bgViolet: (s) => wrap("48;5;55;38;5;255;1", ` ${s} `),
};

export const ICONS = {
  claw: "🦞",
  star: "✦",
  rocket: "🚀",
  brain: "🧠",
  bot: "🤖",
  shield: "🛡️",
  lock: "🔐",
  key: "🔑",
  gear: "⚙️",
  package: "📦",
  folder: "📁",
  file: "📄",
  globe: "🌐",
  network: "📡",
  user: "👤",
  clock: "⏱️",
  calendar: "🕒",
  lang: "🗣️",
  memory: "💾",
  tools: "🧰",
  agents: "👥",
  chart: "📊",
  bolt: "⚡",
  check: "✔",
  ok: "✅",
  warn: "⚠️",
  error: "❌",
  cross: "✕",
  search: "🔍",
  clean: "🧹",
  trash: "🗑️",
  stop: "🛑",
  dot: "●",
  diamond: "◈",
  arrow: "▸",
  spin: "◐",
};

export function stripAnsi(str) {
  return String(str ?? "").replace(/\x1b\[[0-9;]*m/g, "");
}

export function divider(width = 56, char = "━") {
  return ui.gray(char.repeat(width));
}

export function printBanner(subtitle = "Autonomous Telegram AI Agent", badgeText = "OPENCLAW-STYLE ENGINE") {
  const art = [
    "  ██╗   ██╗ ██████╗ ██████╗ ████████╗███████╗██╗  ██╗ █████╗ ",
    "  ██║   ██║██╔═══██╗██╔══██╗╚══██╔══╝██╔════╝╚██╗██╔╝██╔══██╗",
    "  ██║   ██║██║   ██║██████╔╝   ██║   █████╗   ╚███╔╝ ███████║",
    "  ╚██╗ ██╔╝██║   ██║██╔══██╗   ██║   ██╔══╝   ██╔██╗ ██╔══██║",
    "   ╚████╔╝ ╚██████╔╝██║  ██║   ██║   ███████╗██╔╝ ██╗██║  ██║",
    "    ╚═══╝   ╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝",
  ];
  console.log("");
  art.forEach((line, idx) => {
    if (idx < 2) console.log(ui.crimson(line));
    else if (idx < 4) console.log(ui.orange(line));
    else console.log(ui.amber(line));
  });
  console.log(
    `  ${ICONS.claw} ${ui.crimson("✦ VORTEXA CLAW")} ${ui.gray("•")} ${ui.white(subtitle)} ${ui.bgOrange(badgeText)}`
  );
  console.log(`  ${divider(60)}`);
}

export function printBox(title, lines = [], { accent = "orange", icon = ICONS.star } = {}) {
  const colorFn = ui[accent] || ui.orange;
  const headerText = `${icon} ${title}`;
  const contentWidths = [stripAnsi(headerText).length, ...lines.map((l) => stripAnsi(l).length)];
  const inner = Math.max(46, Math.min(72, Math.max(...contentWidths) + 2));

  const pad = (text) => {
    const visible = stripAnsi(text).length;
    return `${text}${" ".repeat(Math.max(0, inner - visible))}`;
  };

  console.log(`  ${colorFn(`╭${"─".repeat(inner + 2)}╮`)}`);
  console.log(`  ${colorFn("│")} ${colorFn(pad(headerText))} ${colorFn("│")}`);
  console.log(`  ${colorFn(`├${"─".repeat(inner + 2)}┤`)}`);
  for (const line of lines) {
    console.log(`  ${colorFn("│")} ${pad(line)} ${colorFn("│")}`);
  }
  console.log(`  ${colorFn(`╰${"─".repeat(inner + 2)}╯`)}`);
}

export function scopeMeta(scope = "Core") {
  const s = String(scope).toLowerCase();
  if (s.includes("telegram")) return { icon: ICONS.bot, color: ui.cyan };
  if (s.includes("approval") || s.includes("security")) return { icon: ICONS.shield, color: ui.amber };
  if (s.includes("memory") || s.includes("vault")) return { icon: ICONS.memory, color: ui.violet };
  if (s.includes("browser")) return { icon: ICONS.globe, color: ui.sky };
  if (s.includes("scheduler")) return { icon: ICONS.clock, color: ui.magenta };
  if (s.includes("provider") || s.includes("ai")) return { icon: ICONS.brain, color: ui.orange };
  if (s.includes("tool")) return { icon: ICONS.tools, color: ui.emerald };
  if (s.includes("store") || s.includes("json")) return { icon: ICONS.folder, color: ui.sky };
  return { icon: ICONS.claw, color: ui.orange };
}

/**
 * Zero-dependency interactive arrow-key selector (↑/↓ + Enter).
 * Works cleanly in any interactive TTY; falls back to numbered prompt when non-TTY.
 */
export async function askSelect(title, options = [], { defaultIndex = 0, icon = ICONS.arrow } = {}) {
  if (!Array.isArray(options) || options.length === 0) {
    throw new Error("askSelect requires at least one option.");
  }

  let selected = Math.max(0, Math.min(options.length - 1, defaultIndex));
  const stdin = process.stdin;
  const stdout = process.stdout;

  if (!stdin.isTTY || !stdout.isTTY) {
    console.log(`\n  ${icon} ${ui.white(title)}`);
    options.forEach((opt, i) => {
      console.log(`    ${ui.cyan(`[${i}]`)} ${opt.icon ? `${opt.icon} ` : ""}${opt.label}${opt.hint ? ` ${ui.gray(opt.hint)}` : ""}`);
    });
    return options[selected].value;
  }

  const { emitKeypressEvents } = await import("node:readline");
  emitKeypressEvents(stdin);

  const wasRaw = stdin.isRaw;
  let renderedLines = 0;

  const render = (finalized = false) => {
    if (renderedLines > 0) {
      stdout.write(`\x1b[${renderedLines}A`);
      stdout.write("\x1b[0J");
    }

    const lines = [];
    if (finalized) {
      const chosen = options[selected];
      lines.push(
        `  ${ICONS.ok} ${ui.gray(title + ":")} ${chosen.icon ? `${chosen.icon} ` : ""}${ui.cyan(chosen.label)}`
      );
    } else {
      lines.push(`  ${icon} ${ui.white(title)} ${ui.gray("(↑/↓ pindah • Enter pilih)")}`);
      options.forEach((opt, idx) => {
        const active = idx === selected;
        const pointer = active ? ui.crimson("❯") : " ";
        const iconPart = opt.icon ? `${opt.icon} ` : "";
        const label = active ? ui.orange(opt.label) : ui.white(opt.label);
        const hint = opt.hint ? ` ${active ? ui.sky(opt.hint) : ui.gray(opt.hint)}` : "";
        lines.push(`    ${pointer} ${iconPart}${label}${hint}`);
      });
    }

    stdout.write(lines.join("\n") + "\n");
    renderedLines = lines.length;
  };

  return new Promise((resolve) => {
    stdout.write("\x1b[?25l"); // hide cursor
    stdin.setRawMode(true);
    stdin.resume();
    render(false);

    const cleanup = () => {
      stdin.removeListener("keypress", onKeypress);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
      stdout.write("\x1b[?25h"); // show cursor
    };

    const onKeypress = (_str, key) => {
      if (!key) return;
      if (key.ctrl && key.name === "c") {
        cleanup();
        stdout.write("\n");
        process.exit(130);
      }
      if (key.name === "up" || key.name === "k") {
        selected = (selected - 1 + options.length) % options.length;
        render(false);
      } else if (key.name === "down" || key.name === "j") {
        selected = (selected + 1) % options.length;
        render(false);
      } else if (key.name === "return" || key.name === "enter") {
        render(true);
        cleanup();
        resolve(options[selected].value);
      }
    };

    stdin.on("keypress", onKeypress);
  });
}
