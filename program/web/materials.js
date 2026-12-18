const materialsState = {
  items: [],
  rawItems: [],         // items before client-side tag filtering (so re-applying filters works)
  loading: false,
  hasMore: false,
  nextCursor: "",
  tags: [],
  selectedId: null,
  filters: {
    tagValues: {},      // { composition: ['三分法', '留白'], color: ['低饱和'], ... }
  },
  excludeTags: [],      // 排除标签列表（字符串数组，跨所有标签组匹配）
  nav: "all",
  tagValuesByGroup: {}, // { composition: { '三分法': count, ... }, ... }
  quickGroups: [],
  photoFolders: [],
  activePhotoFolderId: null,
  checkedIds: new Set(),
  // Drag & drop
  dragStartId: null,
};

// ===================== Card Order Persistence =====================
const CARD_ORDER_KEY = "materials_card_order";
const PHOTO_FOLDER_KEY = "materials_photo_folders";

/** Load saved card order from localStorage */
function loadCardOrder() {
  try {
    const raw = localStorage.getItem(CARD_ORDER_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(id => String(id)).filter(Boolean) : [];
  } catch { return []; }
}

/** Save current item id order to localStorage */
function saveCardOrder(ids) {
  try {
    const uniqueIds = [];
    const seen = new Set();
    ids.forEach(id => {
      const cleanId = String(id ?? "").trim();
      if (!cleanId || seen.has(cleanId)) return;
      seen.add(cleanId);
      uniqueIds.push(cleanId);
    });
    localStorage.setItem(CARD_ORDER_KEY, JSON.stringify(uniqueIds));
  } catch (e) {
    console.warn("[materials] Failed to save card order:", e);
  }
}

function getMaterialId(item) {
  return String(item?.id ?? "").trim();
}

function mergeLoadedIdsIntoCardOrder() {
  const saved = loadCardOrder();
  const seen = new Set(saved);
  const merged = saved.slice();
  materialsState.rawItems.forEach(item => {
    const id = getMaterialId(item);
    if (!id || seen.has(id)) return;
    seen.add(id);
    merged.push(id);
  });
  if (merged.length !== saved.length) saveCardOrder(merged);
  return merged;
}

/** Apply global saved order to the currently loaded materials. */
function applySavedOrder() {
  if (!materialsState.rawItems.length) return;
  const order = mergeLoadedIdsIntoCardOrder();
  if (!order.length) return;
  const orderMap = new Map(order.map((id, i) => [id, i]));
  const originalIndex = new Map(materialsState.rawItems.map((item, i) => [getMaterialId(item), i]));
  const fallbackBase = order.length + materialsState.rawItems.length;
  materialsState.rawItems.sort((a, b) => {
    const aId = getMaterialId(a);
    const bId = getMaterialId(b);
    const ai = orderMap.has(aId) ? orderMap.get(aId) : fallbackBase + (originalIndex.get(aId) || 0);
    const bi = orderMap.has(bId) ? orderMap.get(bId) : fallbackBase + (originalIndex.get(bId) || 0);
    return ai - bi;
  });
}

function saveVisibleCardOrder(visibleIds) {
  const nextVisibleIds = visibleIds.map(id => String(id ?? "").trim()).filter(Boolean);
  if (!nextVisibleIds.length) return;

  const visibleSet = new Set(nextVisibleIds);
  const order = mergeLoadedIdsIntoCardOrder();
  let visibleIndex = 0;
  const nextOrder = order.map(id => {
    if (!visibleSet.has(id)) return id;
    const nextId = nextVisibleIds[visibleIndex];
    visibleIndex += 1;
    return nextId;
  });

  while (visibleIndex < nextVisibleIds.length) {
    nextOrder.push(nextVisibleIds[visibleIndex]);
    visibleIndex += 1;
  }

  saveCardOrder(nextOrder);
}

// ===================== Drag & Drop Reorder =====================
function initDragDrop() {
  const grid = el.materialsGrid;
  if (!grid) return;

  grid.addEventListener("dragstart", (e) => {
    const card = e.target.closest(".materials-card");
    if (!card) return;
    materialsState.dragStartId = card.dataset.materialId;
    card.classList.add("is-dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", materialsState.dragStartId);
    // Use a transparent drag image
    const img = new Image();
    img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    e.dataTransfer.setDragImage(img, 0, 0);
  });

  grid.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const card = e.target.closest(".materials-card");
    if (!card || card.dataset.materialId === materialsState.dragStartId) return;

    // Highlight drop target position
    const allCards = [...grid.querySelectorAll(".materials-card")];
    const dragIdx = allCards.findIndex(c => c.dataset.materialId === materialsState.dragStartId);
    const overIdx = allCards.indexOf(card);
    if (dragIdx < 0 || overIdx < 0 || dragIdx === overIdx) return;

    // Visual indicator: move the dragging class or add placeholder
    allCards.forEach(c => c.classList.remove("is-drag-over"));
    card.classList.add("is-drag-over");
  });

  grid.addEventListener("dragleave", (e) => {
    const card = e.target.closest(".materials-card");
    if (card) card.classList.remove("is-drag-over");
  });

  grid.addEventListener("drop", (e) => {
    e.preventDefault();
    const card = e.target.closest(".materials-card");
    if (!card || !materialsState.dragStartId) return;

    const fromId = materialsState.dragStartId;
    const toId = card.dataset.materialId;
    if (fromId === toId) return;

    // Reorder in both items and rawItems
    const fromIdx = materialsState.items.findIndex(i => getMaterialId(i) === fromId);
    const toIdx = materialsState.items.findIndex(i => getMaterialId(i) === toId);
    if (fromIdx < 0 || toIdx < 0) return;

    const [moved] = materialsState.items.splice(fromIdx, 1);
    materialsState.items.splice(toIdx, 0, moved);

    saveVisibleCardOrder(materialsState.items.map(getMaterialId));
    applySavedOrder();
    applyClientFilters();

    renderGrid();
  });

  grid.addEventListener("dragend", () => {
    materialsState.dragStartId = null;
    grid.querySelectorAll(".materials-card").forEach(c => {
      c.classList.remove("is-dragging", "is-drag-over");
    });
  });
}

// ===================== Tag Group Configuration =====================

const TAG_GROUP_ORDER = [
  "composition", "color", "action", "clothing", "mood", "people",
  "light", "scene", "time", "weather", "angle", "focal_length", "shot", "custom",
];

// 侧边栏不显示快速筛选组（情绪氛围/服装类型/动作标签已在主区域展示）
const SIDEBAR_TAG_ORDER = TAG_GROUP_ORDER.filter(g => !materialsState.quickGroups.includes(g));

const TAG_GROUP_LABELS = {
  composition: "构图标签",
  color: "色彩标签",
  action: "动作标签",
  clothing: "服装类型",
  mood: "情绪氛围",
  people: "人数类型",
  light: "光线标签",
  scene: "场景",
  time: "时间类型",
  weather: "天气类型",
  angle: "机位角度",
  focal_length: "焦段类型",
  shot: "景别",
  custom: "新增标签",
};

// 预定义的常用标签值（与拆图表单 placeholder 对齐）
// 当 Notion 数据库里这些标签还没被使用时也展示，方便用户知道有哪些选项
const STATIC_TAG_VALUES = {
  composition: ["三分法", "引导线", "留白", "可参考"],
  color: ["低饱和", "暖色", "对比色", "可参考"],
  action: ["站姿", "坐姿", "蹲姿", "躺姿"],
  clothing: ["水手服", "旗袍", "lolita", "清楚系", "ol"],
  mood: ["日系", "电影感", "氛围感", "日常感", "网感"],
  people: ["单人", "双人", "多人"],
  light: ["逆光", "顺光", "闪光灯"],
  scene: ["街拍", "人像", "室内", "探店", "街道", "场照", "大景"],
  time: ["白天", "夜景"],
  weather: ["晴天", "阴天"],
  angle: ["低机位", "俯拍", "平视", "侧面"],
  focal_length: ["广角", "50", "85", "长焦"],
  shot: ["特写", "半身", "全身", "大景", "空镜"],
  custom: [],
};

