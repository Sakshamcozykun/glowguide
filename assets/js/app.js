/** Application controller: event wiring, state, retrieval orchestration and tracing. */
(function () {
  "use strict";

  const GlowGuide = globalThis.GlowGuide;
  const { api, config, retrieval, telemetry, ui } = GlowGuide;
  const byId = ui.byId;

  const state = {
    urls: [],
    activeRequest: null,
    timeoutId: null,
  };

  function readKey() {
    try {
      return localStorage.getItem(config.storageKeys.apiKey) || "";
    } catch (_) {
      return "";
    }
  }

  function saveKey(key) {
    try {
      localStorage.setItem(config.storageKeys.apiKey, key);
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearStoredKey() {
    try {
      localStorage.removeItem(config.storageKeys.apiKey);
      return true;
    } catch (_) {
      return false;
    }
  }

  function openDialog(id) {
    const dialog = byId(id);
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeDialog(id) {
    const dialog = byId(id);
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }

  function openSettings() {
    byId("apiKeyInput").value = readKey();
    byId("keyHint").textContent = "";
    openDialog("settingsDialog");
  }

  function openDiagnostics() {
    ui.renderTraces(telemetry.list());
    openDialog("diagnosticsDialog");
  }

  function focusDiscover() {
    ui.showTab("discover");
    byId("query").scrollIntoView({ behavior: "smooth", block: "center" });
    byId("query").focus({ preventScroll: true });
  }

  /** Guardrails for user-supplied reference links: public http(s) only. */
  function isSafeReferenceUrl(value) {
    if (!api.isHttpUrl(value) || value.length > 500) return false;
    try {
      const host = new URL(value).hostname.toLowerCase();
      if (host === "localhost" || host === "127.0.0.1" || host === "::1") return false;
      if (host.endsWith(".local") || host.endsWith(".internal")) return false;
      if (/^(10|192\.168)\./.test(host)) return false;
      if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
      return true;
    } catch (_) {
      return false;
    }
  }

  function addUrl() {
    const input = byId("urlInput");
    const url = input.value.trim();

    if (!isSafeReferenceUrl(url)) {
      ui.notify("Enter a valid public http(s) product link.", "error");
      return;
    }
    if (state.urls.includes(url)) {
      ui.notify("That link has already been added.", "warning");
      return;
    }
    if (state.urls.length >= config.maxReferenceUrls) {
      ui.notify(`You can add up to ${config.maxReferenceUrls} links.`, "warning");
      return;
    }

    state.urls.push(url);
    ui.renderUrls(state.urls);
    input.value = "";
    input.focus();
  }

  function cancelActiveRequest() {
    if (state.timeoutId) {
      clearTimeout(state.timeoutId);
      state.timeoutId = null;
    }
    if (state.activeRequest) {
      state.activeRequest.abort();
      state.activeRequest = null;
    }
  }

  async function findProducts(event) {
    event.preventDefault();

    const query = byId("query").value.trim();
    byId("queryError").hidden = Boolean(query);

    if (!query) {
      ui.notify("Tell us what you are looking for first.", "error");
      byId("query").focus();
      return;
    }
    if (query.length > config.maxQueryLength) {
      ui.notify(`Keep your request under ${config.maxQueryLength} characters.`, "error");
      return;
    }

    const apiKey = readKey();
    if (!apiKey) {
      ui.notify("Add your Gemini API key to get started.", "warning");
      openSettings();
      return;
    }

    cancelActiveRequest();
    const controller = new AbortController();
    state.activeRequest = controller;
    let timedOut = false;
    state.timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, config.generation.timeoutMs);

    const trace = telemetry.start("recommendation");
    const preferences = ui.getPreferences();
    preferences.urls = [...state.urls];

    ui.showInlineError("");
    ui.resetResults();
    ui.setLoading(true);
    byId("loading").scrollIntoView({ behavior: "smooth", block: "center" });

    let meta = {};

    try {
      const candidates = retrieval.retrieveCandidates(preferences);
      telemetry.span(trace, "retrieval", {
        count: candidates.length,
        ids: candidates.map((candidate) => candidate.product.id).join(", "),
      });

      const result = await api.generateRecommendations({
        preferences,
        candidates,
        apiKey,
        signal: controller.signal,
        traceId: trace.traceId,
      });

      meta = result.meta;
      telemetry.span(trace, "generation", {
        attempts: result.meta.attempts,
        selected: result.meta.selectedIds.join(", "),
      });

      ui.renderProducts(result.products);
      ui.renderMeta(result.meta);
      telemetry.finish(trace, { status: "ok", ...result.meta });

      ui.notify(
        result.products.length
          ? `Found ${result.products.length} grounded products.`
          : "No matches this time.",
        result.products.length ? "success" : "warning"
      );
    } catch (error) {
      if (error && error.name === "AbortError" && !timedOut) return;

      const message =
        error && error.name === "ApiError"
          ? error.message
          : timedOut
            ? "The request took too long. Please try again."
            : "Something went wrong. Please try again.";

      telemetry.span(trace, "error", { type: error && error.name, message });
      telemetry.finish(trace, {
        status: "error",
        errorType: error && error.name,
        ...meta,
      });

      ui.showInlineError(message);
      ui.notify(message, "error");
    } finally {
      clearTimeout(state.timeoutId);
      state.timeoutId = null;
      state.activeRequest = null;
      ui.setLoading(false);
    }
  }

  function initTabs() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => ui.showTab(tab.dataset.tab));
      tab.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();

        const tabs = Array.from(document.querySelectorAll(".tab"));
        const index = tabs.indexOf(tab);
        const nextIndex =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;

        tabs[nextIndex].focus();
        ui.showTab(tabs[nextIndex].dataset.tab);
      });
    });

    document.querySelectorAll("[data-go-discover]").forEach((button) => {
      button.addEventListener("click", focusDiscover);
    });
    byId("heroHow").addEventListener("click", () => ui.showTab("about"));
    byId("heroSearch").addEventListener("click", focusDiscover);
  }

  function initSettings() {
    const keyInput = byId("apiKeyInput");
    const toggle = byId("toggleKeyVisibility");

    byId("openSettings").addEventListener("click", openSettings);
    byId("closeSettings").addEventListener("click", () => closeDialog("settingsDialog"));

    byId("settingsDialog").addEventListener("click", (event) => {
      if (event.target === byId("settingsDialog")) closeDialog("settingsDialog");
    });

    toggle.addEventListener("click", () => {
      const show = keyInput.type === "password";
      keyInput.type = show ? "text" : "password";
      toggle.textContent = show ? "Hide" : "Show";
      keyInput.focus();
    });

    byId("settingsForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const key = keyInput.value.trim();

      if (!key) {
        byId("keyHint").textContent = "Paste a key to save it, or use Remove key.";
        return;
      }
      if (!saveKey(key)) {
        byId("keyHint").textContent = "This browser blocked local storage.";
        return;
      }

      ui.updateKeyStatus(true);
      closeDialog("settingsDialog");
      ui.notify("API key saved in this browser.", "success");
    });

    byId("clearKey").addEventListener("click", () => {
      clearStoredKey();
      keyInput.value = "";
      ui.updateKeyStatus(false);
      byId("keyHint").textContent = "Key removed from this browser.";
      ui.notify("API key removed.", "info");
    });
  }

  function initDiagnostics() {
    byId("openDiagnostics").addEventListener("click", openDiagnostics);
    byId("closeDiagnostics").addEventListener("click", () => closeDialog("diagnosticsDialog"));
    byId("diagnosticsDialog").addEventListener("click", (event) => {
      if (event.target === byId("diagnosticsDialog")) closeDialog("diagnosticsDialog");
    });
    byId("clearTraces").addEventListener("click", () => {
      telemetry.clear();
      ui.renderTraces([]);
      ui.notify("Local traces cleared.", "info");
    });
  }

  function init() {
    ui.renderBrands();
    ui.renderUrls(state.urls);
    ui.showTab("discover");
    ui.updateKeyStatus(Boolean(readKey()));
    byId("year").textContent = String(new Date().getFullYear());

    initTabs();
    initSettings();
    initDiagnostics();

    byId("addUrl").addEventListener("click", addUrl);
    byId("urlInput").addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        addUrl();
      }
    });
    byId("urlList").addEventListener("click", (event) => {
      const button = event.target.closest("[data-url-index]");
      if (!button) return;
      state.urls.splice(Number(button.dataset.urlIndex), 1);
      ui.renderUrls(state.urls);
    });

    byId("recommendationForm").addEventListener("submit", findProducts);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
