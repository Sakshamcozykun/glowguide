/**
 * Lightweight, local-only observability.
 *
 * Records timing and stage spans for each recommendation run in localStorage.
 * Nothing is sent off-device, and keys / emails / phone numbers / full URLs
 * are redacted before a record is stored.
 */
(function (root) {
  "use strict";

  const GlowGuide = (root.GlowGuide = root.GlowGuide || {});
  const config = GlowGuide.config;
  const STORAGE_KEY = config.storageKeys.traces;
  const MAX_RECORDS = 20;

  function newId() {
    if (root.crypto && typeof root.crypto.randomUUID === "function") {
      return root.crypto.randomUUID().slice(0, 8);
    }
    return `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function redact(value) {
    let text = String(value == null ? "" : value);
    text = text.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted-key]");
    text = text.replace(/[\w.+-]+@[\w.-]+\.\w+/g, "[redacted-email]");
    text = text.replace(/\b\d{10}\b/g, "[redacted-phone]");
    text = text.replace(/https?:\/\/[^\s]+/g, (url) => {
      try {
        return new URL(url).host;
      } catch (_) {
        return "[redacted-url]";
      }
    });
    return text.slice(0, 300);
  }

  function sanitizeDetail(detail) {
    if (detail == null) return undefined;
    if (typeof detail === "object") {
      const result = {};
      Object.keys(detail).forEach((key) => {
        result[key] = redact(detail[key]);
      });
      return result;
    }
    return redact(detail);
  }

  function start(operation) {
    return {
      traceId: newId(),
      operation: operation || "recommendation",
      startedAt: Date.now(),
      spans: [],
    };
  }

  function span(trace, name, detail) {
    if (!trace) return;
    trace.spans.push({
      name,
      atMs: Date.now() - trace.startedAt,
      detail: sanitizeDetail(detail),
    });
  }

  function list() {
    try {
      const parsed = JSON.parse(root.localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function finish(trace, result = {}) {
    if (!trace) return null;

    const record = {
      traceId: trace.traceId,
      operation: trace.operation,
      timestamp: new Date(trace.startedAt).toISOString(),
      durationMs: Date.now() - trace.startedAt,
      status: result.status || "ok",
      errorType: result.errorType || null,
      model: result.model || config.model,
      promptVersion: result.promptVersion || null,
      attempts: result.attempts || 1,
      candidateCount: result.candidateCount || 0,
      selectedIds: (result.selectedIds || []).slice(0, 6),
      spans: trace.spans,
    };

    try {
      root.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([record, ...list()].slice(0, MAX_RECORDS))
      );
    } catch (_) {
      // Storage may be unavailable in private browsing; tracing is best-effort.
    }

    return record;
  }

  function clear() {
    try {
      root.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      // Ignore unavailable storage.
    }
  }

  GlowGuide.telemetry = { clear, finish, list, newId, redact, span, start };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = GlowGuide.telemetry;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
