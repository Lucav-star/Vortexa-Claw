/**
 * VORTEXA CLAW — Coding Tools Catalog (Development — 15 GitHub Repositories)
 * Split into 3 pages of 5 items each for clean Telegram InlineKeyboard navigation.
 * All installations strictly execute through the central Owner Approval Engine.
 */

export const DEVELOPMENT_TOOLS = [
  // ── Page 1 (1–5) ──────────────────────────────────────────────────────────
  {
    id: "gstack",
    name: "G-Stack",
    repo: "garrytan/gstack",
    url: "https://github.com/garrytan/gstack",
    description: "AI engineering team skills (planning, review, QA, shipping).",
    installCmd: "git clone https://github.com/garrytan/gstack.git",
  },
  {
    id: "superpowers",
    name: "Superpowers",
    repo: "obra/superpowers",
    url: "https://github.com/obra/superpowers",
    description: "Agentic skills framework & TDD software dev methodology.",
    installCmd: "git clone https://github.com/obra/superpowers.git",
  },
  {
    id: "spec-kit",
    name: "Spec Kit",
    repo: "github/spec-kit",
    url: "https://github.com/github/spec-kit",
    description: "GitHub toolkit for Spec-Driven Development with AI agents.",
    installCmd: "git clone https://github.com/github/spec-kit.git",
  },
  {
    id: "better-auth",
    name: "Better Auth",
    repo: "better-auth/better-auth",
    url: "https://github.com/better-auth/better-auth",
    description: "Comprehensive TypeScript authentication framework.",
    installCmd: "npm install better-auth",
  },
  {
    id: "claude-task-master",
    name: "Claude Task Master",
    repo: "eyaltoledano/claude-task-master",
    url: "https://github.com/eyaltoledano/claude-task-master",
    description: "AI-powered task management system for coding agents.",
    installCmd: "git clone https://github.com/eyaltoledano/claude-task-master.git",
  },

  // ── Page 2 (6–10) ─────────────────────────────────────────────────────────
  {
    id: "openapi-spec",
    name: "OpenAPI Specification",
    repo: "OAI/OpenAPI-Specification",
    url: "https://github.com/OAI/OpenAPI-Specification",
    description: "Standard REST API description format & tooling spec.",
    installCmd: "git clone https://github.com/OAI/OpenAPI-Specification.git",
  },
  {
    id: "trpc",
    name: "tRPC",
    repo: "trpc/trpc",
    url: "https://github.com/trpc/trpc",
    description: "End-to-end typesafe APIs without schemas or codegen.",
    installCmd: "npm install @trpc/server @trpc/client",
  },
  {
    id: "prisma",
    name: "Prisma",
    repo: "prisma/prisma",
    url: "https://github.com/prisma/prisma",
    description: "Next-generation Node.js & TypeScript ORM.",
    installCmd: "npm install prisma --save-dev",
  },
  {
    id: "drizzle-orm",
    name: "Drizzle ORM",
    repo: "drizzle-team/drizzle-orm",
    url: "https://github.com/drizzle-team/drizzle-orm",
    description: "Lightweight, headless TypeScript SQL ORM.",
    installCmd: "npm install drizzle-orm",
  },
  {
    id: "zod",
    name: "Zod",
    repo: "colinhacks/zod",
    url: "https://github.com/colinhacks/zod",
    description: "TypeScript-first schema declaration and validation.",
    installCmd: "npm install zod",
  },

  // ── Page 3 (11–15) ────────────────────────────────────────────────────────
  {
    id: "vitest",
    name: "Vitest",
    repo: "vitest-dev/vitest",
    url: "https://github.com/vitest-dev/vitest",
    description: "Blazing-fast Vite-native unit testing framework.",
    installCmd: "npm install -D vitest",
  },
  {
    id: "playwright",
    name: "Playwright",
    repo: "microsoft/playwright",
    url: "https://github.com/microsoft/playwright",
    description: "End-to-end browser testing & automation framework.",
    installCmd: "npm install -D playwright",
  },
  {
    id: "sentry",
    name: "Sentry",
    repo: "getsentry/sentry",
    url: "https://github.com/getsentry/sentry",
    description: "Application error tracking & performance monitoring.",
    installCmd: "npm install @sentry/node",
  },
  {
    id: "turborepo",
    name: "Turborepo",
    repo: "vercel/turborepo",
    url: "https://github.com/vercel/turborepo",
    description: "High-performance build system for JS/TS monorepos.",
    installCmd: "npm install turbo --save-dev",
  },
  {
    id: "husky",
    name: "Husky",
    repo: "typicode/husky",
    url: "https://github.com/typicode/husky",
    description: "Modern native Git hooks made easy.",
    installCmd: "npm install -D husky",
  },
];