// DOM refs
const el = {};
function bindEl(id) { el[id] = document.querySelector("#" + id); }
[
  "materialsGrid", "materialsEmpty", "materialsMessage",
  "materialsSearchInput", "loadMoreMaterialsButton",
  "refreshMaterialsButton", "openMainButton",
  "materialPreviewOverlay", "materialPreviewImg", "materialPreviewClose",
  "materialsActiveFilters", "materialsActiveLeft", "materialsClearActiveBtn",
  "materialsClearFilters",
  "materialsRightPanel", "materialsDetailEmpty", "materialsDetailContent",
  "materialsDetailPreviewImg", "materialsDetailTitle",
  "materialsDetailMetaTags", "materialsDetailProps",
  "materialsDetailTagGroups", "materialsDetailLearning",
  "materialsDetailLearningText", "materialsDetailRemake",
  "materialsDetailRemakeText",   "materialsDetailSourceLink",
  "materialsDetailNotionLink", "materialsDetailPreviewBtn",
  "materialsDetailDeleteBtn",
  "materialsDetailResplitBtn",
  "materialsDeselectBtn",
  "materialsNavAll", "materialsNavRemake",
  "materialsNavAllCount", "materialsNavRemakeCount",
  "materialsTagGroupsScroll", "materialsQuickFilters",
  "materialsCountText",
  "materialsExcludeInput", "materialsExcludeChips",
  "materialsPositiveTagsRow", "materialsPositiveChips",
  "materialsPhotoFolderSave", "materialsPhotoFoldersList",
  "materialsBatchDeleteBtn", "materialsTrashButton", "materialsAestheticButton",
  "materialsTabImages", "materialsTabVideos", "materialsImagesView", "materialsVideosView",
  "materialsVideoGrid", "materialsVideosEmpty",
].forEach(bindEl);

// ===================== Utilities =====================
function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function buildQuery(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    const cleanValue = String(value ?? "").trim();
    if (cleanValue) params.set(key, cleanValue);
  });
  return params.toString();
}

