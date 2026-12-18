/* 审美积累页面：左侧日历 + 中间图片 + 右侧属性（宽度与图片管理一致）。 */

const aestheticState = {
  items: [],
  filtered: [],
  limit: 100,
  selectedId: "",
  filterDate: "",
  calendar: { year: 0, month: 0 },
  index: -1,
  scale: 1,
  panX: 0,
  panY: 0,
  zoomDrag: null,
};

const el = {};
function bindEl(id) {
  el[id] = document.querySelector("#" + id);
}
[
  "aestheticCount",
  "aestheticFilterHint",
  "aestheticGrid",
  "aestheticEmpty",
  "aestheticMessage",
  "aestheticTrashButton",
  "aestheticRefreshButton",
  "aestheticMainButton",
  "aestheticDetailEmpty",
  "aestheticDetailContent",
  "aestheticDetailPreviewImg",
  "aestheticDetailTitle",
  "aestheticDetailMetaTags",
  "aestheticDetailProps",
  "aestheticDetailTags",
  "aestheticNoteInput",
  "aestheticSaveNote",
  "aestheticDeleteButton",
  "aestheticDeselectBtn",
  "aestheticLightbox",
  "calGrid",
  "calTitle",
  "calPrev",
  "calNext",
  "calAll",
].forEach(bindEl);

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function setMessage(message = "", type = "") {
  if (!el.aestheticMessage) return;
  el.aestheticMessage.textContent = message;
  el.aestheticMessage.className = `aesthetic-message${type ? " is-" + type : ""}`;
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", ...(options.headers || {}) },
    credentials: "same-origin",
    method: options.method || "GET",
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || data.message || `请求失败：${response.status}`);
  }
  return data;
}

