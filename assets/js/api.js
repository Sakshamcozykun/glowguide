/**
 * Gemini API client with structured-output validation and one repair retry.
 * No DOM access in this file, so it runs in Node tests and the eval harness.
 */
(function (root) {
  "use strict";

  const GlowGuide = (root.GlowGuide = root.GlowGuide || {});
  const config = GlowGuide.config;
  const prompts = GlowGuide.prompts;

  class ApiError extends Error {
    constructor(message, details = {}) {
      super(message);
      this.name = "ApiError";
      this.status = details.status;
      this.cause = details.cause;
    }
  }

  function stripFences(raw) {
    const text = String(raw == null ? "" : raw).trim();
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    return fenced ? fenced[1].trim() : text;
  }

  function parseJson(raw) {
    const text = stripFences(raw);
    const firstBracket = text.indexOf("[");
    const firstBrace = text.indexOf("{");
    const start = firstBracket === -1 ? firstBrace : firstBrace === -1 ? firstBracket : Math.min(firstBracket, firstBrace);
    const end = Math.max(text.lastIndexOf("]"), text.lastIndexOf("}"));

    if (start === -1 || end < start) {
      throw new ApiError("The AI response did not contain JSON.");
    }

    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch (error) {
      throw new ApiError("The AI returned malformed JSON.", { cause: error });
    }
  }

  /** Kept for backwards compatibility with early tests and callers. */
  function extractJson(raw) {
    const parsed = parseJson(raw);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.products)) return parsed.products;
    throw new ApiError("The AI response did not contain a list of products.");
  }

  function isHttpUrl(value) {
    if (typeof value !== "string") return false;
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch (_) {
      return false;
    }
  }

  function friendlyError(status, message) {
    if (status === 400 && /api[_-]?key/i.test(message)) {
      return "That API key was rejected. Check it in API settings and try again.";
    }
    if (status === 400) return "The request was rejected. Try rephrasing your preferences.";
    if (status === 403) return "This key cannot access the Gemini API. Check its permissions.";
    if (status === 429) return "The free-tier rate limit was reached. Wait a moment and retry.";
    if (status >= 500) return "Google's API is temporarily unavailable. Please try again soon.";
    return message || "Something went wrong while contacting the AI service.";
  }

  async function callGemini(prompt, apiKey, signal) {
    let response;
    try {
      response = await fetch(config.apiEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: "application/json",
          },
        }),
        signal,
      });
    } catch (error) {
      if (error && error.name === "AbortError") throw error;
      throw new ApiError("Could not reach the AI service. Check your connection.", {
        cause: error,
      });
    }

    let body;
    try {
      body = await response.json();
    } catch (_) {
      body = null;
    }

    if (!response.ok) {
      const message = (body && body.error && body.error.message) || "";
      throw new ApiError(friendlyError(response.status, message), {
        status: response.status,
      });
    }

    const parts =
      body &&
      body.candidates &&
      body.candidates[0] &&
      body.candidates[0].content &&
      body.candidates[0].content.parts;

    const text = Array.isArray(parts)
      ? parts.map((part) => part.text || "").join("")
      : "";

    if (!text.trim()) {
      throw new ApiError("The AI returned an empty response. Please try again.");
    }
    return text;
  }

  async function generateRecommendations(options = {}) {
    const { preferences, candidates, apiKey, signal, traceId } = options;
    const startedAt = Date.now();

    if (!apiKey) {
      throw new ApiError("Add your Gemini API key in API settings first.");
    }
    if (!Array.isArray(candidates) || !candidates.length) {
      throw new ApiError("No products matched those filters. Try broadening your request.");
    }

    const allowedIds = candidates.map((candidate) => candidate.product.id);
    const byId = new Map(candidates.map((candidate) => [candidate.product.id, candidate]));

    let payload = null;
    let violations = [];
    let previousOutput = "";
    let attempts = 0;

    for (let attempt = 1; attempt <= config.generation.maxAttempts; attempt += 1) {
      attempts = attempt;
      const prompt =
        attempt === 1
          ? prompts.buildGroundedPrompt({ preferences, candidates })
          : prompts.buildRepairPrompt({ violations, previousOutput, candidates });

      const raw = await callGemini(prompt, apiKey, signal);
      previousOutput = raw;

      let parsed;
      try {
        parsed = parseJson(raw);
      } catch (error) {
        violations = [error.message];
        continue;
      }

      const validated = prompts.validateSelection(parsed, allowedIds);
      if (validated.ok) {
        payload = validated;
        break;
      }
      violations = validated.violations;
    }

    if (!payload) {
      throw new ApiError(
        `Structured output failed after ${attempts} attempt(s): ${violations[0] || "unknown validation error"}`
      );
    }

    const selectedIds = payload.selections.map((selection) => selection.id);
    const products = payload.selections.map((selection, index) => {
      const candidate = byId.get(selection.id);
      const product = candidate.product;
      const why = String(selection.why).trim();

      return {
        ...product,
        link: product.url,
        price: `₹${product.priceINR} approx.`,
        description: why,
        why,
        retrievalScore: candidate.score,
        retrievalSignals: candidate.reasons,
        rank: index + 1,
      };
    });

    return {
      products,
      meta: {
        traceId: traceId || null,
        attempts,
        promptVersion: prompts.VERSION,
        model: config.model,
        candidateCount: candidates.length,
        selectedIds,
        summary: String(payload.summary || "").trim(),
        latencyMs: Date.now() - startedAt,
      },
    };
  }

  GlowGuide.api = {
    ApiError,
    callGemini,
    extractJson,
    generateRecommendations,
    isHttpUrl,
    parseJson,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = GlowGuide.api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
