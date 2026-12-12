let draftItems = [];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function syncCategoryPills(activeCategory) {
  document.querySelectorAll(".aero-pill[data-category]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.category === activeCategory);
  });
}

function renderSpecChips(specsText) {
  const parts = String(specsText || "")
    .split(/[、,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return "";
  return `<div class="aero-spec-chips">${parts
    .map((part) => `<span class="aero-spec-chip">${escapeHtml(part)}</span>`)
    .join("")}</div>`;
}

async function loadProducts() {
  const category = document.getElementById("category-select").value;
  const keyword = document.getElementById("keyword-input").value.trim();
  syncCategoryPills(category);

  const params = new URLSearchParams();
  params.set("active_only", "true");
  if (category && category !== "全部") {
    params.set("category", category);
  }
  if (keyword) {
    params.set("keyword", keyword);
  }

  const grid = document.getElementById("product-grid");
  const resultCount = document.getElementById("result-count");
  const catalogCount = document.getElementById("catalog-count");
  grid.innerHTML = '<div class="aero-state-box">載入中...</div>';

  try {
    const res = await fetch(`${API_BASE}/api/products?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const products = await res.json();

    if (resultCount) {
      resultCount.textContent = `顯示 ${products.length} 項產品`;
    }
    if (catalogCount && category === "全部" && !keyword) {
      catalogCount.textContent = `${products.length} 款供應中`;
    }

    if (!products.length) {
      grid.innerHTML = '<div class="aero-state-box">找不到符合條件的產品，請嘗試調整分類或關鍵字。</div>';
      return;
    }

    const useFeatured = products.length >= 3 && category === "全部" && !keyword;

    grid.innerHTML = products
      .map((p, idx) => {
        const isFeatured = useFeatured && idx === 0;
        const safeId = escapeHtml(p.id);
        const safeName = escapeHtml(p.name);
        const safeCategory = escapeHtml(p.category);
        const safeSpecs = escapeHtml(p.specs);
        const safeImage = escapeHtml(p.image_url);
        const priceNum = Number(p.price) || 0;

        const seqLabel = `NO. ${String(idx + 1).padStart(2, "0")}`;

        return `
        <article class="aero-card${isFeatured ? " is-featured" : ""}">
          <div class="aero-card-media">
            <img src="${safeImage}" alt="${safeName}" loading="lazy" />
            <span class="aero-card-index">${safeId}</span>
            <span class="aero-card-seq" aria-hidden="true">${seqLabel}</span>
          </div>
          <div class="aero-card-body">
            <div class="aero-card-meta">
              <span class="aero-category-tag">${safeCategory}</span>
              ${isFeatured ? '<span class="aero-feature-label">FLAGSHIP / 主打新品</span>' : ""}
            </div>
            <h3 class="aero-card-title">${safeName}</h3>
            <p class="aero-card-specs">${safeSpecs}</p>
            ${renderSpecChips(p.specs)}
            <div class="aero-card-footer">
              <div class="aero-price">
                <span class="aero-price-currency">NT$</span>${priceNum.toLocaleString()}
              </div>
              <div class="aero-card-actions">
                <button
                  type="button"
                  class="aero-btn-secondary btn-add-draft"
                  data-id="${safeId}"
                  data-name="${safeName}"
                  data-price="${priceNum}"
                >加入暫存清單</button>
                <a class="aero-btn-primary" href="/inquiry.html?product=${encodeURIComponent(p.id)}">立即詢價</a>
              </div>
            </div>
          </div>
        </article>
      `;
      })
      .join("");
  } catch (err) {
    if (resultCount) resultCount.textContent = "載入失敗";
    grid.innerHTML = `<div class="aero-state-box" style="color:#b00020;">載入產品失敗：${escapeHtml(err.message)}</div>`;
  }
}

function addToDraft(id, name, price) {
  draftItems.push({ id, name, price: Number(price) || 0 });
  renderDraftList();
}

function removeFromDraft(index) {
  draftItems.splice(index, 1);
  renderDraftList();
}

function renderDraftList() {
  const ul = document.getElementById("draft-list");
  const countBadge = document.getElementById("draft-count");
  const totalEl = document.getElementById("draft-total");
  const inquiryLink = document.getElementById("draft-inquiry-link");

  if (countBadge) {
    countBadge.textContent = `${draftItems.length} 項`;
  }

  const total = draftItems.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  if (totalEl) {
    totalEl.textContent = `NT$ ${total.toLocaleString()}`;
  }

  if (inquiryLink) {
    inquiryLink.href = draftItems.length
      ? `/inquiry.html?product=${encodeURIComponent(draftItems[0].id)}`
      : "/inquiry.html";
  }

  if (!draftItems.length) {
    ul.innerHTML = '<li class="muted">尚未加入任何產品</li>';
    return;
  }

  ul.innerHTML = draftItems
    .map(
      (item, idx) => `
      <li class="aero-draft-item">
        <div class="aero-draft-item-info">
          <div class="aero-draft-item-id">#${idx + 1} · ${escapeHtml(item.id)}</div>
          <div class="aero-draft-item-name">${escapeHtml(item.name)}</div>
          <div class="aero-draft-item-price">NT$ ${Number(item.price).toLocaleString()}</div>
        </div>
        <button
          type="button"
          class="aero-draft-remove"
          aria-label="移除 ${escapeHtml(item.name)}"
          data-remove-index="${idx}"
        >×</button>
      </li>`
    )
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  renderUserPanel();
  loadProducts();

  const categorySelect = document.getElementById("category-select");
  const keywordInput = document.getElementById("keyword-input");

  document.getElementById("btn-search").addEventListener("click", loadProducts);
  categorySelect.addEventListener("change", loadProducts);

  keywordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadProducts();
    }
  });

  document.querySelectorAll(".aero-pill[data-category]").forEach((btn) => {
    btn.addEventListener("click", () => {
      categorySelect.value = btn.dataset.category;
      loadProducts();
    });
  });

  document.querySelectorAll(".aero-view-btn[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view;
      document.querySelectorAll(".aero-view-btn[data-view]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.view === view);
      });
      document.getElementById("product-grid").classList.toggle("is-list", view === "list");
    });
  });

  document.getElementById("product-grid").addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-add-draft");
    if (!btn) return;
    addToDraft(btn.dataset.id, btn.dataset.name, Number(btn.dataset.price));
    const originalText = btn.textContent;
    btn.classList.add("is-added");
    btn.textContent = "已加入 ✓";
    setTimeout(() => {
      btn.classList.remove("is-added");
      btn.textContent = originalText;
    }, 900);
  });

  document.getElementById("draft-list").addEventListener("click", (e) => {
    const btn = e.target.closest(".aero-draft-remove");
    if (!btn) return;
    removeFromDraft(Number(btn.dataset.removeIndex));
  });
});