function uniqueCleanList(values = []) {
  const seen = new Set();
  const result = [];
  values.forEach(value => {
    const clean = String(value ?? "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    result.push(clean);
  });
  return result;
}

function cloneTagValues(tagValues = {}) {
  const cloned = {};
  Object.entries(tagValues).forEach(([groupKey, values]) => {
    if (!Array.isArray(values)) return;
    const cleanValues = uniqueCleanList(values);
    if (cleanValues.length > 0) cloned[groupKey] = cleanValues;
  });
  return cloned;
}

function makePhotoFolderId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `folder_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function getCurrentPhotoFolderSnapshot() {
  return {
    tagValues: cloneTagValues(materialsState.filters.tagValues),
    excludeTags: uniqueCleanList(materialsState.excludeTags),
  };
}

function getPhotoFolderSnapshot(folder) {
  return {
    tagValues: cloneTagValues(folder?.tagValues || {}),
    excludeTags: uniqueCleanList(folder?.excludeTags || []),
  };
}

function hasPhotoFolderSnapshot(snapshot) {
  return Object.values(snapshot.tagValues || {}).some(values => values.length > 0) ||
    (snapshot.excludeTags || []).length > 0;
}

function stablePhotoFolderPayload(snapshot) {
  const tagValues = {};
  Object.keys(snapshot.tagValues || {}).sort().forEach(groupKey => {
    const values = uniqueCleanList(snapshot.tagValues[groupKey]).sort((a, b) => a.localeCompare(b, "zh"));
    if (values.length > 0) tagValues[groupKey] = values;
  });
  return JSON.stringify({
    tagValues,
    excludeTags: uniqueCleanList(snapshot.excludeTags || []).sort((a, b) => a.localeCompare(b, "zh")),
  });
}

function photoFolderSnapshotsEqual(a, b) {
  return stablePhotoFolderPayload(a) === stablePhotoFolderPayload(b);
}

// ===================== Tag Aggregation =====================
function aggregateTagValues() {
  const grouped = {};
  TAG_GROUP_ORDER.forEach(g => { grouped[g] = {}; });

  // 1) 用真实数据填充计数
  materialsState.rawItems.forEach(item => {
    const tags = item.tags || {};
    TAG_GROUP_ORDER.forEach(groupKey => {
      const groupTags = tags[groupKey];
      if (!Array.isArray(groupTags)) return;
      groupTags.forEach(tag => {
        if (!tag) return;
        if (!grouped[groupKey][tag]) grouped[groupKey][tag] = 0;
        grouped[groupKey][tag] += 1;
      });
    });
  });

  // 2) 合并预定义值（即使数据库里还没有，也展示为可用选项）
  TAG_GROUP_ORDER.forEach(groupKey => {
    const statics = STATIC_TAG_VALUES[groupKey] || [];
    statics.forEach(tag => {
      if (!grouped[groupKey][tag]) grouped[groupKey][tag] = 0;
    });
  });

  materialsState.tagValuesByGroup = grouped;
}

function itemMatchesTagSelection(item, selectedTags = {}) {
  const tags = item.tags || {};
  for (const [groupKey, selectedValues] of Object.entries(selectedTags)) {
    if (!Array.isArray(selectedValues) || selectedValues.length === 0) continue;
    const groupTags = tags[groupKey] || [];
    const hasMatch = selectedValues.some(value => groupTags.includes(value));
    if (!hasMatch) return false;
  }
  return true;
}

function itemMatchesExcludeTags(item, excludeTags = []) {
  const cleanExcludeTags = uniqueCleanList(excludeTags);
  if (cleanExcludeTags.length === 0) return true;

  const tags = item.tags || {};
  const allItemTags = new Set();
  for (const groupTags of Object.values(tags)) {
    if (Array.isArray(groupTags)) {
      groupTags.forEach(tag => { if (tag) allItemTags.add(tag); });
    }
  }
  if (item.title) allItemTags.add(item.title);
  if (item.author) allItemTags.add(item.author);
  if (item.source_title) allItemTags.add(item.source_title);

  return !cleanExcludeTags.some(excludeTag =>
    allItemTags.has(excludeTag) ||
    [...allItemTags].some(tag => tag.includes(excludeTag) || excludeTag.includes(tag))
  );
}

function itemMatchesPhotoFolder(item, folder) {
  const snapshot = getPhotoFolderSnapshot(folder);
  return itemMatchesTagSelection(item, snapshot.tagValues) &&
    itemMatchesExcludeTags(item, snapshot.excludeTags);
}

// ===================== Filter Application =====================
function applyClientFilters() {
  // Always start from raw items, apply tag filters
  const selectedTags = materialsState.filters.tagValues;
  const hasSelection = Object.values(selectedTags).some(arr => arr.length > 0);
  const hasExclusion = materialsState.excludeTags.length > 0;

  if (!hasSelection && materialsState.nav !== "remake" && !hasExclusion) {
    materialsState.items = materialsState.rawItems.slice();
    return;
  }

  materialsState.items = materialsState.rawItems.filter(item => {
    // Nav: remake ready
    if (materialsState.nav === "remake" && !item.remake_ready) return false;

    // Tag filters: AND across groups, OR within group
    if (!itemMatchesTagSelection(item, selectedTags)) return false;

    // Exclude tags: if ANY tag in the item matches an exclude tag, filter it out
    if (hasExclusion && !itemMatchesExcludeTags(item, materialsState.excludeTags)) return false;

    return true;
  });
}

// ===================== Active Filter Chips =====================
function renderActiveFilters() {
  const chips = [];

  // Tag filters
  Object.entries(materialsState.filters.tagValues).forEach(([groupKey, values]) => {
    if (!values || values.length === 0) return;
    values.forEach(v => {
      chips.push({ label: `${TAG_GROUP_LABELS[groupKey] || groupKey}: ${v}`, key: `tag_${groupKey}__${v}` });
    });
  });

  if (chips.length > 0) {
    el.materialsActiveFilters.style.display = "flex";
    el.materialsActiveLeft.innerHTML = chips.map(c =>
      `<span class="materials-active-filter-chip">${escapeHtml(c.label)}<button type="button" data-remove="${escapeAttr(c.key)}" title="移除">×</button></span>`
    ).join("");
  } else {
    el.materialsActiveFilters.style.display = "none";
  }

  el.materialsActiveLeft.querySelectorAll("button[data-remove]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.remove;
      const [type, ...rest] = key.split("__");
      const groupKey = type.replace(/^tag_/, "");
      const value = rest.join("__");
      toggleTagValue(groupKey, value);
    });
  });
}

// ===================== Photo Folders =====================
function loadPhotoFolders() {
  try {
    const raw = localStorage.getItem(PHOTO_FOLDER_KEY);
    const folders = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(folders)) return [];
    return folders
      .map(folder => {
        const snapshot = getPhotoFolderSnapshot(folder);
        return {
          id: String(folder.id || makePhotoFolderId()),
          name: String(folder.name || "未命名照片夹").trim() || "未命名照片夹",
          tagValues: snapshot.tagValues,
          excludeTags: snapshot.excludeTags,
          createdAt: folder.createdAt || new Date().toISOString(),
          updatedAt: folder.updatedAt || folder.createdAt || new Date().toISOString(),
        };
      })
      .filter(folder => hasPhotoFolderSnapshot(getPhotoFolderSnapshot(folder)));
  } catch (error) {
    console.warn("[materials] Failed to load photo folders:", error);
    return [];
  }
}

function savePhotoFolders() {
  try {
    localStorage.setItem(PHOTO_FOLDER_KEY, JSON.stringify(materialsState.photoFolders));
  } catch (error) {
    console.warn("[materials] Failed to save photo folders:", error);
    setMessage("照片夹保存失败：浏览器本地存储不可用。", "error");
  }
}

function syncActivePhotoFolder() {
  const current = getCurrentPhotoFolderSnapshot();
  const match = materialsState.photoFolders.find(folder =>
    photoFolderSnapshotsEqual(current, getPhotoFolderSnapshot(folder))
  );
  materialsState.activePhotoFolderId = match ? match.id : null;
}

function describePhotoFolder(folder) {
  const snapshot = getPhotoFolderSnapshot(folder);
  const parts = [];
  Object.entries(snapshot.tagValues).forEach(([groupKey, values]) => {
    values.forEach(value => parts.push(`${TAG_GROUP_LABELS[groupKey] || groupKey}: ${value}`));
  });
  snapshot.excludeTags.forEach(value => parts.push(`排除: ${value}`));
  return parts.join(" / ");
}

function renderPhotoFolders() {
  if (!el.materialsPhotoFoldersList || !el.materialsPhotoFolderSave) return;
  syncActivePhotoFolder();

  const currentSnapshot = getCurrentPhotoFolderSnapshot();
  el.materialsPhotoFolderSave.disabled = !hasPhotoFolderSnapshot(currentSnapshot);

  if (materialsState.photoFolders.length === 0) {
    el.materialsPhotoFoldersList.innerHTML = '<div class="materials-photo-folder-empty">暂无照片夹</div>';
    return;
  }

  el.materialsPhotoFoldersList.innerHTML = materialsState.photoFolders.map(folder => {
    const count = materialsState.rawItems.filter(item => itemMatchesPhotoFolder(item, folder)).length;
    const active = folder.id === materialsState.activePhotoFolderId;
    const title = describePhotoFolder(folder) || folder.name;
    return `
      <div class="materials-photo-folder-item">
        <button class="materials-photo-folder-btn${active ? " is-active" : ""}" type="button" data-folder-id="${escapeAttr(folder.id)}" title="${escapeAttr(title)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/>
          </svg>
          <span class="materials-photo-folder-name">${escapeHtml(folder.name)}</span>
          <span class="materials-photo-folder-count">${count}</span>
        </button>
        <button class="materials-photo-folder-delete" type="button" data-folder-delete="${escapeAttr(folder.id)}" title="删除照片夹">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 6h18"/>
            <path d="M8 6V4h8v2"/>
            <path d="M6 6l1 15h10l1-15"/>
            <path d="M10 11v6"/>
            <path d="M14 11v6"/>
          </svg>
        </button>
      </div>
    `;
  }).join("");

  el.materialsPhotoFoldersList.querySelectorAll(".materials-photo-folder-btn[data-folder-id]").forEach(btn => {
    btn.addEventListener("click", () => applyPhotoFolder(btn.dataset.folderId));
  });
  el.materialsPhotoFoldersList.querySelectorAll(".materials-photo-folder-delete[data-folder-delete]").forEach(btn => {
    btn.addEventListener("click", () => deletePhotoFolder(btn.dataset.folderDelete));
  });
}

function saveCurrentPhotoFolder() {
  const snapshot = getCurrentPhotoFolderSnapshot();
  if (!hasPhotoFolderSnapshot(snapshot)) {
    setMessage("先选择或排除一些标签，再保存照片夹。", "error");
    return;
  }

  const existing = materialsState.photoFolders.find(folder =>
    photoFolderSnapshotsEqual(snapshot, getPhotoFolderSnapshot(folder))
  );
  const defaultName = existing?.name || `照片夹 ${materialsState.photoFolders.length + 1}`;
  const name = window.prompt("照片夹名称", defaultName);
  if (name === null) return;
  const cleanName = name.trim();
  if (!cleanName) return;

  const now = new Date().toISOString();
  if (existing) {
    existing.name = cleanName;
    existing.updatedAt = now;
  } else {
    materialsState.photoFolders.unshift({
      id: makePhotoFolderId(),
      name: cleanName,
      tagValues: snapshot.tagValues,
      excludeTags: snapshot.excludeTags,
      createdAt: now,
      updatedAt: now,
    });
  }

  savePhotoFolders();
  renderPhotoFolders();
  setMessage(`已保存照片夹「${cleanName}」。`, "success");
}

function applyPhotoFolder(folderId) {
  const folder = materialsState.photoFolders.find(item => item.id === folderId);
  if (!folder) return;
  const snapshot = getPhotoFolderSnapshot(folder);
  materialsState.filters.tagValues = cloneTagValues(snapshot.tagValues);
  materialsState.excludeTags = uniqueCleanList(snapshot.excludeTags);
  materialsState.nav = "all";
  updateNavButtons();
  deselectMaterial();
  applyClientFilters();
  renderTagGroups();
  renderQuickFilters();
  renderGrid();
  renderActiveFilters();
  renderExcludeChips();
  renderPositiveTags();
  renderPhotoFolders();
  updateMetrics();
  setMessage(`已套用照片夹「${folder.name}」。`, "success");
}

function deletePhotoFolder(folderId) {
  const folder = materialsState.photoFolders.find(item => item.id === folderId);
  if (!folder) return;
  if (!window.confirm(`删除照片夹「${folder.name}」？`)) return;

  materialsState.photoFolders = materialsState.photoFolders.filter(item => item.id !== folderId);
  if (materialsState.activePhotoFolderId === folderId) materialsState.activePhotoFolderId = null;
  savePhotoFolders();
  renderPhotoFolders();
  setMessage(`已删除照片夹「${folder.name}」。`, "success");
}

// ===================== Tag Selection =====================
function toggleTagValue(groupKey, value) {
  const dict = materialsState.filters.tagValues;
  if (!dict[groupKey]) dict[groupKey] = [];
  const arr = dict[groupKey];
  const idx = arr.indexOf(value);
  if (idx >= 0) {
    arr.splice(idx, 1);
  } else {
    arr.push(value);
  }
  applyClientFilters();
  renderTagGroups();
  renderQuickFilters();
  renderGrid();
  renderActiveFilters();
  renderPositiveTags();
  renderPhotoFolders();
  updateMetrics();
}

/**
 * 获取标签组的稳定显示顺序。
 * 优先使用预定义顺序 (STATIC_TAG_VALUES)，额外标签按中文名追加到末尾。
 * 这样点击选中/取消选中时标签不会跳位。
 */
function getStableTagOrder(groupKey) {
  const staticOrder = STATIC_TAG_VALUES[groupKey] || [];
  const allValues = materialsState.tagValuesByGroup[groupKey] || {};
  // 预定义标签按原顺序 + 其余标签按中文排序追加
  const ordered = [...staticOrder.filter(v => v in allValues)];
  const extra = Object.keys(allValues)
    .filter(v => !staticOrder.includes(v))
    .sort((a, b) => a.localeCompare(b, "zh"));
  return [...ordered, ...extra];
}

function clearAllFilters() {
  materialsState.filters.tagValues = {};
  materialsState.excludeTags = [];
  materialsState.nav = "all";
  updateNavButtons();
  applyClientFilters();
  renderTagGroups();
  renderQuickFilters();
  renderGrid();
  renderActiveFilters();
  renderExcludeChips();
  renderPositiveTags();
  renderPhotoFolders();
  updateMetrics();
}

// ===================== Exclude Tags =====================
function addExcludeTag(tag) {
  const t = tag.trim();
  if (!t) return;
  if (materialsState.excludeTags.includes(t)) return; // 去重
  materialsState.excludeTags.push(t);
  el.materialsExcludeInput.value = "";
  applyClientFilters();
  renderGrid();
  renderActiveFilters();
  renderExcludeChips();
  renderPhotoFolders();
  updateMetrics();
}

function removeExcludeTag(index) {
  materialsState.excludeTags.splice(index, 1);
  applyClientFilters();
  renderGrid();
  renderActiveFilters();
  renderExcludeChips();
  renderPhotoFolders();
  updateMetrics();
}

function renderExcludeChips() {
  if (!el.materialsExcludeChips) return;
  if (materialsState.excludeTags.length === 0) {
    el.materialsExcludeChips.innerHTML = "";
    return;
  }
  el.materialsExcludeChips.innerHTML = materialsState.excludeTags.map((tag, i) =>
    `<span class="materials-exclude-chip">${escapeHtml(tag)}<button type="button" data-exclude-idx="${i}" title="移除排除">×</button></span>`
  ).join("");
  el.materialsExcludeChips.querySelectorAll("button[data-exclude-idx]").forEach(btn => {
    btn.addEventListener("click", () => {
      removeExcludeTag(Number(btn.dataset.excludeIdx));
    });
  });
}

// ===================== Positive Tags Row =====================
function renderPositiveTags() {
  if (!el.materialsPositiveTagsRow || !el.materialsPositiveChips) return;

  // Collect all selected positive tags
  const positiveEntries = [];
  for (const [groupKey, values] of Object.entries(materialsState.filters.tagValues)) {
    if (!values || values.length === 0) continue;
    values.forEach(v => {
      positiveEntries.push({ groupKey, value: v, label: `${TAG_GROUP_LABELS[groupKey] || groupKey}: ${v}` });
    });
  }

  if (positiveEntries.length === 0) {
    el.materialsPositiveTagsRow.style.display = "none";
    return;
  }

  el.materialsPositiveTagsRow.style.display = "flex";
  el.materialsPositiveChips.innerHTML = positiveEntries.map(e =>
    `<span class="materials-positive-chip">${escapeHtml(e.label)}<button type="button" data-pos-group="${escapeAttr(e.groupKey)}" data-pos-value="${escapeAttr(e.value)}" title="取消选择">×</button></span>`
  ).join("");

  el.materialsPositiveChips.querySelectorAll("button[data-pos-group]").forEach(btn => {
    btn.addEventListener("click", () => {
      toggleTagValue(btn.dataset.posGroup, btn.dataset.posValue);
    });
  });
}

// ===================== Rendering Tag Groups =====================
function renderTagGroups() {
  if (!el.materialsTagGroupsScroll) return;
  const groupsHtml = SIDEBAR_TAG_ORDER.map(groupKey => {
    const values = materialsState.tagValuesByGroup[groupKey] || {};
    // 使用稳定顺序：预定义标签优先 + 额外标签追加，点击不会跳位
    const stableOrder = getStableTagOrder(groupKey);
    const chipsHtml = stableOrder.length > 0
      ? stableOrder.map(value => {
          const count = values[value] || 0;
          const selected = (materialsState.filters.tagValues[groupKey] || []).includes(value);
          let cls = "materials-tag-chip";
          if (selected) cls += " is-selected";
          else if (count === 0) cls += " is-zero";
          return `<span class="${cls}" data-tag-group="${escapeAttr(groupKey)}" data-tag-value="${escapeAttr(value)}" title="${count} 张">${escapeHtml(value)}</span>`;
        }).join("")
      : `<span class="materials-tag-chip is-zero">暂无</span>`;
    return `
      <div class="materials-tag-group">
        <div class="materials-tag-group-head">
          <h3>${escapeHtml(TAG_GROUP_LABELS[groupKey] || groupKey)}</h3>
        </div>
        <div class="materials-tag-chips">${chipsHtml}</div>
      </div>
    `;
  }).join("");

  el.materialsTagGroupsScroll.innerHTML = groupsHtml;

  el.materialsTagGroupsScroll.querySelectorAll(".materials-tag-chip[data-tag-group]").forEach(chip => {
    chip.addEventListener("click", () => {
      toggleTagValue(chip.dataset.tagGroup, chip.dataset.tagValue);
    });
  });
}

function renderQuickFilters() {
  if (!el.materialsQuickFilters) return;
  const html = materialsState.quickGroups.map(groupKey => {
    const values = materialsState.tagValuesByGroup[groupKey] || {};
    // 使用稳定顺序：预定义标签优先 + 额外标签追加，点击不会跳位
    const stableOrder = getStableTagOrder(groupKey);
    const chipsHtml = stableOrder.length > 0
      ? stableOrder.map(value => {
          const count = values[value] || 0;
          const selected = (materialsState.filters.tagValues[groupKey] || []).includes(value);
          let cls = "materials-tag-chip";
          if (selected) cls += " is-selected";
          else if (count === 0) cls += " is-zero";
          return `<span class="${cls}" data-tag-group="${escapeAttr(groupKey)}" data-tag-value="${escapeAttr(value)}" title="${count} 张">${escapeHtml(value)}</span>`;
        }).join("")
      : `<span class="materials-tag-chip is-zero">暂无</span>`;
    return `
      <div class="materials-quick-filter">
        <div class="materials-quick-filter-head">
          <h3>${escapeHtml(TAG_GROUP_LABELS[groupKey] || groupKey)}</h3>
        </div>
        <div class="materials-tag-chips">${chipsHtml}</div>
      </div>
    `;
  }).join("");
  el.materialsQuickFilters.innerHTML = html;

  el.materialsQuickFilters.querySelectorAll(".materials-tag-chip[data-tag-group]").forEach(chip => {
    chip.addEventListener("click", () => {
      toggleTagValue(chip.dataset.tagGroup, chip.dataset.tagValue);
    });
  });
}

// ===================== Nav Buttons =====================
function updateNavButtons() {
  const btns = document.querySelectorAll(".materials-nav-btn");
  btns.forEach(b => b.classList.remove("is-active"));
  const activeMap = { all: el.materialsNavAll, remake: el.materialsNavRemake };
  const activeBtn = activeMap[materialsState.nav];
  if (activeBtn) activeBtn.classList.add("is-active");
}

function setNav(nav) {
  materialsState.nav = nav;
  updateNavButtons();
  deselectMaterial();
  applyClientFilters();
  renderGrid();
  renderActiveFilters();
  updateMetrics();
}

// ===================== API =====================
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

function setMessage(message = "", type = "") {
  el.materialsMessage.textContent = message;
  el.materialsMessage.className = `materials-message${type ? " is-" + type : ""}`;
}

// ===================== Load & Render =====================
async function loadMaterials({ append = false } = {}) {
  if (materialsState.loading) return;
  materialsState.loading = true;
  setBusy(true);
  setMessage(append ? "正在加载更多素材..." : "正在读取图片素材...", "busy");

  try {
    const cursor = append ? materialsState.nextCursor : "";
    const params = new URLSearchParams();
    params.set("limit", "48");
    if (cursor) params.set("cursor", cursor);
    const q = el.materialsSearchInput.value.trim();
    if (q) params.set("q", q);

    const data = await requestJson(`/api/materials/photo?${params.toString()}`);
    const nextItems = data.materials || [];
    materialsState.rawItems = append ? [...materialsState.rawItems, ...nextItems] : nextItems;
    materialsState.hasMore = Boolean(data.has_more);
    materialsState.nextCursor = data.next_cursor || "";
    materialsState.tags = data.facets?.tags || materialsState.tags;

    applySavedOrder();

    // Re-aggregate tag values and apply filters
    aggregateTagValues();
    applyClientFilters();

    // Render (only on first load or when data changes meaningfully)
    if (!append) {
      renderTagGroups();
      renderQuickFilters();
    } else {
      // For append, just append tag chips that don't exist yet
      appendNewTagChips();
    }

    renderGrid();
    renderPhotoFolders();
    updateMetrics();
    setMessage(
      materialsState.items.length ? `已载入 ${materialsState.items.length} 张图片素材。` : "没有匹配的图片素材。",
      materialsState.items.length ? "success" : ""
    );
  } catch (error) {
    setMessage(error.message || "读取图片素材失败。", "error");
  } finally {
    materialsState.loading = false;
    setBusy(false);
  }
}

function appendNewTagChips() {
  // After loading more pages, new tags may appear.
  // For simplicity, just re-render everything (rare operation).
  renderTagGroups();
  renderQuickFilters();
}

function setBusy(isBusy) {
  el.refreshMaterialsButton.disabled = isBusy;
  el.loadMoreMaterialsButton.disabled = isBusy || !materialsState.hasMore;
  el.loadMoreMaterialsButton.textContent = isBusy ? "加载中..." : "加载更多";
}

function updateMetrics() {
  // Nav counts (from raw items, not filtered)
  if (el.materialsNavAllCount)
    el.materialsNavAllCount.textContent = String(materialsState.rawItems.length);
  if (el.materialsNavRemakeCount)
    el.materialsNavRemakeCount.textContent = String(materialsState.rawItems.filter(i => i.remake_ready).length);
}

// ===================== Grid Rendering =====================
function toggleMaterialCheck(id) {
  if (!id) return;
  if (materialsState.checkedIds.has(id)) materialsState.checkedIds.delete(id);
  else materialsState.checkedIds.add(id);
  renderGrid();
}

function updateBatchDeleteButton() {
  const button = el.materialsBatchDeleteBtn;
  if (!button) return;
  const count = materialsState.checkedIds.size;
  button.disabled = count === 0 || materialsState.loading;
  button.textContent = count ? `删除选中（${count}）` : "删除选中";
}

async function deleteCheckedMaterials() {
  const ids = [...materialsState.checkedIds];
  if (!ids.length) return;
  if (!window.confirm(`确定把选中的 ${ids.length} 张素材移入回收站？30 天内可在回收站恢复。`)) return;
  const button = el.materialsBatchDeleteBtn;
  button.disabled = true;
  button.textContent = `删除中…（${ids.length}）`;
  try {
    const result = await requestJson("/api/materials/delete-batch", {
      method: "POST",
      body: { page_ids: ids },
    });
    materialsState.checkedIds.clear();
    deselectMaterial();
    await loadMaterials();
    updateBatchDeleteButton();
    setMessage(
      result.message || `已把 ${result.deleted || 0} 张素材移入回收站。`,
      result.failed ? "error" : "success"
    );
  } catch (error) {
    button.disabled = false;
    updateBatchDeleteButton();
    setMessage(error.message || "批量删除失败。", "error");
  }
}

// ===================== Trash (same as main page) =====================
function formatTrashTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function trashThumb(item) {
  if (item.image_file) return `/trash-images/${item.image_file}`;
  if (item.image_url && !item.image_url.startsWith("data:")) return item.image_url;
  return "";
}

function ensureTrashOverlay() {
  let overlay = document.querySelector("#trashOverlay");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "trashOverlay";
  overlay.className = "trash-overlay";
  overlay.innerHTML = `
    <div class="trash-panel" role="dialog" aria-modal="true" aria-labelledby="trashTitle">
      <header class="trash-header">
        <div>
          <h2 id="trashTitle">回收站</h2>
          <p class="trash-hint">删除的内容保留 <strong>30 天</strong>，到期自动清理。</p>
        </div>
        <button class="trash-close" type="button" aria-label="关闭回收站">×</button>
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
  overlay.querySelector("#trashEmptyButton").addEventListener("click", emptyTrash);
  overlay.addEventListener("click", (event) => {
    const restoreButton = event.target.closest("[data-trash-restore]");
    if (restoreButton) {
      restoreTrashItem(restoreButton.dataset.trashRestore);
      return;
    }
    const deleteButton = event.target.closest("[data-trash-delete]");
    if (deleteButton) deleteTrashItem(deleteButton.dataset.trashDelete);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay.classList.contains("is-open")) {
      overlay.classList.remove("is-open");
    }
  });
  return overlay;
}

