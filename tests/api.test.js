const test = require("node:test");
const assert = require("node:assert/strict");

require("../assets/js/config.js");
require("../assets/js/catalog.js");
require("../assets/js/retrieval.js");
require("../assets/js/prompts.js");
const api = require("../assets/js/api.js");
const retrieval = require("../assets/js/retrieval.js");

function geminiResponse(text) {
  return {
    ok: true,
    json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }),
  };
}

test("parseJson handles bare arrays, objects and markdown fences", () => {
  assert.deepEqual(api.parseJson('[{"id":"a"}]'), [{ id: "a" }]);
  assert.equal(api.parseJson('```json\n{"selections":[]}\n```').selections.length, 0);
  assert.throws(() => api.parseJson("no json here"), api.ApiError);
});

test("extractJson keeps supporting legacy array payloads", () => {
  assert.equal(api.extractJson('[{"name":"Serum"}]')[0].name, "Serum");
  assert.equal(api.extractJson('{"products":[{"name":"Cleanser"}]}')[0].name, "Cleanser");
});

test("isHttpUrl allows only http and https URLs", () => {
  assert.equal(api.isHttpUrl("https://example.com/product"), true);
  assert.equal(api.isHttpUrl("http://example.com"), true);
  assert.equal(api.isHttpUrl("javascript:alert(1)"), false);
  assert.equal(api.isHttpUrl(""), false);
});

test("generateRecommendations grounds products in the catalogue", async () => {
  const originalFetch = globalThis.fetch;
  const valid = JSON.stringify({
    selections: [
      {
        id: "minimalist-niacinamide-10",
        why: "Ten percent niacinamide with zinc targets oil and blemishes for this profile.",
      },
      {
        id: "plum-green-tea-moisturizer",
        why: "A lightweight green-tea gel hydrates oily skin without a heavy finish.",
      },
    ],
    summary: "Two focused options for oily, breakout-prone skin.",
  });

  globalThis.fetch = async () => geminiResponse(valid);

  try {
    const preferences = {
      skinType: "oily",
      concern: "acne",
      category: "skincare",
      budget: "500-1000",
      query: "serum for acne",
      urls: [],
    };
    const candidates = retrieval.retrieveCandidates(preferences);
    const result = await api.generateRecommendations({
      preferences,
      candidates,
      apiKey: "test-key",
      traceId: "abc12345",
    });

    assert.equal(result.products.length, 2);
    assert.equal(result.products[0].name, "Niacinamide 10% Face Serum");
    assert.equal(result.products[0].price, "₹549 approx.");
    assert.match(result.products[0].link, /beminimalist\.co/);
    assert.equal(result.meta.attempts, 1);
    assert.equal(result.meta.traceId, "abc12345");
    assert.equal(result.meta.promptVersion, "rag-v2-2026-11-29");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("generateRecommendations repairs an invalid first response", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  const prompts = [];

  globalThis.fetch = async (_url, options) => {
    calls += 1;
    prompts.push(JSON.parse(options.body).contents[0].parts[0].text);

    const text =
      calls === 1
        ? JSON.stringify({
            selections: [{ id: "invented-product", why: "This product does not exist anywhere." }],
            summary: "An invalid first attempt.",
          })
        : JSON.stringify({
            selections: [
              {
                id: "minimalist-spf-50",
                why: "Broad-spectrum SPF 50 protects against pigmentation and ageing.",
              },
              {
                id: "mamaearth-vitamin-c-sunscreen",
                why: "A light gel sunscreen with vitamin C for daily pigmentation care.",
              },
            ],
            summary: "Two sunscreens chosen from the retrieved catalogue.",
          });

    return geminiResponse(text);
  };

  try {
    const preferences = {
      skinType: "any",
      concern: "pigmentation",
      category: "skincare",
      budget: "any",
      query: "sunscreen for pigmentation",
      urls: [],
    };
    const candidates = retrieval.retrieveCandidates(preferences);
    const result = await api.generateRecommendations({
      preferences,
      candidates,
      apiKey: "test-key",
    });

    assert.equal(calls, 2);
    assert.match(prompts[1], /VIOLATIONS/);
    assert.match(prompts[1], /invented-product|outside the candidate set/);
    assert.equal(result.meta.attempts, 2);
    assert.equal(result.products.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("generateRecommendations fails clearly when validation never succeeds", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    geminiResponse('{"selections":[{"id":"invented","why":"Definitely too short"}],"summary":"x"}');

  try {
    await assert.rejects(
      api.generateRecommendations({
        preferences: { query: "serum", urls: [] },
        candidates: retrieval.retrieveCandidates({ query: "serum" }),
        apiKey: "test-key",
      }),
      /Structured output failed after 2 attempt/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
