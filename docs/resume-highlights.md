# Using GlowGuide in AI engineer applications

This file is written to be copied from, not read top-to-bottom. Adjust the numbers if you change
the catalogue or fixtures.

## 30-second pitch

> GlowGuide is a browser-only AI beauty advisor I built to demonstrate production-style LLM
> engineering without a backend. A deterministic retriever scores a curated 24-product catalogue,
> and Gemini 2.0 Flash is constrained to select only from those retrieved IDs and explain each
> choice. I added versioned prompts with a JSON schema, a validation-plus-repair loop, an offline
> evaluation harness (1.0 Recall@8, 0.93 MRR, 1.0 groundedness across 7 fixtures), and local
> redacted tracing with a Diagnostics UI. It ships as zero-dependency vanilla HTML/CSS/JS with 19
> passing tests.

## Resume bullets

- Built a **retrieval-augmented generation** pipeline over a curated 24-product catalogue using
  deterministic TF-IDF-style scoring and hard filters, achieving **1.0 Recall@8** and **0.93 MRR**
  on 7 golden fixtures.
- Engineered **versioned prompts** (`rag-v2`) with explicit grounding rules, JSON schema
  constraints and untrusted-input delimiters; constrained the LLM to emit candidate IDs only, so
  product names, prices and links always come from trusted data.
- Implemented **structured-output validation with a repair loop**: malformed or out-of-schema
  responses trigger one follow-up request containing exact validation violations, capped at two
  attempts.
- Created an **offline evaluation harness** measuring Recall@8, MRR, groundedness, schema validity,
  determinism and negative validation, with a committed report regenerated via `npm run eval`.
- Added **local observability** with redacted trace spans, latency, attempt counts and prompt
  version, exposed through an in-app Diagnostics dialog; wrote 19 Node tests covering retrieval,
  prompts, the mocked-fetch repair path and PII redaction.
- Hardened the client with public-URL allowlisting, input caps, prompt-injection framing, request
  cancellation, a 30-second timeout and HTML escaping of all dynamic content.

## Skills to list

`LLM integration` · `RAG` · `prompt engineering` · `structured output / JSON schema` ·
`evaluation & benchmarking` · `retrieval ranking` · `observability` · `prompt-injection defense` ·
`JavaScript` · `Node.js testing` · `REST APIs` · `Gemini API` · `accessibility`

## Short summary for a job post / LinkedIn "About"

> I build LLM applications that are grounded, testable and observable. GlowGuide is a compact
> example: a browser-only beauty advisor where a deterministic retriever supplies candidate
> products, Gemini selects and explains from that set, schema validation repairs bad outputs, and
> an offline eval harness plus local tracing make the behaviour measurable. Zero dependencies,
> 19 tests, fully documented trade-offs.

## Two-minute demo script

1. Open <http://localhost:8000>. Show the form and explain that filters feed a local retriever.
2. Set skin type **Oily**, concern **Acne**, category **Skincare**, budget **₹500–₹1,000**, and
   search "oil controlling serum".
3. Point to the cards: each shows the AI's rationale, catalogue highlights and retrieval-signal
   badges. Explain that the price and link came from the catalogue, not the model.
4. Point to the meta strip: prompt version, 8 candidates retrieved, 1 attempt, latency, trace ID.
5. Open **Diagnostics** and expand a trace to show stage spans and redaction.
6. Open `eval/report.md` and `npm test` output to show measurable quality gates.

## Likely interview questions

**Q: Why not just send the user's query straight to Gemini?**
A: That produces ungrounded product names, prices and links. Retrieval narrows the answer space to
a curated catalogue and makes the output auditable. The model's job is selection plus explanation,
not fabrication.

**Q: Why lexical retrieval instead of embeddings?**
A: With 24 products, a deterministic scorer is faster, explainable, free and fully testable in
Node. It also keeps the app static and dependency-free. I'd move to embeddings when the catalogue
grows or synonym matching becomes the dominant error; I documented that as a limitation.

**Q: How do you handle malformed LLM output?**
A: The request uses `responseMimeType: application/json`. I strip fences, parse defensively, then
validate the object against a schema I control — cardinality, allowed IDs, unique IDs, rationale
length. On failure I send one repair prompt containing the exact violations and valid IDs. If it
fails again, the UI shows an error instead of bad data.

**Q: How do you know the system is working?**
A: Seven golden fixtures with expected product IDs feed the real retriever. The offline harness
reports Recall@8, MRR, groundedness, schema validity and determinism; the committed report is
regenerated with `npm run eval`. Unit tests stub `fetch` to exercise the repair path without a
key. For a production system I'd add labelled rationale-quality reviews and live latency/error
dashboards.

**Q: How do you protect the API key?**
A: It stays in the user's `localStorage`, is sent directly to Google in a header, and is redacted
from traces. I also reject private/local reference URLs, delimit untrusted text, cap input length
and cancel in-flight requests. For a public deployment I'd replace this with a rate-limited server
proxy and a restricted key.

**Q: What would you improve next?**
A: Embedding retrieval with a local vector index, a human-labelled rationale-quality set,
ingredient exclusions, and an optional server proxy for shared-key hosting.

## Honest caveats to mention

- Prices and product URLs are illustrative and can go stale.
- The eval set is small and hand-labelled; it is a smoke benchmark, not a production benchmark.
- Rationale quality is reviewed by humans, not scored automatically.
- This is a client-side demo by design; a multi-user production app needs a backend proxy.

Being able to explain these trade-offs usually signals more engineering maturity than claiming
the metrics are perfect.
