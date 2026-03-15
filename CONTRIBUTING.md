# Contributing to GlowGuide

Thanks for taking the time to improve GlowGuide.

## Getting started

1. Fork the repository and create a branch from `main`:
   `git checkout -b feature/short-description`
2. Make your change. Keep the project dependency-free: no framework, bundler or npm package
   should be added without an issue explaining why.
3. Run both checks:
   ```bash
   npm test
   npm run eval
   ```
4. Commit with a clear message and open a pull request describing the change and how you verified it.

## Code conventions

- Two-space indentation and double quotes in JavaScript, matching the existing files.
- Respect the layer boundaries:
  - no DOM access in `config.js`, `catalog.js`, `retrieval.js`, `prompts.js`, `api.js` or `telemetry.js`;
  - no prompt text or API calls in `ui.js`;
  - orchestration and guardrails belong in `app.js`.
- Version the prompt when you change its rules: bump `VERSION` in `prompts.js` and note the change.
- Escape all dynamic text with `ui.escapeHtml` and validate URLs with `api.isHttpUrl`.
- Never log or trace the API key or raw user text. Use `telemetry.redact` for new trace details.
- Add tests under `tests/` for changes to retrieval, prompts, API handling or telemetry.
- If retrieval behaviour changes, update `eval/fixtures.json` and regenerate `eval/report.md`.

## Reporting bugs

Open an issue with your browser and OS, steps to reproduce, and the exact message shown in the app
or browser console. Include the trace ID from **Diagnostics** if relevant. **Never paste an API
key into an issue.**

## Scope

Small UX fixes, accessibility improvements, new catalogue entries, better fixtures and additional
tests are especially welcome. Architectural changes should be discussed in an issue first.
