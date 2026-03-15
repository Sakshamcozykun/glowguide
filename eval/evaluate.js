/**
 * Offline evaluation harness for the retrieval + structured-output pipeline.
 * Uses a deterministic mock generator, so no API key or network is required.
 *
 * Run: npm run eval
 */
const fs = require("node:fs");
const path = require("node:path");

require("../assets/js/config.js");
const catalog = require("../assets/js/catalog.js");
const retrieval = require("../assets/js/retrieval.js");
const prompts = require("../assets/js/prompts.js");

const fixturesPath = path.join(__dirname, "fixtures.json");
const reportPath = path.join(__dirname, "report.md");
const fixtures = JSON.parse(fs.readFileSync(fixturesPath, "utf8"));

/** Mock stand-in for the LLM: picks the top candidates and writes a rationale. */
function mockGenerate(candidates) {
  const selections = candidates.slice(0, 3).map((candidate) => ({
    id: candidate.product.id,
    why: `Selected because it matches ${candidate.reasons.join(", ") || "the request"} in the catalogue.`,
  }));

  return {
    selections,
    summary: "A grounded shortlist drawn from the retrieved product catalogue.",
  };
}

function evaluateCase(fixture) {
  const candidates = retrieval.retrieveCandidates(fixture.input);
  const candidateIds = candidates.map((candidate) => candidate.product.id);
  const expected = fixture.expectedIds;

  const hits = expected.filter((id) => candidateIds.includes(id));
  const recallAt8 = expected.length ? hits.length / expected.length : 0;

  const firstRank = expected.reduce((best, id) => {
    const index = candidateIds.indexOf(id);
    return index !== -1 && (best === null || index < best) ? index : best;
  }, null);
  const reciprocalRank = firstRank === null ? 0 : 1 / (firstRank + 1);

  const payload = mockGenerate(candidates);
  const validation = prompts.validateSelection(payload, candidateIds);
  const selectedIds = payload.selections.map((selection) => selection.id);
  const groundedness = selectedIds.every((id) => candidateIds.includes(id)) ? 1 : 0;

  const repeatIds = retrieval
    .retrieveCandidates(fixture.input)
    .map((candidate) => candidate.product.id);
  const deterministic = JSON.stringify(repeatIds) === JSON.stringify(candidateIds);

  return {
    id: fixture.id,
    description: fixture.description,
    expectedCount: expected.length,
    hits,
    recallAt8,
    reciprocalRank,
    groundedness,
    schemaValid: validation.ok ? 1 : 0,
    deterministic: deterministic ? 1 : 0,
    candidateIds: candidateIds.slice(0, 5),
  };
}

const results = fixtures.map(evaluateCase);
const mean = (key) =>
  results.reduce((sum, row) => sum + row[key], 0) / (results.length || 1);

const negativePayload = {
  selections: [
    { id: "not-in-catalogue", why: "This id was invented by the model and should be rejected." },
  ],
  summary: "A summary that is long enough to pass the other checks.",
};
const negativeValidation = prompts.validateSelection(negativePayload, catalog.map((p) => p.id));

const round = (value) => value.toFixed(3);
const now = new Date().toISOString();

const lines = [
  "# Offline evaluation report",
  "",
  `Generated: ${now}`,
  `Prompt version: \`${prompts.VERSION}\` · Catalogue size: ${catalog.length} · Fixtures: ${results.length}`,
  "",
  "No network calls or API key are used. The generator is mocked with a deterministic",
  "top-k selector so retrieval, grounding and schema validation can be measured offline.",
  "",
  "## Aggregate metrics",
  "",
  "| Metric | Result | What it measures |",
  "| --- | --- | --- |",
  `| Recall@8 | ${round(mean("recallAt8"))} | Share of expected products present in the retrieved candidate set |`,
  `| Mean reciprocal rank | ${round(mean("reciprocalRank"))} | How highly the first relevant product is ranked |`,
  `| Groundedness rate | ${round(mean("groundedness"))} | Selected ids that exist in the retrieved candidate set |`,
  `| Schema validity rate | ${round(mean("schemaValid"))} | Mock output passing \`validateSelection\` |`,
  `| Determinism rate | ${round(mean("deterministic"))} | Identical candidates for identical inputs |`,
  `| Negative validation | ${negativeValidation.ok ? "FAIL" : "PASS"} | Invented product id is rejected |`,
  "",
  "## Per-fixture results",
  "",
  "| Fixture | Expected | Hits | Recall@8 | RR | Grounded | Schema | Stable |",
  "| --- | ---: | ---: | ---: | ---: | :---: | :---: | :---: |",
  ...results.map(
    (row) =>
      `| ${row.id} | ${row.expectedCount} | ${row.hits.length} | ${round(row.recallAt8)} | ${round(row.reciprocalRank)} | ${row.groundedness ? "yes" : "no"} | ${row.schemaValid ? "yes" : "no"} | ${row.deterministic ? "yes" : "no"} |`
  ),
  "",
  "## Interpretation",
  "",
  "- Retrieval is a lexical/hard-filter scorer, not an embedding model. It is fast,",
  "  explainable and deterministic, but it will miss queries that need deep synonyms.",
  "- Groundedness and schema checks are independent of the model: even a bad generation",
  "  cannot introduce a product, price or URL that is absent from the catalogue.",
  "- The live pipeline adds one repair attempt when validation fails; this harness tests",
  "  the validator directly because the generator is mocked.",
  "",
  "## Top candidates (first five) by fixture",
  "",
  ...results.map((row) => `- **${row.id}**: ${row.candidateIds.join(", ")}`),
  "",
];

fs.writeFileSync(reportPath, lines.join("\n"));
console.log(lines.join("\n"));
console.log(`Report written to ${path.relative(process.cwd(), reportPath)}`);