export function getDevelopmentToolsPage(page = 1, pageSize = 5) {
  const totalItems = DEVELOPMENT_TOOLS.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (currentPage - 1) * pageSize;
  const items = DEVELOPMENT_TOOLS.slice(start, start + pageSize);
  return { items, currentPage, totalPages, totalItems, startIndex: start };
}

export function getDevelopmentToolById(id) {
  return DEVELOPMENT_TOOLS.find((t) => t.id === id) || null;
}


export const UI_FRONTEND_TOOLS = [
  // ── Page 1 (1–5) ──────────────────────────────────────────────────────────
  {
    id: "better-auth-ui",
    name: "Better Auth UI",
    repo: "better-auth-ui/better-auth-ui",
    url: "https://github.com/better-auth-ui/better-auth-ui",
    description: "Pre-built auth UI components for Better Auth (React/Solid).",
    installCmd: "git clone https://github.com/better-auth-ui/better-auth-ui.git",
  },
  {
    id: "shadcn-ui",
    name: "shadcn/ui",
    repo: "shadcn-ui/ui",
    url: "https://github.com/shadcn-ui/ui",
    description: "Accessible, customizable copy-paste React UI components.",
    installCmd: "npx shadcn@latest init",
  },
  {
    id: "aceternity-ui",
    name: "Aceternity UI",
    repo: "ui.aceternity.com",
    url: "https://ui.aceternity.com",
    description: "Animated React/Tailwind components & visual effects.",
    installCmd: "npx shadcn@latest add https://ui.aceternity.com/registry/spotlight.json",
  },
  {
    id: "magic-ui",
    name: "Magic UI",
    repo: "magicuidesign/magicui",
    url: "https://github.com/magicuidesign/magicui",
    description: "Animated UI library for design engineers (React/Tailwind).",
    installCmd: "git clone https://github.com/magicuidesign/magicui.git",
  },
  {
    id: "origin-ui",
    name: "Origin UI",
    repo: "cosscom/ui",
    url: "https://github.com/cosscom/ui",
    description: "Extensive copy-paste Tailwind & React application UI kit.",
    installCmd: "git clone https://github.com/cosscom/ui.git",
  },

  // ── Page 2 (6–10) ─────────────────────────────────────────────────────────
  {
    id: "animate-ui",
    name: "Animate UI",
    repo: "imskyleen/animate-ui",
    url: "https://github.com/imskyleen/animate-ui",
    description: "Fully animated open-source component primitives with Motion.",
    installCmd: "npx @animate-ui/cli@latest animate all",
  },
  {
    id: "cult-ui",
    name: "Cult UI",
    repo: "nolly-studio/cult-ui",
    url: "https://github.com/nolly-studio/cult-ui",
    description: "150+ animated shadcn/ui components for design engineers.",
    installCmd: "git clone https://github.com/nolly-studio/cult-ui.git",
  },
  {
    id: "motion-primitives",
    name: "Motion Primitives",
    repo: "ibelick/motion-primitives",
    url: "https://github.com/ibelick/motion-primitives",
    description: "Beautiful, easy-to-integrate Motion & Tailwind components.",
    installCmd: "git clone https://github.com/ibelick/motion-primitives.git",
  },
  {
    id: "react-bits",
    name: "React Bits",
    repo: "DavidHDev/react-bits",
    url: "https://github.com/DavidHDev/react-bits",
    description: "220+ animated, interactive React & Next.js components.",
    installCmd: "git clone https://github.com/DavidHDev/react-bits.git",
  },
  {
    id: "daisyui",
    name: "DaisyUI",
    repo: "saadeghi/daisyui",
    url: "https://github.com/saadeghi/daisyui",
    description: "Most popular Tailwind CSS component plugin & themes.",
    installCmd: "npm install -D daisyui@latest",
  },

  // ── Page 3 (11–15) ────────────────────────────────────────────────────────
  {
    id: "heroui",
    name: "HeroUI",
    repo: "heroui-inc/heroui",
    url: "https://github.com/heroui-inc/heroui",
    description: "Modern, accessible React UI library powered by Tailwind.",
    installCmd: "npm install @heroui/react",
  },
  {
    id: "tremor",
    name: "Tremor",
    repo: "tremorlabs/tremor",
    url: "https://github.com/tremorlabs/tremor",
    description: "React components for dashboards, charts, and analytics.",
    installCmd: "npm install @tremor/react",
  },
  {
    id: "auto-animate",
    name: "AutoAnimate",
    repo: "formkit/auto-animate",
    url: "https://github.com/formkit/auto-animate",
    description: "Zero-config drop-in animation utility for any web app.",
    installCmd: "npm install @formkit/auto-animate",
  },
  {
    id: "tanstack-table",
    name: "TanStack Table",
    repo: "TanStack/table",
    url: "https://github.com/TanStack/table",
    description: "Headless UI for building powerful tables & datagrids.",
    installCmd: "npm install @tanstack/react-table",
  },
  {
    id: "lucide",
    name: "Lucide",
    repo: "lucide-icons/lucide",
    url: "https://github.com/lucide-icons/lucide",
    description: "Clean, consistent open-source icon toolkit.",
    installCmd: "npm install lucide-react",
  },
];

