/**
 * VORTEXA CLAW — Strict Cryptographic Owner Approval Engine
 *
 * Security Guarantees:
 * - Every state-changing operation MUST go through requestApproval().
 * - Uses crypto.randomBytes for unique approval IDs & VX-XXXX-XXXX verification codes.
 * - Binds SHA-256 hash of action payload so modified actions cannot reuse an approval.
 * - Validates Owner Telegram ID strictly (never trusts code alone or AI calls).
 * - Enforces expiration timestamps, one-time-use codes, and prevents duplicate callback execution.
 * - Records every request, approval, denial, expiration, and execution in approvals.json and audit.jsonl.
 */
import crypto from "node:crypto";

export class ApprovalEngine {
  constructor({ store, logger, defaultExpirationMs = 300000 }) {
    this.store = store;
    this.logger = logger;
    this.defaultExpirationMs = defaultExpirationMs;
    this._inFlight = new Set(); // Prevent concurrent duplicate execution
    this._callbacks = new Map(); // approvalId -> { executeFn }
  }

  _generateId() {
    return crypto.randomBytes(6).toString("hex"); // 12 hex chars
  }

  _generateCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // unambiguous chars
    const bytes = crypto.randomBytes(8);
    let raw = "";
    for (let i = 0; i < 8; i++) {
      raw += alphabet[bytes[i] % alphabet.length];
    }
    return `VX-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  }

  _hashAction(action) {
    const canonical = JSON.stringify({
      agent: action.agent,
      tool: action.tool,
      actionType: action.actionType,
      args: action.args,
    });
    return crypto.createHash("sha256").update(canonical).digest("hex");
  }

  /**
   * Queue a new state-changing action awaiting explicit Owner authorization.
   */
  createRequest({
    agent,
    tool,
    actionType,
    summary,
    detail,
    risk = "HIGH",
    args = {},
    requestedBy,
    chatId,
    expirationMs = null,
    executeFn,
  }) {
    const id = this._generateId();
    const code = this._generateCode();
    const now = Date.now();
    const expiresAt = now + (expirationMs || this.defaultExpirationMs);
    const payloadHash = this._hashAction({ agent, tool, actionType, args });

    const record = {
      id,
      code,
      payloadHash,
      agent: String(agent || "SYSTEM"),
      tool: String(tool || "unknown"),
      actionType: String(actionType || "STATE_CHANGE"),
      summary: String(summary || ""),
      detail: String(detail || ""),
      risk: String(risk || "HIGH").toUpperCase(),
      args,
      requestedBy: String(requestedBy || ""),
      chatId: String(chatId || ""),
      status: "PENDING",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(expiresAt).toISOString(),
      expiresAtMs: expiresAt,
      decidedAt: null,
      decidedBy: null,
      executionResult: null,
    };

    if (typeof executeFn === "function") {
      this._callbacks.set(id, { executeFn, payloadHash });
    }

    this.store.update((db) => {
      db.pending[id] = record;
      return db;
    });

    this.logger?.audit("APPROVAL_REQUESTED", {
      id,
      code,
      agent: record.agent,
      tool: record.tool,
      risk: record.risk,
      requestedBy: record.requestedBy,
    });

    return record;
  }

  expireStale() {
    const now = Date.now();
    const expiredIds = [];

    this.store.update((db) => {
      for (const [id, rec] of Object.entries(db.pending || {})) {
        if (rec.status === "PENDING" && now > rec.expiresAtMs) {
          rec.status = "EXPIRED";
          rec.decidedAt = new Date(now).toISOString();
          db.history.unshift(rec);
          delete db.pending[id];
          this._callbacks.delete(id);
          expiredIds.push(id);
        }
      }
      if (db.history.length > 500) db.history = db.history.slice(0, 500);
      return db;
    });

    for (const id of expiredIds) {
      this.logger?.audit("APPROVAL_EXPIRED", { id });
    }
    return expiredIds;
  }

  getPending() {
    this.expireStale();
    const db = this.store.read();
    return Object.values(db.pending || {}).sort((a, b) => b.expiresAtMs - a.expiresAtMs);
  }

  getHistory(limit = 20) {
    const db = this.store.read();
    return (db.history || []).slice(0, limit);
  }

  getById(id) {
    this.expireStale();
    const db = this.store.read();
    return db.pending?.[id] || (db.history || []).find((h) => h.id === id) || null;
  }

  /**
   * Process Owner ALLOW or DENY decision with strict multi-factor validation.
   */
  async resolveDecision({ id, code, decision, actorId, ownerId }) {
    this.expireStale();

    // 1. Strict Owner Telegram ID check (NEVER bypassable)
    if (!actorId || !ownerId || String(actorId).trim() !== String(ownerId).trim()) {
      this.logger?.audit("APPROVAL_UNAUTHORIZED_ATTEMPT", {
        id,
        actorId: String(actorId || ""),
        decision,
      });
      return {
        ok: false,
        error: "UNAUTHORIZED",
        message: "Only the configured Owner Telegram ID can authorize or deny actions.",
      };
    }

    // 2. Duplicate/concurrent execution lock
    if (this._inFlight.has(id)) {
      return {
        ok: false,
        error: "DUPLICATE_EXECUTION",
        message: "This approval decision is already being processed.",
      };
    }
    this._inFlight.add(id);

    try {
      const db = this.store.read();
      const rec = db.pending?.[id];
      if (!rec) {
        return {
          ok: false,
          error: "NOT_FOUND_OR_RESOLVED",
          message: "Approval request was not found, already used, or has expired.",
        };
      }

      // 3. Expiration check
      if (Date.now() > rec.expiresAtMs) {
        this.expireStale();
        return {
          ok: false,
          error: "EXPIRED",
          message: "Approval request has expired. Please request a new action.",
        };
      }

      // 4. Verification code check (internal constant-time comparison)
      const provided = Buffer.from(String(code || ""), "utf8");
      const expected = Buffer.from(String(rec.code || ""), "utf8");
      if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
        this.logger?.audit("APPROVAL_CODE_MISMATCH", { id, actorId: String(actorId) });
        return {
          ok: false,
          error: "INVALID_CODE",
          message: "Approval verification code mismatch.",
        };
      }

      // 5. Reject reused approval codes
      if (Array.isArray(db.usedCodes) && db.usedCodes.includes(rec.code)) {
        return {
          ok: false,
          error: "CODE_REUSED",
          message: "Approval code has already been consumed.",
        };
      }

      // 6. Verify action payload integrity hash
      const recomputedHash = this._hashAction(rec);
      if (recomputedHash !== rec.payloadHash) {
        this.logger?.audit("APPROVAL_TAMPER_DETECTED", { id });
        return {
          ok: false,
          error: "PAYLOAD_TAMPERED",
          message: "Action payload changed after approval request was created. Rejected.",
        };
      }

      const normDecision = String(decision || "").toUpperCase();
      if (normDecision !== "ALLOW" && normDecision !== "DENY") {
        return { ok: false, error: "INVALID_DECISION", message: "Decision must be ALLOW or DENY." };
      }

      // Consume code and move out of pending atomically BEFORE execution (prevents replay)
      const decidedAt = new Date().toISOString();
      const updatedRecord = {
        ...rec,
        status: normDecision === "ALLOW" ? "APPROVED" : "DENIED",
        decidedAt,
        decidedBy: String(actorId),
      };

      this.store.update((s) => {
        delete s.pending[id];
        if (!Array.isArray(s.usedCodes)) s.usedCodes = [];
        s.usedCodes.push(rec.code);
        if (s.usedCodes.length > 2000) s.usedCodes = s.usedCodes.slice(-2000);
        s.history.unshift(updatedRecord);
        if (s.history.length > 500) s.history = s.history.slice(0, 500);
        return s;
      });

      this.logger?.audit(`APPROVAL_${updatedRecord.status}`, {
        id,
        code: rec.code,
        agent: rec.agent,
        tool: rec.tool,
        decidedBy: String(actorId),
      });

      if (normDecision === "DENY") {
        this._callbacks.delete(id);
        return { ok: true, status: "DENIED", record: updatedRecord, execution: null };
      }

      // Execute bound callback only if hash still matches
      const entry = this._callbacks.get(id);
      this._callbacks.delete(id);

      if (!entry || entry.payloadHash !== rec.payloadHash) {
        updatedRecord.status = "FAILED_EXECUTION";
        updatedRecord.executionResult = { ok: false, error: "Execution handler unavailable after restart." };
        this._updateHistoryRecord(updatedRecord);
        return {
          ok: true,
          status: "FAILED_EXECUTION",
          record: updatedRecord,
          execution: updatedRecord.executionResult,
        };
      }

      let execution;
      try {
        execution = await entry.executeFn();
        updatedRecord.status = execution?.ok === false ? "FAILED_EXECUTION" : "EXECUTED";
        updatedRecord.executionResult = execution;
      } catch (err) {
        execution = { ok: false, error: err?.message || String(err) };
        updatedRecord.status = "FAILED_EXECUTION";
        updatedRecord.executionResult = execution;
      }

      this._updateHistoryRecord(updatedRecord);
      this.logger?.audit("APPROVAL_EXECUTION_FINISHED", {
        id,
        status: updatedRecord.status,
        tool: rec.tool,
      });

      return { ok: true, status: updatedRecord.status, record: updatedRecord, execution };
    } finally {
      this._inFlight.delete(id);
    }
  }

  _updateHistoryRecord(updated) {
    this.store.update((s) => {
      const idx = (s.history || []).findIndex((h) => h.id === updated.id);
      if (idx !== -1) s.history[idx] = updated;
      return s;
    });
  }
}
