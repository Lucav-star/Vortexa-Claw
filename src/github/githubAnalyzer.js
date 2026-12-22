/**
 * VORTEXA CLAW — GitHub Repository Intelligence (Read-Only REST API)
 * Analyzes repositories, structure, recent commits, pull requests, and dependencies.
 * Never mutates GitHub repos directly without explicit Owner approval.
 */
import { truncate } from "../core/security.js";

function parseRepoSlug(input = "") {
  const s = String(input || "").trim();
  const match = s.match(/(?:github\.com\/)?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git|\/|$)/);
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

export class GitHubAnalyzer {
  constructor({ logger = null } = {}) {
    this.logger = logger;
  }

  async _api(path) {
    const res = await fetch(`https://api.github.com${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "VORTEXA-CLAW-Agent/2.0",
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      throw new Error(`GitHub API HTTP ${res.status} on ${path}`);
    }
    return res.json();
  }

  async analyzeRepo(slugOrUrl) {
    const parsed = parseRepoSlug(slugOrUrl);
    if (!parsed) return { ok: false, error: "Invalid GitHub repo format. Use owner/repo or GitHub URL." };

    try {
      const [repo, commits, contents] = await Promise.all([
        this._api(`/repos/${parsed.owner}/${parsed.repo}`),
        this._api(`/repos/${parsed.owner}/${parsed.repo}/commits?per_page=5`).catch(() => []),
        this._api(`/repos/${parsed.owner}/${parsed.repo}/contents`).catch(() => []),
      ]);

      return {
        ok: true,
        fullName: repo.full_name,
        description: repo.description || "No description",
        language: repo.language || "Unknown",
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        openIssues: repo.open_issues_count,
        defaultBranch: repo.default_branch,
        updatedAt: repo.updated_at,
        url: repo.html_url,
        topFiles: Array.isArray(contents) ? contents.slice(0, 15).map((c) => `${c.type === "dir" ? "📁" : "📄"} ${c.name}`) : [],
        recentCommits: Array.isArray(commits)
          ? commits.map((c) => ({
              sha: String(c.sha || "").slice(0, 7),
              message: truncate(String(c.commit?.message || "").split("\n")[0], 80),
              author: c.commit?.author?.name || "unknown",
            }))
          : [],
      };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async listPullRequests(slugOrUrl) {
    const parsed = parseRepoSlug(slugOrUrl);
    if (!parsed) return { ok: false, error: "Invalid GitHub repo format." };
    try {
      const prs = await this._api(`/repos/${parsed.owner}/${parsed.repo}/pulls?state=open&per_page=10`);
      return {
        ok: true,
        repo: `${parsed.owner}/${parsed.repo}`,
        count: prs.length,
        pullRequests: prs.map((p) => ({
          number: p.number,
          title: truncate(p.title, 80),
          user: p.user?.login || "unknown",
          url: p.html_url,
        })),
      };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
}