function renderTrash(items) {
  const overlay = ensureTrashOverlay();
  const list = overlay.querySelector("#trashList");
  const meta = overlay.querySelector("#trashMeta");
  const kindLabels = { note: "笔记", material: "摄影素材", picker_image: "拆图图片", tag: "标签" };
  meta.textContent = items.length ? `共 ${items.length} 项` : "";
  if (!items.length) {
    list.innerHTML = '<div class="trash-empty">回收站是空的。</div>';
    return;
  }
  list.innerHTML = items
    .map((item) => {
      const thumb = trashThumb(item);
      const label = kindLabels[item.kind] || item.kind;
      return `
        <article class="trash-item" data-trash-id="${escapeAttr(item.id)}">
          <div class="trash-thumb">${thumb ? `<img src="${escapeAttr(thumb)}" alt="" referrerpolicy="no-referrer" />` : "<span>无预览</span>"}</div>
          <div class="trash-body">
            <div class="trash-title" title="${escapeAttr(item.title || "")}">${escapeHtml(item.title || "未命名")}</div>
            <div class="trash-sub">
              <span class="trash-kind">${escapeHtml(label)}</span>
              <span>删除于 ${formatTrashTime(item.deleted_at)}</span>
              <span>还剩 ${item.days_left} 天</span>
            </div>
          </div>
          <div class="trash-actions">
            <button class="secondary-button" type="button" data-trash-restore="${escapeAttr(item.id)}">恢复</button>
            <button class="secondary-button is-danger" type="button" data-trash-delete="${escapeAttr(item.id)}">彻底删除</button>
          </div>
        </article>
      `;
    })
    .join("");
}