function dateKey(timestamp) {
  const date = new Date(Number(timestamp) * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDate(timestamp) {
  const date = new Date(Number(timestamp) * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

// ------------------------------ 列表
async function loadAesthetic() {
  try {
    const data = await requestJson("/api/aesthetic");
    aestheticState.items = data.items || [];
    aestheticState.limit = data.limit || 100;
    if (!aestheticState.calendar.year && aestheticState.items.length) {
      const latest = new Date(Number(aestheticState.items[0].created_at) * 1000);
      aestheticState.calendar = { year: latest.getFullYear(), month: latest.getMonth() };
    }
    if (!aestheticState.calendar.year) {
      const now = new Date();
      aestheticState.calendar = { year: now.getFullYear(), month: now.getMonth() };
    }
    applyFilter();
    renderCalendar();
    renderDetail();
  } catch (error) {
    setMessage(error.message || "加载失败", "error");
  }
}

function applyFilter() {
  const filter = aestheticState.filterDate;
  aestheticState.filtered = filter
    ? aestheticState.items.filter((item) => dateKey(item.created_at) === filter)
    : aestheticState.items.slice();
  renderGrid();
  renderCount();
}

function renderCount() {
  const count = aestheticState.items.length;
  el.aestheticCount.textContent = `${count} / ${aestheticState.limit} 张${
    count >= aestheticState.limit ? "（已满）" : ""
  }`;
  el.aestheticFilterHint.textContent = aestheticState.filterDate
    ? `筛选：${aestheticState.filterDate}（${aestheticState.filtered.length} 张）`
    : "显示全部日期";
}

function renderCard(item) {
  return `
    <article class="aesthetic-card${
      item.id === aestheticState.selectedId ? " is-selected" : ""
    }" data-id="${escapeAttr(item.id)}" title="${escapeAttr(item.title)}">
      <button class="aesthetic-card-img" type="button" data-open="${escapeAttr(item.id)}">
        <img src="${escapeAttr(item.image_url)}" alt="${escapeAttr(item.title)}" loading="lazy" decoding="async" />
      </button>

      <button class="aesthetic-card-info" type="button" data-select="${escapeAttr(item.id)}" title="查看属性">
        ${escapeHtml(item.title || "查看属性")}
      </button>
      <button class="aesthetic-card-delete" type="button" data-delete="${escapeAttr(item.id)}" aria-label="删除">×</button>
    </article>
  `;
}

function renderGrid() {
  const items = aestheticState.filtered;
  el.aestheticEmpty.classList.toggle("is-visible", items.length === 0);
  el.aestheticGrid.innerHTML = items.map(renderCard).join("");
}

// ------------------------------ 日历
function renderCalendar() {
  const { year, month } = aestheticState.calendar;
  el.calTitle.textContent = `${year} 年 ${month + 1} 月`;
  const counts = new Map();
  aestheticState.items.forEach((item) => {
    const date = new Date(Number(item.created_at) * 1000);
    if (date.getFullYear() !== year || date.getMonth() !== month) return;
    const key = dateKey(item.created_at);
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i += 1) cells.push('<span class="aesthetic-cal-empty"></span>');
  for (let day = 1; day <= daysInMonth; day += 1) {
    const pad = (n) => String(n).padStart(2, "0");
    const key = `${year}-${pad(month + 1)}-${pad(day)}`;
    const count = counts.get(key) || 0;
    const active = aestheticState.filterDate === key;
    cells.push(
      `<button type="button" class="aesthetic-cal-day${count ? " has-items" : ""}${
        active ? " is-active" : ""
      }" data-date="${key}" ${count ? "" : "disabled"} title="${key}${count ? ` · ${count} 张` : ""}">
        <span>${day}</span>
        ${count ? `<small>${count}</small>` : ""}
      </button>`
    );
  }
  el.calGrid.innerHTML = cells.join("");
}

// ------------------------------ 属性面板
function selectedItem() {
  return aestheticState.items.find((item) => item.id === aestheticState.selectedId) || null;
}

const MATERIAL_TAG_GROUPS = [
  ["composition", "构图标签", ["三分法", "引导线", "留白", "可参考"]],
  ["color", "色彩标签", ["低饱和", "暖色", "对比色", "可参考"]],
  ["action", "动作标签", ["站姿", "坐姿", "蹲姿", "躺姿"]],
  ["clothing", "服装类型", ["水手服", "旗袍", "lolita", "清楚系", "ol"]],
  ["mood", "情绪氛围", ["日系", "电影感", "氛围感", "日常感", "网感"]],
  ["people", "人数类型", ["单人", "双人", "多人"]],
  ["light", "光线标签", ["逆光", "顺光", "闪光灯"]],
  ["scene", "场景", ["街拍", "人像", "室内", "探店", "街道", "场照", "大景"]],
  ["time", "时间类型", ["白天", "夜景"]],
  ["weather", "天气类型", ["晴天", "阴天"]],
  ["angle", "机位角度", ["低机位", "俯拍", "平视", "侧面"]],
  ["focal_length", "焦段类型", ["广角", "50", "85", "长焦"]],
  ["shot", "景别", ["全身", "半身", "特写"]],
  ["custom", "新增标签", []],
];

let detailToken = 0;

function renderFallbackProps(item) {
  if (!el.aestheticDetailProps) return;
  const props = [
    { label: "保存时间", value: formatDate(item.created_at) },
    { label: "来源", value: item.source_url ? "已保存" : "本地" },
  ];
  el.aestheticDetailProps.innerHTML = props
    .map(
      (prop) =>
        `<div class="materials-detail-prop"><span>${escapeHtml(prop.label)}</span><strong>${escapeHtml(
          prop.value
        )}</strong></div>`
    )
    .join("");
}

function renderMaterialDetail(material) {
  if (!el.aestheticDetailMetaTags) return;
  const statusChips = [];
  if (material.status) {
    statusChips.push(
      `<span class="materials-detail-inline-tag is-accent">${escapeHtml(material.status)}</span>`
    );
  }
  if (material.remake_ready) {
    statusChips.push('<span class="materials-detail-inline-tag is-accent">适合复刻</span>');
  }
  if (material.rating) {
    statusChips.push(
      `<span class="materials-detail-inline-tag">评分 ${Number(material.rating)}</span>`
    );
  }
  el.aestheticDetailMetaTags.innerHTML = statusChips.join("");

  const props = [];
  if (material.source_title) props.push({ label: "来源标题", value: material.source_title });
  if (material.author) props.push({ label: "作者", value: material.author });
  if (material.image_index) props.push({ label: "来源图片序号", value: String(material.image_index) });
  props.push({ label: "图片链接", value: "已保存" });
  if (material.source_url) props.push({ label: "原文", value: "可打开" });
  el.aestheticDetailProps.innerHTML = props
    .map(
      (prop) =>
        `<div class="materials-detail-prop"><span>${escapeHtml(prop.label)}</span><strong>${escapeHtml(
          prop.value
        )}</strong></div>`
    )
    .join("");

  const tags = material.tags || {};
  el.aestheticDetailTags.innerHTML = MATERIAL_TAG_GROUPS.map(([group, label, presets]) => {
    const selected = tags[group] || [];
    const merged = [...presets];
    selected.forEach((value) => {
      if (!merged.includes(value)) merged.push(value);
    });
    if (!merged.length) return "";
    const chips = merged
      .map((value) => {
        const active = selected.includes(value);
        return `<span class="materials-detail-tag-chip${active ? " is-active" : ""}">${escapeHtml(
          value
        )}</span>`;
      })
      .join("");
    return `<div class="materials-detail-tag-row"><label>${escapeHtml(
      label
    )}</label><div class="materials-detail-tag-row-body">${chips}</div></div>`;
  })
    .filter(Boolean)
    .join("");
}

async function renderDetail() {
  if (!el.aestheticDetailContent) return;
  const item = selectedItem();
  if (!item) {
    el.aestheticDetailContent.style.display = "none";
    el.aestheticDetailEmpty.style.display = "";
    return;
  }
  el.aestheticDetailEmpty.style.display = "none";
  el.aestheticDetailContent.style.display = "block";
  el.aestheticDetailPreviewImg.src = item.image_url;
  el.aestheticDetailPreviewImg.alt = item.title || "";
  el.aestheticDetailTitle.textContent = item.title || "未命名图片";
  el.aestheticDetailMetaTags.innerHTML = "";
  el.aestheticDetailTags.innerHTML = "";
  el.aestheticNoteInput.value = item.note || "";
  renderFallbackProps(item);

  const token = ++detailToken;
  if (!item.source_page_id) return;
  try {
    const data = await requestJson(
      `/api/materials/detail?page_id=${encodeURIComponent(item.source_page_id)}`
    );
    if (token !== detailToken || !data.material) return;
    renderMaterialDetail(data.material);
  } catch (error) {
    // 不是素材来源（比如整篇笔记的封面）时保留基础属性
  }
}

function selectItem(id) {
  if (!el.aestheticDetailContent) return;
  aestheticState.selectedId = id;
  // 只更新选中样式，避免重建 DOM 把双击的第二下打断
  el.aestheticGrid.querySelectorAll(".aesthetic-card").forEach((card) => {
    card.classList.toggle("is-selected", card.dataset.id === id);
  });
  renderDetail();
}

// ------------------------------ 大图 / 缩放
function applyZoom(scale, panX = null, panY = null) {
  const img = el.aestheticLightbox?.querySelector(".materials-lightbox-img");
  const label = el.aestheticLightbox?.querySelector(".materials-lightbox-zoom");
  if (!img) return;
  const next = Math.min(4, Math.max(0.4, Number(scale) || 1));
  const width = img.offsetWidth || 0;
  const height = img.offsetHeight || 0;
  const maxX = Math.max(0, (next - 1) * (width / 2) + 60);
  const maxY = Math.max(0, (next - 1) * (height / 2) + 60);
  let x = panX === null ? aestheticState.panX : Number(panX) || 0;
  let y = panY === null ? aestheticState.panY : Number(panY) || 0;
  x = Math.max(-maxX, Math.min(maxX, x));
  y = Math.max(-maxY, Math.min(maxY, y));
  aestheticState.scale = next;
  aestheticState.panX = x;
  aestheticState.panY = y;
  img.style.transformOrigin = "50% 50%";
  img.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${next})`;
  if (label) {
    label.textContent = `${Math.round(next * 100)}%`;
    label.hidden = Math.abs(next - 1) < 0.01 && Math.abs(x) < 1 && Math.abs(y) < 1;
  }
}

function zoomAt(clientX, clientY, targetScale) {
  const img = el.aestheticLightbox?.querySelector(".materials-lightbox-img");
  if (!img) return;
  const rect = img.getBoundingClientRect();
  const s0 = aestheticState.scale || 1;
  const s1 = Math.min(4, Math.max(0.4, Number(targetScale) || s0));
  if (Math.abs(s1 - s0) < 0.0001) return;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const qx = (clientX - cx) / s0;
  const qy = (clientY - cy) / s0;
  applyZoom(s1, aestheticState.panX + qx * (s0 - s1), aestheticState.panY + qy * (s0 - s1));
}

function resetZoom() {
  aestheticState.zoomDrag = null;
  applyZoom(1, 0, 0);
}

function showAt(index) {
  const items = aestheticState.filtered.length
    ? aestheticState.filtered
    : aestheticState.items;
  if (!items.length) return;
  const next = ((index % items.length) + items.length) % items.length;
  aestheticState.index = next;
  const item = items[next];
  const img = el.aestheticLightbox.querySelector(".materials-lightbox-img");
  img.src = item.image_url;
  img.alt = item.title || "";
  el.aestheticLightbox.querySelector(".materials-lightbox-caption").textContent = item.title || "";
  el.aestheticLightbox.querySelector(".materials-lightbox-counter").textContent = `${next + 1} / ${items.length}`;
  resetZoom();
}

function lightboxList() {
  return aestheticState.filtered.length ? aestheticState.filtered : aestheticState.items;
}

function openLightbox(id) {
  const list = lightboxList();
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) return;
  el.aestheticLightbox.classList.add("is-open");
  el.aestheticLightbox.setAttribute("aria-hidden", "false");
  document.body.classList.add("lightbox-open");
  showAt(index);
}

function closeLightbox() {
  el.aestheticLightbox.classList.remove("is-open");
  el.aestheticLightbox.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lightbox-open");
  aestheticState.index = -1;
}

function step(delta) {
  if (aestheticState.index < 0) return;
  showAt(aestheticState.index + delta);
}

// ------------------------------ 操作
async function deleteItem(id) {
  const item = aestheticState.items.find((entry) => entry.id === id);
  if (!item) return;
  if (!window.confirm(`确定把《${item.title || "这张图"}》移入回收站？`)) return;
  try {
    const data = await requestJson("/api/aesthetic/delete", {
      method: "POST",
      body: { id },
    });
    setMessage(data.message || "已移入回收站。", "success");
    if (aestheticState.selectedId === id) aestheticState.selectedId = "";
    if (el.aestheticLightbox.classList.contains("is-open")) closeLightbox();
    await loadAesthetic();
  } catch (error) {
    setMessage(error.message || "删除失败", "error");
  }
}

async function saveNote() {
  const item = selectedItem();
  if (!item) return;
  try {
    const data = await requestJson("/api/aesthetic/note", {
      method: "POST",
      body: { id: item.id, note: el.aestheticNoteInput.value },
    });
    item.note = data.item.note;
    renderGrid();
    setMessage(data.message || "备注已保存。", "success");
  } catch (error) {
    setMessage(error.message || "保存备注失败", "error");
  }
}

// ------------------------------ 回收站
function formatTrashTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function ensureTrashOverlay() {
  let overlay = document.querySelector("#trashOverlay");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "trashOverlay";
  overlay.className = "trash-overlay";
  overlay.innerHTML = `
    <div class="trash-panel" role="dialog" aria-modal="true">
      <header class="trash-header">
        <div>
          <h2>回收站</h2>
          <p class="trash-hint">删除的内容保留 <strong>30 天</strong>，到期自动清理。</p>
        </div>
        <button class="trash-close" type="button" aria-label="关闭">×</button>
      </header>
      <div class="trash-list" id="trashList"></div>
      <footer class="trash-footer">
        <span id="trashMeta" class="trash-hint"></span>
        <button id="trashEmptyButton" class="secondary-button" type="button">清空回收站</button>
      </footer>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay || event.target.closest(".trash-close")) {
      overlay.classList.remove("is-open");
    }
  });
  overlay.querySelector("#trashEmptyButton").addEventListener("click", async () => {
    if (!window.confirm("确定清空回收站？清空后不可恢复。")) return;
    try {
      await requestJson("/api/trash/empty", { method: "POST", body: {} });
      await openTrash();
      setMessage("回收站已清空。", "success");
    } catch (error) {
      setMessage(error.message || "清空失败", "error");
    }
  });
  overlay.addEventListener("click", async (event) => {
    const restore = event.target.closest("[data-trash-restore]");
    if (restore) {
      try {
        const data = await requestJson("/api/trash/restore", {
          method: "POST",
          body: { id: restore.dataset.trashRestore },
        });
        setMessage(data.message || "已恢复。", "success");
        await openTrash();
        await loadAesthetic();
      } catch (error) {
        setMessage(error.message || "恢复失败", "error");
      }
      return;
    }
    const remove = event.target.closest("[data-trash-delete]");
    if (remove) {
      try {
        await requestJson("/api/trash/delete", {
          method: "POST",
          body: { id: remove.dataset.trashDelete },
        });
        await openTrash();
      } catch (error) {
        setMessage(error.message || "删除失败", "error");
      }
    }
  });
  return overlay;
}

async function openTrash() {
  const overlay = ensureTrashOverlay();
  overlay.classList.add("is-open");
  const list = overlay.querySelector("#trashList");
  const meta = overlay.querySelector("#trashMeta");
  list.innerHTML = '<div class="trash-empty">正在加载...</div>';
  try {
    const data = await requestJson("/api/trash");
    const items = (data.items || []).filter((item) => item.kind === "aesthetic");
    meta.textContent = items.length ? `共 ${items.length} 项` : "";
    if (!items.length) {
      list.innerHTML = '<div class="trash-empty">回收站里没有审美积累的图片。</div>';
      return;
    }
    list.innerHTML = items
      .map(
        (item) => `
        <article class="trash-item">
          <div class="trash-thumb">${
            item.image_file
              ? `<img src="/trash-images/${escapeAttr(item.image_file)}" alt="" referrerpolicy="no-referrer" />`
              : "<span>无预览</span>"
          }</div>
          <div class="trash-body">
            <div class="trash-title">${escapeHtml(item.title || "未命名")}</div>
            <div class="trash-sub">
              <span class="trash-kind">审美积累</span>
              <span>删除于 ${formatTrashTime(item.deleted_at)}</span>
              <span>还剩 ${item.days_left} 天</span>
            </div>
          </div>
          <div class="trash-actions">
            <button class="secondary-button" type="button" data-trash-restore="${escapeAttr(item.id)}">恢复</button>
            <button class="secondary-button is-danger" type="button" data-trash-delete="${escapeAttr(item.id)}">彻底删除</button>
          </div>
        </article>
      `
      )
      .join("");
  } catch (error) {
    list.innerHTML = `<div class="trash-empty">${escapeHtml(error.message || "加载失败")}</div>`;
  }
}

// ------------------------------ 事件
function bindEvents() {
  el.aestheticGrid.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-delete]");
    if (remove) {
      event.preventDefault();
      deleteItem(remove.dataset.delete);
      return;
    }

    // 点图片下方的白色条：只看属性，不放大
    const info = event.target.closest("[data-select]");
    if (info) {
      event.preventDefault();
      selectItem(info.dataset.select);
      return;
    }
    const card = event.target.closest(".aesthetic-card");
    if (!card) return;
    // 点击图片：只看大图
    if (card.dataset.id) openLightbox(card.dataset.id);
  });
  el.aestheticGrid.addEventListener("dblclick", (event) => {
    const open = event.target.closest("[data-open]");
    const card = event.target.closest(".aesthetic-card");
    const id = open?.dataset.open || card?.dataset.id;
    if (id) openLightbox(id);
  });

  el.calGrid.addEventListener("click", (event) => {
    const day = event.target.closest("[data-date]");
    if (!day) return;
    const key = day.dataset.date;
    aestheticState.filterDate = aestheticState.filterDate === key ? "" : key;
    applyFilter();
    renderCalendar();
  });
  el.calAll.addEventListener("click", () => {
    aestheticState.filterDate = "";
    applyFilter();
    renderCalendar();
  });
  el.calPrev.addEventListener("click", () => {
    const { year, month } = aestheticState.calendar;
    const date = new Date(year, month - 1, 1);
    aestheticState.calendar = { year: date.getFullYear(), month: date.getMonth() };
    renderCalendar();
  });
  el.calNext.addEventListener("click", () => {
    const { year, month } = aestheticState.calendar;
    const date = new Date(year, month + 1, 1);
    aestheticState.calendar = { year: date.getFullYear(), month: date.getMonth() };
    renderCalendar();
  });

  el.aestheticTrashButton.addEventListener("click", openTrash);
  el.aestheticRefreshButton.addEventListener("click", loadAesthetic);
  el.aestheticMainButton.addEventListener("click", () => window.open("/", "_blank", "noopener,noreferrer"));

  el.aestheticDeselectBtn?.addEventListener("click", () => {
    aestheticState.selectedId = "";
    el.aestheticGrid.querySelectorAll(".aesthetic-card").forEach((card) => {
      card.classList.remove("is-selected");
    });
    renderDetail();
  });
  el.aestheticSaveNote?.addEventListener("click", saveNote);
  el.aestheticDeleteButton?.addEventListener("click", () => {
    if (aestheticState.selectedId) deleteItem(aestheticState.selectedId);
  });


  const lb = el.aestheticLightbox;
  lb.querySelector(".materials-lightbox-close").addEventListener("click", closeLightbox);
  lb.querySelector(".materials-lightbox-nav.is-prev").addEventListener("click", (event) => {
    event.stopPropagation();
    step(-1);
  });
  lb.querySelector(".materials-lightbox-nav.is-next").addEventListener("click", (event) => {
    event.stopPropagation();
    step(1);
  });
  lb.addEventListener("click", (event) => {
    if (event.target === lb) closeLightbox();
  });

  const img = lb.querySelector(".materials-lightbox-img");
  img.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    aestheticState.zoomDrag = { startX: event.clientX, startScale: aestheticState.scale || 1 };
  });
  img.addEventListener("dblclick", (event) => {
    event.preventDefault();
    resetZoom();
  });
  img.addEventListener("dragstart", (event) => event.preventDefault());
  document.addEventListener("mousemove", (event) => {
    const drag = aestheticState.zoomDrag;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    zoomAt(drag.startX, event.clientY, drag.startScale * Math.exp(dx / 320));
  });
  document.addEventListener("mouseup", () => {
    aestheticState.zoomDrag = null;
  });
  img.addEventListener(
    "wheel",
    (event) => {
      if ((aestheticState.scale || 1) <= 1.001) return;
      event.preventDefault();
      const delta = event.deltaY;
      if (event.shiftKey) applyZoom(aestheticState.scale, aestheticState.panX - delta, aestheticState.panY);
      else applyZoom(aestheticState.scale, aestheticState.panX, aestheticState.panY - delta);
    },
    { passive: false }
  );

  window.addEventListener("keydown", (event) => {
    if (!lb.classList.contains("is-open")) return;
    if (event.key === "Escape") closeLightbox();
    else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  });
}

bindEvents();
loadAesthetic();