function paginateCatalog(list, page = 1, pageSize = 5) {
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (currentPage - 1) * pageSize;
  const items = list.slice(start, start + pageSize);
  return { items, currentPage, totalPages, totalItems, startIndex: start };
}

export function getUiFrontendToolsPage(page = 1, pageSize = 5) {
  return paginateCatalog(UI_FRONTEND_TOOLS, page, pageSize);
}


export const AI_CODING_AGENTS_TOOLS = [
  {
    id: "opencode",
    name: "OpenCode",
    repo: "anomalyco/opencode",
    url: "https://github.com/anomalyco/opencode",
    description: "Open-source AI coding agent for terminal & desktop.",
    installCmd: "npm i -g @opencode/cli@latest",
  },
  {
    id: "gemini-cli",
    name: "Gemini CLI",
    repo: "google-gemini/gemini-cli",
    url: "https://github.com/google-gemini/gemini-cli",
    description: "Google open-source AI agent in your terminal.",
    installCmd: "npm install -g @google/gemini-cli",
  },
  {
    id: "aider",
    name: "Aider",
    repo: "Aider-AI/aider",
    url: "https://github.com/Aider-AI/aider",
    description: "AI pair programming in your terminal with Git support.",
    installCmd: "pip install aider-chat",
  },
  {
    id: "qwen-code",
    name: "Qwen Code",
    repo: "QwenLM/qwen-code",
    url: "https://github.com/QwenLM/qwen-code",
    description: "Open-source multi-model AI coding agent for terminal & IDE.",
    installCmd: "npm install -g @qwen-code/qwen-code",
  },
  {
    id: "goose",
    name: "Goose",
    repo: "aaif-goose/goose",
    url: "https://github.com/aaif-goose/goose",
    description: "Extensible open-source AI agent (CLI & MCP support).",
    installCmd: "curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash",
  },
  {
    id: "claude-code",
    name: "Claude Code (berbayar)",
    repo: "anthropics/claude-code",
    url: "https://github.com/anthropics/claude-code",
    description: "Anthropic terminal coding agent (memerlukan akun/API berbayar).",
    installCmd: "npm install -g @anthropic-ai/claude-code",
  },
];

export function getAiCodingAgentsPage(page = 1, pageSize = 6) {
  return paginateCatalog(AI_CODING_AGENTS_TOOLS, page, pageSize);
}

export function getCodingToolById(id) {
  return (
    DEVELOPMENT_TOOLS.find((t) => t.id === id) ||
    UI_FRONTEND_TOOLS.find((t) => t.id === id) ||
    AI_CODING_AGENTS_TOOLS.find((t) => t.id === id) ||
    null
  );
}
