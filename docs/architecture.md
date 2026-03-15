# Architecture notes

GlowGuide is a static, zero-dependency app. Eight classic scripts are loaded with `defer` in a
deliberate order, each attaching to a single `globalThis.GlowGuide` namespace. There is no
bundler, so the same files run in the browser, in Node tests and in the eval harness.

## Load order

```
config → catalog → retrieval → prompts → api → telemetry → ui → app
```

`config`, `catalog`, `retrieval`, `prompts`, `api` and `telemetry` never touch the DOM. That
separation is what makes the pipeline testable without a browser.

## Layers

| Layer | File | Responsibility |
| --- | --- | --- |
| Markup | `index.html` | Semantic form, tab panels, settings and diagnostics dialogs. |
| Presentation | `assets/css/styles.css` | Tokens, responsive layout, focus-visible and reduced-motion support. |
| Data | `assets/js/catalog.js` | 24 products with IDs, filters, approximate prices and store URLs. |
| Retrieval | `assets/js/retrieval.js` | Tokenisation, IDF weights, hard filters, scored top-8 candidates. |
| Prompting | `assets/js/prompts.js` | Versioned prompt, JSON schema, validation and repair prompt. |
| Generation | `assets/js/api.js` | Gemini request, JSON parsing, validation loop, catalogue lookup. |
| Observability | `assets/js/telemetry.js` | Redacted local traces with stage spans. |
| View | `assets/js/ui.js` | Escaped rendering of cards, URLs, badges and trace details. |
| Controller | `assets/js/app.js` | State, guardrails, orchestration and request cancellation. |

## Request lifecycle

1. **Validate** — query length, existing key, and safe reference URLs are checked in `app.js`.
2. **Retrieve** — `retrieval.js` scores all catalogue items. Category mismatches are penalised
   heavily; skin type, concern, budget, query-term overlap and reference-link brand hints add
   positive weight. Results are deterministic and sorted by score, then price.
3. **Prompt** — `prompts.js` renders the candidates with their retrieval signals into a versioned
   prompt. User text sits between untrusted-input markers whose own delimiters are neutralised.
4. **Generate** — `api.js` calls `generateContent` with `responseMimeType: application/json` and
   `temperature: 0.4`. The key travels in `x-goog-api-key`, not in the URL.
5. **Validate / repair** — `parseJson` strips code fences, then `validateSelection` checks the
   object shape, cardinality, allowed IDs, uniqueness and rationale length. On failure, a second
   request includes the exact violations and valid IDs. Total attempts are capped at two.
6. **Resolve** — selected IDs are mapped back to catalogue records. Product facts come from the
   catalogue; only `why` and `summary` come from the model.
7. **Trace** — spans for retrieval, generation and errors are recorded locally with redaction.
   Results show a meta strip with prompt version, candidate count, attempts, latency and trace ID.

## Grounding invariant

> No product name, price or URL in the UI can originate from the model.

The model's only structured influence over the product list is a set of IDs drawn from the
retrieved candidate set. This is enforced in `validateSelection` and covered by tests and eval
fixtures (including an invented-ID negative case).

## Evaluation strategy

`eval/evaluate.js` runs seven golden fixtures through the real retriever, uses a deterministic
mock generator, and measures Recall@8, reciprocal rank, groundedness, schema validity,
determinism and negative validation. It writes `eval/report.md`. Network calls are absent, so
the suite is fast and reproducible.

Unit tests complement it by stubbing `fetch` to verify the repair loop and catalogue lookup.

## Trade-offs and limitations

- Lexical retrieval is explainable but misses deep synonyms; embeddings would improve recall.
- The catalogue is hand-curated and static; prices and links can become stale.
- Trace history is local (20 records max) and is not a substitute for production telemetry.
- LLM rationale quality is not automatically scored; the eval harness checks structure, not
  writing quality.
- A client-side key is acceptable for a personal demo, not for a public multi-user deployment.
