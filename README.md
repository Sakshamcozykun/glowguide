# glowguide

plain html, css and javascript · no build step · no backend

a small, browser-only beauty advisor. you ask for something like "a hydrating serum for dry skin under ₹500" and get a short list of indian products, with reasons. the model never invents the merchandise. it only picks from a candidate set we retrieved locally, and the names, prices, emojis and store links all come from our own catalogue. no fake products, no made-up prices, no dead links.

## what this is

glowguide is a grounded example of retrieval-augmented generation that fits in a static site. there is no server and no build step. the catalogue has 24 products. retrieval is deterministic and hands the top 8 candidates to gemini 2.0 flash. the model returns ids and a short explanation, nothing else. we look the ids back up locally to render the cards.

i also wanted to see what it was doing. so there are local traces, a settings dialog for the key, and a **Diagnostics** dialog for the behind-the-scenes stuff.

## why i made it

the original app was static, and i wanted to keep it that way. hosting is just files, and your gemini key stays in your browser in `localStorage`. there is no key committed to this repo.

i wanted something i could actually check, too. with 24 products a deterministic scorer is plenty. it is fast, you can see why something matched, and it runs in tests with no network. embeddings would have been fancier and a lot harder to inspect.

## run it

get a free key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/Sakshamcozykun/glowguide.git
cd glowguide
python3 -m http.server 8000
```

open <http://localhost:8000>, click **API settings**, save your key, then use the form. `index.html` works if you just open the file directly. a local server is the nicer route.

to check the pipeline without a key or a network call

```bash
npm test        # 19 unit tests, no network or key needed
npm run eval    # regenerates eval/report.md from 7 golden fixtures
```

## how it works

1. the form takes your request.
2. `assets/js/retrieval.js` scores the 24 products in `assets/js/catalog.js` with a deterministic TF-IDF-style scorer, with hard filters for skin type, concern, category and budget. the top 8 go forward.
3. `assets/js/prompts.js` builds the versioned prompt. yours is `rag-v2-2026-11-29`. your text is fenced off as untrusted input, and the json schema goes in the prompt as well.
4. `assets/js/api.js` calls gemini 2.0 flash with `responseMimeType: application/json`. the answer is expected to look like `{ selections: [{id, why}], summary }`.
5. we parse it and check it against the json schema. if it fails, we send back the exact violations and do one repair retry. two attempts total, then we stop.
6. ids are accepted only if they are in the candidate set. the catalogue lookup happens after that, so an invented id can't turn into an invented product in the ui.
7. `assets/js/telemetry.js` writes redacted traces locally. the **Diagnostics** dialog shows stage spans, latency, attempt count, prompt version and the ids that were picked.

## the numbers

from [`eval/report.md`](eval/report.md). 7 fixtures, 24 products, no network.

| metric | result |
| --- | --- |
| recall@8 | 1.000 |
| mrr | 0.929 |
| groundedness | 1.000 |
| schema validity | 1.000 |
| determinism | 1.000 |
| negative validation (invented id rejected) | PASS |

`npm test` runs 19 node tests over retrieval, prompts, api and telemetry. one of them mocks fetch to exercise the repair loop.

### the honest bit

this is a tiny, hand-labelled eval set. i labelled those 7 queries myself, so the numbers mostly say the pipeline is consistent. they don't prove it handles a strange request at 11pm, or that the model's explanations are any good. live output still needs a human to read it. prices in the catalogue are approximate and will go stale, which is why the ui shows a disclaimer. every signal behind a recommendation is on screen so you can judge it yourself.

## stuff i would tell you

the layout, roughly

```
glowguide/
├── index.html                  # UI, tabs, settings + diagnostics dialogs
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

`assets/js/config.js` holds the model, endpoint, retrieval limit, selection bounds, retry count, timeout, storage keys and featured brands. `assets/js/catalog.js` is the source of truth. add a product there and it becomes retrievable and selectable without any other change. all prices are illustrative.

a few calls i made

- lexical retrieval instead of embeddings. at 24 products it is fast, explainable, offline-testable, and it runs straight from `file://` with zero dependencies. the trade-off is weaker synonym handling, noted in the eval report.
- no backend. static files are cheap and the key stays with you. a deployment with a shared key would need a rate-limited server proxy, see [SECURITY.md](SECURITY.md).
- two checks before rendering. models can wrap json in markdown, invent ids or ignore cardinality rules. parsing plus schema validation, with a repair retry that carries the exact violations, catches most of that.

your key lives in `localStorage` and goes only to google in the `x-goog-api-key` header. it never lands in a trace, and that is covered by a test. reference urls are restricted to public http(s) hosts, user text is delimited as untrusted data, requests time out after 30 seconds, and a new submission cancels the previous one. the full list is in [docs/safety.md](docs/safety.md). design notes and trade-offs are in [docs/architecture.md](docs/architecture.md).

if you're borrowing this for a job application, [docs/resume-highlights.md](docs/resume-highlights.md) has a 30-second pitch, resume bullets, the metrics worth quoting, and likely interview questions.

things i'd add next

- embedding-based retrieval with a small local vector index
- a human-labelled set for rationale quality
- ingredient exclusion and brand blocking filters
- an optional server proxy for shared-key deployments

changes to retrieval, prompts or api handling need tests. see [CONTRIBUTING.md](CONTRIBUTING.md). then run `npm test && npm run eval`.

## license

MIT. see [LICENSE](LICENSE).
