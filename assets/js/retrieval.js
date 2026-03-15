/**
 * Deterministic retrieval layer (the "R" in RAG).
 *
 * Scores the local catalogue against user filters and free text using a small
 * TF-IDF-style overlap signal plus hard filters. No embeddings or network
 * calls are needed, which keeps the app static and the behaviour testable.
 */
(function (root) {
  "use strict";

  const GlowGuide = (root.GlowGuide = root.GlowGuide || {});
  const config = GlowGuide.config;
  const catalog = GlowGuide.catalog || [];

  const STOPWORDS = new Set([
    "a", "an", "and", "any", "are", "for", "from", "get", "good", "have", "i", "in", "is",
    "it", "my", "need", "of", "on", "or", "our", "product", "products", "recommend", "skin",
    "something", "that", "the", "this", "to", "under", "want", "with", "would", "you", "your",
  ]);

  function tokenize(text) {
    return String(text == null ? "" : text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2 && !STOPWORDS.has(token));
  }

  function documentTokens(product) {
    return tokenize(
      [
        product.name,
        product.brand,
        product.category,
        product.highlights,
        (product.concerns || []).join(" "),
        (product.skinTypes || []).join(" "),
      ].join(" ")
    );
  }

  function buildIdf(documents) {
    const counts = new Map();
    documents.forEach((tokens) => {
      new Set(tokens).forEach((token) => counts.set(token, (counts.get(token) || 0) + 1));
    });

    const total = documents.length || 1;
    const idf = new Map();
    counts.forEach((count, token) => idf.set(token, 1 + Math.log(total / (count + 1))));
    return idf;
  }

  function budgetRange(value) {
    switch (value) {
      case "under-500":
        return { min: 0, max: 500 };
      case "500-1000":
        return { min: 500, max: 1000 };
      case "1000-2000":
        return { min: 1000, max: 2000 };
      case "2000-plus":
        return { min: 2000, max: Infinity };
      default:
        return null;
    }
  }

  function scoreCandidate(product, preferences, idf, queryTokens) {
    let score = 0;
    const reasons = [];
    const prefs = preferences || {};

    if (prefs.category && prefs.category !== "any") {
      if (product.category === prefs.category) {
        score += 3;
        reasons.push("category");
      } else {
        score -= 5;
      }
    }

    if (prefs.skinType && prefs.skinType !== "any") {
      const types = product.skinTypes || [];
      if (types.includes(prefs.skinType) || types.includes("all")) {
        score += 2;
        reasons.push("skin type");
      } else {
        score -= 1;
      }
    }

    if (prefs.concern && prefs.concern !== "any") {
      if ((product.concerns || []).includes(prefs.concern)) {
        score += 3;
        reasons.push("concern");
      }
    }

    const range = budgetRange(prefs.budget);
    if (range) {
      if (product.priceINR >= range.min && product.priceINR < range.max) {
        score += 2;
        reasons.push("budget");
      } else {
        score -= 2;
      }
    }

    const docTokens = new Set(documentTokens(product));
    let overlap = 0;
    queryTokens.forEach((token) => {
      if (docTokens.has(token)) overlap += idf.get(token) || 1;
    });
    if (overlap > 0) {
      score += Math.min(4, overlap * 0.8);
      reasons.push("query terms");
    }

    const urlText = (prefs.urls || []).join(" ").toLowerCase();
    if (urlText && urlText.includes(product.brand.toLowerCase())) {
      score += 1.5;
      reasons.push("reference link");
    }

    return {
      product,
      score: Number(score.toFixed(2)),
      reasons,
    };
  }

  function retrieveCandidates(preferences, options = {}) {
    const limit = options.limit || (config && config.retrieval.candidateLimit) || 8;

    if (!catalog.length) return [];

    const documents = catalog.map(documentTokens);
    const idf = buildIdf(documents);
    const queryTokens = tokenize(
      [preferences && preferences.query, preferences && preferences.concern].join(" ")
    );

    const ranked = catalog
      .map((product) => scoreCandidate(product, preferences, idf, queryTokens))
      .sort((a, b) => b.score - a.score || a.product.priceINR - b.product.priceINR);

    const positive = ranked.filter((item) => item.score > 0);
    return (positive.length ? positive : ranked).slice(0, limit);
  }

  GlowGuide.retrieval = {
    buildIdf,
    budgetRange,
    documentTokens,
    retrieveCandidates,
    scoreCandidate,
    tokenize,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = GlowGuide.retrieval;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
