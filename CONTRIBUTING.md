# Contributing to GlowGuide

Thanks for taking the time to improve GlowGuide.

## Getting started

1. Fork the repository and create a branch from `main`:
   `git checkout -b feature/short-description`
2. Make your change. Keep the app dependency-free: no framework or bundler should be added
   without an issue explaining why.
3. Run the tests: `node --test`
4. Commit with a clear message and open a pull request describing the change and how you
   verified it.

## Code conventions

- Use two-space indentation and double quotes in JavaScript, matching the existing files.
- Keep DOM access in `ui.js`/`app.js` and API logic in `api.js`. This separation is what makes
  the API helpers testable in Node.
- Escape all dynamic text before inserting it into the DOM (`ui.escapeHtml`), and validate any
  URL with `api.isHttpUrl` before using it as an `href`.
- Add a test under `tests/` when you change prompt building or response parsing.

## Reporting bugs

Open an issue with your browser and OS, the steps to reproduce, and the exact error message
shown in the app or browser console. **Never paste an API key into an issue.**

## Scope

Small UX fixes, accessibility improvements, better prompts and additional tests are especially
welcome. Large architectural changes should be discussed in an issue first.