async function openTrash() {
  const overlay = ensureTrashOverlay();
  overlay.classList.add("is-open");
  const list = overlay.querySelector("#trashList");
  list.innerHTML = '<div class="trash-empty">正在加载...</div>';
  try {
    const data = await requestJson("/api/trash");
    renderTrash(data.items || []);
  } catch (error) {
    list.innerHTML = `<div class="trash-empty">${escapeHtml(error.message || "加载失败")}</div>`;
  }
}

async function restoreTrashItem(id) {
  try {
    const result = await requestJson("/api/trash/restore", {
      method: "POST",
      body: { id },
    });
    setMessage(result.message || "已恢复。", "success");
    await openTrash();
    if (result.kind !== "picker_image") await loadMaterials();
  } catch (error) {
    setMessage(error.message || "恢复失败。", "error");
  }
}

async function deleteTrashItem(id) {
  try {
    await requestJson("/api/trash/delete", { method: "POST", body: { id } });
    await openTrash();
  } catch (error) {
    setMessage(error.message || "删除失败。", "error");
  }
}

async function emptyTrash() {
  if (!window.confirm("确定清空回收站？清空后不可在这里恢复。")) return;
  try {
    await requestJson("/api/trash/empty", { method: "POST", body: {} });
    await openTrash();
    setMessage("回收站已清空。", "success");
  } catch (error) {
    setMessage(error.message || "清空失败。", "error");
  }
}

async function addMaterialToAesthetic(button) {
  const materialId = button?.dataset.aestheticId;
  if (!materialId || button.dataset.busy === "1") return;
  button.dataset.busy = "1";
  const original = button.textContent;
  button.textContent = "积累中…";
  try {
    const data = await requestJson("/api/aesthetic/add", {
      method: "POST",
      body: { material_id: materialId },
    });
    button.textContent = "已积累";
    button.disabled = true;
    setMessage(data.message || "已加入审美积累。", "success");
  } catch (error) {
    button.textContent = original;
    button.dataset.busy = "0";
    setMessage(error.message || "加入审美积累失败。", "error");
  }
}

function renderGrid() {
  el.materialsGrid.innerHTML = materialsState.items.map(renderCard).join("");
  el.materialsEmpty.classList.toggle("is-visible", materialsState.items.length === 0);
  el.loadMoreMaterialsButton.classList.toggle("is-hidden", !materialsState.hasMore);
  el.loadMoreMaterialsButton.disabled = materialsState.loading || !materialsState.hasMore;
  if (el.materialsCountText) {
    const total = materialsState.rawItems.length;
    const visible = materialsState.items.length;
    el.materialsCountText.textContent =
      visible === total ? `共 ${visible} 张图片` : `共 ${visible} / ${total} 张`;
  }
  updateBatchDeleteButton();
}

function renderCard(item) {
  const isSelected = item.id === materialsState.selectedId;
  const isChecked = materialsState.checkedIds.has(item.id);
  const tagEntries = [];
  // First tag = status, treated specially
  if (item.status) tagEntries.push({ text: item.status, isStatus: true });
  // 展示全部标签（最多 8 个，超出用 +N 提示），避免新加的标签被截断看不到
  const allTags = item.all_tags || [];
  const visibleTags = allTags.slice(0, 8);
  visibleTags.forEach(t => tagEntries.push({ text: t, isStatus: false }));
  const hiddenCount = allTags.length - visibleTags.length;

  const rating = Number(item.rating || 0);
  const starsHtml = rating ? `<span class="materials-card-stars">${"★".repeat(Math.max(1, Math.min(rating, 5)))}</span>` : "";

  const hiddenTags = allTags.slice(8);
  const tagHtml = tagEntries.map(t =>
    `<span class="materials-card-tag${t.isStatus ? " is-status" : ""}">${escapeHtml(t.text)}</span>`
  ).join("") + (hiddenCount > 0
    ? `<span class="materials-card-tag is-more" title="${escapeAttr(hiddenTags.join("、"))}">+${hiddenCount}</span>`
    : "");

  const cardImage = item.thumb_url || item.image_url;
  const imageHtml = cardImage
    ? `<img src="${escapeAttr(cardImage)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`
    : `<div class="materials-card-image-fallback">无图片</div>`;

  const sourceLinkHtml = item.source_url
    ? `<a class="materials-card-source-link" href="${escapeAttr(item.source_url)}" target="_blank" rel="noreferrer" title="打开原文笔记">原文</a>`
    : "";
  const aestheticBtnHtml = `<button class="materials-aesthetic-btn" type="button" data-aesthetic-id="${escapeAttr(item.id)}" title="把这张图加入审美积累">积累</button>`;

  return `
    <article class="materials-card${isSelected ? " is-selected" : ""}${isChecked ? " is-checked" : ""}" data-material-id="${escapeAttr(item.id)}" draggable="true">
      <div class="materials-card-image">
        <label class="materials-card-check" title="勾选后可批量删除" data-check-id="${escapeAttr(item.id)}">
          <input type="checkbox" ${isChecked ? "checked" : ""} aria-label="选择这张素材" />
        </label>
        ${imageHtml}
        ${sourceLinkHtml}
        ${aestheticBtnHtml}
      </div>
      <div class="materials-card-body">
        ${tagHtml ? `<div class="materials-card-tags">${tagHtml}</div>` : ""}
        ${starsHtml ? `<div class="materials-card-foot">${starsHtml}</div>` : ""}
      </div>
    </article>
  `;
}

// ===================== Selection & Detail Panel =====================
function selectMaterial(item) {
  materialsState.selectedId = item.id;
  renderGrid();
  renderDetail(item);
}

function deselectMaterial() {
  materialsState.selectedId = null;
  renderGrid();
  el.materialsDetailEmpty.style.display = "flex";
  el.materialsDetailContent.style.display = "none";
}

