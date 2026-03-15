# GlowGuide

**A grounded, browser-only AI beauty advisor — and a compact portfolio project for AI engineering roles.**

![Vanilla HTML/CSS/JS](https://img.shields.io/badge/stack-vanilla%20HTML%2FCSS%2FJS-orange?style=flat-square)
![Gemini 2.0 Flash](https://img.shields.io/badge/model-Gemini%202.0%20Flash-4285F4?style=flat-square)
![RAG](https://img.shields.io/badge/pattern-grounded%20RAG-7B5EA7?style=flat-square)
![Tests](https://img.shields.io/badge/tests-19%20passing-green?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)

GlowGuide turns a plain-language request ("a hydrating serum for dry skin under ₹500") into a
short, explainable shortlist of Indian beauty products. The LLM does **not** invent products,
prices or links: it selects from a locally retrieved candidate set and writes a rationale. The
result is a small but complete example of retrieval-augmented generation, structured output
validation, offline evaluation and local observability — with no backend and no build step.

---

## AI engineering highlights

| Skill | How it is demonstrated | Code |
| --- | --- | --- |
| Retrieval / grounding | Deterministic TF-IDF-style scorer over a 24-product catalogue with hard filters for skin type, concern, category and budget | [`assets/js/retrieval.js`](assets/js/retrieval.js), [`assets/js/catalog.js`](assets/js/catalog.js) |
| Prompt engineering | Versioned prompt (`rag-v2-2026-11-29`), explicit grounding rules, untrusted-input delimiters, JSON schema in the prompt | [`assets/js/prompts.js`](assets/js/prompts.js) |
| Structured outputs | `responseMimeType: application/json`, schema validation, one repair retry with the exact violations | [`assets/js/api.js`](assets/js/api.js), [`assets/js/prompts.js`](assets/js/prompts.js) |
| Evaluation | Golden fixtures, Recall@8, MRR, groundedness, schema validity, determinism, negative validation case | [`eval/`](eval/), [`eval/report.md`](eval/report.md) |
| Observability | Local trace records with stage spans, latency, attempt count, prompt version and selected IDs | [`assets/js/telemetry.js`](assets/js/telemetry.js), **Diagnostics** dialog |
| Safety | Key redaction, URL allowlisting, prompt-injection framing, input caps, request timeout and cancellation | [`docs/safety.md`](docs/safety.md) |
| Testing | 19 Node tests including a mocked-fetch test that verifies the repair loop | [`tests/`](tests/) |

## Quick start

### 1. Get a Gemini API key

Create a free key in [Google AI Studio](https://aistudio.google.com/apikey).

### 2. Run locally

```bash
git clone https://github.com/Sakshamcozykun/glowguide.git
cd glowguide
python3 -m http.server 8000
```

Open <http://localhost:8000>, click **API settings**, save your key, then use the form.
`index.html` also works when opened directly; a local server is recommended.

### 3. Verify the pipeline

```bash
npm test        # 19 unit tests, no network or key needed
npm run eval    # regenerates eval/report.md from 7 golden fixtures
```

## Pipeline

```
Form input
   │
   ├──▶ retrieval.js ── scores 24 catalogue products ──▶ top 8 candidates
   │                                                        │
   │                                                        ▼
   └──▶ prompts.js ── versioned grounded prompt ──▶ Gemini 2.0 Flash
                                                        │
                                    JSON { selections: [{id, why}], summary }
                                                        │
                                                        ▼
                              validateSelection ──fail──▶ repair prompt (1 retry)
                                                        │ pass
                                                        ▼
                              catalogue lookup ──▶ product cards + meta badges
                                                        │
                                                        ▼
                                          telemetry (local, redacted traces)
```

The model only returns candidate **IDs** and a rationale. Names, prices, images/emojis and store
links are read from the catalogue, so hallucinated product facts cannot reach the UI.

## Offline evaluation results

From [`eval/report.md`](eval/report.md) — 7 fixtures, 24 products, no network:

| Metric | Result |
| --- | --- |
| Recall@8 | 1.000 |
| Mean reciprocal rank | 0.929 |
| Groundedness rate | 1.000 |
| Schema validity rate | 1.000 |
| Determinism rate | 1.000 |
| Negative validation (invented ID rejected) | PASS |

These are deliberately small, transparent benchmarks. They measure the deterministic parts of
the pipeline; live model quality still needs human review, which is why the UI shows a price
disclaimer and every retrieval signal behind a recommendation.

## Project structure

```
glowguide/
├── index.html                  # Semantic UI, tabs, settings + diagnostics dialogs
├── assets/
│   ├── css/styles.css          # Design tokens, responsive layout, a11y states
│   └── js/
│       ├── config.js           # Model, endpoint, limits, storage keys, brands
│       ├── catalog.js          # Curated 24-product catalogue (source of truth)
│       ├── retrieval.js        # Deterministic candidate scoring
│       ├── prompts.js          # Versioned prompts, schema, validation, repair prompt
│       ├── api.js              # Gemini client, parse, validate, retry, catalogue lookup
│       ├── telemetry.js        # Redacted local traces
│       ├── ui.js               # Escaped rendering helpers
│       └── app.js              # Controller, guardrails, orchestration
├── eval/
│   ├── fixtures.json           # Golden queries with expected product IDs
│   ├── evaluate.js             # Offline metric runner
│   └── report.md               # Committed evaluation report
├── tests/                      # 19 Node tests across retrieval, prompts, api, telemetry
├── docs/
│   ├── architecture.md         # Design notes and trade-offs
│   ├── safety.md               # Guardrails and failure modes
│   └── resume-highlights.md    # Resume bullets, pitch and interview talking points
├── package.json                # npm test / npm run eval (zero dependencies)
├── CONTRIBUTING.md
├── SECURITY.md
└── LICENSE
```

## Configuration

`assets/js/config.js` controls the model, endpoint, retrieval limit, selection bounds, retry
count, timeout, storage keys and featured brands. `assets/js/catalog.js` is the product source
of truth: add a product there and it becomes retrievable and selectable without any other change.
All prices are approximate and illustrative.

## Design decisions

- **Why lexical retrieval instead of embeddings?** At 24 products, a deterministic scorer is
  fast, explainable, offline-testable and good enough. It also makes the whole pipeline runnable
  from `file://` with zero dependencies. The trade-off is weaker synonym handling, documented in
  the eval report.
- **Why no backend?** The original app was static. Keeping it static means the user's key stays
  in their browser and hosting is just static files. A production deployment with a shared key
  would need a rate-limited server proxy — see [`SECURITY.md`](SECURITY.md).
- **Why validate twice (parse + schema)?** Models can wrap JSON in Markdown, invent IDs or ignore
  cardinality rules. A repair retry with the exact violations recovers most format errors
  without exposing bad data to the UI.

## Privacy and security

The key lives in `localStorage`, is sent only to Google in the `x-goog-api-key` header, and is
never written to traces (redaction is tested). Reference URLs are restricted to public http(s)
hosts, user text is delimited as untrusted data, requests time out after 30 seconds, and a new
submission cancels the previous one. Full details: [`docs/safety.md`](docs/safety.md).

## Using this project for job applications

See [`docs/resume-highlights.md`](docs/resume-highlights.md) for a 30-second pitch, resume bullets,
concrete metrics to quote, and likely interview questions with suggested answers.

## Roadmap

- [ ] Embedding-based retrieval with a small local vector index
- [ ] Human-labelled evaluation set for rationale quality
- [ ] Ingredient exclusion and brand blocking filters
- [ ] Optional server-side proxy for shared-key deployments

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Tests are required for changes to retrieval, prompts or
API handling: `npm test && npm run eval`.

## License

MIT — see [LICENSE](LICENSE).
