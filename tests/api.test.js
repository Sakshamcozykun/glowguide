const test = require("node:test");
const assert = require("node:assert/strict");

require("../assets/js/config.js");
const api = require("../assets/js/api.js");

test("buildPrompt includes all user preferences", () => {
  const prompt = api.buildPrompt({
    skinType: "dry",
    concern: "dullness",
    category: "skincare",
    budget: "500-1000",
    query: "vitamin C serum",
    urls: ["https://www.nykaa.com/product/123"],
  });

  assert.match(prompt, /dry skin/);
  assert.match(prompt, /dullness and uneven tone/);
  assert.match(prompt, /between ₹500 and ₹1,000/);
  assert.match(prompt, /https:\/\/www\.nykaa\.com\/product\/123/);
  assert.match(prompt, /vitamin C serum/);
  assert.match(prompt, /ONLY a JSON array/);
});

test("extractJson parses a bare JSON array", () => {
  const products = api.extractJson('[{"name":"Serum","brand":"Plum"}]');
  assert.equal(products.length, 1);
  assert.equal(products[0].brand, "Plum");
});

test("extractJson strips markdown fences and surrounding commentary", () => {
  const products = api.extractJson(
    'Here you go:\n```json\n[{"name":"Cleanser","brand":"Minimalist"}]\n```\nHope this helps!'
  );
  assert.equal(products[0].name, "Cleanser");
});

test("extractJson accepts an object with a products array", () => {
  assert.equal(api.extractJson('{"products":[{"name":"SPF","brand":"Plum"}]}')[0].name, "SPF");
});

test("extractJson rejects text without an array", () => {
  assert.throws(() => api.extractJson("I cannot help with that"), api.ApiError);
});

test("normalizeProducts drops incomplete items and unsafe links", () => {
  const products = api.normalizeProducts([
    {
      name: "Vitamin C Serum",
      brand: "Plum",
      price: "₹649 approx.",
      description: "Brightens dull skin.",
      link: "javascript:alert(1)",
      icon: "🍊",
    },
    { name: "Unknown", brand: "", price: "₹100" },
    null,
  ]);

  assert.equal(products.length, 1);
  assert.equal(products[0].link, "");
  assert.equal(products[0].icon, "🍊");
});

test("normalizeProducts supplies defaults for optional fields", () => {
  const [product] = api.normalizeProducts([{ name: "Cleanser", brand: "Minimalist" }]);
  assert.equal(product.price, "Price on store");
  assert.equal(product.icon, "✦");
  assert.match(product.description, /Check the store page/);
});

test("isHttpUrl allows only http and https URLs", () => {
  assert.equal(api.isHttpUrl("https://example.com/product"), true);
  assert.equal(api.isHttpUrl("http://example.com"), true);
  assert.equal(api.isHttpUrl("javascript:alert(1)"), false);
  assert.equal(api.isHttpUrl(""), false);
});
