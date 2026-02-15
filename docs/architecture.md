# Architecture notes

GlowGuide deliberately avoids a build step and runtime dependencies. The app is four classic
scripts loaded with `defer`, so opening `index.html` works without a bundler.

## Layers

| Layer | File | Responsibility |
| --- | --- | --- |
| Markup | `index.html` | Semantic structure, form fields, tab panels and settings dialog. |
| Presentation | `assets/css/styles.css` | Design tokens, responsive layout, focus and motion handling. |
| Domain | `assets/js/api.js` | Prompt construction, Gemini request, response parsing and validation. |
| View | `assets/js/ui.js` | Escaped rendering of URLs, brands, product cards and notifications. |
| Controller | `assets/js/app.js` | State, event wiring, storage, request cancellation and timeouts. |
| Config | `assets/js/config.js` | Model, endpoint, storage key and brand data. |

Each script attaches to a single `globalThis.GlowGuide` namespace. `config.js` and `api.js` do
not touch the DOM, which lets Node tests require them directly.

## Request lifecycle

1. `app.js` validates the free-text query and checks that a key exists.
2. An `AbortController` is created with a 30-second timeout; a second submission cancels the
   first one.
3. `api.js` posts one `generateContent` request with `responseMimeType: application/json`.
4. The response text is unwrapped from optional Markdown fences, parsed as JSON and normalised.
5. Only `http(s)` links survive normalisation, and every dynamic value is HTML-escaped by
   `ui.js` before rendering.

## Why no backend?

- The original application was a single static page; keeping it static preserves that simplicity.
- The key belongs to the user and stays in their browser rather than on a shared server.
- Hosting is a matter of serving static files.

The trade-off is that a public deployment with a shared key is not safe. That case needs a
server-side proxy with quota limits, which is noted in `SECURITY.md` and the project roadmap.

## Known limitations

- Product names, prices and links are model-generated and can be inaccurate. The UI shows a
  disclaimer, but users should verify every suggestion.
- `localStorage` is per browser profile and may be disabled in private browsing modes.
- Brand data is hard-coded in `config.js` rather than fetched from a catalogue.
