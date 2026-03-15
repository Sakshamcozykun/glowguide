const test = require("node:test");
const assert = require("node:assert/strict");

require("../assets/js/config.js");
require("../assets/js/catalog.js");
const retrieval = require("../assets/js/retrieval.js");
const catalog = require("../assets/js/catalog.js");

test("catalogue is non-trivial and every product has a usable link", () => {
  assert.ok(catalog.length >= 20);
  const ids = new Set(catalog.map((product) => product.id));
  assert.equal(ids.size, catalog.length);
  catalog.forEach((product) => {
    assert.match(product.url, /^https:\/\//);
    assert.ok(product.priceINR > 0);
  });
});

test("retrieval ranks products matching hard filters first", () => {
  const results = retrieval.retrieveCandidates({
    skinType: "oily",
    concern: "acne",
    category: "skincare",
    budget: "500-1000",
    query: "serum for acne prone skin",
    urls: [],
  });

  assert.ok(results.length > 0);
  assert.ok(results.length <= 8);
  results.forEach((result) => assert.equal(result.product.category, "skincare"));
  assert.ok(results.some((result) => result.reasons.includes("concern")));
});

test("retrieval respects the budget band", () => {
  const results = retrieval.retrieveCandidates({
    skinType: "any",
    concern: "any",
    category: "skincare",
    budget: "under-500",
    query: "hydrating serum",
    urls: [],
  });

  assert.ok(results.some((result) => result.product.priceINR < 500));
});

test("retrieval boosts brands mentioned in reference links", () => {
  const base = retrieval.retrieveCandidates({
    skinType: "any",
    concern: "any",
    category: "skincare",
    budget: "any",
    query: "serum",
    urls: [],
  });
  const boosted = retrieval.retrieveCandidates({
    skinType: "any",
    concern: "any",
    category: "skincare",
    budget: "any",
    query: "serum",
    urls: ["https://beminimalist.co/products/niacinamide"],
  });

  const find = (rows) => rows.findIndex((row) => row.product.brand === "Minimalist");
  assert.ok(find(boosted) <= find(base));
});

test("retrieval is deterministic for identical inputs", () => {
  const input = {
    skinType: "dry",
    concern: "dryness",
    category: "skincare",
    budget: "any",
    query: "hydrating serum",
    urls: [],
  };
  const ids = (rows) => rows.map((row) => row.product.id);
  assert.deepEqual(ids(retrieval.retrieveCandidates(input)), ids(retrieval.retrieveCandidates(input)));
});

test("budget ranges map to the expected boundaries", () => {
  assert.equal(retrieval.budgetRange("any"), null);
  assert.deepEqual(retrieval.budgetRange("500-1000"), { min: 500, max: 1000 });
  assert.equal(retrieval.budgetRange("2000-plus").max, Infinity);
});
