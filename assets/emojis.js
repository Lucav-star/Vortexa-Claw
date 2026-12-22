/**
 * VORTEXA CLAW — Assets: Custom & Fallback Emoji Registry
 * Uses verified Telegram custom emoji IDs from the skill reference pack where available,
 * with live validation via getCustomEmojiStickers and safe standard emoji fallbacks.
 */
export const VORTEXA_BRAND = {
  symbol: "✦",
  diamond: "◈",
  separator: "━━━━━━━━━━━━━━━━━━",
  shortSeparator: "━━━━━━━━━━━━",
  name: "VORTEXA CLAW",
  tagline: "YOUR AI, YOUR RULES.",
};

export const EMOJI_FALLBACKS = {
  brand: "✦",
  diamond: "◈",
  check: "✔",
  cross: "✕",
  pending: "◐",
  allow: "🟢",
  deny: "🔴",
  warning: "🟡",
  info: "🔵",
  shield: "🛡️",
  lock: "🔒",
  key: "🔑",
  robot: "🤖",
  brain: "🧠",
  terminal: "💻",
  folder: "📁",
  file: "📄",
  globe: "🌐",
  memory: "💾",
  tasks: "📋",
  clock: "⏱️",
  bolt: "⚡",
  fire: "🔥",
  settings: "⚙️",
  chart: "📊",
  crown: "👑",
  rocket: "🚀",
  link: "🔗",
  cancel: "🚫",
  search: "🔍",
  sparkles: "✨",
};

/**
 * Curated subset of custom emoji candidates sourced from the bundled
 * telegram-richui-premium-engineer emoji_premium.json dataset.
 * IDs are only rendered as <tg-emoji> AFTER passing Telegram getCustomEmojiStickers validation.
 */
export const PREMIUM_EMOJI_POOL = [
  { id: "5352913235307685588", fallback: "🌟", name: "Glowing Star" },
  { id: "5350333514740951883", fallback: "✨", name: "Sparkles" },
  { id: "5352670019899652428", fallback: "👑", name: "Crown" },
  { id: "5350806480834553770", fallback: "🛡️", name: "Shield" },
  { id: "5352761996624292287", fallback: "🔑", name: "Key" },
  { id: "5350781673103453057", fallback: "🔐", name: "Locked with Key" },
  { id: "5296369303661067030", fallback: "🔒", name: "Locked" },
  { id: "5350635725819768084", fallback: "🤖", name: "Robot" },
  { id: "5350565223931603266", fallback: "🧠", name: "Brain" },
  { id: "5992087137267225105", fallback: "💻", name: "Laptop" },
  { id: "5258514780469075716", fallback: "📁", name: "Folder" },
  { id: "5256113064821926998", fallback: "📄", name: "File" },
  { id: "5447410659077661506", fallback: "🌐", name: "Globe" },
  { id: "5298975240708187753", fallback: "💾", name: "Memory" },
  { id: "5350433866651821491", fallback: "⚡", name: "High Voltage" },
  { id: "5350432071355490393", fallback: "🔥", name: "Fire" },
  { id: "5350681793638983859", fallback: "⚙️", name: "Settings" },
  { id: "5350613306090482956", fallback: "📊", name: "Chart" },
  { id: "5350490470025816976", fallback: "🚀", name: "Rocket" },
  { id: "5350790374707191566", fallback: "🔗", name: "Link" },
  { id: "5350776428948381533", fallback: "🔍", name: "Search" },
  { id: "5352819875603570726", fallback: "✅", name: "Check Mark" },
  { id: "5352909795038880233", fallback: "❌", name: "Cross Mark" },
  { id: "5350734660391432462", fallback: "⚠️", name: "Warning" },
  { id: "5350818970599450752", fallback: "🔴", name: "Red Circle" },
  { id: "6028220478085140634", fallback: "🟢", name: "Green Circle" },
  { id: "6028145874503208169", fallback: "🟡", name: "Yellow Circle" },
  { id: "5857472167742018329", fallback: "🔵", name: "Blue Circle" },
  { id: "5350496629008917458", fallback: "🚫", name: "Prohibited" },
  { id: "5352940967911517739", fallback: "⏳", name: "Hourglass" },
  { id: "5382194935057372936", fallback: "⏱️", name: "Stopwatch" },
  { id: "5350564910398991535", fallback: "📌", name: "Pushpin" },
  { id: "5350431598909089381", fallback: "💎", name: "Gem Stone" },
  { id: "5350823372940926774", fallback: "🌀", name: "Spiral" },
  { id: "5373310679241466020", fallback: "🔄", name: "Cycle" },
  { id: "5287684458881756303", fallback: "🤖", name: "AI Core" },
  { id: "5863875156526502076", fallback: "🆗", name: "OK" },
  { id: "5969861793906954915", fallback: "🛑", name: "Stop" },
];

export const EMOJI_ALIASES = {
  "📦": "📁",
  "🏠": "🌟",
  "👤": "🤖",
  "🌍": "🌐",
  "⚙️": "⚙️",
  "🔧": "💻",
  "🛠️": "💻",
  "📝": "📄",
  "📋": "📌",
  "⏳": "⏳",
  "⏰": "⏱️",
  "🕒": "⏱️",
  "🔄": "🔄",
  "🔍": "🔍",
  "💻": "💻",
  "🖥️": "💻",
  "✨": "✨",
  "🔓": "🔑",
  "🔐": "🔐",
  "✔️": "✅",
  "✔": "✅",
  "✕": "❌",
  "⛔": "🚫",
  "🎯": "💎",
};

/**
 * Custom Emoji Loading Animation Frames.
 * Only rendered as <tg-emoji emoji-id="..."> after passing Telegram getCustomEmojiStickers validation;
 * otherwise falls back gracefully to the paired standard emoji character.
 */
export const LOADING_FRAMES = [
  { id: "5352940967911517739", fallback: "⏳", name: "Hourglass" },
  { id: "5350823372940926774", fallback: "🌀", name: "Spiral" },
  { id: "5373310679241466020", fallback: "🔄", name: "Cycle" },
  { id: "5382194935057372936", fallback: "⏱️", name: "Stopwatch" },
  { id: "5350433866651821491", fallback: "⚡", name: "High Voltage" },
  { id: "5350333514740951883", fallback: "✨", name: "Sparkles" },
];

export const LOADING_STATUS_EMOJIS = {
  done: { id: "5352819875603570726", fallback: "✅" },
  error: { id: "5352909795038880233", fallback: "❌" },
  header: { id: "5352913235307685588", fallback: "🌟" },
};
