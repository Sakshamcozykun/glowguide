# Security policy

## Reporting a vulnerability

If you find a security issue, please open a private report through GitHub's
[security advisory form](https://github.com/Sakshamcozykun/glowguide/security/advisories/new)
rather than a public issue. Include reproduction steps and the affected version. Do not include
a live API key.

## API keys

GlowGuide is a static, client-side application. The Gemini API key entered in **API settings**
is:

- stored in the browser's `localStorage` under `glowguide.geminiApiKey`;
- sent directly to `generativelanguage.googleapis.com` in the `x-goog-api-key` header;
- never written to the repository or transmitted to a server owned by this project.

Consequences of this design:

- Anyone with access to the browser profile can read the key.
- Browser extensions or scripts on the page can potentially read it.
- Publishing the app with a shared key would expose that key to every visitor.

Recommended precautions:

1. Use a key with restrictive quotas in [Google AI Studio](https://aistudio.google.com/apikey).
2. Rotate the key if it is ever shared or committed by mistake.
3. Use **Remove key** in the app when finished on a shared computer.
4. For a public deployment, put a rate-limited server-side proxy in front of the API instead of
   shipping a key to the browser.

## Supported versions

Security fixes are applied to the latest `main` branch only.
