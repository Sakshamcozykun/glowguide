# GlowGuide

**An AI beauty product finder that matches skincare, makeup and hair care to your profile.**

![Static site](https://img.shields.io/badge/stack-vanilla%20HTML%2FCSS%2FJS-orange?style=flat-square)
![Gemini API](https://img.shields.io/badge/powered%20by-Gemini%202.0%20Flash-4285F4?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)

GlowGuide is a small, dependency-free web app that turns a plain-language request ("a gentle
vitamin C serum for dull skin under ₹1,000") into a short, reasoned shortlist of beauty products
available in India. It runs entirely in the browser: there is no backend, no account and no
database.

---

## Features

- **Profile-based matching** — skin type, primary concern, product category and budget are
  included in the recommendation prompt.
- **Optional reference links** — paste up to five product URLs from Nykaa, Mamaearth or any
  other retailer to give the model concrete examples.
- **Structured results** — each suggestion includes a brand, approximate price, a short
  explanation, an emoji and a link to the store.
- **Bring your own key** — enter a Google Gemini API key in the in-app settings dialog. It is
  kept in your browser's local storage and never committed to the repository.
- **Accessible interface** — keyboard-navigable tabs, labelled controls, live regions for
  results and notifications, and reduced-motion support.
- **Zero build step** — plain HTML, CSS and JavaScript. No packages, bundler or framework.

## Quick start

### 1. Get an API key

Create a free key in [Google AI Studio](https://aistudio.google.com/apikey). Keep it private —
it is used to bill requests to your Google account.

### 2. Run the app

```bash
git clone https://github.com/Sakshamcozykun/glowguide.git
cd glowguide
python3 -m http.server 8000
```

Open <http://localhost:8000>, click **API settings**, paste your key and press **Save key**.

You can also open `index.html` directly in a browser; a local server is recommended so the page
is served over `http://` and browser storage behaves predictably.

### 3. Find products

Describe what you need, adjust the filters, optionally add product links, then click
**Find my products**. Results appear below the form with a reminder to verify price and
availability on the store page.

## How it works

```
Browser form ──▶ assets/js/app.js ──▶ assets/js/api.js ──▶ Gemini API
                      │                     │
                      ▼                     ▼
             assets/js/ui.js  ◀──── JSON array of products
                      │
                      ▼
              Rendered product cards
```

1. `app.js` collects preferences, validates input and manages request cancellation.
2. `api.js` builds a structured prompt, calls the Gemini `generateContent` endpoint with the
   key in the `x-goog-api-key` header, and parses the JSON response.
3. `ui.js` escapes and renders the returned products, links, tabs and notifications.
4. `config.js` holds the model, endpoint, storage key and featured brand list.

The model is asked to return **only** a JSON array. Responses are still parsed defensively:
Markdown fences are stripped, invalid links are dropped, and missing fields fall back to safe
defaults.

## Project structure

```
glowguide/
├── index.html                 # Semantic markup and page structure
├── assets/
│   ├── css/styles.css         # Design tokens, layout and responsive styles
│   └── js/
│       ├── config.js          # Model, endpoint, storage key, brand data
│       ├── api.js             # Prompt building, Gemini request, JSON parsing
│       ├── ui.js              # DOM rendering and notification helpers
│       └── app.js             # Event wiring and application state
├── docs/architecture.md       # Design notes and trade-offs
├── tests/api.test.js          # Unit tests for prompt/response handling
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
└── SECURITY.md
```

## Configuration

Edit `assets/js/config.js` to change:

| Setting | Purpose |
| --- | --- |
| `model` / `apiEndpoint` | Switch to another Gemini model or endpoint version. |
| `maxReferenceUrls` | Maximum number of product links accepted per request. |
| `storageKeys.apiKey` | Local storage entry used for the API key. |
| `brands` | Cards shown on the "Featured brands" tab. |

No environment variables or build configuration are required.

## Tests

The API helpers are plain JavaScript and are tested with Node's built-in test runner:

```bash
node --test
```

The suite covers prompt construction, JSON extraction (including fenced responses), product
normalisation and URL validation. Network calls are not made in tests.

## Privacy and security

- The API key is stored in your browser's `localStorage` and sent directly to Google in a
  request header. It is not sent to any server controlled by this project.
- Anyone with access to your browser profile can read the key. Use **Remove key** in API
  settings when you are done, and restrict the key in Google AI Studio.
- This is a client-side demo. Do not publish it on a public domain with a shared key — use a
  server-side proxy with a restricted key for that. See [SECURITY.md](SECURITY.md).

## Roadmap

- [ ] Save recent searches in local storage
- [ ] Allow users to exclude brands or ingredients
- [ ] Add a compare view for shortlisted products
- [ ] Optional server-side proxy for deployment with a shared key

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and coding
conventions.

## License

Released under the [MIT License](LICENSE).
