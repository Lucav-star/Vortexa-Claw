/**
 * VORTEXA CLAW — Smart Model Router & Agent Personality Engine
 * Dynamically recommends/selects the best model based on task type and configured provider.
 */
import { AI_PROVIDERS } from "../providers/aiProvider.js";

export const PERSONALITIES = {
  professional: "Precise, executive, minimal fluff, and transparent about risks.",
  engineer: "Direct, technical, architecture-focused, prefers concrete diagnostics and code.",
  analyst: "Evidence-first, structured comparisons, explicitly notes uncertainty.",
  concise: "Ultra-short answers, action-oriented bullets, zero filler.",
};

export function selectSmartModel({ prompt = "", agentId = "MAIN", providerId = "openai", fallbackModel }) {
  const provider = AI_PROVIDERS[providerId];
  const models = provider?.suggestedModels || [];
  if (!models.length) return fallbackModel;

  const p = String(prompt || "").toLowerCase();
  const isComplex =
    p.length > 350 ||
    agentId === "CODING" ||
    agentId === "SECURITY" ||
    /\b(architect|debug|refactor|security audit|vulnerability|deep research|analyze repo|pull request)\b/i.test(p);

  if (isComplex) {
    const strong = models.find(
      (m) => !/mini|flash|instant/i.test(m) && /pro|4o|4\.1|reasoner|70b|sonnet/i.test(m)
    );
    return strong || fallbackModel;
  }

  const fast = models.find((m) => /mini|flash|instant|chat/i.test(m));
  return fast || fallbackModel;
}

export function getPersonalityInstruction(personalityId = "professional") {
  return PERSONALITIES[String(personalityId || "professional").toLowerCase()] || PERSONALITIES.professional;
}