function renderDetail(item) {
  el.materialsDetailEmpty.style.display = "none";
  el.materialsDetailContent.style.display = "block";

  el.materialsDetailPreviewImg.src = item.thumb_url || item.image_url || "";
  el.materialsDetailPreviewImg.alt = item.title || "";

  el.materialsDetailTitle.textContent = item.title || "未命名";

  const metaTags = [];
  if (item.status) metaTags.push(`<span class="materials-detail-inline-tag is-accent">${escapeHtml(item.status)}</span>`);
  if (item.remake_ready) metaTags.push(`<span class="materials-detail-inline-tag is-accent">适合复刻</span>`);
  const rating = Number(item.rating || 0);
  if (rating) metaTags.push(`<span class="materials-detail-inline-tag">评分 ${rating}</span>`);
  el.materialsDetailMetaTags.innerHTML = metaTags.join("");

  const props = [];
  if (item.source_title) props.push({ label: "来源标题", value: item.source_title });
  if (item.author) props.push({ label: "作者", value: item.author });
  if (item.image_index) props.push({ label: "来源图片序号", value: String(item.image_index) });
  if (item.image_link) props.push({ label: "图片链接", value: "已保存" });
  else props.push({ label: "图片链接", value: "无" });

  if (props.length > 0) {
    el.materialsDetailProps.style.display = "grid";
    el.materialsDetailProps.innerHTML = props.map(p =>
      `<div class="materials-detail-prop"><span>${escapeHtml(p.label)}</span><strong>${escapeHtml(p.value)}</strong></div>`
    ).join("");
  } else {
    el.materialsDetailProps.style.display = "none";
  }

  // Tag groups: show ALL possible tags per group, with current values highlighted
  // User can click to add/remove tags
  try {
    const groupRows = [];
    TAG_GROUP_ORDER.forEach(key => {
      const label = TAG_GROUP_LABELS[key] || key;
      const currentTags = new Set((item.tags && item.tags[key]) || []);
      // Get all possible options: static + aggregated from all materials
      const staticOptions = STATIC_TAG_VALUES[key] || [];
      const allOptions = [...new Set([...staticOptions, ...Object.keys(materialsState.tagValuesByGroup[key] || {})])];

      if (allOptions.length === 0) return;

      const chipsHtml = allOptions.map(opt => {
        const hasIt = currentTags.has(opt);
        const cls = hasIt ? "materials-detail-tag-chip is-active" : "materials-detail-tag-chip";
        return `<span class="${cls}" data-tag-group="${escapeAttr(key)}" data-tag-value="${escapeAttr(opt)}">${escapeHtml(opt)}</span>`;
      }).join("");

      groupRows.push(`
        <div class="materials-detail-tag-row">
          <label>${escapeHtml(label)}</label>
          <div class="materials-detail-tag-row-body">${chipsHtml}</div>
        </div>
      `);
    });
    el.materialsDetailTagGroups.innerHTML = groupRows.join("") || '<div class="materials-detail-empty" style="min-height:40px"><span>暂无标签</span></div>';

    // Bind tag toggle buttons — click to add or remove (optimistic UI)
    const chips = el.materialsDetailTagGroups.querySelectorAll(".materials-detail-tag-chip[data-tag-group]");
    chips.forEach(chip => {
      chip.addEventListener("click", function () {
        const gk = this.dataset.tagGroup;
        const gv = this.dataset.tagValue;
        if (!gk || !gv) return;
        const isActive = this.classList.contains("is-active");
        // Optimistic: toggle visual state immediately
        if (isActive) {
          this.classList.remove("is-active");
          detailTagOptimisticRemove(item, gk, gv);
        } else {
          this.classList.add("is-active");
          detailTagOptimisticAdd(item, gk, gv);
        }
      });
    });
  } catch (err) {
    console.error("[materials] renderDetail tag section error:", err);
    el.materialsDetailTagGroups.innerHTML = '<div class="materials-detail-empty" style="min-height:40px"><span>标签渲染出错</span></div>';
  }

  if (item.learning_note && item.learning_note.trim()) {
    el.materialsDetailLearning.style.display = "block";
    el.materialsDetailLearningText.textContent = item.learning_note;
  } else {
    el.materialsDetailLearning.style.display = "none";
  }

  if (item.remake_hint && item.remake_hint.trim()) {
    el.materialsDetailRemake.style.display = "block";
    el.materialsDetailRemakeText.textContent = item.remake_hint;
  } else {
    el.materialsDetailRemake.style.display = "none";
  }

  el.materialsDetailSourceLink.href = item.source_url || "#";
  el.materialsDetailSourceLink.style.display = item.source_url ? "" : "none";
  el.materialsDetailNotionLink.href = item.url || "#";
  el.materialsDetailNotionLink.style.display = item.url ? "" : "none";
  el.materialsDetailPreviewBtn.style.display = (item.thumb_url || item.image_url) ? "" : "none";
}

function findItemById(id) {
  return materialsState.items.find(item => item.id === id);
}

// ===================== Detail Tag Add / Remove (Optimistic UI) =====================

/** Optimistically remove a tag locally, then sync to API */
function detailTagOptimisticRemove(item, groupKey, tagValue) {
  // Update local data immediately
  if (item.tags && item.tags[groupKey]) {
    item.tags[groupKey] = item.tags[groupKey].filter(t => t !== tagValue);
    if (item.all_tags) item.all_tags = item.all_tags.filter(t => t !== tagValue);
  }
  aggregateTagValues();
  renderTagGroups();
  renderQuickFilters();
  // Sync to API in background
  requestJson("/api/materials/photo/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { page_id: item.id, tag_group: groupKey, tag_value: tagValue, action: "remove" },
  }).catch(err => {
    console.error("[materials] API remove failed:", err);
    setMessage("删除标签失败: " + (err.message || "网络错误"), "error");
    // Revert: re-render detail to show actual state
    renderDetail(item);
  });
}

/** Optimistically add a tag locally, then sync to API */
function detailTagOptimisticAdd(item, groupKey, tagValue) {
  // Update local data immediately
  if (!item.tags) item.tags = {};
  if (!item.tags[groupKey]) item.tags[groupKey] = [];
  if (!item.tags[groupKey].includes(tagValue)) {
    item.tags[groupKey].push(tagValue);
    if (item.all_tags && !item.all_tags.includes(tagValue)) item.all_tags.push(tagValue);
  }
  aggregateTagValues();
  renderTagGroups();
  renderQuickFilters();
  // Sync to API in background
  requestJson("/api/materials/photo/update", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: { page_id: item.id, tag_group: groupKey, tag_value: tagValue, action: "add" },
  }).then(data => {
    setMessage(data.message || "标签已更新。", "success");
  }).catch(err => {
    console.error("[materials] API add failed:", err);
    setMessage("添加标签失败: " + (err.message || "网络错误"), "error");
    // Revert: re-render detail to show actual state
    renderDetail(item);
  });
}

async function removeDetailTag(item, groupKey, tagValue) {
  try {
    await requestJson("/api/materials/photo/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: {
        page_id: item.id,
        tag_group: groupKey,
        tag_value: tagValue,
        action: "remove",
      },
    });
    // Update local data
    if (item.tags && item.tags[groupKey]) {
      item.tags[groupKey] = item.tags[groupKey].filter(t => t !== tagValue);
      if (item.all_tags) item.all_tags = item.all_tags.filter(t => t !== tagValue);
    }
    renderDetail(item);
    aggregateTagValues();
    renderTagGroups();
    renderQuickFilters();
    setMessage("标签已删除。", "success");
  } catch (error) {
    setMessage(error.message || "删除标签失败。", "error");
  }
}

async function addDetailTag(item, groupKey, tagValue) {
  try {
    await requestJson("/api/materials/photo/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: {
        page_id: item.id,
        tag_group: groupKey,
        tag_value: tagValue,
        action: "add",
      },
    });
    // Update local data
    if (!item.tags) item.tags = {};
    if (!item.tags[groupKey]) item.tags[groupKey] = [];
    if (!item.tags[groupKey].includes(tagValue)) {
      item.tags[groupKey].push(tagValue);
      if (item.all_tags && !item.all_tags.includes(tagValue)) item.all_tags.push(tagValue);
    }
    renderDetail(item);
    aggregateTagValues();
    renderTagGroups();
    renderQuickFilters();
    setMessage("标签已添加。", "success");
  } catch (error) {
    setMessage(error.message || "添加标签失败。", "error");
  }
}

let _appJsLoaded = false;
let _appJsLoadPromise = null;

function ensureAppJs() {
  if (_appJsLoaded) return Promise.resolve();
  if (_appJsLoadPromise) return _appJsLoadPromise;
  _appJsLoadPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/app.js?v=20261212-video14";
    s.onload = () => { _appJsLoaded = true; resolve(); };
    s.onerror = () => reject(new Error("加载 app.js 失败"));
    document.head.appendChild(s);
  });
  return _appJsLoadPromise;
}

function openResplit(item) {
  const noteIds = item.source_note_ids;
  if (noteIds && noteIds.length > 0) {
    ensureAppJs()
      .then(() => {
        if (typeof openImagePicker === "function") {
          openImagePicker(noteIds[0]);
        } else {
          setMessage("拆图组件未加载完成，请稍后重试。", "error");
        }
      })
      .catch(() => {
        setMessage("加载拆图组件失败，请刷新页面重试。", "error");
      });
  } else {
    setMessage("该素材没有关联的来源笔记，无法重新拆图。", "error");
  }
}

