/**
 * RHX STORE — Real-Time Customer Reviews ("What People Say?")
 * Supports Firebase Firestore (Web SDK v9+ Modular) with smart localStorage fallback.
 */
(() => {
  "use strict";

  const STORAGE_REVIEWS_KEY = "rhx_reviews_store_v1";
  const STORAGE_USER_LOCK_KEY = "rhx_user_submitted_review_v1";
  const STAR_PATH = "M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z";
  const RATING_CAPTIONS = {
    1: "1 / 5 • Kurang Memuaskan",
    2: "2 / 5 • Cukup",
    3: "3 / 5 • Bagus",
    4: "4 / 5 • Puas",
    5: "5 / 5 • Sangat Puas"
  };

  const now = Date.now();
  const SEED_REVIEWS = [
    {
      id: "seed-1",
      name: "Nadia Putri",
      app: "Netflix",
      rating: 5,
      comment: "Order Netflix 1p1u 1 bulan prosesnya cepet banget, admin ramah di grup dan akun langsung bisa dipakai nonton!",
      createdAtMs: now - 1000 * 60 * 38
    },
    {
      id: "seed-2",
      name: "Rizky Ramadhan",
      app: "Spotify",
      rating: 5,
      comment: "Langganan Spotify Famplan fullgar udah 3x perpanjang di RHX Store, aman terus dan harganya paling bersahabat.",
      createdAtMs: now - 1000 * 60 * 60 * 3
    },
    {
      id: "seed-3",
      name: "Aulia Zahra",
      app: "Canva",
      rating: 5,
      comment: "Canva Member 1 tahun langsung aktif buat ngerjain tugas kuliah. Amanah banget, ada kendala langsung dibantu.",
      createdAtMs: now - 1000 * 60 * 60 * 9
    },
    {
      id: "seed-4",
      name: "Dimas Saputra",
      app: "Gemini AI",
      rating: 5,
      comment: "Gemini AI Pro via invite masuknya hitungan menit. Aturan grupnya jelas jadi transaksi terasa aman.",
      createdAtMs: now - 1000 * 60 * 60 * 24
    },
    {
      id: "seed-5",
      name: "Fajar Hidayat",
      app: "CapCut",
      rating: 4,
      comment: "CapCut Pro lancar jaya buat edit konten Reels, meski antre sebentar sesuai urutan tapi hasilnya memuaskan.",
      createdAtMs: now - 1000 * 60 * 60 * 48
    },
    {
      id: "seed-6",
      name: "Siti Nurhaliza",
      app: "YouTube Premium",
      rating: 5,
      comment: "YouTube Premium send email sendiri aman no ribet, bebas iklan dan udah dapet YT Music sekalian. Recommended!",
      createdAtMs: now - 1000 * 60 * 60 * 72
    },
    {
      id: "seed-7",
      name: "Kevin Wijaya",
      app: "Lainnya",
      rating: 5,
      comment: "Sering beli ChatGPT Plus sama Nokos di sini. Harga pelajar, admin fast respon sesuai jam operasional.",
      createdAtMs: now - 1000 * 60 * 60 * 96
    }
  ];

  // DOM Elements
  const avgRatingScoreEl = document.getElementById("avgRatingScore");
  const summaryStarsEl = document.getElementById("summaryStars");
  const totalReviewCountEl = document.getElementById("totalReviewCount");
  const reviewSyncLabelEl = document.getElementById("reviewSyncLabel");

  const reviewFormContainer = document.getElementById("reviewFormContainer");
  const reviewForm = document.getElementById("reviewForm");
  const reviewerNameInput = document.getElementById("reviewerName");
  const reviewerAppSelect = document.getElementById("reviewerApp");
  const starPicker = document.getElementById("starPicker");
  const starRatingCaption = document.getElementById("starRatingCaption");
  const reviewerCommentInput = document.getElementById("reviewerComment");
  const commentCounter = document.getElementById("commentCounter");
  const reviewFormError = document.getElementById("reviewFormError");
  const submitReviewBtn = document.getElementById("submitReviewBtn");
  const submitReviewLabel = document.getElementById("submitReviewLabel");

  const reviewSubmittedBox = document.getElementById("reviewSubmittedBox");
  const submittedPreviewCard = document.getElementById("submittedPreviewCard");
  const reviewsGrid = document.getElementById("reviewsGrid");

  if (!reviewsGrid || !reviewForm) return;

  let selectedRating = 5;
  let currentReviews = [];
  let knownIds = new Set();
  let isInitialRender = true;
  let firestoreApi = null;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const parts = String(name || "U").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "U";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function formatRelativeTime(timestampMs) {
    const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
    if (diffSec < 45) return "Baru saja";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} menit lalu`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} jam lalu`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 30) return `${diffDay} hari lalu`;
    const diffMonth = Math.floor(diffDay / 30);
    return `${diffMonth} bulan lalu`;
  }

  function buildStarsSvg(count, size) {
    const s = Number(size) || 16;
    let html = "";
    for (let i = 1; i <= 5; i += 1) {
      const color = i <= count ? "#FFC400" : "#334155";
      html += `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${color}" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;
    }
    return html;
  }

  function updateSummaryBar(reviews) {
    const total = reviews.length;
    const sum = reviews.reduce((acc, r) => acc + Math.min(5, Math.max(1, Number(r.rating) || 5)), 0);
    const avg = total > 0 ? sum / total : 5.0;
    const roundedStars = Math.round(avg);

    if (avgRatingScoreEl) {
      avgRatingScoreEl.textContent = avg.toFixed(1);
    }
    if (summaryStarsEl) {
      summaryStarsEl.innerHTML = buildStarsSvg(roundedStars, 20);
    }
    if (totalReviewCountEl) {
      totalReviewCountEl.textContent = `Berdasarkan ${total} ulasan pelanggan`;
    }
  }

  function buildReviewCardInner(review) {
    const initials = getInitials(review.name);
    const badgeText = review.app ? review.app : "Verified Buyer";
    const starsHtml = buildStarsSvg(Math.min(5, Math.max(1, Number(review.rating) || 5)), 16);
    const relTime = formatRelativeTime(review.createdAtMs || Date.now());

    return `
      <div class="review-card-head">
        <div class="review-avatar" aria-hidden="true">${escapeHtml(initials)}</div>
        <div class="review-author-meta">
          <strong class="review-author-name">${escapeHtml(review.name)}</strong>
          <span class="review-badge">${escapeHtml(badgeText)}</span>
        </div>
      </div>
      <div class="review-card-stars" aria-label="Rating ${Number(review.rating)} dari 5 bintang">
        ${starsHtml}
      </div>
      <p class="review-comment">${escapeHtml(review.comment)}</p>
      <div class="review-time" data-timestamp="${Number(review.createdAtMs || Date.now())}">${escapeHtml(relTime)}</div>
    `;
  }

  function renderReviews(reviews) {
    currentReviews = [...reviews].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    updateSummaryBar(currentReviews);

    const fragment = document.createDocumentFragment();
    const nextKnown = new Set();

    currentReviews.forEach((review) => {
      const id = String(review.id || `${review.name}-${review.createdAtMs}`);
      nextKnown.add(id);

      const card = document.createElement("article");
      const isNew = !isInitialRender && !knownIds.has(id);
      card.className = isNew ? "review-card is-new" : "review-card";
      card.innerHTML = buildReviewCardInner(review);
      fragment.appendChild(card);
    });

    knownIds = nextKnown;
    isInitialRender = false;

    reviewsGrid.innerHTML = "";
    reviewsGrid.appendChild(fragment);
  }

  // Interactive Star Picker UI
  function syncStarPicker(highlightValue, isHover) {
    if (!starPicker) return;
    starPicker.querySelectorAll(".star-pick-btn").forEach((btn) => {
      const val = Number(btn.dataset.star);
      btn.classList.toggle("is-active", !isHover && val <= selectedRating);
      btn.classList.toggle("is-hovered", isHover && val <= highlightValue);
      btn.setAttribute("aria-checked", val === selectedRating ? "true" : "false");
    });

    if (starRatingCaption) {
      const displayVal = isHover ? highlightValue : selectedRating;
      starRatingCaption.textContent = RATING_CAPTIONS[displayVal] || RATING_CAPTIONS[5];
    }
  }

  if (starPicker) {
    starPicker.addEventListener("click", (event) => {
      const btn = event.target.closest(".star-pick-btn");
      if (!btn) return;
      selectedRating = Number(btn.dataset.star) || 5;
      syncStarPicker(selectedRating, false);
    });

    starPicker.addEventListener("mouseover", (event) => {
      const btn = event.target.closest(".star-pick-btn");
      if (!btn) return;
      syncStarPicker(Number(btn.dataset.star) || selectedRating, true);
    });

    starPicker.addEventListener("mouseleave", () => {
      syncStarPicker(selectedRating, false);
    });
  }

  // Live Character Counter
  if (reviewerCommentInput && commentCounter) {
    reviewerCommentInput.addEventListener("input", () => {
      const len = reviewerCommentInput.value.length;
      commentCounter.textContent = `${len}/200`;
      commentCounter.classList.toggle("is-near-limit", len >= 170);
    });
  }

  // Anti-Spam Lock Helpers
  function getSubmittedUserReview() {
    try {
      const raw = localStorage.getItem(STORAGE_USER_LOCK_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function showSubmittedState(userReview) {
    if (!reviewFormContainer || !reviewSubmittedBox || !submittedPreviewCard) return;
    reviewFormContainer.hidden = true;
    reviewSubmittedBox.hidden = false;
    submittedPreviewCard.innerHTML = buildReviewCardInner(userReview);
  }

  function showFormError(msg) {
    if (!reviewFormError) return;
    if (!msg) {
      reviewFormError.hidden = true;
      reviewFormError.textContent = "";
      return;
    }
    reviewFormError.textContent = msg;
    reviewFormError.hidden = false;
  }

  // LocalStorage Fallback Store
  function readLocalReviews() {
    try {
      const raw = localStorage.getItem(STORAGE_REVIEWS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
      localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(SEED_REVIEWS));
      return SEED_REVIEWS;
    } catch (_) {
      return SEED_REVIEWS;
    }
  }

  function saveLocalReview(newReview) {
    const existing = readLocalReviews();
    const updated = [newReview, ...existing];
    try {
      localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(updated));
    } catch (_) {
      // Ignore quota errors in restricted storage environments
    }
    renderReviews(updated);
  }

  function isFirebaseConfigured(cfg) {
    return Boolean(
      cfg &&
      typeof cfg.apiKey === "string" &&
      cfg.apiKey.trim().length > 10 &&
      typeof cfg.projectId === "string" &&
      cfg.projectId.trim().length > 2 &&
      typeof cfg.appId === "string" &&
      cfg.appId.trim().length > 5
    );
  }

  async function initDatabase() {
    const cfg = window.RHX_FIREBASE_CONFIG;
    if (!isFirebaseConfigured(cfg)) {
      if (reviewSyncLabelEl) {
        reviewSyncLabelEl.textContent = "Real-Time Lokal";
      }
      renderReviews(readLocalReviews());

      // Sync across open tabs in fallback mode
      window.addEventListener("storage", (event) => {
        if (event.key === STORAGE_REVIEWS_KEY) {
          renderReviews(readLocalReviews());
        }
      });
      return;
    }

    try {
      const [appMod, fsMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js")
      ]);

      const app = appMod.initializeApp(cfg);
      const db = fsMod.getFirestore(app);
      const colName = cfg.collectionName || "rhx_reviews";
      const reviewsCol = fsMod.collection(db, colName);

      firestoreApi = { fsMod, reviewsCol };

      if (reviewSyncLabelEl) {
        reviewSyncLabelEl.textContent = "Live Cloud (Firestore)";
      }

      const q = fsMod.query(reviewsCol, fsMod.orderBy("createdAt", "desc"), fsMod.limit(50));
      fsMod.onSnapshot(
        q,
        (snapshot) => {
          const docs = snapshot.docs.map((doc) => {
            const d = doc.data();
            const createdMs =
              d.createdAt && typeof d.createdAt.toMillis === "function"
                ? d.createdAt.toMillis()
                : Number(d.createdAtMs) || Date.now();
            return {
              id: doc.id,
              name: d.name || "Pelanggan RHX",
              app: d.app || "",
              rating: Number(d.rating) || 5,
              comment: d.comment || "",
              createdAtMs: createdMs
            };
          });
          renderReviews(docs.length > 0 ? docs : SEED_REVIEWS);
        },
        () => {
          if (reviewSyncLabelEl) {
            reviewSyncLabelEl.textContent = "Real-Time Lokal";
          }
          firestoreApi = null;
          renderReviews(readLocalReviews());
        }
      );
    } catch (_) {
      if (reviewSyncLabelEl) {
        reviewSyncLabelEl.textContent = "Real-Time Lokal";
      }
      firestoreApi = null;
      renderReviews(readLocalReviews());
    }
  }

  // Handle Form Submission
  reviewForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showFormError("");

    if (getSubmittedUserReview()) {
      showSubmittedState(getSubmittedUserReview());
      return;
    }

    const name = reviewerNameInput ? reviewerNameInput.value.trim() : "";
    const app = reviewerAppSelect ? reviewerAppSelect.value.trim() : "";
    const comment = reviewerCommentInput ? reviewerCommentInput.value.trim() : "";
    const rating = Math.min(5, Math.max(1, Number(selectedRating) || 5));

    if (name.length < 2) {
      showFormError("Mohon isi nama kamu minimal 2 karakter.");
      if (reviewerNameInput) reviewerNameInput.focus();
      return;
    }

    if (comment.length < 5) {
      showFormError("Mohon tulis komentar ulasan minimal 5 karakter.");
      if (reviewerCommentInput) reviewerCommentInput.focus();
      return;
    }

    submitReviewBtn.disabled = true;
    submitReviewLabel.textContent = "Mengirim Ulasan...";

    const reviewPayload = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.slice(0, 30),
      app,
      rating,
      comment: comment.slice(0, 200),
      createdAtMs: Date.now()
    };

    try {
      if (firestoreApi) {
        const { fsMod, reviewsCol } = firestoreApi;
        await fsMod.addDoc(reviewsCol, {
          name: reviewPayload.name,
          app: reviewPayload.app,
          rating: reviewPayload.rating,
          comment: reviewPayload.comment,
          createdAtMs: reviewPayload.createdAtMs,
          createdAt: fsMod.serverTimestamp()
        });
      } else {
        await new Promise((resolve) => setTimeout(resolve, 280));
        saveLocalReview(reviewPayload);
      }

      try {
        localStorage.setItem(STORAGE_USER_LOCK_KEY, JSON.stringify(reviewPayload));
      } catch (_) {
        // Ignore storage errors
      }

      showSubmittedState(reviewPayload);
    } catch (_) {
      showFormError("Gagal mengirim ulasan ke server. Silakan coba lagi sebentar.");
    } finally {
      submitReviewBtn.disabled = false;
      submitReviewLabel.textContent = "Kirim Ulasan Sekarang";
    }
  });

  // Refresh relative timestamps every minute
  setInterval(() => {
    document.querySelectorAll(".review-time[data-timestamp]").forEach((el) => {
      const ts = Number(el.dataset.timestamp);
      if (ts) el.textContent = formatRelativeTime(ts);
    });
  }, 60000);

  // Boot
  const existingUserReview = getSubmittedUserReview();
  if (existingUserReview) {
    showSubmittedState(existingUserReview);
  }
  initDatabase();
})();
