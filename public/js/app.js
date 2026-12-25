(function () {

  // -------------------- ATTRIBUTES --------------------
  const state = {
    client: null,
    filters: null,
    selectedRawis: [], // bindNarratorsPage
    browse: { volumeId: null, books: [], rowsById: new Map(), loadedPages: new Set(), pending: new Map(), bookRows: new Map(), allLoaded: false, hasPages: false, mode: null, preferredMode: "pages", pageNumber: null, bookIndex: 0 }, // bindBrowsePage
    browseTashkeel: { books: new Map(), chapters: new Map() }, // bindBrowsePage
    lastRows: [], // bindExportButtons
    lastColumns: [], // bindExportButtons
    page: document.body.dataset.page || "home"
  };

  const labels = {
    hadith_id: "معرّف الحديث",
    hadith_number: "رقم الحديث",
    hadith_beginning: "طرف الحديث",
    hadith_text: "نص الحديث",
    hadith_type: "النوع",
    rawi_id: "معرّف الراوي",
    rawi_name: "اسم الراوي",
    narration_count: "عدد المرويات",
    volume_name: "المجلد",
    book_name: "الكتاب",
    chapter_name: "الباب",
    narrators: "الرواة",
    page_number: "الصفحة",
    takhreej: "التخريج",
    hadith_action: "الإجراء"
  };

  const typeLabels = {
    main: "أصل",
    sub: "تابع",
    part: "جزء",
    h_main: "حاشية أصل",
    h_part: "حاشية جزء"
  };

  // -------------------- START --------------------
  document.addEventListener("DOMContentLoaded", init);

  // -------------------- INIT & ROUTING --------------------
  async function init() {
    markActiveNav();
    ensureHadithDetailModal();
    bindExportButtons();
    bindReadingSize();
    await initSupabase();
    await loadFilterTree();
    initFilters();

    // MAIN SECTIONS
    if (state.page === "search") bindSearchPage(); // البحث في الأحاديث
    if (state.page === "index") bindIndexPage(); // فهرس الأطراف
    if (state.page === "narrators") bindNarratorsPage(); // الرواة
    if (state.page === "musnad") bindMusnadPage(); // مسند الرواة
    if (state.page === "browse") bindBrowsePage(); // تصفح المجلدات والكتب والأبواب

    // SUPPORT SECTIONS
    if (state.page === "hadith") bindHadithPage(); // عرض الحديث مع سياقه
  }

  // -------------------- SUPABASE --------------------
  async function initSupabase() {
    const response = await fetch("/api/config");
    const config = await response.json();
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      throw new Error("إعدادات Supabase غير مكتملة.");
    }
    state.client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  }

  async function rpc(name, params) {
    const { data, error } = await state.client.rpc(name, params || {});
    if (error) throw error;
    return data;
  }

  // -------------------- FILTERS --------------------
  async function loadFilterTree() {
    state.filters = await rpc("app_get_filter_tree");
  }

  function initFilters(scope) {
    const root = scope || document;
    root.querySelectorAll("[data-filter-volume]").forEach((select) => fillSelect(select, state.filters.volumes, "كل المجلدات"));
    root.querySelectorAll("[data-filter-search]").forEach((input) => {
      input.addEventListener("input", () => filterSelectOptions(root, input.dataset.filterSearch, input.value));
    });
    root.querySelectorAll("[data-filter-search]").forEach((input) => filterSelectOptions(root, input.dataset.filterSearch, input.value));
    updateDependentFilters(root);
    root.querySelectorAll("[data-filter-volume]").forEach((select) => select.addEventListener("change", () => updateDependentFilters(root)));
    root.querySelectorAll("[data-filter-book]").forEach((select) => select.addEventListener("change", () => updateChapterFilter(root)));
    root.querySelectorAll("[data-clear-filters]").forEach((button) => button.addEventListener("click", () => clearFilters(root)));
  }

  function clearFilters(root) {
    const form = root.querySelector("[data-search-form], [data-index-form], [data-rawi-form], [data-musnad-form]");
    if (form) form.reset();
    root.querySelectorAll("[data-filter-search]").forEach((input) => { input.value = ""; });
    root.querySelectorAll("select[multiple]").forEach((select) => {
      [...select.options].forEach((option) => { option.selected = false; option.hidden = false; });
    });
    if (form && form.matches("[data-rawi-form]")) {
      state.selectedRawis = [];
      renderRawiChips(form.querySelector("[data-rawi-chips]"));
    }
    updateDependentFilters(root);
    root.querySelectorAll("[data-filter-search]").forEach((input) => filterSelectOptions(root, input.dataset.filterSearch, ""));
  }

  function updateDependentFilters(root) {
    const volumeIds = getSelectedNumbers(root.querySelector("[data-filter-volume]"));
    const books = state.filters.books.filter((book) => !volumeIds.length || volumeIds.includes(Number(book.volume_id)));
    root.querySelectorAll("[data-filter-book]").forEach((select) => fillSelect(select, books, "كل الكتب"));
    updateChapterFilter(root);
  }

  function updateChapterFilter(root) {
    const volumeIds = getSelectedNumbers(root.querySelector("[data-filter-volume]"));
    const bookIds = getSelectedNumbers(root.querySelector("[data-filter-book]"));
    const validBooks = state.filters.books
      .filter((book) => !volumeIds.length || volumeIds.includes(Number(book.volume_id)))
      .map((book) => Number(book.id));
    const chapters = state.filters.chapters.filter((chapter) => {
      const bookId = Number(chapter.book_id);
      return (!bookIds.length || bookIds.includes(bookId)) && (!volumeIds.length || validBooks.includes(bookId));
    });
    root.querySelectorAll("[data-filter-chapter]").forEach((select) => fillSelect(select, chapters, "كل الأبواب"));
  }

  function fillSelect(select, rows, allLabel) {
    const current = getSelectedNumbers(select);
    select.innerHTML = "";
    if (!select.multiple) select.append(new Option(allLabel, ""));
    rows.forEach((row) => select.append(new Option(row.name, row.id)));
    [...select.options].forEach((option) => {
      option.selected = current.includes(Number(option.value));
    });
    const search = document.querySelector(`[data-filter-search="${filterKey(select)}"]`);
    if (search) filterSelectOptions(document, filterKey(select), search.value);
  }

  function filterKey(select) {
    return ["volume", "book", "chapter"].find((key) => select.hasAttribute(`data-filter-${key}`));
  }

  function filterSelectOptions(root, key, query) {
    const select = root.querySelector(`[data-filter-${key}]`) || document.querySelector(`[data-filter-${key}]`);
    if (!select) return;
    const normalizedQuery = String(query || "").trim().toLocaleLowerCase();
    [...select.options].forEach((option) => {
      option.hidden = Boolean(normalizedQuery) && !option.textContent.toLocaleLowerCase().includes(normalizedQuery);
    });
  }

  function getSelectedNumbers(select) {
    if (!select) return [];
    return [...select.selectedOptions].map((option) => Number(option.value)).filter(Boolean);
  }

  function filterParams(root) {
    return {
      p_volume_ids: getSelectedNumbers(root.querySelector("[data-filter-volume]")),
      p_book_ids: getSelectedNumbers(root.querySelector("[data-filter-book]")),
      p_chapter_ids: getSelectedNumbers(root.querySelector("[data-filter-chapter]"))
    };
  }

  // -------------------- UTILS --------------------
  function setStatus(message, isError) {
    const el = document.querySelector("[data-status]");
    if (!el) return;
    el.textContent = message || "";
    el.classList.toggle("error", Boolean(isError));
  }

  // -------------------- RENDER TABLE & CARDS --------------------
  function setRows(rows, columns) {
    state.lastRows = rows || [];
    state.lastColumns = getVisibleColumns(columns);
  }

  function renderTable(target, rows, columns) {
    rows = rows.map((row) => {
      const displayRow = { ...row };
      if (displayRow.hadith_type === "h_part" || displayRow.hadith_type === "h_main") {
        displayRow.hadith_number = `${displayRow.hadith_number || ""} (حاشية)`;
      }
      return displayRow;
    });
    const displayColumns = getVisibleColumns(columns);
    setRows(rows, displayColumns);
    if (!rows.length) {
      target.innerHTML = '<div class="panel text-center text-muted">لا توجد نتائج.</div>';
      return;
    }
    const hasContextColumns = ["volume_name", "book_name", "chapter_name"].some((column) => displayColumns.includes(column));
    const head = `${displayColumns.map((column) => `<th class="${["volume_name", "book_name", "chapter_name"].includes(column) ? "context-column" : ""}">${labels[column] || column}</th>`).join("")}${hasContextColumns ? '<th class="mobile-only">المجلد / الكتاب / الباب</th>' : ""}<th>${labels.hadith_action}</th>`;
    const body = rows.map((row) => {
      const cells = displayColumns.map((column) => {
        const value = formatCell(column, row[column], row);
        const contextClass = ["volume_name", "book_name", "chapter_name"].includes(column) ? "context-column" : "";
        return `<td class="${contextClass}" data-label="${labels[column] || column}">${value}</td>`;
      }).join("");
      const contextValues = ["volume_name", "book_name", "chapter_name"]
        .filter((column) => displayColumns.includes(column))
        .map((column) => escapeHtml(row[column] || "-"));
      const mobileContext = hasContextColumns
        ? `<td class="mobile-only" data-label="المجلد / الكتاب / الباب">${contextValues.join(" / ")}</td>`
        : "";
      const hadithId = row.hadith_id || row.id || "";
      const action = hadithId
        ? `<button type="button" class="btn btn-sm btn-outline-primary" data-hadith-link="${escapeAttr(hadithId)}">استعرض كاملا</button>`
        : '<span class="text-muted">-</span>';
      return `<tr>${cells}${mobileContext}<td data-label="${labels.hadith_action}">${action}</td></tr>`;
    }).join("");
    target.innerHTML = `<div class="table-responsive"><table class="table results-table align-middle"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
    target.querySelectorAll("[data-hadith-link]").forEach((link) => {
      link.addEventListener("click", async (event) => {
        event.preventDefault();
        const hadithId = link.dataset.hadithLink || link.dataset.hadithId;
        if (hadithId) {
          await openHadithDetailModal(Number(hadithId));
        } else {
          location.href = "/hadith.html?id=" + (link.getAttribute("href") || "").split("id=")[1];
        }
      });
    });
  }

  function getVisibleColumns(columns) {
    return (columns || []).filter((column) => {
      if (column === "hadith_id" || column === "id") return false;
      return column !== "hadith_type" || state.page === "search";
    });
  }

  function ensureHadithDetailModal() {
    if (document.getElementById("hadith-detail-modal")) return;

    const modal = document.createElement("div");
    modal.id = "hadith-detail-modal";
    modal.className = "hadith-detail-modal hidden";
    modal.innerHTML = `
      <div class="hadith-detail-backdrop" data-close-hadith-modal="true"></div>
      <div class="hadith-detail-panel-wrap">
        <div class="hadith-detail-panel" role="dialog" aria-modal="true" aria-labelledby="hadith-modal-title">
          <div class="hadith-detail-panel-header">
            <div id="hadith-modal-title" class="hadith-detail-panel-title"></div>
            <button type="button" class="hadith-detail-close-btn" aria-label="إغلاق" data-close-hadith-modal="true">&times;</button>
          </div>
          <div id="hadith-detail-content" class="hadith-detail-content">
            <div id="hadith-detail-header" class="hadith-detail-header"></div>
            <div id="hadith-detail-matn" class="hadith-detail-matn"></div>
            <div id="hadith-detail-hashiah" class="hadith-detail-hashiah hidden"></div>
          </div>
          <div class="hadith-detail-toolbar">
            <div class="hadith-detail-toolbar-left">
              <label class="hadith-detail-toggle">
                <input type="checkbox" id="hadith-detail-toggle" class="hadith-detail-toggle-input">
                <span>تخريج مطول</span>
              </label>
              <button type="button" id="hadith-detail-copy-btn" class="hadith-detail-copy-btn">نسخ النص</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeTriggers = modal.querySelectorAll("[data-close-hadith-modal]");
    closeTriggers.forEach((trigger) => {
      trigger.addEventListener("click", () => modal.classList.add("hidden"));
    });

    modal.addEventListener("click", (event) => {
      if (event.target === modal) modal.classList.add("hidden");
    });
  }

  async function openHadithDetailModal(hadithId) {
    const modal = document.getElementById("hadith-detail-modal");
    if (!modal) return;

    modal.classList.remove("hidden");

    const content = modal.querySelector("#hadith-detail-content");
    content.dataset.activeId = String(hadithId);

    try {
      const rows = await loadSingleHadithDetails(hadithId);
      renderHadithClusterModal(rows);
    } catch (error) {
      content.innerHTML = '<div class="hadith-detail-empty">تعذّر تحميل الحديث.</div>';
      console.error(error);
    }
  }

  async function loadSingleHadithDetails(hadithId) {
    try {
      const data = await rpc("app_get_single_hadith_details", { p_hadith_id: parseInt(hadithId, 10) });
      return Array.isArray(data) ? data : [data];
    } catch (error) {
      const message = String(error && error.message ? error.message : error || "");
      const isMissingFunction = message.includes("does not exist") || message.includes("function") || message.includes("not found");
      if (!isMissingFunction) throw error;
      const fallback = await rpc("app_get_hadith_context", { p_hadith_id: parseInt(hadithId, 10) });
      return Array.isArray(fallback) ? fallback : [fallback];
    }
  }

  function renderHadithClusterModal(rows) {
    const modal = document.getElementById("hadith-detail-modal");
    if (!modal) return;
    const detailContent = modal.querySelector("#hadith-detail-content");
    const panelTitle = modal.querySelector("#hadith-modal-title");
    const headerContainer = modal.querySelector("#hadith-detail-header");
    const matnContainer = modal.querySelector("#hadith-detail-matn");
    const hashiahContainer = modal.querySelector("#hadith-detail-hashiah");
    const toggle = modal.querySelector("#hadith-detail-toggle");
    const copyButton = modal.querySelector("#hadith-detail-copy-btn");

    const normalizedRows = (Array.isArray(rows) ? rows : []).filter(Boolean);
    if (!normalizedRows.length) {
      headerContainer.innerHTML = "";
      matnContainer.innerHTML = '<div class="hadith-detail-empty">لا يوجد نص للحديث.</div>';
      hashiahContainer.classList.add("hidden");
      return;
    }

    let showFullTakhreej = Boolean(toggle && toggle.checked);
    const headerInfo = normalizedRows[0];

    console.log(normalizedRows);
    panelTitle.textContent = headerInfo.volume_name || "";
    headerContainer.innerHTML = `
      <div class="hadith-detail-volume">${escapeHtml(headerInfo.volume_name || "")}</div>
      <div class="hadith-detail-book">${escapeHtml(headerInfo.book_name || "")}</div>
      <div class="hadith-detail-chapter">${escapeHtml(headerInfo.chapter_name || "")}</div>
    `;

    const matnBlocks = [];
    const hashiahBlocks = [];
    let footnoteIndex = 1;
    let activeMatnBlock = null;
    let activeHashiahBlock = null;

    normalizedRows.forEach((row) => {
      const type = String(row.hadith_type || row.type || "").toLowerCase();
      const htmlContent = row.hadith_text_html || row.text_html || row.hadith_text || row.text || "";

      if (["main", "sub", "part"].includes(type) || row.volume_id in [1, 7]) {
        const block = {
          id: row.hadith_id || row.id,
          type,
          number: row.hadith_number || row.number || "",
          html: htmlContent,
          footnoteIndex: null
        };
        matnBlocks.push(block);
        activeMatnBlock = block;
        activeHashiahBlock = { index: null, items: [] };

        if (showFullTakhreej && (row.long_takhreej || row.takhreej_full)) {
          block.footnoteIndex = footnoteIndex;
          activeHashiahBlock.index = footnoteIndex;
          activeHashiahBlock.items.push({ html: null, takhreej: row.long_takhreej || row.takhreej_full });
          hashiahBlocks.push(activeHashiahBlock);
          footnoteIndex += 1;
        }
      } else if (["h_main", "h_part", "h_sub"].includes(type)) {
        if (!activeMatnBlock) return;

        if (!activeMatnBlock.footnoteIndex) {
          activeMatnBlock.footnoteIndex = footnoteIndex;
          activeHashiahBlock.index = footnoteIndex;
          hashiahBlocks.push(activeHashiahBlock);
          footnoteIndex += 1;
        }

        activeHashiahBlock.items.push({
          html: htmlContent,
          takhreej: showFullTakhreej ? (row.long_takhreej || row.takhreej_full) : (row.short_takhreej || row.takhreej)
        });
      }
    });

    matnContainer.innerHTML = matnBlocks.map((block) => {
      const prefix = block.type === "main"
        ? `<span class="hadith-detail-number${numberClass(headerInfo.volume_id)}">${escapeHtml(toArabicDigits(block.number))} -</span>`
        : block.type === "sub"
          ? `<span class="hadith-detail-bullet">●</span>`
          : "";
      const subScript = block.footnoteIndex ? `<sup class="hadith-detail-sup">(${toArabicDigits(block.footnoteIndex)})</sup>` : "";
      return `
        <div class="hadith-detail-text-block">
          ${prefix}
          <span class="hadith-detail-inline-p">${block.html}</span>
          ${subScript}
        </div>
      `;
    }).join("");

    if (hashiahBlocks.length > 0 && (headerInfo.volume_id >= 7)) {
      hashiahContainer.classList.remove("hidden");
      // make border-top visible when hashiah exists
      hashiahContainer.style.borderTop = "1px solid #ccc";
      hashiahContainer.innerHTML = hashiahBlocks.map((hashiah) => {
        const idx = `<span class="hadith-detail-footnote-index">(${toArabicDigits(hashiah.index)})</span>`;
        const itemsHtml = hashiah.items.map((item) => {
          const htmlStr = item.html ? `<span class="hadith-detail-inline-p">${item.html}</span>` : "";
          const takhreejStr = item.takhreej ? `<span class="hadith-detail-takhreej">${escapeHtml(item.takhreej)}</span>` : "";
          return `<div class="hadith-detail-hashiah-item">${htmlStr}${takhreejStr}</div>`;
        }).join("");
        return `
          <div class="hadith-detail-hashiah-row">
            ${idx}
            <div class="hadith-detail-hashiah-body">${itemsHtml}</div>
          </div>
        `;
      }).join("");
    } else {
      hashiahContainer.classList.add("hidden");
      hashiahContainer.innerHTML = "";
      // remove border-top make it transparent when no hashiah
      hashiahContainer.style.borderTop = "1px solid transparent";
    }

    if (toggle) {
      toggle.onchange = (event) => {
        showFullTakhreej = Boolean(event.target.checked);
        renderHadithClusterModal(normalizedRows);
      };
    }

    if (copyButton) {
      copyButton.onclick = async () => {
        const textToCopy = detailContent.innerText;
        await navigator.clipboard.writeText(textToCopy);
        copyButton.textContent = "تم النسخ ✔️";
        copyButton.classList.add("hadith-detail-copy-btn-success");
        setTimeout(() => {
          copyButton.textContent = "نسخ النص 📋";
          copyButton.classList.remove("hadith-detail-copy-btn-success");
        }, 2000);
      };
    }
  }

  function formatCell(column, value, row) {
    if (value === null || value === undefined || value === "") return '<span class="text-muted">-</span>';
    if (column === "hadith_id") return `<a href="#" data-hadith-link="${value}">${value}</a>`;
    if (column === "hadith_type") return `<span class="badge badge-type">${typeLabels[value] || value}</span>`;
    if (column === "hadith_number") return toArabicDigits(escapeHtml(String(value)));
    if (column === "hadith_text") return escapeHtml(value).slice(0, 240) + (value.length > 240 ? "..." : "");
    if (column === "hadith_beginning") return `<a href="#" data-hadith-link="${row.hadith_id}">${escapeHtml(value)}</a>`;
    return escapeHtml(String(value));
  }

  function renderHadithCards(target, rows, options) {
    setRows(rows, ["hadith_id", "hadith_number", "hadith_type", "volume_name", "book_name", "chapter_name", "hadith_text", "narrators", "takhreej"]);
    if (!rows.length) {
      target.innerHTML = '<div class="panel text-center text-muted">لا توجد أحاديث للعرض.</div>';
      return;
    }
    target.innerHTML = rows.map((row) => hadithCardHtml(row, options)).join("");
    target.querySelectorAll("[data-copy]").forEach((button) => {
      button.addEventListener("click", () => copyText(button.dataset.copy));
    });
  }

  function hadithCardHtml(row, options) {
    const showTakhreej = options && options.showTakhreej;
    const takhreejText = showTakhreej ? (row.takhreej_full || row.takhreej) : row.takhreej;
    const text = row.text_html || escapeHtml(row.hadith_text || "");
    return `
      <article class="hadith-card type-${row.hadith_type || "main"}">
        <div class="hadith-meta">
          <span class="badge badge-type">${typeLabels[row.hadith_type] || row.hadith_type || ""}</span>
          <span>رقم: ${escapeHtml(toArabicDigits(row.hadith_number || "-"))}</span>
          <span>${escapeHtml(row.volume_name || "")}</span>
          <span>${escapeHtml(row.book_name || "")}</span>
          <span>${escapeHtml(row.chapter_name || "")}</span>
          ${row.page_number ? `<span>ص ${row.page_number}</span>` : ""}
        </div>
        <div class="hadith-text">${text}</div>
        ${takhreejText ? `<div class="takhreej">${escapeHtml(takhreejText)}</div>` : ""}
        <div class="mt-3 no-print">
          <a class="btn btn-sm btn-outline-primary" href="/hadith.html?id=${row.hadith_id}">عرض الحديث</a>
          <button class="btn btn-sm btn-outline-secondary" data-copy="${escapeAttr(row.hadith_text || "")}">نسخ</button>
        </div>
      </article>`;
  }
  
  // -------------------- البحث في الأحاديث bindSearchPage --------------------
  function bindSearchPage() {
    const form = document.querySelector("[data-search-form]");
    const results = document.querySelector("[data-results]");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      await runAction(async () => {
        const rows = await rpc("app_search_hadith", {
          p_query: form.querySelector("[name=query]").value,
          ...filterParams(form),
          p_types: getSelectedValues(form.querySelector("[name=types]")),
          p_limit: 500,
          p_offset: 0
        });
        renderTable(results, rows, ["hadith_id", "hadith_number", "hadith_type", "hadith_text", "narrators", "volume_name", "book_name", "chapter_name"]);
        setStatus(`عدد النتائج المعروضة: ${rows.length}`);
      });
    });
  }

  // -------------------- bindIndexPage --------------------
  function bindIndexPage() {
    const form = document.querySelector("[data-index-form]");
    const results = document.querySelector("[data-results]");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      await runAction(async () => {
        const rows = await rpc("app_get_hadith_index", { ...filterParams(form), p_limit: 300, p_offset: 0 });

        renderTable(results, rows, ["hadith_number", "hadith_beginning", "volume_name", "book_name", "chapter_name"]);
        //renderTable(results, rows, ["hadith_id", "hadith_number", "hadith_beginning", "hadith_type", "volume_name", "book_name", "chapter_name"]);
        setStatus(`عدد النتائج المعروضة: ${rows.length}`);
      });
    });
    form.requestSubmit();
  }

  // -------------------- الرواة bindNarratorsPage --------------------  
  function bindNarratorsPage() {
    const form = document.querySelector("[data-rawi-form]");
    const rawiInput = form.querySelector("[name=rawi_query]");
    const suggestions = document.querySelector("[data-rawi-suggestions]");
    const chips = document.querySelector("[data-rawi-chips]");
    const results = document.querySelector("[data-results]");

    rawiInput.addEventListener("input", debounce(async () => {
      const rows = await rpc("app_search_rawis", { p_query: rawiInput.value, p_limit: 500 });
      suggestions.innerHTML = rows.map((row) => `<option value="${escapeAttr(row.rawi_name)}" data-id="${row.rawi_id}">${escapeAttr(row.matched_alias || row.rawi_name)}"></option>`).join("");
    }, 250));

    form.querySelector("[data-add-rawi]").addEventListener("click", async () => {
      const rows = await rpc("app_search_rawis", { p_query: rawiInput.value, p_limit: 500 });
      if (rows[0] && !state.selectedRawis.some((rawi) => rawi.rawi_id === rows[0].rawi_id)) {
        state.selectedRawis.push(rows[0]);
        renderRawiChips(chips);
      }
      rawiInput.value = "";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      await runAction(async () => {
        const rows = await rpc("app_get_rawi_hadiths", {
          p_rawi_ids: state.selectedRawis.map((rawi) => rawi.rawi_id),
          ...filterParams(form),
          p_limit: 500,
          p_offset: 0
        });
        renderTable(results, rows, ["rawi_name", "hadith_id", "hadith_number", "hadith_type", "hadith_text", "volume_name", "book_name", "chapter_name"]);
        setStatus(`عدد النتائج المعروضة: ${rows.length}`);
      });
    });
  }

  //// bindNarratorsPage helper
  function renderRawiChips(target) {
    target.innerHTML = state.selectedRawis.map((rawi) => `
      <span class="rawi-chip">${escapeHtml(rawi.rawi_name)}
        <button type="button" data-remove-rawi="${rawi.rawi_id}" aria-label="حذف">×</button>
      </span>`).join("");
    target.querySelectorAll("[data-remove-rawi]").forEach((button) => {
      button.addEventListener("click", () => {
        state.selectedRawis = state.selectedRawis.filter((rawi) => String(rawi.rawi_id) !== button.dataset.removeRawi);
        renderRawiChips(target);
      });
    });
  }

  // -------------------- bindMusnadPage --------------------
  function bindMusnadPage() {
    const form = document.querySelector("[data-musnad-form]");
    const results = document.querySelector("[data-results]");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      await runAction(async () => {
        const rows = await rpc("app_get_narrator_musnad", {
          p_narration_count: Number(form.querySelector("[name=narration_count]").value || 1),
          ...filterParams(form),
          p_limit: 500,
          p_offset: 0
        });
        renderTable(results, rows, ["rawi_name", "narration_count", "hadith_id", "hadith_number", "hadith_type", "hadith_text", "volume_name", "book_name", "chapter_name"]);
        setStatus(`عدد النتائج المعروضة: ${rows.length}`);
      });
    });
  }

  // -------------------- bindBrowsePage --------------------
  // Browse loads only the table of contents of a volume (books, chapters, first page of each chapter),
  // then fetches texts as they are read: a few pages at a time in page view, one book in continuous view.
  // Fetched texts are cached, and the next pages are prefetched in the background.
  function bindBrowsePage() {
    const volumeSelect = document.querySelector("[data-browse-volume]");
    const tree = document.querySelector("[data-tree]");
    const treeToggle = document.querySelector("[data-tree-toggle]");
    const treeClose = document.querySelector("[data-tree-close]");
    const takhreejToggle = document.querySelector("[name=show_takhreej]");
    const ui = browseUi();
    fillSelect(volumeSelect, state.filters.volumes, "اختر المجلد");
    const tashkeelReady = loadBrowseTashkeel();
    const setTreeOpen = (isOpen) => {
      tree.classList.toggle("is-open", isOpen);
      treeToggle.setAttribute("aria-expanded", String(isOpen));
      document.body.classList.toggle("tree-panel-open", isOpen);
    };
    state.browse.closeTree = () => setTreeOpen(false);
    treeToggle.addEventListener("click", () => setTreeOpen(!tree.classList.contains("is-open")));
    treeClose.addEventListener("click", () => setTreeOpen(false));
    volumeSelect.addEventListener("change", async () => {
      await tashkeelReady;
      await loadBrowseVolume(Number(volumeSelect.value));
    });
    takhreejToggle.addEventListener("change", () => {
      if (!state.browse.volumeId) return;
      const scrollY = window.scrollY;
      const browse = state.browse;
      const done = browse.mode === "pages" ? showBrowsePage(browse.pageNumber) : showBrowseBook(browse.bookIndex);
      done.then(() => window.scrollTo(0, scrollY));
    });
    ui.modeInputs.forEach((input) => input.addEventListener("change", () => {
      if (input.checked) setBrowseMode(input.value);
    }));
    ui.prev.addEventListener("click", () => stepBrowse(-1));
    ui.next.addEventListener("click", () => stepBrowse(1));
    ui.pageInput.addEventListener("change", () => {
      const browse = state.browse;
      const pageNumber = Number(ui.pageInput.value);
      if (pageNumber >= browse.firstPage && pageNumber <= browse.lastPage) showBrowsePage(pageNumber);
      else ui.pageInput.value = browse.pageNumber ?? "";
    });
    // RTL: left arrow moves forward, right arrow moves back.
    document.addEventListener("keydown", (event) => {
      if (!state.browse.volumeId || event.target.closest("input, select, textarea")) return;
      if (event.key === "ArrowLeft") stepBrowse(1);
      if (event.key === "ArrowRight") stepBrowse(-1);
    });
  }

  //// bindBrowsePage helper
  function browseUi() {
    return {
      content: document.querySelector("[data-content]"),
      tree: document.querySelector("[data-tree-items]"),
      bar: document.querySelector("[data-viewbar]"),
      modeInputs: [...document.querySelectorAll("[name=browse_mode]")],
      pagesMode: document.querySelector("[name=browse_mode][value=pages]"),
      prev: document.querySelector("[data-browse-nav=prev]"),
      next: document.querySelector("[data-browse-nav=next]"),
      pageBox: document.querySelector("[data-page-box]"),
      pageInput: document.querySelector("[data-page-input]"),
      pageLast: document.querySelector("[data-page-last]"),
      where: document.querySelector("[data-where]")
    };
  }

  //// bindBrowsePage helper
  // Browse shows vocalized book/chapter names (name_tashkeel); other pages keep plain names.
  async function loadBrowseTashkeel() {
    try {
      const [books, chapters] = await Promise.all([
        state.client.from("books").select("id,name_tashkeel"),
        state.client.from("chapters").select("id,name_tashkeel")
      ]);
      (books.data || []).forEach((row) => row.name_tashkeel && state.browseTashkeel.books.set(Number(row.id), row.name_tashkeel));
      (chapters.data || []).forEach((row) => row.name_tashkeel && state.browseTashkeel.chapters.set(Number(row.id), row.name_tashkeel));
    } catch (error) {
      console.warn("name_tashkeel unavailable, using plain names", error);
    }
  }

  function browseName(kind, id, fallback) {
    return state.browseTashkeel[kind].get(Number(id)) || fallback || "";
  }

  //// bindBrowsePage helper
  async function loadBrowseVolume(volumeId) {
    const browse = state.browse;
    const ui = browseUi();
    let ok = false;
    await runAction(async () => {
      Object.assign(browse, {
        volumeId,
        rowsById: new Map(),
        loadedPages: new Set(),
        pending: new Map(),
        bookRows: new Map(),
        allLoaded: false,
        mode: null
      });
      const index = await loadBrowseIndex(volumeId);
      const chapterPages = new Map(index.map((row) => [Number(row.chapter_id), row.first_page == null ? null : Number(row.first_page)]));
      const allPages = index.flatMap((row) => [row.first_page, row.last_page]).filter((page) => page != null).map(Number);
      browse.hasPages = allPages.length > 0;
      browse.firstPage = browse.hasPages ? Math.min(...allPages) : null;
      browse.lastPage = browse.hasPages ? Math.max(...allPages) : null;
      browse.books = state.filters.books
        .filter((book) => Number(book.volume_id) === volumeId)
        .map((book) => {
          const chapters = state.filters.chapters
            .filter((chapter) => Number(chapter.book_id) === Number(book.id))
            .map((chapter) => ({ id: Number(chapter.id), name: browseName("chapters", chapter.id, chapter.name), page: chapterPages.get(Number(chapter.id)) ?? null }));
          const pages = chapters.map((chapter) => chapter.page).filter((page) => page != null);
          return { id: Number(book.id), name: browseName("books", book.id, book.name), page: pages.length ? Math.min(...pages) : null, chapters };
        });
      browse.pageNumber = browse.firstPage;
      browse.bookIndex = 0;
      ui.pageLast.textContent = browse.hasPages ? toArabicDigits(browse.lastPage) : "";
      ui.pageInput.min = browse.firstPage ?? 1;
      ui.pageInput.max = browse.lastPage ?? "";
      ui.pagesMode.disabled = !browse.hasPages;
      ui.pagesMode.closest("[data-mode-group]").title = browse.hasPages ? "" : "لا تتوفر أرقام الصفحات لهذا المجلد";
      ui.bar.hidden = false;
      renderBrowseTree();
      ok = true;
    });
    if (ok) await setBrowseMode(browse.hasPages ? browse.preferredMode : "book", { remember: false });
  }

  // Table of contents with the first/last page of each chapter. Until the app_browse_index migration
  // is applied, fall back to loading the whole volume once and deriving the same index from it.
  async function loadBrowseIndex(volumeId) {
    try {
      return await rpc("app_browse_index", { p_volume_id: volumeId });
    } catch (error) {
      console.warn("app_browse_index unavailable, loading the whole volume instead", error);
    }
    const browse = state.browse;
    const rows = await fetchAllBrowseRows({ p_volume_id: volumeId, p_book_id: null, p_chapter_id: null });
    rows.forEach((row) => browse.rowsById.set(row.hadith_id, row));
    browse.allLoaded = true;
    const byChapter = new Map();
    rows.forEach((row) => {
      if (row.page_number == null) return;
      const [start, end] = browseRowSpan(row);
      const entry = byChapter.get(Number(row.chapter_id)) || { chapter_id: row.chapter_id, first_page: start, last_page: end };
      entry.first_page = Math.min(entry.first_page, start);
      entry.last_page = Math.max(entry.last_page, end);
      byChapter.set(Number(row.chapter_id), entry);
    });
    return [...byChapter.values()];
  }

  async function fetchAllBrowseRows(params) {
    const rows = [];
    for (let offset = 0; ; offset += 500) {
      const batch = await rpc("app_browse_content", { ...params, p_limit: 500, p_offset: offset });
      rows.push(...batch);
      if (batch.length < 500) break;
    }
    return rows;
  }

  // Make sure the texts of pages [from, to] are cached (one request per missing window).
  async function ensureBrowsePages(from, to) {
    const browse = state.browse;
    if (browse.allLoaded) return;
    from = Math.max(from, browse.firstPage);
    to = Math.min(to, browse.lastPage);
    const missing = [];
    for (let page = from; page <= to; page += 1) if (!browse.loadedPages.has(page)) missing.push(page);
    if (!missing.length) return;
    const key = `${missing[0]}-${missing[missing.length - 1]}`;
    if (!browse.pending.has(key)) {
      const volumeId = browse.volumeId;
      browse.pending.set(key, rpc("app_browse_pages", { p_volume_id: volumeId, p_from_page: missing[0], p_to_page: missing[missing.length - 1] })
        .then((rows) => {
          if (browse.volumeId !== volumeId) return;
          rows.forEach((row) => browse.rowsById.set(row.hadith_id, row));
          for (let page = missing[0]; page <= missing[missing.length - 1]; page += 1) browse.loadedPages.add(page);
        })
        .finally(() => browse.pending.delete(key)));
    }
    await browse.pending.get(key);
  }

  // First and last printed page a row covers (a long hadith can run over several pages).
  function browseRowSpan(row) {
    const start = Number(row.page_number);
    if (row.end_page != null) return [start, Math.max(start, Number(row.end_page))];
    const inner = [...String(row.text_html || "").matchAll(/data-p="(\d+)"/g)].map((match) => Number(match[1]));
    return [start, Math.max(start, ...inner)];
  }

  function compareBrowseRows(a, b) {
    return (a.volume_order - b.volume_order) || (a.book_order - b.book_order) || (a.chapter_order - b.chapter_order)
      || (a.hadith_order - b.hadith_order) || (a.hadith_id - b.hadith_id);
  }

  //// bindBrowsePage helper
  function renderBrowseTree() {
    const browse = state.browse;
    const ui = browseUi();
    ui.tree.innerHTML = browse.books.map((book) => `
      <details class="tree-group" data-book-group="${book.id}">
        <summary class="tree-item tree-book" data-book="${book.id}">${escapeHtml(book.name)}</summary>
        ${book.chapters.map((chapter) => `<button class="tree-item tree-chapter" type="button" data-chapter="${chapter.id}" data-book="${book.id}">
            <span>${escapeHtml(chapter.name)}</span>${chapter.page != null ? `<small class="tree-page">${toArabicDigits(chapter.page)}</small>` : ""}
          </button>`).join("")}
      </details>`).join("") || '<div class="text-muted">لا توجد كتب في هذا المجلد.</div>';
    ui.tree.querySelectorAll("summary[data-book]").forEach((summary) => {
      summary.addEventListener("click", () => {
        const book = browse.books.find((item) => item.id === Number(summary.dataset.book));
        goToBrowseAnchor(`browse-b-${book.id}`, book, book.page);
      });
    });
    ui.tree.querySelectorAll("[data-chapter]").forEach((button) => {
      button.addEventListener("click", () => {
        const book = browse.books.find((item) => item.id === Number(button.dataset.book));
        const chapter = book.chapters.find((item) => item.id === Number(button.dataset.chapter));
        goToBrowseAnchor(`browse-c-${chapter.id}`, book, chapter.page);
        if (browse.closeTree) browse.closeTree();
      });
    });
  }

  //// bindBrowsePage helper
  function goToBrowseAnchor(anchor, book, page) {
    const browse = state.browse;
    if (browse.mode === "pages" && page != null) showBrowsePage(page, anchor);
    else showBrowseBook(Math.max(0, browse.books.indexOf(book)), anchor);
  }

  async function setBrowseMode(mode, options) {
    const browse = state.browse;
    if (mode === "pages" && !browse.hasPages) mode = "book";
    if (!options || options.remember !== false) browse.preferredMode = mode;
    browseUi().modeInputs.forEach((input) => { input.checked = input.value === mode; });
    const previous = browse.mode;
    browse.mode = mode;
    // Keep the reader in the same place when switching views.
    if (mode === "book") {
      await showBrowseBook(previous === "pages" ? bookIndexForPage(browse.pageNumber) : browse.bookIndex);
    } else {
      const book = browse.books[browse.bookIndex];
      await showBrowsePage(previous === "book" && book && book.page != null ? book.page : browse.pageNumber);
    }
  }

  function bookIndexForPage(pageNumber) {
    let found = 0;
    state.browse.books.forEach((book, index) => {
      if (book.page != null && book.page <= pageNumber) found = index;
    });
    return found;
  }

  function stepBrowse(delta) {
    const browse = state.browse;
    if (browse.mode === "pages") showBrowsePage(browse.pageNumber + delta);
    else showBrowseBook(browse.bookIndex + delta);
  }

  async function showBrowsePage(pageNumber, anchor) {
    const browse = state.browse;
    const ui = browseUi();
    if (!browse.hasPages) return;
    pageNumber = Math.max(browse.firstPage, Math.min(browse.lastPage, Number(pageNumber)));
    browse.pageNumber = pageNumber;
    ui.pageBox.hidden = false;
    ui.pageInput.value = pageNumber;
    ui.where.textContent = "";
    ui.prev.disabled = pageNumber <= browse.firstPage;
    ui.next.disabled = pageNumber >= browse.lastPage;
    await runAction(async () => {
      await ensureBrowsePages(pageNumber, pageNumber + 2);
      if (browse.mode !== "pages" || browse.pageNumber !== pageNumber) return; // the reader moved on meanwhile
      const rows = [...browse.rowsById.values()]
        .filter((row) => row.page_number != null && browseRowSpan(row)[0] <= pageNumber && pageNumber <= browseRowSpan(row)[1])
        .sort(compareBrowseRows);
      const showTakhreej = document.querySelector("[name=show_takhreej]").checked;
      // A page can come back in several pieces: a footnote may end on the next page while the text after it is still on this one.
      const pageHtml = paginateBrowseHtml(buildBrowseBlocks(rows, { showTakhreej, markPages: true }).join(""))
        .filter((item) => item.n === pageNumber)
        .map((item) => item.html)
        .join("");
      ui.content.innerHTML = pageHtml
        ? `<article class="browse-reading-panel">${pageHtml}<div class="browse-page-foot">${toArabicDigits(pageNumber)}</div></article>`
        : '<div class="panel text-center text-muted">لا يوجد نص في هذه الصفحة.</div>';
      setRows(rows, browseExportColumns());
      setStatus(`صفحة ${toArabicDigits(pageNumber)} — عدد النصوص: ${toArabicDigits(rows.length)}`);
      finishBrowseNavigation(anchor, bookIndexForPage(pageNumber));
      // Prefetch ahead so the next pages open instantly.
      ensureBrowsePages(pageNumber + 3, pageNumber + 5).catch((error) => console.warn("prefetch failed", error));
    });
  }

  async function showBrowseBook(index, anchor) {
    const browse = state.browse;
    const ui = browseUi();
    if (!browse.books.length) {
      ui.content.innerHTML = '<div class="panel text-center text-muted">لا توجد أحاديث للعرض.</div>';
      return;
    }
    browse.bookIndex = Math.max(0, Math.min(browse.books.length - 1, index));
    const book = browse.books[browse.bookIndex];
    ui.pageBox.hidden = true;
    ui.where.textContent = book.name;
    ui.prev.disabled = browse.bookIndex === 0;
    ui.next.disabled = browse.bookIndex === browse.books.length - 1;
    await runAction(async () => {
      if (!browse.bookRows.has(book.id)) {
        const rows = browse.allLoaded
          ? [...browse.rowsById.values()].filter((row) => Number(row.book_id) === book.id).sort(compareBrowseRows)
          : await fetchAllBrowseRows({ p_volume_id: browse.volumeId, p_book_id: book.id, p_chapter_id: null });
        browse.bookRows.set(book.id, rows);
      }
      if (browse.mode !== "book" || browse.books[browse.bookIndex] !== book) return; // the reader moved on meanwhile
      const rows = browse.bookRows.get(book.id);
      const showTakhreej = document.querySelector("[name=show_takhreej]").checked;
      ui.content.innerHTML = rows.length
        ? `<article class="browse-reading-panel">${buildBrowseBlocks(rows, { showTakhreej, markPages: false }).join("")}</article>`
        : `<article class="browse-reading-panel"><h2 class="browse-reading-book" id="browse-b-${book.id}">${escapeHtml(book.name)}</h2><p class="text-center text-muted">لا توجد أحاديث في هذا الكتاب.</p></article>`;
      setRows(rows, browseExportColumns());
      setStatus(`عدد النصوص المعروضة: ${toArabicDigits(rows.length)}`);
      finishBrowseNavigation(anchor, browse.bookIndex);
    });
  }

  // Splits HTML holding <span data-p="N"></span> markers into printed pages.
  // Tags open across a page break are closed and reopened on the next page.
  function paginateBrowseHtml(html) {
    const voidTags = new Set(["hr", "br", "img", "wbr"]);
    const tagRe = /<(\/?)([a-zA-Z0-9]+)([^>]*)>/g;
    const pages = [];
    const stack = [];
    let current = { n: null, html: "" };
    let last = 0;
    let match;
    pages.push(current);
    while ((match = tagRe.exec(html))) {
      const [raw, closing, rawName, attrs] = match;
      const name = rawName.toLowerCase();
      current.html += html.slice(last, match.index);
      last = tagRe.lastIndex;
      const pageAttr = !closing && name === "span" && /data-p="(\d+)"/.exec(attrs);
      if (pageAttr) {
        const end = html.indexOf("</span>", last);
        if (end === last) last = tagRe.lastIndex = end + 7;
        const pageNumber = Number(pageAttr[1]);
        if (pageNumber === current.n) continue;
        current.html += stack.slice().reverse().map((tag) => `</${tag.name}>`).join("");
        current = { n: pageNumber, html: stack.map((tag) => tag.raw.replace(/\sid="[^"]*"/, "")).join("") };
        pages.push(current);
        continue;
      }
      current.html += raw;
      if (voidTags.has(name) || attrs.trim().endsWith("/")) continue;
      if (closing) {
        const at = stack.map((tag) => tag.name).lastIndexOf(name);
        if (at >= 0) stack.splice(at);
      } else {
        stack.push({ name, raw });
      }
    }
    current.html += html.slice(last);
    return pages.filter((page) => page.html.replace(/<[^>]+>/g, "").trim());
  }

  function browseExportColumns() {
    return ["hadith_id", "hadith_number", "hadith_type", "volume_name", "book_name", "chapter_name", "hadith_text", "narrators", "takhreej"];
  }

  // Scroll to the anchor (or the top) and highlight + expand the matching tree entries.
  function finishBrowseNavigation(anchor, bookIndex) {
    const browse = state.browse;
    const ui = browseUi();
    const target = anchor && document.getElementById(anchor);
    if (target) {
      target.scrollIntoView({ block: "start" });
      target.classList.add("is-flash");
      setTimeout(() => target.classList.remove("is-flash"), 1200);
    } else {
      ui.bar.scrollIntoView({ block: "start" });
    }
    ui.tree.querySelectorAll(".active").forEach((item) => item.classList.remove("active"));
    const book = browse.books[bookIndex];
    if (book) {
      const group = ui.tree.querySelector(`[data-book-group="${book.id}"]`);
      if (group) group.querySelector("summary").classList.add("active");
    }
    const chapterId = anchor && /^browse-c-(\d+)$/.exec(anchor);
    if (chapterId) {
      const button = ui.tree.querySelector(`[data-chapter="${chapterId[1]}"]`);
      if (button) {
        button.classList.add("active");
        button.closest("details").open = true;
      }
    }
  }

  // Hadith numbers in volumes 1-6 are black; later volumes keep the default red.
  function numberClass(volumeId) {
    const volume = Number(volumeId);
    return volume >= 1 && volume <= 6 ? " is-black" : "";
  }

  // Reading-view HTML blocks for rows: book/chapter headings (with anchor ids) and hadith texts.
  // With markPages, a <span data-p="N"></span> is placed where each row's printed page starts.
  function buildBrowseBlocks(rows, options) {
    const showTakhreej = options && options.showTakhreej;
    const markPages = options && options.markPages;
    const blocks = [];
    let currentBookId;
    let currentChapterId;
    let currentPage = null;
    let activeBlock;

    rows.forEach((row) => {
      if (markPages && row.page_number != null && Number(row.page_number) !== currentPage) {
        currentPage = Number(row.page_number);
        blocks.push(`<span data-p="${currentPage}"></span>`);
      }
      const bookId = row.book_id ?? row.book_name;
      const chapterId = row.chapter_id ?? row.chapter_name;
      if (bookId !== currentBookId) {
        blocks.push(`<h2 class="browse-reading-book" id="browse-b-${Number(row.book_id)}">${escapeHtml(browseName("books", row.book_id, row.book_name))}</h2>`);
        currentBookId = bookId;
        currentChapterId = undefined;
      }
      if (chapterId !== currentChapterId) {
        blocks.push(`<h3 class="browse-reading-chapter" id="browse-c-${Number(row.chapter_id)}">${escapeHtml(browseName("chapters", row.chapter_id, row.chapter_name))}</h3>`);
        currentChapterId = chapterId;
      }

      const type = String(row.hadith_type || row.type || "").toLowerCase();
      const htmlContent = row.hadith_text_html || row.text_html || row.hadith_text || row.text || "";
      const inner = [...String(htmlContent).matchAll(/data-p="(\d+)"/g)];
      if (inner.length) currentPage = Number(inner[inner.length - 1][1]);
      const takhreej = showTakhreej ? (row.long_takhreej || row.takhreej_full) : (row.short_takhreej || row.takhreej);
      const takhreejHtml = takhreej ? `<span class="browse-reading-takhreej">${escapeHtml(takhreej)}</span>` : "";
      if (["main", "sub", "part"].includes(type)) {
        activeBlock = { type, number: row.hadith_number || row.number || "" };
        const prefix = type === "main"
          ? `<span class="hadith-detail-number${numberClass(row.volume_id)}">${escapeHtml(toArabicDigits(activeBlock.number))} -</span>`
          : type === "sub"
            ? `<span class="hadith-detail-bullet">●</span>`
            : "";
        blocks.push(`<div class="hadith-detail-text-block browse-reading-text-block">${prefix}<span class="hadith-detail-inline-p">${htmlContent}</span>${takhreejHtml}</div>`);
      } else if (["h_main", "h_part", "h_sub"].includes(type) && activeBlock) {
        blocks.push(`<div class="browse-reading-footnote"><span class="hadith-detail-inline-p">${htmlContent}</span>${takhreejHtml}</div>`);
      }
    });
    return blocks;
  }

  // -------------------- bindHadithPage --------------------
  function bindHadithPage() {
    const target = document.querySelector("[data-hadith-detail]");
    const id = Number(new URLSearchParams(location.search).get("id"));
    if (!id) {
      target.innerHTML = '<div class="panel text-danger">لم يتم تحديد الحديث.</div>';
      return;
    }
    runAction(async () => {
      const rows = await rpc("app_get_hadith_context", { p_hadith_id: id });
      renderHadithCards(target, rows, { showTakhreej: true });
    });
  }

  // -------------------- EXPORT --------------------
  function bindExportButtons() {
    document.querySelectorAll("[data-export]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!state.lastRows.length) {
          setStatus("لا توجد بيانات للتصدير.", true);
          return;
        }
        if (button.dataset.export === "excel") exportExcel();
        if (button.dataset.export === "word") exportWord();
        if (button.dataset.export === "pdf") exportPdf();
      });
    });
  }

  function exportExcel() {
    const rows = state.lastRows.map((row) => mapExportRow(row));
    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet["!dir"] = "rtl";
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "النتائج");
    XLSX.writeFile(book, "hadith-results.xlsx");
  }

  function exportWord() {
    const html = exportHtml();
    downloadBlob("hadith-results.doc", html, "application/msword;charset=utf-8");
  }

  function exportPdf() {
    const win = window.open("", "_blank");
    win.document.write(exportHtml());
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  }

  function exportHtml() {
    const rows = state.lastRows.map((row) => mapExportRow(row));
    const keys = Object.keys(rows[0] || {});
    const head = keys.map((key) => `<th>${escapeHtml(key)}</th>`).join("");
    const body = rows.map((row) => `<tr>${keys.map((key) => `<td>${escapeHtml(row[key] || "")}</td>`).join("")}</tr>`).join("");
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تصدير النتائج</title><style>@font-face{font-family:Kitab;src:url(${location.origin}/fonts/kitab-base.woff2) format('woff2');font-weight:400}@font-face{font-family:Kitab;src:url(${location.origin}/fonts/kitab-base-bold.woff2) format('woff2');font-weight:700}@font-face{font-family:'Kitab Phrases';src:url(${location.origin}/fonts/kitab-phrases.woff2) format('woff2')}body{direction:rtl;font-family:'Kitab Phrases',Kitab,'Noto Naskh Arabic','Geeza Pro','Traditional Arabic','Times New Roman',serif;line-height:1.8}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:6px;text-align:right;vertical-align:top}th{background:#f1f1ee}.muslim{color:#00B050}.bukhari{color:#E00000}</style></head><body><h1>تصدير النتائج</h1><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  }

  function mapExportRow(row) {
    const mapped = {};
    (state.lastColumns.length ? state.lastColumns : Object.keys(row))
      .filter((key) => key !== "hadith_type" && getVisibleColumns([key]).includes(key))
      .forEach((key) => {
      const value = String(row[key] ?? "");
      mapped[labels[key] || key] = key === "hadith_number" ? toArabicDigits(value) : value;
      });
    return mapped;
  }

  function downloadBlob(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  // -------------------- UTILS --------------------

  function bindReadingSize() {
    const slider = document.querySelector("[data-reading-size]");
    if (!slider) return;
    slider.addEventListener("input", () => {
      document.documentElement.style.setProperty("--reading-size", `${slider.value}px`);
    });
  }

  async function runAction(action) {
    try {
      setStatus("جاري التحميل...");
      await action();
    } catch (error) {
      console.error(error);
      setStatus(error.message || "حدث خطأ غير متوقع.", true);
    }
  }

  function markActiveNav() {
    document.querySelectorAll("[data-nav]").forEach((link) => {
      link.classList.toggle("active", link.dataset.nav === state.page);
    });
  }

  function getSelectedValues(select) {
    if (!select) return [];
    return [...select.selectedOptions].map((option) => option.value).filter(Boolean);
  }

  function copyText(text) {
    navigator.clipboard.writeText(text).then(() => setStatus("تم النسخ."));
  }

  function toArabicDigits(value) {
    return String(value).replace(/[0-9]/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[char]));
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, "&#096;");
  }
})();