// ===================== Lightbox (Center Enlarge) =====================
const lightboxState = {
  index: -1,
  scale: 1,
  panX: 0,
  panY: 0,
  zoomDrag: null,
};

function ensureLightbox() {
  if (document.querySelector(".materials-lightbox")) return;
  const lb = document.createElement("div");
  lb.className = "materials-lightbox";
  lb.innerHTML = `
    <button class="materials-lightbox-close" type="button" aria-label="关闭">×</button>
    <button class="materials-lightbox-nav is-prev" type="button" aria-label="上一张">‹</button>
    <img class="materials-lightbox-img" src="" alt="" referrerpolicy="no-referrer" />
    <button class="materials-lightbox-nav is-next" type="button" aria-label="下一张">›</button>
    <div class="materials-lightbox-counter"></div>
    <div class="materials-lightbox-zoom" hidden></div>
    <div class="materials-lightbox-caption"></div>
  `;
  document.body.appendChild(lb);
  bindLightboxEvents(lb);
}

function lightboxImages() {
  return materialsState.items || [];
}

function applyLightboxZoom(scale, panX = null, panY = null) {
  const lb = document.querySelector(".materials-lightbox");
  if (!lb) return;
  const img = lb.querySelector(".materials-lightbox-img");
  const zoomLabel = lb.querySelector(".materials-lightbox-zoom");
  const next = Math.min(4, Math.max(0.4, Number(scale) || 1));
  const width = img?.offsetWidth || 0;
  const height = img?.offsetHeight || 0;
  const maxX = Math.max(0, (next - 1) * (width / 2) + 60);
  const maxY = Math.max(0, (next - 1) * (height / 2) + 60);
  let x = panX === null ? lightboxState.panX : Number(panX) || 0;
  let y = panY === null ? lightboxState.panY : Number(panY) || 0;
  x = Math.max(-maxX, Math.min(maxX, x));
  y = Math.max(-maxY, Math.min(maxY, y));
  lightboxState.scale = next;
  lightboxState.panX = x;
  lightboxState.panY = y;
  if (img) {
    img.style.transformOrigin = "50% 50%";
    img.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${next})`;
  }
  if (zoomLabel) {
    zoomLabel.textContent = `${Math.round(next * 100)}%`;
    zoomLabel.hidden = Math.abs(next - 1) < 0.01 && Math.abs(x) < 1 && Math.abs(y) < 1;
  }
}

function zoomLightboxAt(clientX, clientY, targetScale) {
  const lb = document.querySelector(".materials-lightbox");
  const img = lb?.querySelector(".materials-lightbox-img");
  if (!img) return;
  const rect = img.getBoundingClientRect();
  const s0 = lightboxState.scale || 1;
  const s1 = Math.min(4, Math.max(0.4, Number(targetScale) || s0));
  if (Math.abs(s1 - s0) < 0.0001) return;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const qx = (clientX - cx) / s0;
  const qy = (clientY - cy) / s0;
  applyLightboxZoom(s1, lightboxState.panX + qx * (s0 - s1), lightboxState.panY + qy * (s0 - s1));
}

function resetLightboxZoom() {
  lightboxState.zoomDrag = null;
  applyLightboxZoom(1, 0, 0);
}

function showLightboxAt(index) {
  const lb = document.querySelector(".materials-lightbox");
  if (!lb) return;
  const images = lightboxImages();
  if (!images.length) return;
  const nextIndex = ((index % images.length) + images.length) % images.length;
  const item = images[nextIndex];
  lightboxState.index = nextIndex;
  const img = lb.querySelector(".materials-lightbox-img");
  img.src = item.thumb_url || item.image_url || "";
  img.alt = item.title || "";
  lb.querySelector(".materials-lightbox-caption").textContent = item.title || "";
  lb.querySelector(".materials-lightbox-counter").textContent = `${nextIndex + 1} / ${images.length}`;
  resetLightboxZoom();
}

function stepLightbox(delta) {
  if (lightboxState.index < 0) return;
  showLightboxAt(lightboxState.index + delta);
}

function bindLightboxEvents(lb) {
  lb.querySelector(".materials-lightbox-close").addEventListener("click", closeLightbox);
  lb.querySelector(".materials-lightbox-nav.is-prev")?.addEventListener("click", (event) => {
    event.stopPropagation();
    stepLightbox(-1);
  });
  lb.querySelector(".materials-lightbox-nav.is-next")?.addEventListener("click", (event) => {
    event.stopPropagation();
    stepLightbox(1);
  });
  lb.addEventListener("click", (event) => {
    if (event.target === lb) closeLightbox();
  });

  const img = lb.querySelector(".materials-lightbox-img");
  img.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    lightboxState.zoomDrag = {
      startX: event.clientX,
      startScale: lightboxState.scale || 1,
    };
  });
  img.addEventListener("dragstart", (event) => event.preventDefault());
  img.addEventListener("dblclick", (event) => {
    event.preventDefault();
    resetLightboxZoom();
  });
  document.addEventListener("mousemove", (event) => {
    const drag = lightboxState.zoomDrag;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    zoomLightboxAt(drag.startX, event.clientY, drag.startScale * Math.exp(dx / 320));
  });
  document.addEventListener("mouseup", () => {
    lightboxState.zoomDrag = null;
  });
  img.addEventListener(
    "wheel",
    (event) => {
      if ((lightboxState.scale || 1) <= 1.001) return;
      event.preventDefault();
      const step = event.deltaY;
      if (event.shiftKey) applyLightboxZoom(lightboxState.scale, lightboxState.panX - step, lightboxState.panY);
      else applyLightboxZoom(lightboxState.scale, lightboxState.panX, lightboxState.panY - step);
    },
    { passive: false }
  );

  window.addEventListener("keydown", (event) => {
    if (!lb.classList.contains("is-open")) return;
    if (event.key === "Escape") {
      closeLightbox();
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepLightbox(1);
    }
  });
}

function openLightbox(item) {
  ensureLightbox();
  const images = lightboxImages();
  let index = images.findIndex((entry) => getMaterialId(entry) === getMaterialId(item));
  if (index < 0) index = 0;
  const lb = document.querySelector(".materials-lightbox");
  lb.classList.add("is-open");
  document.body.classList.add("lightbox-open");
  showLightboxAt(index);
}

function closeLightbox() {
  const lb = document.querySelector(".materials-lightbox");
  if (!lb) return;
  lb.classList.remove("is-open");
  document.body.classList.remove("lightbox-open");
  resetLightboxZoom();
  lightboxState.index = -1;
}

// ===================== Event Binding =====================
function bindEvents() {
  // Search
  el.materialsSearchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      deselectMaterial();
      loadMaterials();
    }
  });

  // Exclude tags input
  if (el.materialsExcludeInput) {
    el.materialsExcludeInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        addExcludeTag(el.materialsExcludeInput.value);
      }
    });
  }

  if (el.materialsPhotoFolderSave) {
    el.materialsPhotoFolderSave.addEventListener("click", saveCurrentPhotoFolder);
  }

  // Clear filters
  el.materialsClearFilters.addEventListener("click", clearAllFilters);
  el.materialsClearActiveBtn.addEventListener("click", clearAllFilters);

  // Nav buttons
  el.materialsNavAll.addEventListener("click", () => setNav("all"));
  el.materialsNavRemake.addEventListener("click", () => setNav("remake"));

  // Grid click — split: image area → enlarge; body area → select
  el.materialsGrid.addEventListener("click", (event) => {
    // 原文链接：由浏览器原生 <a> 处理，不走 JS
    if (event.target.closest(".materials-card-source-link")) return;

    // 积累到审美积累
    const aestheticButton = event.target.closest(".materials-aesthetic-btn");
    if (aestheticButton) {
      event.preventDefault();
      event.stopPropagation();
      addMaterialToAesthetic(aestheticButton);
      return;
    }

    // 点击 +N → 打开详情查看全部标签
    const moreTag = event.target.closest(".materials-card-tag.is-more");
    if (moreTag) {
      event.preventDefault();
      event.stopPropagation();
      const moreCard = moreTag.closest(".materials-card");
      const moreItem = moreCard ? findItemById(moreCard.dataset.materialId) : null;
      if (moreItem) selectMaterial(moreItem);
      return;
    }

    // 勾选框：多选，用于批量删除
    const check = event.target.closest(".materials-card-check");
    if (check) {
      event.preventDefault();
      event.stopPropagation();
      toggleMaterialCheck(check.dataset.checkId);
      return;
    }

    const card = event.target.closest(".materials-card");
    if (!card) return;
    const id = card.dataset.materialId;
    const item = findItemById(id);
    if (!item) return;

    // 点击图片区域 → 居中放大
    const imageArea = event.target.closest(".materials-card-image");
    if (imageArea && item.image_url) {
      event.preventDefault();
      openLightbox(item);
      return;
    }

    // 点击卡片正文 → 切换选中态
    if (materialsState.selectedId === id) {
      deselectMaterial();
    } else {
      selectMaterial(item);
    }
  });

  // Detail panel: preview button → use lightbox
  el.materialsDetailPreviewBtn.addEventListener("click", () => {
    const item = findItemById(materialsState.selectedId);
    if (item && (item.thumb_url || item.image_url)) openLightbox(item);
  });

  // Detail panel: resplit button → open main page image picker
  el.materialsDetailResplitBtn.addEventListener("click", () => {
    const item = findItemById(materialsState.selectedId);
    if (item) openResplit(item);
  });

  // Detail panel: delete → move to trash (30 days recoverable)
  el.materialsDetailDeleteBtn.addEventListener("click", async () => {
    const item = findItemById(materialsState.selectedId);
    if (!item) return;
    if (!window.confirm(`确定把《${item.title || "这条素材"}》移入回收站？30 天内可在收藏页的回收站恢复。`)) return;
    el.materialsDetailDeleteBtn.disabled = true;
    try {
      const result = await requestJson("/api/materials/delete", {
        method: "POST",
        body: { page_id: item.id },
      });
      if (result && result.ok === false) throw new Error(result.error || "删除失败");
      deselectMaterial();
      await loadMaterials();
    } catch (err) {
      window.alert(err.message || "删除失败");
    } finally {
      el.materialsDetailDeleteBtn.disabled = false;
    }
  });

  // Detail panel: deselect
  el.materialsDeselectBtn.addEventListener("click", deselectMaterial);

  // Load more
  el.loadMoreMaterialsButton.addEventListener("click", () => loadMaterials({ append: true }));

  // Refresh
  el.refreshMaterialsButton.addEventListener("click", () => {
    deselectMaterial();
    loadMaterials();
  });

  el.materialsBatchDeleteBtn?.addEventListener("click", deleteCheckedMaterials);
  el.materialsTrashButton?.addEventListener("click", openTrash);
  el.materialsAestheticButton?.addEventListener("click", () => window.open("/aesthetic.html", "_blank", "noopener,noreferrer"));

  // Open main page
  el.openMainButton.addEventListener("click", () => {
    window.open("/", "_blank", "noopener,noreferrer");
  });
}

// ===================== Init =====================
function setupMaterialsAutoRefresh() {
  try {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("xhs-materials");
      channel.addEventListener("message", (event) => {
        if (event.data && event.data.type === "materials-updated") loadMaterials();
      });
    }
  } catch (error) {
    // 忽略
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !materialsState.rawItems.length) return;
    let stamp = 0;
    try {
      stamp = Number(window.localStorage.getItem("xhs.materialsUpdatedAt") || 0);
    } catch (error) {
      stamp = 0;
    }
    if (stamp > (materialsState.lastRefreshStamp || 0)) {
      materialsState.lastRefreshStamp = stamp;
      loadMaterials();
    }
  });
  try {
    materialsState.lastRefreshStamp = Number(window.localStorage.getItem("xhs.materialsUpdatedAt") || 0);
  } catch (error) {
    materialsState.lastRefreshStamp = 0;
  }
}


// ------------------------------ 素材库分组（图片 / 视频）
const MATERIALS_TAB_KEY = "materials.activeTab";

function setMaterialsTab(tab, { persist = true } = {}) {
  const isVideo = tab === "videos";
  el.materialsTabImages?.classList.toggle("is-active", !isVideo);
  el.materialsTabVideos?.classList.toggle("is-active", isVideo);
  el.materialsTabImages?.setAttribute("aria-selected", String(!isVideo));
  el.materialsTabVideos?.setAttribute("aria-selected", String(isVideo));
  if (el.materialsImagesView) el.materialsImagesView.hidden = isVideo;
  if (el.materialsVideosView) el.materialsVideosView.hidden = !isVideo;
  if (el.materialsRightPanel) el.materialsRightPanel.style.display = isVideo ? "none" : "";
  if (isVideo) loadVideoStoryboards();
  if (persist) {
    try {
      localStorage.setItem(MATERIALS_TAB_KEY, tab);
    } catch (error) {
      // 忽略隐私模式下的存储失败
    }
  }
}

function bindMaterialsTabs() {
  el.materialsTabImages?.addEventListener("click", () => setMaterialsTab("images"));
  el.materialsTabVideos?.addEventListener("click", () => setMaterialsTab("videos"));
  let saved = "images";
  try {
    saved = localStorage.getItem(MATERIALS_TAB_KEY) || "images";
  } catch (error) {
    saved = "images";
  }
  setMaterialsTab(saved === "videos" ? "videos" : "images", { persist: false });
}

// ------------------------------ 视频分镜素材
function formatStoryboardDate(value) {
  const date = new Date(Number(value) * 1000);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function loadVideoStoryboards() {
  if (!el.materialsVideoGrid) return;
  try {
    const response = await fetch("/api/video-storyboards");
    const data = await response.json();
    const records = data.storyboards || [];
    el.materialsVideosEmpty.hidden = records.length > 0;
    el.materialsVideoGrid.innerHTML = records
      .map(
        (record) => `
          <article class="materials-video-card" data-storyboard="${escapeAttr(record.note_key)}">
            <img src="${escapeAttr(record.cover || "")}" alt="" loading="lazy" />
            <div class="materials-video-body">
              <strong>${escapeHtml(record.title || "视频分镜")}</strong>
              <span>${(record.shots || []).length} 个镜头 · ${escapeHtml(formatStoryboardDate(record.created_at))}</span>
            </div>
            <div class="materials-video-actions">
              <button class="materials-btn" type="button" data-storyboard-open="${escapeAttr(record.note_key)}">查看分镜</button>
              <button class="materials-btn materials-btn-danger" type="button" data-storyboard-delete="${escapeAttr(record.note_key)}">删除</button>
            </div>
          </article>
        `
      )
      .join("");
  } catch (error) {
    el.materialsVideosEmpty.hidden = false;
  }
}

function ensureStoryboardViewer() {
  let overlay = document.querySelector("#storyboardViewer");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "storyboardViewer";
  overlay.className = "storyboard-viewer-overlay";
  overlay.innerHTML = `
    <div class="storyboard-viewer-panel" role="dialog" aria-modal="true">
      <header class="storyboard-viewer-head">
        <strong id="storyboardViewerTitle">分镜</strong>
        <button id="storyboardViewerClose" class="materials-btn" type="button">关闭</button>
      </header>
      <div id="storyboardViewerBody" class="storyboard-viewer-body"></div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.querySelector("#storyboardViewerClose").addEventListener("click", () => overlay.classList.remove("is-open"));
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) overlay.classList.remove("is-open");
  });
  return overlay;
}

