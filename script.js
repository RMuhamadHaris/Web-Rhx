/**
 * RHX STORE — Interactive Catalog, Brand Icons, Expandable Packages & Order Modal
 */
(() => {
  "use strict";

  const WA_ADMIN_NUMBER = "6285771130742";
  const MAX_DEFAULT_VARIANTS = 5;
  const catalogItems = Array.isArray(window.RHX_CATALOG) ? window.RHX_CATALOG : [];
  const brandIcons = window.RHX_BRAND_ICONS || {};

  // State
  const selectedPackageByApp = new Map();
  const expandedApps = new Set();
  let activeCategory = "all";
  let searchQuery = "";
  let currentOrderMessage = "";

  // DOM Elements
  const navbar = document.getElementById("navbar");
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  const navItems = document.querySelectorAll(".nav-link");
  const bottomNavItems = document.querySelectorAll(".bottom-nav-item[data-section]");

  const searchInput = document.getElementById("catalogSearch");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const categoryTabs = document.getElementById("categoryTabs");
  const catalogGrid = document.getElementById("catalogGrid");
  const resultSummary = document.getElementById("resultSummary");
  const emptyState = document.getElementById("emptyState");
  const resetFilterBtn = document.getElementById("resetFilterBtn");

  // Modal Elements
  const orderModal = document.getElementById("orderModal");
  const orderModalSheet = document.getElementById("orderModalSheet");
  const sheetHandle = document.getElementById("sheetHandle");
  const closeOrderModalBtn = document.getElementById("closeOrderModal");
  const cancelOrderModalBtn = document.getElementById("cancelOrderModal");
  const modalAppIcon = document.getElementById("modalAppIcon");
  const modalTitle = document.getElementById("orderModalTitle");
  const modalPkgSummary = document.getElementById("modalPkgSummary");
  const modalFormatText = document.getElementById("modalFormatText");
  const modalWaLink = document.getElementById("modalWaLink");
  const copyOrderBtn = document.getElementById("copyOrderBtn");
  const copyOrderLabel = document.getElementById("copyOrderLabel");

  // Initialize default selection for each app (first variant)
  catalogItems.forEach((app) => {
    const firstGroup = app.groups && app.groups[0];
    const firstVariant = firstGroup && firstGroup.items && firstGroup.items[0];
    if (firstVariant) {
      selectedPackageByApp.set(app.id, formatPackageLabel(firstVariant));
    }
  });

  function formatPackageLabel(variant) {
    if (variant.orderLabel) {
      return variant.orderLabel;
    }
    return variant.isInquiry ? variant.label : `${variant.label} (${variant.price})`;
  }

  function buildOrderMessage(appName, packageName) {
    return `Halo Admin RHX Store, saya mau tanya stok & order ${appName} - ${packageName}.`;
  }

  function buildWhatsAppUrl(message) {
    return `https://wa.me/${WA_ADMIN_NUMBER}?text=${encodeURIComponent(message)}`;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getAppIconMeta(app) {
    const icon = brandIcons[app.id];
    if (icon) {
      return icon;
    }
    return {
      bg: `linear-gradient(135deg, ${app.accent || "#00E5FF"}, #0B162C)`,
      glow: app.accent || "#00E5FF",
      svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/></svg>`
    };
  }

  function getTotalVariantCount(app) {
    return app.groups.reduce((sum, group) => sum + group.items.length, 0);
  }

  function getVisibleGroups(app, isExpanded, normalizedQuery) {
    if (isExpanded || normalizedQuery) {
      return app.groups;
    }

    const totalVariants = getTotalVariantCount(app);
    if (totalVariants <= MAX_DEFAULT_VARIANTS) {
      return app.groups;
    }

    const slicedGroups = [];
    let remaining = 4;

    for (const group of app.groups) {
      if (remaining <= 0) break;
      const take = group.items.slice(0, remaining);
      if (take.length > 0) {
        slicedGroups.push({
          title: group.title,
          items: take
        });
        remaining -= take.length;
      }
    }

    return slicedGroups;
  }

  function updateCategoryCounts() {
    const counts = {
      all: catalogItems.length,
      streaming: 0,
      editing: 0,
      ai: 0,
      other: 0
    };

    catalogItems.forEach((item) => {
      if (Object.prototype.hasOwnProperty.call(counts, item.category)) {
        counts[item.category] += 1;
      }
    });

    Object.entries(counts).forEach(([key, value]) => {
      const el = document.getElementById(`count-${key}`);
      if (el) el.textContent = String(value);
    });
  }

  function matchesSearch(app, query) {
    if (!query) return true;
    const q = query.toLowerCase();

    if (app.name.toLowerCase().includes(q)) return true;
    if (app.categoryLabel.toLowerCase().includes(q)) return true;
    if (app.note && app.note.toLowerCase().includes(q)) return true;
    if (app.keywords && app.keywords.toLowerCase().includes(q)) return true;

    return app.groups.some((group) => {
      if (group.title && group.title.toLowerCase().includes(q)) return true;
      return group.items.some(
        (v) =>
          v.label.toLowerCase().includes(q) ||
          v.price.toLowerCase().includes(q)
      );
    });
  }

  function buildCardInnerHtml(app, normalizedQuery) {
    const iconMeta = getAppIconMeta(app);
    const currentSelection = selectedPackageByApp.get(app.id) || "";
    const totalVariants = getTotalVariantCount(app);
    const isCollapsible = totalVariants > MAX_DEFAULT_VARIANTS && !normalizedQuery;
    const isExpanded = expandedApps.has(app.id);
    const visibleGroups = getVisibleGroups(app, isExpanded, normalizedQuery);

    const badgeHtml = app.badge
      ? `<span class="promo-badge">${escapeHtml(app.badge)}</span>`
      : "";

    const noteHtml = app.note
      ? `<div class="card-note"><span>📌</span><span>${escapeHtml(app.note)}</span></div>`
      : "";

    const groupsHtml = visibleGroups
      .map((group) => {
        const showTitle = app.groups.length > 1 || group.title !== "Paket Tersedia";
        const titleHtml = showTitle
          ? `<div class="package-group-title">${escapeHtml(group.title)}</div>`
          : "";

        const variantsHtml = group.items
          .map((variant) => {
            const pkgLabel = formatPackageLabel(variant);
            const isSelected = currentSelection === pkgLabel;
            const priceClass = variant.isInquiry ? "variant-price is-inquiry" : "variant-price";

            return `
              <button
                type="button"
                class="variant-btn ${isSelected ? "is-selected" : ""}"
                data-app-id="${app.id}"
                data-package="${escapeHtml(pkgLabel)}"
                data-price="${escapeHtml(variant.price)}"
                aria-pressed="${isSelected ? "true" : "false"}"
              >
                <span class="variant-name">${escapeHtml(variant.label)}</span>
                <span class="variant-right">
                  <span class="variant-order-hint">Order ↗</span>
                  <span class="${priceClass}">${escapeHtml(variant.price)}</span>
                </span>
              </button>
            `;
          })
          .join("");

        return `
          <div class="package-group">
            ${titleHtml}
            <div class="variant-list">${variantsHtml}</div>
          </div>
        `;
      })
      .join("");

    const expandBtnHtml = isCollapsible
      ? `<button
          type="button"
          class="expand-packages-btn"
          data-expand-app="${app.id}"
          aria-expanded="${isExpanded ? "true" : "false"}"
        >
          ${
            isExpanded
              ? `<span>Tampilkan Lebih Ringkas ▴</span>`
              : `<span>Lihat Semua Paket (${totalVariants}) ▾</span>`
          }
        </button>`
      : "";

    return `
      <div class="card-top">
        <div class="card-identity">
          <div class="app-icon-box" style="--app-icon-bg: ${escapeHtml(iconMeta.bg)};">
            ${iconMeta.svg}
          </div>
          <div class="card-title-group">
            <h3>${escapeHtml(app.name)}</h3>
            <span class="card-cat-label">${escapeHtml(app.categoryLabel)}</span>
          </div>
        </div>
        ${badgeHtml}
      </div>
      ${noteHtml}
      <div class="package-groups">
        ${groupsHtml}
        ${expandBtnHtml}
      </div>
      <div class="card-footer">
        <div class="selected-preview">
          <span>Paket dipilih:</span>
          <strong class="selected-label">${escapeHtml(currentSelection)}</strong>
        </div>
        <button
          type="button"
          class="btn-order-card"
          data-order-app="${app.id}"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12.03 2a9.97 9.97 0 0 0-8.46 15.27L2 22l4.87-1.53A9.97 9.97 0 1 0 12.03 2Zm0 18.2a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-2.89.91.94-2.82-.2-.31a8.22 8.22 0 1 1 6.63 3.55Zm4.51-6.15c-.25-.12-1.46-.72-1.69-.8-.22-.09-.39-.13-.55.12-.17.25-.63.8-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.38-1.73-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.55-1.33-.76-1.83-.2-.48-.4-.41-.55-.42h-.47c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.43 1.03 2.6c.12.17 1.77 2.7 4.28 3.79.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.08.14-1.18-.06-.11-.23-.17-.48-.29Z" />
          </svg>
          <span>Pesan Sekarang</span>
        </button>
      </div>
    `;
  }

  function renderCatalog() {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const filtered = catalogItems.filter((app) => {
      const matchCat = activeCategory === "all" || app.category === activeCategory;
      return matchCat && matchesSearch(app, normalizedQuery);
    });

    if (resultSummary) {
      if (normalizedQuery || activeCategory !== "all") {
        resultSummary.innerHTML = `Menampilkan <strong>${filtered.length}</strong> dari ${catalogItems.length} Layanan`;
      } else {
        resultSummary.innerHTML = `Menampilkan <strong>${filtered.length}</strong> Layanan`;
      }
    }

    if (filtered.length === 0) {
      catalogGrid.innerHTML = "";
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;

    const fragment = document.createDocumentFragment();

    filtered.forEach((app, idx) => {
      const iconMeta = getAppIconMeta(app);
      const card = document.createElement("article");
      card.className = "product-card is-entering";
      card.dataset.cardId = String(app.id);
      card.style.setProperty("--stagger", String(Math.min(idx, 12)));
      card.style.setProperty("--app-accent", app.accent || "#00E5FF");
      card.style.setProperty("--app-glow", iconMeta.glow || app.accent || "#00E5FF");
      card.innerHTML = buildCardInnerHtml(app, normalizedQuery);
      fragment.appendChild(card);
    });

    catalogGrid.innerHTML = "";
    catalogGrid.appendChild(fragment);
  }

  function openOrderModal(app, packageLabel) {
    if (!orderModal) return;

    const iconMeta = getAppIconMeta(app);
    currentOrderMessage = buildOrderMessage(app.name, packageLabel);

    modalAppIcon.innerHTML = iconMeta.svg;
    modalAppIcon.style.setProperty("--app-icon-bg", iconMeta.bg);
    modalAppIcon.style.setProperty("--app-glow", iconMeta.glow || app.accent || "#00E5FF");

    modalTitle.textContent = app.name;
    modalPkgSummary.textContent = packageLabel;
    modalFormatText.textContent = currentOrderMessage;
    modalWaLink.href = buildWhatsAppUrl(currentOrderMessage);

    copyOrderBtn.classList.remove("is-copied");
    copyOrderLabel.textContent = "Salin Format";

    orderModal.hidden = false;
    document.body.style.overflow = "hidden";
    closeOrderModalBtn.focus();
  }

  function closeOrderModal() {
    if (!orderModal || orderModal.hidden) return;
    orderModal.hidden = true;
    document.body.style.overflow = "";
  }

  // Event Delegation on Catalog Grid
  catalogGrid.addEventListener("click", (event) => {
    // 1. Expand / Collapse packages button
    const expandBtn = event.target.closest("[data-expand-app]");
    if (expandBtn) {
      const appId = Number(expandBtn.dataset.expandApp);
      const app = catalogItems.find((item) => item.id === appId);
      const card = expandBtn.closest(".product-card");
      if (!app || !card) return;

      if (expandedApps.has(appId)) {
        expandedApps.delete(appId);
      } else {
        expandedApps.add(appId);
      }

      card.classList.remove("is-entering");
      card.innerHTML = buildCardInnerHtml(app, searchQuery.trim().toLowerCase());
      return;
    }

    // 2. Click-to-Order directly on any package row
    const variantBtn = event.target.closest(".variant-btn");
    if (variantBtn) {
      const appId = Number(variantBtn.dataset.appId);
      const pkg = variantBtn.dataset.package;
      const app = catalogItems.find((item) => item.id === appId);
      if (!app || !pkg) return;

      selectedPackageByApp.set(appId, pkg);

      const card = variantBtn.closest(".product-card");
      if (card) {
        card.querySelectorAll(".variant-btn").forEach((btn) => {
          const active = btn === variantBtn;
          btn.classList.toggle("is-selected", active);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
        });

        const selectedLabel = card.querySelector(".selected-label");
        if (selectedLabel) selectedLabel.textContent = pkg;
      }

      openOrderModal(app, pkg);
      return;
    }

    // 3. Click "Pesan Sekarang" footer button
    const orderBtn = event.target.closest("[data-order-app]");
    if (orderBtn) {
      const appId = Number(orderBtn.dataset.orderApp);
      const app = catalogItems.find((item) => item.id === appId);
      if (!app) return;

      const pkg = selectedPackageByApp.get(appId) || "";
      openOrderModal(app, pkg);
    }
  });

  // Modal Events
  if (closeOrderModalBtn) {
    closeOrderModalBtn.addEventListener("click", closeOrderModal);
  }

  if (cancelOrderModalBtn) {
    cancelOrderModalBtn.addEventListener("click", closeOrderModal);
  }

  if (orderModal) {
    orderModal.addEventListener("click", (event) => {
      if (event.target === orderModal) {
        closeOrderModal();
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeOrderModal();
      if (navLinks && navLinks.classList.contains("is-open")) {
        navLinks.classList.remove("is-open");
        if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
      }
    }
  });

  // Mobile Bottom Sheet swipe-down to dismiss
  if (sheetHandle && orderModalSheet) {
    let touchStartY = 0;
    let deltaY = 0;

    sheetHandle.addEventListener(
      "touchstart",
      (event) => {
        if (!event.touches[0]) return;
        touchStartY = event.touches[0].clientY;
        deltaY = 0;
        orderModalSheet.style.transition = "none";
      },
      { passive: true }
    );

    sheetHandle.addEventListener(
      "touchmove",
      (event) => {
        if (!event.touches[0]) return;
        deltaY = Math.max(0, event.touches[0].clientY - touchStartY);
        orderModalSheet.style.transform = `translateY(${deltaY}px)`;
      },
      { passive: true }
    );

    sheetHandle.addEventListener("touchend", () => {
      orderModalSheet.style.transition = "transform 0.22s ease";
      if (deltaY > 85) {
        orderModalSheet.style.transform = "";
        closeOrderModal();
      } else {
        orderModalSheet.style.transform = "";
      }
    });
  }

  if (copyOrderBtn) {
    copyOrderBtn.addEventListener("click", async () => {
      if (!currentOrderMessage) return;

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(currentOrderMessage);
        } else {
          const textarea = document.createElement("textarea");
          textarea.value = currentOrderMessage;
          textarea.style.position = "fixed";
          textarea.style.opacity = "0";
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand("copy");
          document.body.removeChild(textarea);
        }

        copyOrderBtn.classList.add("is-copied");
        copyOrderLabel.textContent = "✓ Tersalin!";
        setTimeout(() => {
          copyOrderBtn.classList.remove("is-copied");
          copyOrderLabel.textContent = "Salin Format";
        }, 2000);
      } catch (_) {
        copyOrderLabel.textContent = "Pilih & Salin Manual";
      }
    });
  }

  // Category Tabs
  if (categoryTabs) {
    categoryTabs.addEventListener("click", (event) => {
      const tab = event.target.closest(".cat-tab");
      if (!tab) return;

      activeCategory = tab.dataset.category || "all";

      categoryTabs.querySelectorAll(".cat-tab").forEach((btn) => {
        const isActive = btn === tab;
        btn.classList.toggle("active", isActive);
        btn.setAttribute("aria-selected", isActive ? "true" : "false");
      });

      renderCatalog();
    });
  }

  // Live Search
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      clearSearchBtn.hidden = searchQuery.length === 0;
      renderCatalog();
    });
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
      searchInput.value = "";
      searchQuery = "";
      clearSearchBtn.hidden = true;
      searchInput.focus();
      renderCatalog();
    });
  }

  if (resetFilterBtn) {
    resetFilterBtn.addEventListener("click", () => {
      searchInput.value = "";
      searchQuery = "";
      clearSearchBtn.hidden = true;
      activeCategory = "all";

      categoryTabs.querySelectorAll(".cat-tab").forEach((btn) => {
        const isAll = btn.dataset.category === "all";
        btn.classList.toggle("active", isAll);
        btn.setAttribute("aria-selected", isAll ? "true" : "false");
      });

      renderCatalog();
    });
  }

  // Mobile Menu Toggle
  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("is-open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });

    document.addEventListener("click", (event) => {
      if (
        navLinks.classList.contains("is-open") &&
        !navLinks.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        navLinks.classList.remove("is-open");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Sticky Navbar & Scroll Spy
  function handleScroll() {
    if (navbar) {
      navbar.classList.toggle("is-scrolled", window.scrollY > 20);
    }

    const scrollPos = window.scrollY + 130;
    const sections = ["beranda", "katalog", "aturan", "testimoni"];
    let currentSection = "beranda";

    sections.forEach((id) => {
      const section = document.getElementById(id);
      if (section && section.offsetTop <= scrollPos) {
        currentSection = id;
      }
    });

    navItems.forEach((link) => {
      const href = link.getAttribute("href");
      link.classList.toggle("active", href === `#${currentSection}`);
    });

    const bottomTarget = currentSection === "testimoni" ? "aturan" : currentSection;
    bottomNavItems.forEach((item) => {
      item.classList.toggle("active", item.dataset.section === bottomTarget);
    });
  }

  window.addEventListener("scroll", handleScroll, { passive: true });

  // Scroll Reveal Observer
  function initScrollReveal() {
    const revealEls = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      revealEls.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );

    revealEls.forEach((el) => observer.observe(el));
  }

  // Set current year in footer
  const yearEl = document.getElementById("currentYear");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Boot
  updateCategoryCounts();
  renderCatalog();
  handleScroll();
  initScrollReveal();
})();
