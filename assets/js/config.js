/**
 * Static configuration for GlowGuide.
 * Exposed on globalThis so the same files run in the browser, in Node tests
 * and in the offline evaluation harness without a bundler.
 */
(function (root) {
  "use strict";

  const GlowGuide = (root.GlowGuide = root.GlowGuide || {});

  GlowGuide.config = Object.freeze({
    model: "gemini-2.0-flash",
    apiEndpoint:
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
    maxReferenceUrls: 5,
    maxQueryLength: 400,

    retrieval: Object.freeze({
      candidateLimit: 8,
    }),

    generation: Object.freeze({
      minSelections: 2,
      maxSelections: 4,
      maxAttempts: 2,
      timeoutMs: 30000,
    }),

    storageKeys: Object.freeze({
      apiKey: "glowguide.geminiApiKey",
      traces: "glowguide.traces",
    }),

    brands: Object.freeze([
      {
        name: "Nykaa",
        initial: "N",
        description: "India's largest beauty destination for makeup, skincare and hair care.",
        url: "https://www.nykaa.com",
      },
      {
        name: "Mamaearth",
        initial: "M",
        description: "Toxin-free, naturally inspired skincare and personal care.",
        url: "https://mamaearth.in",
      },
      {
        name: "Plum",
        initial: "P",
        description: "100% vegan and cruelty-free skincare backed by research.",
        url: "https://www.plumgoodness.com",
      },
      {
        name: "Minimalist",
        initial: "Mi",
        description: "Evidence-based formulations with clearly listed active ingredients.",
        url: "https://beminimalist.co",
      },
      {
        name: "Lakmé",
        initial: "L",
        description: "A long-standing Indian colour cosmetics brand with a wide range.",
        url: "https://www.lakmeindia.com",
      },
      {
        name: "SUGAR",
        initial: "S",
        description: "Bold, modern makeup created for Indian skin tones and climates.",
        url: "https://in.sugarcosmetics.com",
      },
    ]),
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