function openStoryboardViewer(record) {
  const overlay = ensureStoryboardViewer();
  overlay.querySelector("#storyboardViewerTitle").textContent = `分镜 · ${record.title || ""}`;
  const body = overlay.querySelector("#storyboardViewerBody");
  const shots = (record.shots || []).slice().sort((a, b) => (a.shot?.index || 0) - (b.shot?.index || 0));
  body.innerHTML = shots.length
    ? shots
        .map((item) => {
          const shot = item.shot || {};
          const note = shot.note ? `<p class="storyboard-viewer-note">${escapeHtml(shot.note)}</p>` : "";
          return `
            <article class="storyboard-viewer-row">
              <img src="${escapeAttr(item.url)}" alt="" loading="lazy" />
              <div>
                <strong>#${shot.index} ${escapeHtml(shot.size || "")}${shot.angle ? " · " + escapeHtml(shot.angle) : ""}${shot.move ? " · " + escapeHtml(shot.move) : ""}</strong>
                <span>${Number(item.seconds).toFixed(1)}s</span>
                ${note}
              </div>
            </article>
          `;
        })
        .join("")
    : '<div class="materials-videos-empty">这条分镜还没有内容。</div>';
  overlay.classList.add("is-open");
}

function bindVideoStoryboardEvents() {
  el.materialsVideoGrid?.addEventListener("click", async (event) => {
    const open = event.target.closest("[data-storyboard-open]");
    if (open) {
      const response = await fetch("/api/video-storyboards");
      const data = await response.json();
      const record = (data.storyboards || []).find((item) => item.note_key === open.dataset.storyboardOpen);
      if (record) openStoryboardViewer(record);
      return;
    }
    const remove = event.target.closest("[data-storyboard-delete]");
    if (remove) {
      if (!window.confirm("确定删除这条分镜素材？")) return;
      await fetch("/api/video-storyboards/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note_key: remove.dataset.storyboardDelete }),
      });
      loadVideoStoryboards();
    }
  });
}
materialsState.photoFolders = loadPhotoFolders();
bindEvents();
bindMaterialsTabs();
bindVideoStoryboardEvents();
initDragDrop();
updateNavButtons();
renderPhotoFolders();
setupMaterialsAutoRefresh();
loadMaterials();
