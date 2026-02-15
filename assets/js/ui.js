/** DOM rendering helpers for GlowGuide. All dynamic text is HTML-escaped. */
(function (root) {
  "use strict";

  const GlowGuide = (root.GlowGuide = root.GlowGuide || {});
  const { api, config } = GlowGuide;

  const byId = (id) => document.getElementById(id);

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderUrls(urls) {
    byId("urlList").innerHTML = urls.length
      ? urls
          .map(
            (url, index) => `
              <li class="url-item">
                <span class="url-text">${escapeHtml(url)}</span>
                <button
                  class="remove-url"
                  type="button"
                  data-url-index="${index}"
                  aria-label="Remove link ${index + 1}"
                >×</button>
              </li>`
          )
          .join("")
      : "";
    byId("urlCount").textContent = `${urls.length} / ${config.maxReferenceUrls} added`;
  }

  function renderBrands() {
    byId("brandGrid").innerHTML = config.brands
      .map(
        (brand) => `
          <article class="brand-card">
            <span class="brand-logo" aria-hidden="true">${escapeHtml(brand.initial)}</span>
            <h3 class="brand-name">${escapeHtml(brand.name)}</h3>
            <p class="brand-description">${escapeHtml(brand.description)}</p>
            <a class="brand-link" href="${escapeHtml(brand.url)}" target="_blank" rel="noopener noreferrer">
              Visit website
            </a>
          </article>`
      )
      .join("");
  }

  function renderProducts(products) {
    const grid = byId("resultGrid");

    if (!products.length) {
      grid.innerHTML =
        '<p class="empty-state">No matches this time. Try a broader request or fewer filters.</p>';
    } else {
      grid.innerHTML = products
        .map(
          (product) => `
            <article class="product-card">
              <span class="product-icon" aria-hidden="true">${escapeHtml(product.icon)}</span>
              <p class="product-brand">${escapeHtml(product.brand)}</p>
              <h3 class="product-name">${escapeHtml(product.name)}</h3>
              <p class="product-price">${escapeHtml(product.price)}</p>
              <p class="product-description">${escapeHtml(product.description)}</p>
              ${
                api.isHttpUrl(product.link)
                  ? `<a class="product-link" href="${escapeHtml(product.link)}" target="_blank" rel="noopener noreferrer">View product</a>`
                  : ""
              }
            </article>`
        )
        .join("");
    }

    byId("resultCount").textContent =
      products.length === 1 ? "1 product" : `${products.length} products`;
    byId("results").hidden = false;
    byId("resultsEmpty").hidden = true;
  }

  function setLoading(isLoading) {
    byId("loading").hidden = !isLoading;
    byId("submitSearch").disabled = isLoading;
    byId("submitSearch").textContent = isLoading
      ? "Finding products…"
      : "Find my products ✦";
  }

  function resetResults() {
    byId("results").hidden = true;
    byId("resultsEmpty").hidden = false;
    byId("resultGrid").innerHTML = "";
    showInlineError("");
  }

  function showInlineError(message) {
    const node = byId("inlineError");
    node.textContent = message || "";
    node.hidden = !message;
  }

  function showTab(name) {
    const tabs = document.querySelectorAll(".tab");
    tabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });

    document.querySelectorAll(".panel").forEach((panel) => {
      const active = panel.id === `panel-${name}`;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
  }

  function getPreferences() {
    return {
      skinType: byId("skinType").value,
      concern: byId("concern").value,
      category: byId("category").value,
      budget: byId("budget").value,
      query: byId("query").value.trim(),
      urls: [],
    };
  }

  function updateKeyStatus(hasKey) {
    const status = byId("keyStatus");
    status.classList.toggle("key-status--ready", hasKey);
    byId("keyStatusText").textContent = hasKey ? "API key saved" : "API key not set";
  }

  function notify(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    byId("toastRegion").appendChild(toast);

    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 260);
    }, 4200);
  }

  GlowGuide.ui = {
    byId,
    escapeHtml,
    getPreferences,
    notify,
    renderBrands,
    renderProducts,
    renderUrls,
    resetResults,
    setLoading,
    showInlineError,
    showTab,
    updateKeyStatus,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
