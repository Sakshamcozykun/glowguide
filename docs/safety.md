# Safety and guardrails

This document describes the failure modes GlowGuide is designed for and the controls in place.

## Threat model

| Risk | Control | Location |
| --- | --- | --- |
| Model invents a product, price or link | Structured output returns IDs only; IDs must exist in the retrieved candidate set; product facts are read from the catalogue | `prompts.js`, `api.js` |
| Malformed or fenced JSON | `parseJson` strips Markdown fences, locates the JSON object/array and parses defensively | `api.js` |
| Schema violations | `validateSelection` checks cardinality, allowed IDs, duplicates, rationale length and summary; one repair attempt sends exact violations | `prompts.js`, `api.js` |
| Prompt injection through the query or a URL | User text is placed between explicit untrusted-input markers, the model is told it is data, and user-supplied marker strings are neutralised | `prompts.js` |
| Malicious reference URLs | Only http(s) accepted; localhost, private IP ranges, `.local` and `.internal` hosts rejected; maximum 5 links, 500 chars each | `app.js` |
| Oversized input | Query capped at 400 characters in the UI and controller | `index.html`, `app.js` |
| Hung request | 30-second abort timeout; a new submission cancels the previous request | `app.js` |
| Key leakage into logs or traces | `telemetry.redact` removes `AIza…` keys, emails, 10-digit phone numbers and full URLs before storage; tested | `telemetry.js`, tests |
| XSS from model or catalogue text | Every dynamic value is HTML-escaped; links are validated with `isHttpUrl`; external links use `rel="noopener noreferrer"` | `ui.js`, `api.js` |
| Unbounded retry cost | Maximum two generation attempts per submission, including one repair | `config.js`, `api.js` |

## API key handling

The key is stored under `glowguide.geminiApiKey` in `localStorage` and sent directly to Google in
the `x-goog-api-key` header. It is not stored in traces, not sent to any server owned by this
project, and not present in the repository.

Anyone with access to the browser profile can read it, and a public deployment with a shared
key would expose that key to visitors. For production, use a rate-limited server-side proxy and
a restricted key. See [`SECURITY.md`](../SECURITY.md).

## Known limitations

- The catalogue is illustrative; prices and URLs may be stale. The UI tells users to verify.
- Rationale quality is not automatically evaluated. The offline harness checks structure and
  grounding, not factual correctness of the generated explanation.
- Lexical retrieval can miss paraphrases (for example "dark marks" vs "pigmentation").
- Trace history is local, capped at 20 records and can be cleared from the Diagnostics dialog.
- The browser's same-origin policy does not protect the key from a browser extension with
  broad permissions.

## Failure UX

Errors are shown both inline (`role="alert"`) and as a toast. Specific API statuses are mapped
to actionable messages: invalid key, permission denied, rate limit, server unavailable and
timeouts. Validation failures after both attempts produce an explicit message rather than
silently showing bad data.
