const state = {
  albums: [],
  notes: [],
  selectedIds: new Set(),
  loading: false,
  hasMore: false,
  nextCursor: "",
  scanned: 0,
  contextNoteId: "",
  batchBusy: false,
  albumEditorMode: "create",
  albumEditorTargetId: "",
  albumEditorBusy: false,
  albumDescriptions: [],
  activeDescriptionAlbum: "",
  descriptionDomain: null,
  descriptionPanelOpen: false,
  descriptionBusy: false,
  tokenFields: new Map(),
  dragSelect: null,
  suppressNextCardClick: false,
  batchProgressTimer: 0,
  imagePickerNoteId: "",
  imagePickerImages: [],
  selectedImageKeys: new Set(),
  imagePickerBusy: false,
  imagePreviewOpen: false,
  imagePreviewKey: "",
  dockCollapsed: false,
  imageZoomScale: 1,
  imagePanX: 0,
  imagePanY: 0,
  imageZoomDragging: null,
  imageAnnotations: {},
  annotationTool: null,
  annotationVisible: false,
  annotationDraft: null,
  annotateStyle: { color: "#ff3b30", lineWidth: 3, textSizePx: 24, textWeightPct: 30 },
  selectedAnnotationId: null,
  annotationMove: null,
  annotationResize: null,
  annotationErasing: false,
  eraserSize: 24,
  eraserOpacity: 1,
  colorPickMode: false,
  colorPickApply: null,
  albumRemoveModePageId: null,
  albumRemoveSelection: new Set(),
  tagRemoveModePageId: null,
  tagRemoveSelection: new Set(),
  albumPickers: new Map(),
  draggedAlbumName: "",
  draggedAlbumPickerValue: "",
  albumPickerDragging: false,
};

const BACKGROUND_STORAGE_KEY = "xhs-notion-console-background";
const DESCRIPTION_PANEL_STORAGE_KEY = "xhs-notion-console-description-panel";
const ALBUM_ORDER_STORAGE_KEY = "xhs-notion-console-album-order";
const BACKGROUND_SYNC_CHANNEL = "xhs-notion-console-background-sync";
const MAX_BACKGROUND_SOURCE_BYTES = 24 * 1024 * 1024;
const MAX_BACKGROUND_DATA_URL_BYTES = 3.5 * 1024 * 1024;
const BACKGROUND_MAX_EDGE = 2200;
const BACKGROUND_IMAGE_QUALITY = 0.84;
const MAX_ALBUM_DESCRIPTION_LENGTH = 2000;
const TAG_COLOR_COUNT = 9;
const DESCRIPTION_DOCK_MEDIA = "(min-width: 1880px)";
const NOTE_STATUSES = ["待阅读", "已整理", "待执行"];
const SEARCH_TOKEN_FIELD_DELIMITER_PATTERN = /[+＋]+/;
const MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN = /[+＋,，、\/／]+/;
const DRAG_SELECT_THRESHOLD = 6;
const DRAG_SELECT_AUTO_SCROLL_EDGE = 82;
const DRAG_SELECT_AUTO_SCROLL_MAX_SPEED = 24;
const BATCH_PROGRESS_TICK_MS = 1000;
const BATCH_SLOW_HINT_SECONDS = 8;
const TOKEN_FIELD_INPUTS = [
  ["searchInput", "综合搜索关键词", { delimiterPattern: SEARCH_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: " + " }],
  ["titleInput", "标题关键词", { delimiterPattern: SEARCH_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: " + " }],
  ["authorInput", "作者关键词", { delimiterPattern: SEARCH_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: " + " }],
  ["tagInput", "标签关键词", { delimiterPattern: SEARCH_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: " + " }],
];
const MATERIAL_TOKEN_FIELD_INPUTS = [
  ["compositionTagsInput", "构图标签", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "构图标签", suggestionsFromPlaceholder: true }],
  ["colorTagsInput", "色彩标签", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "色彩标签", suggestionsFromPlaceholder: true }],
  ["actionTagsInput", "动作标签", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "动作标签", suggestionsFromPlaceholder: true }],
  ["clothingTagsInput", "服装类型", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "服装类型标签", suggestionsFromPlaceholder: true }],
  ["moodTagsInput", "情绪氛围", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "情绪氛围标签", suggestionsFromPlaceholder: true }],
  ["peopleTagsInput", "人数类型", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "人数类型标签", suggestionsFromPlaceholder: true }],
  ["lightTagsInput", "光线标签", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "光线标签", suggestionsFromPlaceholder: true }],
  ["sceneInput", "场景", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "场景标签", suggestionsFromPlaceholder: true }],
  ["timeTagsInput", "时间类型", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "时间类型标签", suggestionsFromPlaceholder: true }],
  ["weatherTagsInput", "天气类型", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "天气类型标签", suggestionsFromPlaceholder: true }],
  ["angleTagsInput", "机位角度", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "机位角度标签", suggestionsFromPlaceholder: true }],
  ["focalLengthTagsInput", "焦段类型", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "焦段类型标签", suggestionsFromPlaceholder: true }],
  ["customTagsInput", "新增标签", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "新增标签", suggestionsFromPlaceholder: false }],
  ["shotTypeSelect", "景别", { delimiterPattern: MATERIAL_TOKEN_FIELD_DELIMITER_PATTERN, outputSeparator: ", ", tokenKindLabel: "景别标签", suggestionsFromPlaceholder: true }],
];
const ALBUM_DOMAINS = [
  {
    name: "🛠️ 硬核技术与职业效能",
    icon: "🛠️",
    label: "硬核技术",
  },
  {
    name: "📸 视觉叙事与影像实验室",
    icon: "📸",
    label: "视觉影像",
  },
  {
    name: "🦾 生活百科与生存技能",
    icon: "🦾",
    label: "生活技能",
  },
  {
    name: "🌿 身心重塑与自我管理",
    icon: "🌿",
    label: "身心管理",
  },
  {
    name: "📍 地理图志与探店计划",
    icon: "📍",
    label: "地理探店",
  },
  {
    name: "🎭 奇趣碎片与小众文化",
    icon: "🎭",
    label: "奇趣文化",
  },
];
const DESCRIPTION_SECTIONS = [
  { key: "include", marker: "【收录什么】" },
  { key: "exclude", marker: "【排除什么】" },
  { key: "difference", marker: "【与相近专辑的区别】" },
];

function parseAlbumDescription(description) {
  const text = String(description || "").trim();
  const result = { include: "", exclude: "", difference: "" };
  if (!text) return result;

  const markers = DESCRIPTION_SECTIONS
    .map((section) => ({
      ...section,
      index: text.indexOf(section.marker),
    }))
    .filter((section) => section.index >= 0)
    .sort((first, second) => first.index - second.index);

  if (!markers.length) {
    result.include = text;
    return result;
  }

  markers.forEach((section, index) => {
    const contentStart = section.index + section.marker.length;
    const contentEnd = markers[index + 1]?.index ?? text.length;
    result[section.key] = text.slice(contentStart, contentEnd).trim();
  });
  const leadingText = text.slice(0, markers[0].index).trim();
  if (leadingText) {
    result.include = [leadingText, result.include].filter(Boolean).join("\n");
  }
  return result;
}

function composeAlbumDescription(parts) {
  return DESCRIPTION_SECTIONS
    .map((section) => {
      const content = String(parts?.[section.key] || "").trim();
      return content ? `${section.marker}\n${content}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

const el = {
  resultMeta: document.querySelector("#resultMeta"),
  refreshButton: document.querySelector("#refreshButton"),
  backgroundLayer: document.querySelector("#backgroundLayer"),
  backgroundInput: document.querySelector("#backgroundInput"),
  materialsButton: document.querySelector("#materialsButton"),
  aestheticButton: document.querySelector("#aestheticButton"),
  backgroundButton: document.querySelector("#backgroundButton"),
  clearBackgroundButton: document.querySelector("#clearBackgroundButton"),
  searchButton: document.querySelector("#searchButton"),
  bulkPanel: document.querySelector("#bulkPanel"),
  selectAllButton: document.querySelector("#selectAllButton"),
  clearSelectionButton: document.querySelector("#clearSelectionButton"),
  aiClassifyButton: document.querySelector("#aiClassifyButton"),
  batchStatusSelect: document.querySelector("#batchStatusSelect"),
  batchStatusButton: document.querySelector("#batchStatusButton"),
  repairCoverButton: document.querySelector("#repairCoverButton"),
  cleanTagsButton: document.querySelector("#cleanTagsButton"),
  mergeDuplicatesButton: document.querySelector("#mergeDuplicatesButton"),
  albumActionButtons: Array.from(document.querySelectorAll(".album-action-button")),
  selectedCount: document.querySelector("#selectedCount"),
  selectionInlineCount: document.querySelector("#selectionInlineCount"),
  message: document.querySelector("#message"),
  selectionMarquee: document.querySelector("#selectionMarquee"),
  notesGrid: document.querySelector("#notesGrid"),
  emptyState: document.querySelector("#emptyState"),
  loadMoreStatus: document.querySelector("#loadMoreStatus"),
  loadMoreSentinel: document.querySelector("#loadMoreSentinel"),
  searchInput: document.querySelector("#searchInput"),
  titleInput: document.querySelector("#titleInput"),
  authorInput: document.querySelector("#authorInput"),
  tagInput: document.querySelector("#tagInput"),
  statusSelect: document.querySelector("#statusSelect"),
  albumFilterSelect: document.querySelector("#albumFilterSelect"),
  targetAlbumSelect: document.querySelector("#targetAlbumSelect"),
  createAlbumButton: document.querySelector("#createAlbumButton"),
  renameAlbumButton: document.querySelector("#renameAlbumButton"),
  albumEditorBackdrop: document.querySelector("#albumEditorBackdrop"),
  albumEditorModal: document.querySelector("#albumEditorModal"),
  albumEditorClose: document.querySelector("#albumEditorClose"),
  albumEditorForm: document.querySelector("#albumEditorForm"),
  albumEditorTitle: document.querySelector("#albumEditorTitle"),
  albumEditorSubtitle: document.querySelector("#albumEditorSubtitle"),
  albumNameInput: document.querySelector("#albumNameInput"),
  albumNameHint: document.querySelector("#albumNameHint"),
  albumDomainField: document.querySelector("#albumDomainField"),
  albumDomainSelect: document.querySelector("#albumDomainSelect"),
  albumEditorNotice: document.querySelector("#albumEditorNotice"),
  albumEditorCancel: document.querySelector("#albumEditorCancel"),
  albumEditorSubmit: document.querySelector("#albumEditorSubmit"),
  albumDescriptionPanel: document.querySelector("#albumDescriptionPanel"),
  albumDescriptionToggle: document.querySelector("#albumDescriptionToggle"),
  albumDescriptionClose: document.querySelector("#albumDescriptionClose"),
  descriptionPanelBackdrop: document.querySelector("#descriptionPanelBackdrop"),
  descriptionCompleteCount: document.querySelector("#descriptionCompleteCount"),
  descriptionTotalCount: document.querySelector("#descriptionTotalCount"),
  descriptionTriggerCount: document.querySelector("#descriptionTriggerCount"),
  descriptionDomainFilters: document.querySelector("#descriptionDomainFilters"),
  descriptionDomainAll: document.querySelector("#descriptionDomainAll"),
  descriptionDomainMeta: document.querySelector("#descriptionDomainMeta"),
  descriptionSearchInput: document.querySelector("#descriptionSearchInput"),
  descriptionAlbumList: document.querySelector("#descriptionAlbumList"),
  descriptionListEmpty: document.querySelector("#descriptionListEmpty"),
  descriptionAlbumName: document.querySelector("#descriptionAlbumName"),
  descriptionAlbumDomain: document.querySelector("#descriptionAlbumDomain"),
  descriptionSaveState: document.querySelector("#descriptionSaveState"),
  descriptionIncludeTextarea: document.querySelector("#descriptionIncludeTextarea"),
  descriptionExcludeTextarea: document.querySelector("#descriptionExcludeTextarea"),
  descriptionDifferenceTextarea: document.querySelector("#descriptionDifferenceTextarea"),
  descriptionSectionProgress: document.querySelector("#descriptionSectionProgress"),
  descriptionHint: document.querySelector(".description-hint"),
  descriptionCharacterCount: document.querySelector("#descriptionCharacterCount"),
  clearDescriptionButton: document.querySelector("#clearDescriptionButton"),
  saveDescriptionButton: document.querySelector("#saveDescriptionButton"),
  imagePickerBackdrop: document.querySelector("#imagePickerBackdrop"),
  imagePickerModal: document.querySelector("#imagePickerModal"),
  imagePickerClose: document.querySelector("#imagePickerClose"),
  imagePickerTitle: document.querySelector("#imagePickerTitle"),
  imagePickerSubtitle: document.querySelector("#imagePickerSubtitle"),
  imagePickerMeta: document.querySelector("#imagePickerMeta"),
  imagePickerRefresh: document.querySelector("#imagePickerRefresh"),
  imageDownloadButton: document.querySelector("#imageDownloadButton"),
  imagePasteZone: document.querySelector("#imagePasteZone"),
  imagePickerGrid: document.querySelector("#imagePickerGrid"),
  imageMaterialForm: document.querySelector("#imageMaterialForm"),
  compositionTagsInput: document.querySelector("#compositionTagsInput"),
  actionTagsInput: document.querySelector("#actionTagsInput"),
  sceneInput: document.querySelector("#sceneInput"),
  shotTypeSelect: document.querySelector("#shotTypeSelect"),
  clothingTagsInput: document.querySelector("#clothingTagsInput"),
  weatherTagsInput: document.querySelector("#weatherTagsInput"),
  timeTagsInput: document.querySelector("#timeTagsInput"),
  peopleTagsInput: document.querySelector("#peopleTagsInput"),
  focalLengthTagsInput: document.querySelector("#focalLengthTagsInput"),
  angleTagsInput: document.querySelector("#angleTagsInput"),
  lightTagsInput: document.querySelector("#lightTagsInput"),
  colorTagsInput: document.querySelector("#colorTagsInput"),
  moodTagsInput: document.querySelector("#moodTagsInput"),
  customTagsInput: document.querySelector("#customTagsInput"),
  learningNoteTextarea: document.querySelector("#learningNoteTextarea"),
  remakeHintTextarea: document.querySelector("#remakeHintTextarea"),
  materialStatusSelect: document.querySelector("#materialStatusSelect"),
  materialRatingSelect: document.querySelector("#materialRatingSelect"),
  materialRatingStars: document.querySelector("#materialRatingStars"),
  remakeReadyCheckbox: document.querySelector("#remakeReadyCheckbox"),
  materialUploadCheckbox: document.querySelector("#materialUploadCheckbox"),
  imageMaterialNotice: document.querySelector("#imageMaterialNotice"),
  saveMaterialsButton: document.querySelector("#saveMaterialsButton"),
};

const FIELD_TOKEN_STORE_PREFIX = "xhs.fieldTokens.";

function loadPersistedFieldTokens(key) {
  try {
    const raw = window.localStorage.getItem(FIELD_TOKEN_STORE_PREFIX + key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map((item) => String(item)).filter(Boolean) : [];
  } catch (error) {
    return [];
  }
}

function persistFieldTokens(key, added, suggestions) {
  const lower = new Set((suggestions || []).map((item) => item.toLowerCase()));
  const stored = loadPersistedFieldTokens(key);
  const merged = [...stored];
  const mergedLower = new Set(merged.map((item) => item.toLowerCase()));
  added.forEach((token) => {
    const lookup = token.toLowerCase();
    if (lower.has(lookup) || mergedLower.has(lookup)) return;
    merged.push(token);
    mergedLower.add(lookup);
    if (Array.isArray(suggestions)) suggestions.push(token);
  });
  if (merged.length === stored.length) return;
  try {
    window.localStorage.setItem(FIELD_TOKEN_STORE_PREFIX + key, JSON.stringify(merged.slice(-300)));
  } catch (error) {
    // 存储失败时忽略
  }
}

class TokenField {
  constructor(input, label, options = {}) {
    this.input = input;
    this.label = label;
    this.delimiterPattern = options.delimiterPattern || SEARCH_TOKEN_FIELD_DELIMITER_PATTERN;
    this.outputSeparator = options.outputSeparator || " + ";
    this.tokenKindLabel = options.tokenKindLabel || "关键词";
    this.tokens = [];
    this.suggestedTokens = options.suggestionsFromPlaceholder
      ? this.split(input.placeholder)
      : Array.isArray(options.suggestedTokens)
        ? options.suggestedTokens
        : [];
    this.selectedIndex = -1;
    this.isComposing = false;
    this.persistKey = options.persistKey || "";
    if (this.persistKey) {
      const stored = loadPersistedFieldTokens(this.persistKey);
      const seen = new Set(this.suggestedTokens.map((item) => item.toLowerCase()));
      stored.forEach((token) => {
        if (!seen.has(token.toLowerCase())) {
          this.suggestedTokens.push(token);
          seen.add(token.toLowerCase());
        }
      });
    }

    this.wrapper = document.createElement("div");
    this.wrapper.className = "token-field";
    this.wrapper.setAttribute("role", "group");
    this.wrapper.setAttribute("aria-label", label);
    this.wrapper.title = input.title || label;
    input.parentNode.insertBefore(this.wrapper, input);
    this.wrapper.appendChild(input);
    input.classList.add("token-field-input");
    if (this.suggestedTokens.length) {
      input.dataset.originalPlaceholder = input.placeholder || "";
      input.placeholder = options.draftPlaceholder || "输入新标签";
    }

    this.render();
    this.bind();
    this.syncDisabledState();
    this.disabledObserver = new MutationObserver(() => this.syncDisabledState());
    this.disabledObserver.observe(input, { attributes: true, attributeFilter: ["disabled"] });
  }

  bind() {
    this.wrapper.addEventListener("mousedown", (event) => {
      if (event.target === this.wrapper) {
        event.preventDefault();
        this.input.focus();
        this.clearSelection();
      }
    });
    this.wrapper.addEventListener("click", (event) => {
      const suggestion = event.target.closest(".token-suggestion");
      if (suggestion) {
        event.preventDefault();
        event.stopPropagation();
        if (!this.input.disabled) {
          this.addTokens([suggestion.dataset.tokenValue]);
          this.input.focus();
        }
        return;
      }

      const removeButton = event.target.closest(".token-remove");
      if (removeButton) {
        event.preventDefault();
        event.stopPropagation();
        this.removeToken(Number(removeButton.dataset.tokenIndex));
        this.input.focus();
        return;
      }
      const token = event.target.closest(".token-item");
      if (token) {
        event.preventDefault();
        this.selectToken(Number(token.dataset.tokenIndex));
        this.input.focus();
      }
    });
    this.input.addEventListener("compositionstart", () => {
      this.isComposing = true;
    });
    this.input.addEventListener("compositionend", () => {
      this.isComposing = false;
      this.consumeDelimitedInput();
    });
    this.input.addEventListener("input", () => {
      if (!this.isComposing) this.consumeDelimitedInput();
      this.clearSelection();
    });
    this.input.addEventListener("keydown", (event) => this.handleKeydown(event));
    this.input.addEventListener("blur", () => this.commitDraft());
  }

  handleKeydown(event) {
    if (this.input.disabled || this.isComposing) return;
    const hasDraft = Boolean(this.input.value.trim());

    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      this.isDelimiterKey(event.key)
    ) {
      event.preventDefault();
      this.commitDraft();
      return;
    }

    if (event.key === "Enter") {
      this.commitDraft();
      return;
    }

    if (event.key === "Escape") {
      this.clearSelection();
      return;
    }

    if (event.key === "Backspace" && !hasDraft) {
      event.preventDefault();
      if (this.selectedIndex >= 0) {
        const nextIndex = Math.min(this.selectedIndex, this.tokens.length - 2);
        this.removeToken(this.selectedIndex);
        if (nextIndex >= 0) this.selectToken(nextIndex);
      } else if (this.tokens.length) {
        this.selectToken(this.tokens.length - 1);
      }
      return;
    }

    if (event.key === "Delete" && this.selectedIndex >= 0) {
      event.preventDefault();
      this.removeToken(this.selectedIndex);
      return;
    }

    if (event.key === "ArrowLeft" && !hasDraft && this.tokens.length) {
      event.preventDefault();
      const nextIndex =
        this.selectedIndex < 0
          ? this.tokens.length - 1
          : Math.max(0, this.selectedIndex - 1);
      this.selectToken(nextIndex);
      return;
    }

    if (event.key === "ArrowRight" && this.selectedIndex >= 0) {
      event.preventDefault();
      if (this.selectedIndex >= this.tokens.length - 1) {
        this.clearSelection();
      } else {
        this.selectToken(this.selectedIndex + 1);
      }
    }
  }

  consumeDelimitedInput() {
    const parts = this.split(this.input.value);
    if (parts.length <= 1) return;
    this.addTokens(parts.slice(0, -1));
    this.input.value = parts.at(-1) || "";
  }

  getValues() {
    return [...this.tokens];
  }

  setValues(values) {
    this.tokens = (values || [])
      .map((value) => String(value || "").trim())
      .filter(Boolean);
    this.input.value = "";
    this.selectedIndex = -1;
    this.render();
  }

  commitDraft() {
    const parts = this.split(this.input.value);
    const committed = parts.filter(Boolean);
    if (committed.length) {
      this.addTokens(committed);
      this.input.value = "";
    }
    this.clearSelection();
  }

  split(value) {
    return String(value || "")
      .split(this.delimiterPattern)
      .map((item) => item.trim())
      .filter((item, index, list) => item || index === list.length - 1);
  }

  isDelimiterKey(key) {
    return key.length === 1 && this.delimiterPattern.test(key);
  }

  addTokens(values) {
    const existing = new Set(this.tokens.map((item) => item.toLowerCase()));
    const added = [];
    for (const value of values) {
      const cleanValue = String(value || "").trim();
      const lookup = cleanValue.toLowerCase();
      if (!cleanValue || existing.has(lookup)) continue;
      this.tokens.push(cleanValue);
      existing.add(lookup);
      added.push(cleanValue);
    }
    if (this.persistKey && added.length) {
      persistFieldTokens(this.persistKey, added, this.suggestedTokens);
    }
    this.render();
  }

  removeToken(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.tokens.length) return;
    this.tokens.splice(index, 1);
    this.selectedIndex = -1;
    this.render();
  }

  selectToken(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.tokens.length) {
      this.clearSelection();
      return;
    }
    this.selectedIndex = index;
    this.render();
  }

  clearSelection() {
    if (this.selectedIndex < 0) return;
    this.selectedIndex = -1;
    this.render();
  }

  value() {
    return [...this.tokens, this.input.value.trim()].filter(Boolean).join(this.outputSeparator);
  }

  syncDisabledState() {
    this.wrapper.classList.toggle("is-disabled", this.input.disabled);
    this.wrapper.setAttribute("aria-disabled", String(this.input.disabled));
    this.wrapper.querySelectorAll(".token-suggestion").forEach((button) => {
      button.disabled = this.input.disabled;
    });
  }

  render() {
    this.wrapper
      .querySelectorAll(".token-item, .token-suggestion")
      .forEach((node) => node.remove());
    this.tokens.forEach((token, index) => {
      const item = document.createElement("span");
      item.className = `token-item${index === this.selectedIndex ? " is-selected" : ""}`;
      item.dataset.tokenIndex = String(index);
      item.title = token;

      const text = document.createElement("span");
      text.className = "token-text";
      text.textContent = token;

      const removeButton = document.createElement("button");
      removeButton.className = "token-remove";
      removeButton.type = "button";
      removeButton.tabIndex = -1;
      removeButton.dataset.tokenIndex = String(index);
      removeButton.setAttribute("aria-label", `移除${this.tokenKindLabel} ${token}`);
      removeButton.textContent = "×";

      item.append(text, removeButton);
      this.wrapper.insertBefore(item, this.input);
    });

    const selectedTokens = new Set(this.tokens.map((token) => token.toLowerCase()));
    this.suggestedTokens
      .filter((token) => !selectedTokens.has(token.toLowerCase()))
      .forEach((token) => {
        const suggestion = document.createElement("button");
        suggestion.className = "token-suggestion";
        suggestion.type = "button";
        suggestion.dataset.tokenValue = token;
        suggestion.title = `点击添加${this.tokenKindLabel} ${token}`;
        suggestion.setAttribute("aria-label", `添加${this.tokenKindLabel} ${token}`);
        suggestion.textContent = token;
        suggestion.disabled = this.input.disabled;
        this.wrapper.insertBefore(suggestion, this.input);
      });
  }
}

function ensureContextMenu() {
  if (el.contextMenu) return el.contextMenu;

  const menu = document.createElement("div");
  menu.className = "note-context-menu is-hidden";
  menu.setAttribute("role", "menu");
  menu.innerHTML = `
    <div class="note-context-title"></div>
    <button class="note-context-action" type="button" role="menuitem" data-context-action="source">
      <span class="note-context-icon" aria-hidden="true">↗</span>
      <span>打开小红书原文</span>
    </button>
    <button class="note-context-action" type="button" role="menuitem" data-context-action="notion">
      <span class="note-context-icon" aria-hidden="true">N</span>
      <span>打开 Notion 页面</span>
    </button>
    <div class="note-context-divider" aria-hidden="true"></div>
    <div class="note-context-section-label">修改状态</div>
    <div class="note-context-status-list">
      ${NOTE_STATUSES.map(
        (status) => `
          <button class="note-context-action note-context-status-action" type="button" role="menuitem" data-context-status="${escapeAttr(status)}">
            <span class="note-context-icon" aria-hidden="true">●</span>
            <span>${escapeHtml(status)}</span>
          </button>
        `
      ).join("")}
    </div>
    <div class="note-context-divider" aria-hidden="true"></div>
    <button class="note-context-action is-danger" type="button" role="menuitem" data-context-action="delete">
      <span class="note-context-icon" aria-hidden="true">⌫</span>
      <span>删除该篇笔记</span>
    </button>
  `;
  document.body.appendChild(menu);

  el.contextMenu = menu;
  el.contextTitle = menu.querySelector(".note-context-title");
  el.openSourceButton = menu.querySelector('[data-context-action="source"]');
  el.openNotionButton = menu.querySelector('[data-context-action="notion"]');
  el.deleteNoteButton = menu.querySelector('[data-context-action="delete"]');
  el.contextStatusButtons = Array.from(menu.querySelectorAll("[data-context-status]"));
  el.openSourceButton.addEventListener("click", () => openContextNoteLink("source"));
  el.openNotionButton.addEventListener("click", () => openContextNoteLink("notion"));
  el.deleteNoteButton.addEventListener("click", deleteContextNote);
  el.contextStatusButtons.forEach((button) => {
    button.addEventListener("click", () => updateContextNoteStatus(button.dataset.contextStatus));
  });
  return menu;
}

function setMessage(text, type = "") {
  el.message.textContent = text || "";
  el.message.className = `message${type ? ` is-${type}` : ""}`;
}

function getNoteById(pageId) {
  return state.notes.find((note) => note.id === pageId);
}

function findRenderedCard(pageId) {
  return Array.from(el.notesGrid.querySelectorAll(".card")).find(
    (cardEl) => cardEl.dataset.pageId === pageId
  );
}

function removeRenderedCard(pageId) {
  findRenderedCard(pageId)?.remove();
  state.selectedIds.delete(pageId);
  state.notes = state.notes.filter((note) => note.id !== pageId);
  el.emptyState.classList.toggle("is-visible", state.notes.length === 0);
  updateSelection();
  updateResultMeta();
}

function updateRenderedCardStatus(pageId, status) {
  const cardEl = findRenderedCard(pageId);
  if (!cardEl) return;
  const statusEl = cardEl.querySelector(".card-bottom-status.status");
  const statusText = cardEl.querySelector(".status-text");
  if (!statusEl || !statusText) return;
  const cleanStatus = status || "";
  statusEl.classList.toggle("is-empty", !cleanStatus);
  statusEl.title = `状态：${cleanStatus || "无状态"}`;
  statusText.textContent = cleanStatus || "无状态";
}

function hideContextMenu() {
  state.contextNoteId = "";
  if (el.contextMenu) el.contextMenu.classList.add("is-hidden");
}

function showContextMenu(pageId, x, y) {
  const note = getNoteById(pageId);
  if (!note) return;

  const menu = ensureContextMenu();
  state.contextNoteId = pageId;
  el.contextTitle.textContent = note.title || "未命名笔记";
  const sourceUrl = note.url || "";
  const notionUrl = note.notion_url || "";
  el.openSourceButton.disabled = !sourceUrl;
  el.openSourceButton.title = sourceUrl ? sourceUrl : "这篇笔记没有原文链接";
  el.openNotionButton.disabled = !notionUrl || notionUrl === "#";
  el.openNotionButton.title = notionUrl && notionUrl !== "#" ? notionUrl : "这篇笔记没有 Notion 链接";
  el.contextStatusButtons?.forEach((button) => {
    const isCurrent = button.dataset.contextStatus === note.status;
    button.classList.toggle("is-current", isCurrent);
    button.disabled = isCurrent;
    button.title = isCurrent ? "当前状态" : `改为「${button.dataset.contextStatus}」`;
  });
  menu.classList.remove("is-hidden");

  const margin = 8;
  const rect = menu.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - rect.width - margin);
  const top = Math.min(y, window.innerHeight - rect.height - margin);
  menu.style.left = `${Math.max(margin, left)}px`;
  menu.style.top = `${Math.max(margin, top)}px`;
}

function applyBackground(dataUrl) {
  if (!dataUrl) {
    document.documentElement.style.removeProperty("--custom-bg-image");
    if (el.backgroundLayer) {
      el.backgroundLayer.style.removeProperty("backgroundImage");
    }
    document.body.classList.remove("has-custom-bg");
    return;
  }
  const backgroundImage = `linear-gradient(rgba(246, 244, 239, 0.18), rgba(246, 244, 239, 0.38)), url("${dataUrl}")`;
  document.documentElement.style.setProperty("--custom-bg-image", `url("${dataUrl}")`);
  if (el.backgroundLayer) {
    el.backgroundLayer.style.backgroundImage = backgroundImage;
  }
  document.body.classList.add("has-custom-bg");
}

function loadSavedBackground() {
  try {
    const saved = localStorage.getItem(BACKGROUND_STORAGE_KEY);
    if (saved) applyBackground(saved);
  } catch (error) {
    setMessage("浏览器阻止读取本地背景设置，可重新上传临时背景。", "error");
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result || "")));
    reader.addEventListener("error", () => reject(new Error("读取压缩后的图片失败。")));
    reader.readAsDataURL(blob);
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function prepareBackgroundImage(file) {
  if (file.size > MAX_BACKGROUND_SOURCE_BYTES) {
    throw new Error(
      `背景图片过大，请选择 ${formatBytes(MAX_BACKGROUND_SOURCE_BYTES)} 以内的图片。`
    );
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (error) {
    throw new Error("浏览器无法读取这张图片，请换成 PNG、JPG 或 WebP。");
  }

  const scale = Math.min(1, BACKGROUND_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    bitmap.close?.();
    throw new Error("浏览器无法处理背景图片。");
  }

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  let blob = await canvasToBlob(canvas, "image/webp", BACKGROUND_IMAGE_QUALITY);
  if (!blob) {
    blob = await canvasToBlob(canvas, "image/jpeg", BACKGROUND_IMAGE_QUALITY);
  }
  if (!blob) throw new Error("压缩背景图片失败，请换一张图片重试。");

  const dataUrl = await blobToDataUrl(blob);
  if (dataUrl.length > MAX_BACKGROUND_DATA_URL_BYTES) {
    throw new Error(
      `背景图片处理后仍然偏大（${formatBytes(dataUrl.length)}），请换一张更小的图片。`
    );
  }
  return { dataUrl, outputBytes: dataUrl.length };
}

async function handleBackgroundUpload(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    setMessage("请选择图片文件。", "error");
    if (el.backgroundInput) el.backgroundInput.value = "";
    return;
  }

  const originalLabel = el.backgroundButton.textContent;
  el.backgroundButton.disabled = true;
  el.backgroundButton.textContent = "处理中...";
  setMessage(`正在处理背景图片（${formatBytes(file.size)}）...`);

  try {
    const { dataUrl, outputBytes } = await prepareBackgroundImage(file);
    applyBackground(dataUrl);
    publishBackgroundToMaterials();
    try {
      localStorage.setItem(BACKGROUND_STORAGE_KEY, dataUrl);
      setMessage(
        `背景已更新，并已压缩保存到当前浏览器（${formatBytes(file.size)} → ${formatBytes(outputBytes)}）。`,
        "success"
      );
    } catch (error) {
      setMessage("背景已临时应用，但浏览器本地存储空间不足，刷新后可能失效。", "error");
    }
  } catch (error) {
    setMessage(error.message, "error");
  } finally {
    el.backgroundButton.disabled = false;
    el.backgroundButton.textContent = originalLabel;
    if (el.backgroundInput) el.backgroundInput.value = "";
  }
}

function clearBackground() {
  localStorage.removeItem(BACKGROUND_STORAGE_KEY);
  applyBackground("");
  publishBackgroundToMaterials();
  if (el.backgroundInput) el.backgroundInput.value = "";
  setMessage("背景已清除。", "success");
}

function getCurrentBackgroundDataUrl() {
  try {
    const saved = localStorage.getItem(BACKGROUND_STORAGE_KEY);
    if (saved) return saved;
  } catch (error) {
    // Fall back to the live CSS variable when storage is unavailable.
  }

  const value = getComputedStyle(document.documentElement)
    .getPropertyValue("--custom-bg-image")
    .trim();
  const match = value.match(/^url\(["']?(.*?)["']?\)$/);
  return match ? match[1] : "";
}

function publishBackgroundToMaterials(targetWindow = null) {
  const payload = {
    type: "xhs-background-sync",
    background: getCurrentBackgroundDataUrl(),
  };

  if (targetWindow) {
    try {
      targetWindow.postMessage(payload, window.location.origin);
    } catch (error) {
      // The local background cache remains the fallback.
    }
  }

  if ("BroadcastChannel" in window) {
    try {
      const channel = new BroadcastChannel(BACKGROUND_SYNC_CHANNEL);
      channel.postMessage(payload);
      channel.close();
    } catch (error) {
      // BroadcastChannel is optional.
    }
  }
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const contentType = response.headers.get("Content-Type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : { error: await response.text() };
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("需要登录后访问管理台。请刷新页面并输入管理员账号密码。");
    }
    throw new Error(data.error || data.message || `请求失败：${response.status}`);
  }
  return data;
}

function closeFloatingAlbumMenu(picker) {
  if (!picker || !picker.menu) return;
  picker.menu.classList.remove("is-floating");
  picker.menu.removeAttribute("style");
  if (picker.menu.parentElement === document.body && picker.wrapper) {
    picker.wrapper.appendChild(picker.menu);
  }
}

function positionFloatingAlbumMenu(picker) {
  const { button, menu } = picker;
  const rect = button.getBoundingClientRect();
  const width = Math.min(Math.max(rect.width, 210), window.innerWidth - 16);
  menu.style.position = "fixed";
  menu.style.left = `${Math.min(Math.max(8, rect.left), window.innerWidth - width - 8)}px`;
  menu.style.width = `${width}px`;
  const below = window.innerHeight - rect.bottom - 12;
  const above = rect.top - 12;
  const openUp = below < 220 && above > below;
  menu.style.maxHeight = `${Math.min(340, Math.max(150, openUp ? above : below))}px`;
  if (openUp) {
    menu.style.top = "auto";
    menu.style.bottom = `${window.innerHeight - rect.top + 5}px`;
  } else {
    menu.style.bottom = "auto";
    menu.style.top = `${rect.bottom + 5}px`;
  }
}

function handleAlbumMenuScroll() {
  closeAlbumPickers();
}

function openFloatingAlbumMenu(picker) {
  document.body.appendChild(picker.menu);
  picker.menu.classList.add("is-floating");
  positionFloatingAlbumMenu(picker);
  window.addEventListener("scroll", handleAlbumMenuScroll, { passive: true });
  window.addEventListener("resize", handleAlbumMenuScroll);
}

function closeAlbumPickers(exceptSelect = null) {
  state.albumPickers.forEach((picker, select) => {
    if (select !== exceptSelect) {
      picker.wrapper.classList.remove("is-open");
      picker.button.setAttribute("aria-expanded", "false");
      closeFloatingAlbumMenu(picker);
    }
  });
  window.removeEventListener("scroll", handleAlbumMenuScroll);
  window.removeEventListener("resize", handleAlbumMenuScroll);
}

function getAlbumSelectOptions(select) {
  return Array.from(select.options).map((option) => ({
    value: option.value,
    label: option.textContent || "",
    selected: option.selected,
  }));
}

function ensureAlbumPicker(select, placeholder) {
  if (state.albumPickers.has(select)) return state.albumPickers.get(select);

  const wrapper = document.createElement("span");
  wrapper.className = "album-picker";
  wrapper.dataset.albumPicker = select.id;

  const button = document.createElement("button");
  button.className = "album-picker-button";
  button.type = "button";
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");

  const label = document.createElement("span");
  label.className = "album-picker-label";

  const icon = document.createElement("span");
  icon.className = "album-picker-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "⌄";

  const menu = document.createElement("div");
  menu.className = "album-picker-menu";
  menu.setAttribute("role", "listbox");

  button.append(label, icon);
  wrapper.append(button, menu);
  select.classList.add("album-native-select");
  select.closest(".chip")?.classList.add("has-album-picker");
  select.closest(".bulk-action-card")?.classList.add("has-album-picker");
  select.insertAdjacentElement("afterend", wrapper);

  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (select.disabled) return;
    const nextOpen = !wrapper.classList.contains("is-open");
    closeAlbumPickers(nextOpen ? select : null);
    wrapper.classList.toggle("is-open", nextOpen);
    button.setAttribute("aria-expanded", String(nextOpen));
    const picker = state.albumPickers.get(select);
    if (nextOpen && picker) openFloatingAlbumMenu(picker);
    else if (picker) closeFloatingAlbumMenu(picker);
  });

  menu.addEventListener("click", (event) => {
    if (state.albumPickerDragging) return;
    const menuRect = menu.getBoundingClientRect();
    if (event.clientX >= menuRect.right - 18) return;
    const option = event.target.closest(".album-picker-option");
    if (!option || select.disabled) return;
    event.preventDefault();
    select.value = option.dataset.value || "";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    renderAlbumPicker(select);
    closeAlbumPickers();
  });

  menu.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  menu.addEventListener("wheel", (event) => {
    event.stopPropagation();
  }, { passive: true });
  menu.addEventListener("dragstart", (event) => {
    const option = event.target.closest(".album-picker-option");
    if (!option || !option.dataset.value) return;
    state.draggedAlbumPickerValue = option.dataset.value;
    state.albumPickerDragging = true;
    option.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", state.draggedAlbumPickerValue);
  });
  menu.addEventListener("dragover", (event) => {
    const option = event.target.closest(".album-picker-option");
    if (!option || !option.dataset.value || !state.draggedAlbumPickerValue) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    menu
      .querySelectorAll(".album-picker-option.is-drag-over")
      .forEach((item) =>
        item.classList.remove("is-drag-over", "is-drop-before", "is-drop-after")
      );
    if (option.dataset.value !== state.draggedAlbumPickerValue) {
      const rect = option.getBoundingClientRect();
      const isAfter = event.clientY > rect.top + rect.height / 2;
      option.classList.add("is-drag-over");
      option.classList.toggle("is-drop-before", !isAfter);
      option.classList.toggle("is-drop-after", isAfter);
    }
  });
  menu.addEventListener("dragleave", (event) => {
    const option = event.target.closest(".album-picker-option");
    if (option && !option.contains(event.relatedTarget)) {
      option.classList.remove("is-drag-over", "is-drop-before", "is-drop-after");
    }
  });
  menu.addEventListener("drop", (event) => {
    const option = event.target.closest(".album-picker-option");
    if (!option || !option.dataset.value || !state.draggedAlbumPickerValue) return;
    event.preventDefault();
    moveAlbumValueTo(state.draggedAlbumPickerValue, option.dataset.value, {
      after: option.classList.contains("is-drop-after"),
    });
    clearAlbumPickerDragState();
  });
  menu.addEventListener("dragend", clearAlbumPickerDragState);

  select.addEventListener("change", () => renderAlbumPicker(select));
  const picker = { wrapper, button, label, menu, placeholder };
  state.albumPickers.set(select, picker);
  return picker;
}

function renderAlbumPicker(select) {
  if (!select) return;
  const isFilter = select === el.albumFilterSelect;
  const picker = ensureAlbumPicker(
    select,
    isFilter ? "全部" : "选择目标专辑"
  );
  const options = getAlbumSelectOptions(select);
  const selected = options.find((option) => option.selected) || options[0];
  picker.label.textContent = selected?.label || picker.placeholder;
  picker.button.disabled = select.disabled;
  picker.wrapper.classList.toggle("is-disabled", select.disabled);
  picker.menu.innerHTML = options
    .map(
      (option) => `
        <button
          class="album-picker-option${option.selected ? " is-selected" : ""}${option.value ? "" : " is-placeholder"}"
          type="button"
          role="option"
          draggable="${option.value ? "true" : "false"}"
          aria-selected="${option.selected}"
          data-value="${escapeAttr(option.value)}"
          title="${escapeAttr(option.label)}"
        >
          <span>${escapeHtml(option.label)}</span>
        </button>
      `
    )
    .join("");
}

function renderAlbumPickers() {
  renderAlbumPicker(el.albumFilterSelect);
  renderAlbumPicker(el.targetAlbumSelect);
}

function syncAlbumPickers() {
  state.albumPickers.forEach((_picker, select) => renderAlbumPicker(select));
}

function populateAlbumSelects() {
  const previousFilter = el.albumFilterSelect.value;
  const previousTarget = el.targetAlbumSelect.value;
  const filterOptions = ['<option value="">全部</option>'];
  const targetOptions = ['<option value="">选择目标专辑</option>'];

  for (const album of state.albums) {
    const safeName = escapeHtml(album.name);
    const safeId = escapeAttr(album.id || album.name);
    filterOptions.push(`<option value="${safeId}">${safeName}</option>`);
    targetOptions.push(`<option value="${safeId}">${safeName}</option>`);
  }

  el.albumFilterSelect.innerHTML = filterOptions.join("");
  el.targetAlbumSelect.innerHTML = targetOptions.join("");
  if (
    Array.from(el.albumFilterSelect.options).some(
      (option) => option.value === previousFilter
    )
  ) {
    el.albumFilterSelect.value = previousFilter;
  }
  if (
    Array.from(el.targetAlbumSelect.options).some(
      (option) => option.value === previousTarget
    )
  ) {
    el.targetAlbumSelect.value = previousTarget;
  }
  renderAlbumPickers();
}

function filterValue(value) {
  const cleanValue = String(value || "").trim();
  if (!cleanValue || cleanValue === "选择目标专辑" || cleanValue === "全部") {
    return "";
  }
  return cleanValue;
}

function tokenFieldValue(input) {
  const tokenField = state.tokenFields.get(input);
  return tokenField ? tokenField.value() : input?.value || "";
}

function buildQueryParams(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    const cleanValue = String(value ?? "").trim();
    if (cleanValue) params.set(key, cleanValue);
  });
  return params.toString();
}

function queryParams({ cursor = "" } = {}) {
  const params = new URLSearchParams();
  const fields = [
    ["q", tokenFieldValue(el.searchInput)],
    ["title", tokenFieldValue(el.titleInput)],
    ["author", tokenFieldValue(el.authorInput)],
    ["tag", tokenFieldValue(el.tagInput)],
    ["status", el.statusSelect.value],
    ["album", el.albumFilterSelect.value],
  ];

  for (const [key, value] of fields) {
    const cleanValue = filterValue(value);
    if (cleanValue) params.set(key, cleanValue);
  }
  params.set("limit", "100");
  if (cursor) params.set("cursor", cursor);
  return params.toString();
}

async function loadAlbums() {
  const data = await requestJson("/api/albums");
  state.albums = data.albums || [];
  const serverOrder = state.albums.map((album) => album.id || album.name);
  const localOrder = normalizeAlbumOrderValues(readLocalAlbumOrder(), state.albums);
  if (localOrder.length && !albumOrdersEqual(localOrder, serverOrder)) {
    applyAlbumOrderByIds(localOrder);
    persistAlbumOrder({ quiet: true });
    return;
  }
  saveLocalAlbumOrder(serverOrder);
  populateAlbumSelects();
}

function getSelectedTargetAlbum() {
  const selectedValue = filterValue(el.targetAlbumSelect.value);
  if (!selectedValue) return null;
  return (
    state.albums.find(
      (album) => album.id === selectedValue || album.name === selectedValue
    ) || null
  );
}

function setAlbumEditorOpen(isOpen) {
  el.albumEditorModal.classList.toggle("is-open", isOpen);
  el.albumEditorModal.setAttribute("aria-hidden", String(!isOpen));
  el.albumEditorBackdrop.classList.toggle("is-visible", isOpen);
  document.body.classList.toggle("album-editor-open", isOpen);
  if (isOpen) {
    window.requestAnimationFrame(() => {
      el.albumNameInput.focus();
      el.albumNameInput.select();
    });
  }
}

function openAlbumEditor(mode) {
  const targetAlbum = getSelectedTargetAlbum();
  if (mode === "rename" && !targetAlbum) {
    setMessage("请先选择要重命名的专辑。", "error");
    return;
  }

  state.albumEditorMode = mode;
  state.albumEditorTargetId = targetAlbum?.id || "";
  const isCreate = mode === "create";
  el.albumEditorTitle.textContent = isCreate ? "创建新专辑" : "更改专辑名称";
  el.albumEditorSubtitle.textContent = isCreate
    ? "新专辑会直接写入 Notion 专辑库。"
    : `正在重命名「${targetAlbum.name}」。`;
  el.albumNameInput.value = isCreate ? "" : targetAlbum.name;
  el.albumNameHint.textContent = isCreate
    ? "名称会同时显示在 Notion 和管理台中。"
    : "重命名不会改变现有笔记关联和 AI 专辑说明。";
  el.albumDomainField.classList.toggle("is-hidden", !isCreate);
  el.albumDomainSelect.required = isCreate;
  el.albumDomainSelect.value = isCreate
    ? (ALBUM_DOMAINS.some((domain) => domain.name === state.descriptionDomain)
        ? state.descriptionDomain
        : "")
    : targetAlbum.domain || "";
  el.albumEditorNotice.textContent = isCreate
    ? "创建后可立即用于批量追加、移动和 AI 分类。"
    : "所有关联笔记会继续指向同一个专辑，仅显示名称发生变化。";
  el.albumEditorSubmit.textContent = isCreate ? "创建专辑" : "保存新名称";
  setAlbumEditorOpen(true);
}

function closeAlbumEditor({ force = false } = {}) {
  if (state.albumEditorBusy && !force) return;
  setAlbumEditorOpen(false);
  state.albumEditorTargetId = "";
}

function setAlbumEditorBusy(isBusy) {
  state.albumEditorBusy = isBusy;
  el.albumEditorModal.classList.toggle("is-busy", isBusy);
  el.albumEditorModal.setAttribute("aria-busy", String(isBusy));
  el.albumNameInput.disabled = isBusy;
  el.albumDomainSelect.disabled = isBusy;
  el.albumEditorClose.disabled = isBusy;
  el.albumEditorCancel.disabled = isBusy;
  el.albumEditorSubmit.disabled = isBusy;
  if (isBusy) {
    el.albumEditorSubmit.dataset.idleLabel = el.albumEditorSubmit.textContent;
    el.albumEditorSubmit.textContent =
      state.albumEditorMode === "create" ? "正在创建..." : "正在保存...";
  } else {
    el.albumEditorSubmit.textContent =
      el.albumEditorSubmit.dataset.idleLabel ||
      (state.albumEditorMode === "create" ? "创建专辑" : "保存新名称");
  }
  updateSelection();
}

async function submitAlbumEditor(event) {
  event.preventDefault();
  if (state.albumEditorBusy) return;
  const albumName = el.albumNameInput.value.trim();
  if (!albumName) {
    el.albumNameInput.focus();
    return;
  }
  const isCreate = state.albumEditorMode === "create";
  const domain = el.albumDomainSelect.value;
  if (isCreate && !domain) {
    el.albumDomainSelect.focus();
    return;
  }

  setAlbumEditorBusy(true);
  try {
    const data = await requestJson("/api/albums", {
      method: "POST",
      body: JSON.stringify(
        isCreate
          ? { action: "create", album_name: albumName, domain }
          : {
              action: "rename",
              album_name: state.albumEditorTargetId,
              new_name: albumName,
            }
      ),
    });
    if (
      !isCreate &&
      state.activeDescriptionAlbum === data.old_name
    ) {
      state.activeDescriptionAlbum = data.album.name;
    }
    await loadAlbums();
    el.targetAlbumSelect.value = data.album.id;
    renderAlbumPickers();
    await loadAlbumDescriptions();
    if (!isCreate) await loadNotes();
    closeAlbumEditor({ force: true });
    updateSelection();
    setMessage(data.message, "success");
  } catch (error) {
    setMessage(error.message, "error");
  } finally {
    setAlbumEditorBusy(false);
  }
}

function getActiveAlbumDescription() {
  return state.albumDescriptions.find(
    (album) => album.name === state.activeDescriptionAlbum
  );
}

function setDescriptionPanelOpen(isOpen, { persist = true } = {}) {
  state.descriptionPanelOpen = Boolean(isOpen);
  const isDocked = window.matchMedia(DESCRIPTION_DOCK_MEDIA).matches;
  el.albumDescriptionPanel.classList.toggle("is-open", state.descriptionPanelOpen);
  el.albumDescriptionPanel.setAttribute(
    "aria-hidden",
    String(!state.descriptionPanelOpen)
  );
  el.albumDescriptionToggle.classList.toggle(
    "is-hidden",
    state.descriptionPanelOpen
  );
  el.albumDescriptionToggle.setAttribute(
    "aria-expanded",
    String(state.descriptionPanelOpen)
  );
  el.descriptionPanelBackdrop.classList.toggle(
    "is-visible",
    state.descriptionPanelOpen && !isDocked
  );
  document.body.classList.toggle(
    "description-panel-overlay-open",
    state.descriptionPanelOpen && !isDocked
  );
  if (persist) {
    try {
      localStorage.setItem(
        DESCRIPTION_PANEL_STORAGE_KEY,
        state.descriptionPanelOpen ? "open" : "closed"
      );
    } catch (error) {
      // Panel state is a convenience only; storage failures should not block editing.
    }
  }
}

function restoreDescriptionPanelState() {
  let saved = "";
  try {
    saved = localStorage.getItem(DESCRIPTION_PANEL_STORAGE_KEY) || "";
  } catch (error) {
    saved = "";
  }
  const defaultOpen = window.matchMedia(DESCRIPTION_DOCK_MEDIA).matches;
  setDescriptionPanelOpen(
    saved ? saved === "open" : defaultOpen,
    { persist: false }
  );
}

function getFilteredDescriptionAlbums() {
  const query = String(el.descriptionSearchInput.value || "").trim().toLowerCase();
  return state.albumDescriptions.filter((album) => {
    const matchesDomain =
      !state.descriptionDomain || album.domain === state.descriptionDomain;
    if (!matchesDomain) return false;
    if (!query) return true;
    return `${album.name} ${album.description || ""}`.toLowerCase().includes(query);
  });
}

function renderAlbumDomainFilters() {
  const counts = new Map(
    ALBUM_DOMAINS.map((domain) => [
      domain.name,
      state.albumDescriptions.filter((album) => album.domain === domain.name).length,
    ])
  );
  el.descriptionDomainFilters.innerHTML = ALBUM_DOMAINS.map((domain) => {
    const isActive = state.descriptionDomain === domain.name;
    return `
      <button
        class="description-domain-button${isActive ? " is-active" : ""}"
        type="button"
        data-domain="${escapeAttr(domain.name)}"
        title="${escapeAttr(domain.name)}"
        aria-pressed="${isActive}"
      >
        <span class="description-domain-icon" aria-hidden="true">${domain.icon}</span>
        <span class="description-domain-name">${domain.label}</span>
        <span class="description-domain-count">${counts.get(domain.name) || 0}</span>
      </button>
    `;
  }).join("");
  el.descriptionDomainAll.classList.toggle(
    "is-active",
    state.descriptionDomain === ""
  );
  el.descriptionDomainAll.setAttribute(
    "aria-pressed",
    String(state.descriptionDomain === "")
  );
  const activeDomain = ALBUM_DOMAINS.find(
    (domain) => domain.name === state.descriptionDomain
  );
  el.descriptionDomainMeta.textContent = activeDomain
    ? `${activeDomain.label} · ${counts.get(activeDomain.name) || 0} 个专辑`
    : `全部主题 · ${state.albumDescriptions.length} 个专辑`;
}

function renderAlbumDescriptionList() {
  const filteredAlbums = getFilteredDescriptionAlbums();
  const completedCount = state.albumDescriptions.filter(
    (album) => Boolean(album.description)
  ).length;

  el.descriptionCompleteCount.textContent = completedCount;
  el.descriptionTotalCount.textContent = state.albumDescriptions.length;
  el.descriptionTriggerCount.textContent =
    `${completedCount}/${state.albumDescriptions.length}`;
  renderAlbumDomainFilters();
  el.descriptionListEmpty.classList.toggle("is-visible", filteredAlbums.length === 0);
  el.descriptionAlbumList.innerHTML = filteredAlbums
    .map((album) => {
      const isActive = album.name === state.activeDescriptionAlbum;
      const parts = parseAlbumDescription(album.description);
      const description =
        parts.include ||
        parts.exclude ||
        parts.difference ||
        "还没有填写 AI 语义说明";
      return `
        <button
          class="description-album-item${isActive ? " is-active" : ""}${album.description ? " has-description" : ""}"
          type="button"
          role="option"
          draggable="true"
          aria-selected="${isActive}"
          data-album-name="${escapeAttr(album.name)}"
        >
          <span class="description-album-status" aria-hidden="true"></span>
          <span class="description-album-copy">
            <strong>${escapeHtml(album.name)}</strong>
            <small>${escapeHtml(description)}</small>
          </span>
        </button>
      `;
    })
    .join("");
}

function applyAlbumOrderByNames(albumNames) {
  const nameToAlbum = new Map(state.albums.map((album) => [album.name, album]));
  const albumIds = albumNames
    .map((name) => nameToAlbum.get(name)?.id || name)
    .filter(Boolean);
  applyAlbumOrderByIds(albumIds);
}

function normalizeAlbumOrderValues(values, albums = state.albums) {
  const idToAlbum = new Map(albums.map((album) => [album.id || album.name, album]));
  const nameToAlbum = new Map(albums.map((album) => [album.name, album]));
  const normalized = [];
  const seen = new Set();
  for (const value of values || []) {
    const cleanValue = String(value || "").trim();
    const album = idToAlbum.get(cleanValue) || nameToAlbum.get(cleanValue);
    const albumId = album?.id || album?.name || "";
    if (albumId && !seen.has(albumId)) {
      normalized.push(albumId);
      seen.add(albumId);
    }
  }
  for (const album of albums) {
    const albumId = album.id || album.name;
    if (albumId && !seen.has(albumId)) {
      normalized.push(albumId);
      seen.add(albumId);
    }
  }
  return normalized;
}

function albumOrdersEqual(first, second) {
  if (first.length !== second.length) return false;
  return first.every((value, index) => value === second[index]);
}

function readLocalAlbumOrder() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ALBUM_ORDER_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.map((item) => String(item || "").trim()).filter(Boolean) : [];
  } catch (error) {
    return [];
  }
}

function saveLocalAlbumOrder(albumIds = state.albums.map((album) => album.id || album.name)) {
  const normalized = normalizeAlbumOrderValues(albumIds);
  try {
    localStorage.setItem(ALBUM_ORDER_STORAGE_KEY, JSON.stringify(normalized));
  } catch (error) {
    // Local order is a resilience cache; backend persistence remains authoritative.
  }
  return normalized;
}

function sortAlbumDescriptionsByAlbums() {
  const rankById = new Map(
    state.albums.map((album, index) => [album.id || album.name, index])
  );
  const rankByName = new Map(
    state.albums.map((album, index) => [album.name, index])
  );
  state.albumDescriptions = [...state.albumDescriptions].sort((first, second) => {
    const firstRank = rankById.get(first.id || first.name) ?? rankByName.get(first.name) ?? Number.MAX_SAFE_INTEGER;
    const secondRank = rankById.get(second.id || second.name) ?? rankByName.get(second.name) ?? Number.MAX_SAFE_INTEGER;
    return firstRank - secondRank || first.name.localeCompare(second.name, "zh-Hans-CN");
  });
}

function applyAlbumOrderByIds(albumIds) {
  const normalizedIds = normalizeAlbumOrderValues(albumIds);
  const rankById = new Map(normalizedIds.map((id, index) => [id, index]));
  const rankForAlbum = (album) =>
    rankById.get(album.id || album.name) ?? rankById.get(album.name) ?? Number.MAX_SAFE_INTEGER;
  state.albums = [...state.albums].sort(
    (first, second) =>
      rankForAlbum(first) - rankForAlbum(second) ||
      first.name.localeCompare(second.name, "zh-Hans-CN")
  );
  sortAlbumDescriptionsByAlbums();
  populateAlbumSelects();
}

async function persistAlbumOrder({ quiet = false } = {}) {
  const albumIds = saveLocalAlbumOrder();
  const albumNames = state.albums.map((album) => album.name).filter(Boolean);
  try {
    const data = await requestJson("/api/albums/order", {
      method: "POST",
      body: JSON.stringify({ album_ids: albumIds, album_names: albumNames }),
    });
    if (Array.isArray(data.albums)) {
      state.albums = data.albums;
      saveLocalAlbumOrder(data.order || data.albums.map((album) => album.id || album.name));
      populateAlbumSelects();
      if (quiet) return;
    }
    setMessage(data.message || "专辑顺序已保存。", "success");
  } catch (error) {
    setMessage(`专辑排序保存失败：${error.message}`, "error");
    return;
    await loadAlbums();
    await loadAlbumDescriptions();
  }
}

function moveAlbumValueTo(sourceValue, targetValue, { after = false } = {}) {
  if (!sourceValue || !targetValue || sourceValue === targetValue) return;
  const albumIds = state.albums.map((album) => album.id || album.name);
  const sourceIndex = albumIds.indexOf(sourceValue);
  if (sourceIndex < 0) return;
  albumIds.splice(sourceIndex, 1);
  const targetIndex = albumIds.indexOf(targetValue);
  const insertIndex = targetIndex < 0
    ? albumIds.length
    : targetIndex + (after ? 1 : 0);
  albumIds.splice(insertIndex, 0, sourceValue);
  applyAlbumOrderByIds(albumIds);
  renderAlbumDescriptionList();
  updateDescriptionEditor();
  persistAlbumOrder();
}

function moveAlbumTo(sourceName, targetName, { after = false } = {}) {
  if (!sourceName || !targetName || sourceName === targetName) return;
  const albumNames = state.albumDescriptions.map((album) => album.name);
  const sourceIndex = albumNames.indexOf(sourceName);
  if (sourceIndex < 0) return;
  albumNames.splice(sourceIndex, 1);
  const targetIndex = albumNames.indexOf(targetName);
  const insertIndex = targetIndex < 0
    ? albumNames.length
    : targetIndex + (after ? 1 : 0);
  albumNames.splice(insertIndex, 0, sourceName);
  applyAlbumOrderByNames(albumNames);
  renderAlbumDescriptionList();
  updateDescriptionEditor();
  persistAlbumOrder();
}

function clearAlbumPickerDragState() {
  state.draggedAlbumPickerValue = "";
  window.setTimeout(() => {
    state.albumPickerDragging = false;
  }, 80);
  state.albumPickers.forEach((picker) => {
    picker.menu
      .querySelectorAll(".album-picker-option")
      .forEach((item) => {
        item.classList.remove(
          "is-dragging",
          "is-drag-over",
          "is-drop-before",
          "is-drop-after"
        );
      });
  });
}

function clearAlbumDragState() {
  state.draggedAlbumName = "";
  el.descriptionAlbumList
    .querySelectorAll(".description-album-item")
    .forEach((item) => {
      item.classList.remove(
        "is-dragging",
        "is-drag-over",
        "is-drop-before",
        "is-drop-after"
      );
    });
}

function getDescriptionPartsFromEditor() {
  return {
    include: el.descriptionIncludeTextarea.value,
    exclude: el.descriptionExcludeTextarea.value,
    difference: el.descriptionDifferenceTextarea.value,
  };
}

function getDescriptionTextareas() {
  return [
    el.descriptionIncludeTextarea,
    el.descriptionExcludeTextarea,
    el.descriptionDifferenceTextarea,
  ];
}

function updateDescriptionMetrics(parts = getDescriptionPartsFromEditor()) {
  const description = composeAlbumDescription(parts);
  const completedSections = Object.values(parts).filter((value) =>
    Boolean(String(value || "").trim())
  ).length;
  const isOverLimit = description.length > MAX_ALBUM_DESCRIPTION_LENGTH;
  el.descriptionSectionProgress.textContent = `已填写 ${completedSections}/3 项`;
  el.descriptionCharacterCount.textContent = description.length;
  el.descriptionHint.classList.toggle("is-over-limit", isOverLimit);
  return { description, completedSections, isOverLimit };
}

function updateDescriptionEditor() {
  const album = getActiveAlbumDescription();
  const hasAlbum = Boolean(album);
  const savedDescription = album?.description || "";
  const parts = parseAlbumDescription(savedDescription);
  el.descriptionAlbumName.textContent = album?.name || "请选择专辑";
  el.descriptionAlbumDomain.textContent = album?.domain || "";
  el.descriptionIncludeTextarea.value = parts.include;
  el.descriptionExcludeTextarea.value = parts.exclude;
  el.descriptionDifferenceTextarea.value = parts.difference;
  getDescriptionTextareas().forEach((textarea) => {
    textarea.disabled = !hasAlbum || state.descriptionBusy;
  });
  updateDescriptionMetrics(parts);
  el.descriptionSaveState.textContent = savedDescription ? "已保存" : "尚未填写";
  el.descriptionSaveState.classList.toggle("is-saved", Boolean(savedDescription));
  el.descriptionSaveState.classList.remove("is-dirty");
  el.saveDescriptionButton.disabled = true;
  el.clearDescriptionButton.disabled =
    !hasAlbum || !savedDescription || state.descriptionBusy;
}

function selectDescriptionDomain(domainName) {
  const cleanDomain = String(domainName || "");
  if (
    cleanDomain &&
    !ALBUM_DOMAINS.some((domain) => domain.name === cleanDomain)
  ) {
    return;
  }
  state.descriptionDomain = cleanDomain;
  el.descriptionSearchInput.value = "";
  const firstMatch = state.albumDescriptions.find(
    (album) => !cleanDomain || album.domain === cleanDomain
  );
  if (
    !getActiveAlbumDescription() ||
    (cleanDomain && getActiveAlbumDescription()?.domain !== cleanDomain)
  ) {
    state.activeDescriptionAlbum = firstMatch?.name || "";
  }
  renderAlbumDescriptionList();
  updateDescriptionEditor();
}

function selectDescriptionAlbum(albumName) {
  if (!state.albumDescriptions.some((album) => album.name === albumName)) return;
  state.activeDescriptionAlbum = albumName;
  renderAlbumDescriptionList();
  updateDescriptionEditor();
}

function handleDescriptionDraft() {
  const album = getActiveAlbumDescription();
  const metrics = updateDescriptionMetrics();
  const normalizedSavedDescription = composeAlbumDescription(
    parseAlbumDescription(album?.description || "")
  );
  const isDirty =
    Boolean(album) && metrics.description !== normalizedSavedDescription;
  el.descriptionSaveState.textContent = isDirty
    ? metrics.isOverLimit
      ? "内容超过上限"
      : "有未保存修改"
    : normalizedSavedDescription
      ? "已保存"
      : "尚未填写";
  el.descriptionSaveState.classList.toggle("is-dirty", isDirty);
  el.descriptionSaveState.classList.toggle(
    "is-saved",
    !isDirty && Boolean(normalizedSavedDescription)
  );
  el.saveDescriptionButton.disabled =
    state.descriptionBusy ||
    !isDirty ||
    !metrics.description ||
    metrics.isOverLimit;
}

function setDescriptionBusy(isBusy) {
  state.descriptionBusy = isBusy;
  el.albumDescriptionPanel.setAttribute("aria-busy", String(isBusy));
  getDescriptionTextareas().forEach((textarea) => {
    textarea.disabled = isBusy || !getActiveAlbumDescription();
  });
  if (isBusy) {
    el.saveDescriptionButton.disabled = true;
    el.clearDescriptionButton.disabled = true;
  } else {
    handleDescriptionDraft();
    el.clearDescriptionButton.disabled = !getActiveAlbumDescription()?.description;
  }
}

function applySavedAlbumDescription(updatedAlbum) {
  const index = state.albumDescriptions.findIndex(
    (album) => album.name === updatedAlbum.name
  );
  if (index >= 0) {
    state.albumDescriptions[index] = {
      ...state.albumDescriptions[index],
      ...updatedAlbum,
    };
  }
  renderAlbumDescriptionList();
  updateDescriptionEditor();
}

async function saveAlbumDescription({ clear = false } = {}) {
  const album = getActiveAlbumDescription();
  if (!album || state.descriptionBusy) return;
  const description = clear
    ? ""
    : composeAlbumDescription(getDescriptionPartsFromEditor());
  if (!clear && !description) {
    setMessage("专辑说明不能为空；如需删除现有说明，请使用“清空说明”。", "error");
    return;
  }
  if (description.length > MAX_ALBUM_DESCRIPTION_LENGTH) {
    setMessage(
      `专辑说明合计不能超过 ${MAX_ALBUM_DESCRIPTION_LENGTH} 个字符。`,
      "error"
    );
    return;
  }
  if (
    clear &&
    !window.confirm(
      `确定清空「${album.name}」的 AI 专辑说明吗？\n\n清空后，AI 分类将不再获得该专辑的语义参考。`
    )
  ) {
    return;
  }

  setDescriptionBusy(true);
  el.descriptionSaveState.textContent = clear ? "正在清空..." : "正在保存...";
  try {
    const data = await requestJson("/api/album-descriptions", {
      method: "POST",
      body: JSON.stringify({
        album_name: album.name,
        description,
      }),
    });
    applySavedAlbumDescription(data.album);
    setMessage(data.message || "AI 专辑说明已更新。", "success");
  } catch (error) {
    setMessage(error.message, "error");
    el.descriptionSaveState.textContent = "保存失败";
    el.descriptionSaveState.classList.add("is-dirty");
  } finally {
    setDescriptionBusy(false);
  }
}

async function loadAlbumDescriptions() {
  const data = await requestJson("/api/album-descriptions");
  state.albumDescriptions = data.albums || [];
  sortAlbumDescriptionsByAlbums();
  const activeStillExists = state.albumDescriptions.some(
    (album) => album.name === state.activeDescriptionAlbum
  );
  if (!activeStillExists) {
    state.activeDescriptionAlbum =
      state.albumDescriptions.find((album) => !album.description)?.name ||
      state.albumDescriptions[0]?.name ||
      "";
  }
  if (state.descriptionDomain === null) {
    state.descriptionDomain = getActiveAlbumDescription()?.domain || "";
  }
  renderAlbumDescriptionList();
  updateDescriptionEditor();
}

function updateResultMeta() {
  const moreText = state.hasMore ? "，下滑继续加载更多" : "";
  el.resultMeta.textContent = `显示 ${state.notes.length} 篇，扫描 ${state.scanned} 条${moreText}`;
  if (!el.loadMoreStatus) return;
  if (state.loading && state.nextCursor) {
    el.loadMoreStatus.textContent = "正在加载更多...";
  } else if (state.hasMore) {
    el.loadMoreStatus.textContent = "下滑继续加载更多";
  } else if (state.notes.length > 0) {
    el.loadMoreStatus.textContent = "已加载当前条件下的全部结果";
  } else {
    el.loadMoreStatus.textContent = "";
  }
}

async function loadNotes({ append = false } = {}) {
  if (state.loading) return;
  state.loading = true;
  let failed = false;
  if (!append) {
    state.nextCursor = "";
    state.hasMore = false;
    state.scanned = 0;
    el.searchButton.disabled = true;
    el.refreshButton.disabled = true;
    el.resultMeta.textContent = "正在查询...";
    if (el.loadMoreStatus) el.loadMoreStatus.textContent = "";
    setMessage("");
  } else {
    updateResultMeta();
  }

  try {
    const data = await requestJson(`/api/notes?${queryParams({ cursor: append ? state.nextCursor : "" })}`);
    const incomingNotes = data.notes || [];
    if (append) {
      const existingIds = new Set(state.notes.map((note) => note.id));
      state.notes = state.notes.concat(incomingNotes.filter((note) => !existingIds.has(note.id)));
    } else {
      state.notes = incomingNotes;
      state.selectedIds.clear();
    }
    state.nextCursor = data.next_cursor || "";
    state.hasMore = Boolean(data.has_more && state.nextCursor);
    state.scanned += data.scanned || 0;
    renderNotes();
    updateSelection();
    updateResultMeta();
  } catch (error) {
    failed = true;
    if (!append) {
      state.notes = [];
      state.nextCursor = "";
      state.hasMore = false;
      state.scanned = 0;
      renderNotes();
      el.resultMeta.textContent = "查询失败";
    } else if (el.loadMoreStatus) {
      el.loadMoreStatus.textContent = "加载更多失败，请稍后再试";
    }
    setMessage(error.message, "error");
  } finally {
    state.loading = false;
    if (!append) {
      el.searchButton.disabled = false;
      el.refreshButton.disabled = false;
    }
    if (!failed) {
      updateResultMeta();
      scheduleLoadMoreIfNearBottom();
    }
  }
}

function loadMoreNotes() {
  if (state.loading || !state.hasMore || !state.nextCursor) return;
  loadNotes({ append: true });
}

function scheduleLoadMoreIfNearBottom() {
  if (!el.loadMoreSentinel || !state.hasMore) return;
  window.requestAnimationFrame(() => {
    const rect = el.loadMoreSentinel.getBoundingClientRect();
    if (rect.top <= window.innerHeight + 900) {
      loadMoreNotes();
    }
  });
}

function isSelectionInteractiveTarget(target) {
  return Boolean(
    target?.closest?.(
      "a, button, input, select, textarea, label, [contenteditable='true'], .author-copy, .check"
    )
  );
}

function selectionRectFromPoints(startX, startY, currentX, currentY) {
  const left = Math.min(startX, currentX);
  const top = Math.min(startY, currentY);
  const right = Math.max(startX, currentX);
  const bottom = Math.max(startY, currentY);
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

function rectsIntersect(first, second) {
  return !(
    first.right < second.left ||
    first.left > second.right ||
    first.bottom < second.top ||
    first.top > second.bottom
  );
}

function updateSelectionMarquee(rect) {
  if (!el.selectionMarquee) return;
  el.selectionMarquee.style.left = `${rect.left}px`;
  el.selectionMarquee.style.top = `${rect.top}px`;
  el.selectionMarquee.style.width = `${rect.width}px`;
  el.selectionMarquee.style.height = `${rect.height}px`;
}

function syncRenderedSelection() {
  el.notesGrid.querySelectorAll(".card").forEach((cardEl) => {
    const pageId = cardEl.dataset.pageId;
    const checkbox = cardEl.querySelector(".check");
    const isSelected = state.selectedIds.has(pageId);
    cardEl.classList.toggle("is-selected", isSelected);
    if (checkbox) checkbox.checked = isSelected;
  });
  updateSelection();
}

function getMarqueeHitIds(rect) {
  const hitIds = [];
  el.notesGrid.querySelectorAll(".card").forEach((cardEl) => {
    const pageId = cardEl.dataset.pageId;
    if (!pageId) return;
    const cardRect = cardEl.getBoundingClientRect();
    if (rectsIntersect(rect, cardRect)) hitIds.push(pageId);
  });
  return hitIds;
}

function applyDragSelection() {
  const drag = state.dragSelect;
  if (!drag?.active) return;

  const rect = selectionRectFromPoints(
    drag.startX,
    drag.startY,
    drag.currentX,
    drag.currentY
  );
  updateSelectionMarquee(rect);

  const nextSelectedIds =
    drag.mode === "add" ? new Set(drag.baseSelectedIds) : new Set();
  getMarqueeHitIds(rect).forEach((pageId) => nextSelectedIds.add(pageId));
  state.selectedIds = nextSelectedIds;
  syncRenderedSelection();
}

function stopDragSelectionAutoScroll() {
  const drag = state.dragSelect;
  if (!drag?.autoScrollFrame) return;
  cancelAnimationFrame(drag.autoScrollFrame);
  drag.autoScrollFrame = 0;
}

function startDragSelectionAutoScroll() {
  const drag = state.dragSelect;
  if (!drag || drag.autoScrollFrame) return;

  const tick = () => {
    const currentDrag = state.dragSelect;
    if (!currentDrag?.active) return;

    let deltaY = 0;
    if (currentDrag.currentY < DRAG_SELECT_AUTO_SCROLL_EDGE) {
      deltaY = -Math.ceil(
        ((DRAG_SELECT_AUTO_SCROLL_EDGE - currentDrag.currentY) /
          DRAG_SELECT_AUTO_SCROLL_EDGE) *
          DRAG_SELECT_AUTO_SCROLL_MAX_SPEED
      );
    } else if (
      currentDrag.currentY >
      window.innerHeight - DRAG_SELECT_AUTO_SCROLL_EDGE
    ) {
      deltaY = Math.ceil(
        ((currentDrag.currentY - (window.innerHeight - DRAG_SELECT_AUTO_SCROLL_EDGE)) /
          DRAG_SELECT_AUTO_SCROLL_EDGE) *
          DRAG_SELECT_AUTO_SCROLL_MAX_SPEED
      );
    }

    if (deltaY) {
      window.scrollBy(0, deltaY);
      applyDragSelection();
      scheduleLoadMoreIfNearBottom();
    }
    currentDrag.autoScrollFrame = requestAnimationFrame(tick);
  };

  drag.autoScrollFrame = requestAnimationFrame(tick);
}

function finishDragSelection({ cancelled = false } = {}) {
  const drag = state.dragSelect;
  if (!drag) return;

  const wasActive = drag.active;
  if (drag.active && drag.pointerId != null) {
    try {
      el.notesGrid.releasePointerCapture?.(drag.pointerId);
    } catch (error) {
      // 指针已经释放时会抛错，忽略即可
    }
  }
  stopDragSelectionAutoScroll();
  document.body.classList.remove("is-drag-selecting");
  el.selectionMarquee?.classList.remove("is-visible");
  state.dragSelect = null;

  if (cancelled && wasActive) {
    state.selectedIds = new Set(drag.baseSelectedIds);
    syncRenderedSelection();
  }

  if (wasActive) {
    state.suppressNextCardClick = true;
    window.setTimeout(() => {
      state.suppressNextCardClick = false;
    }, 0);
  }
}

function handleNotesGridPointerDown(event) {
  if (
    event.button !== 0 ||
    state.batchBusy ||
    state.notes.length === 0 ||
    isSelectionInteractiveTarget(event.target)
  ) {
    return;
  }

  state.dragSelect = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    currentX: event.clientX,
    currentY: event.clientY,
    active: false,
    mode: event.ctrlKey || event.metaKey || event.shiftKey ? "add" : "replace",
    baseSelectedIds: new Set(state.selectedIds),
    autoScrollFrame: 0,
  };
  // 注意：这里不能立刻 setPointerCapture。捕获后 pointerup/click 会被重定向到网格元素，
  // 卡片内部的点击（双击标题、标签 ×、专辑胶囊、拆图按钮…）就全都收不到了。
  // 真正的拖拽开始（超过阈值）时再捕获。
}

function handleDragSelectionPointerMove(event) {
  const drag = state.dragSelect;
  if (!drag || event.pointerId !== drag.pointerId) return;

  drag.currentX = event.clientX;
  drag.currentY = event.clientY;

  const distance = Math.hypot(drag.currentX - drag.startX, drag.currentY - drag.startY);
  if (!drag.active && distance < DRAG_SELECT_THRESHOLD) return;

  if (!drag.active) {
    drag.active = true;
    el.notesGrid.setPointerCapture?.(event.pointerId);
    document.body.classList.add("is-drag-selecting");
    el.selectionMarquee?.classList.add("is-visible");
    startDragSelectionAutoScroll();
  }

  event.preventDefault();
  applyDragSelection();
}

function handleDragSelectionPointerUp(event) {
  const drag = state.dragSelect;
  if (!drag || event.pointerId !== drag.pointerId) return;

  drag.currentX = event.clientX;
  drag.currentY = event.clientY;
  if (drag.active) applyDragSelection();
  finishDragSelection();
}

function handleDragSelectionCancel(event) {
  const drag = state.dragSelect;
  if (drag && event.pointerId !== drag.pointerId) return;
  finishDragSelection({ cancelled: true });
}

function renderNotes() {
  el.notesGrid.innerHTML = state.notes.map(renderCard).join("");
  el.emptyState.classList.toggle("is-visible", state.notes.length === 0);

  el.notesGrid.querySelectorAll(".card").forEach((cardEl) => {
    const pageId = cardEl.dataset.pageId;
    const checkbox = cardEl.querySelector(".check");
    if (!checkbox) return;
    checkbox.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleSelection(pageId, cardEl, checkbox);
    });
    cardEl.querySelector(".cover")?.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      event.stopPropagation();
      showContextMenu(pageId, event.clientX, event.clientY);
    });
    cardEl.addEventListener("contextmenu", (event) => {
      if (event.target.closest("a, button, input, select, textarea")) return;
      event.preventDefault();
      event.stopPropagation();
      showContextMenu(pageId, event.clientX, event.clientY);
    });
    cardEl.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.stopPropagation();
      });
    });
    cardEl.querySelector(".author-copy")?.addEventListener("click", (event) => {
      event.stopPropagation();
      event.preventDefault();
      if (event.shiftKey) {
        copyAuthorName(event.currentTarget);
        return;
      }
      openAuthorProfile(event.currentTarget);
    });


    cardEl.querySelector(".split-images-button")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openImagePicker(pageId);
    });
    cardEl.querySelector(".title")?.addEventListener("dblclick", (event) => {
      event.preventDefault();
      event.stopPropagation();
      startTitleEdit(cardEl, pageId);
    });
    cardEl.querySelectorAll(".tag-editable").forEach((chip) => {
      chip.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (state.tagRemoveModePageId === pageId) {
          toggleTagRemoveSelection(pageId, chip.dataset.tag || "");
        }
      });
    });
    cardEl.querySelector(".tag-tool-add")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const value = window.prompt("输入要添加的标签（多个用逗号分隔）");
      if (!value) return;
      const tags = value.split(/[,，、\s]+/).map((item) => item.trim()).filter(Boolean);
      tags.reduce(
        (chain, tag) => chain.then(() => updateNoteTag(pageId, "add", tag)),
        Promise.resolve()
      );
    });
    cardEl.querySelector(".tag-tool-remove")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleTagRemoveMode(pageId);
    });
    cardEl.querySelectorAll(".album-chip").forEach((chip) => {
      chip.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (state.albumRemoveModePageId === pageId) {
          toggleAlbumRemoveSelection(pageId, chip.dataset.album || "");
          return;
        }
        openAlbumPicker(pageId, chip, "move", { x: event.clientX, y: event.clientY });
      });
    });
    cardEl.querySelector(".album-tool-add")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      state.albumRemoveModePageId = null;
      state.albumRemoveSelection = new Set();
      renderNotes();
      openAlbumPicker(pageId, event.currentTarget, "append", { x: event.clientX, y: event.clientY });
    });
    cardEl.querySelector(".album-tool-remove")?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleAlbumRemoveMode(pageId);
    });
    cardEl.addEventListener("click", (event) => {
      if (state.suppressNextCardClick) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      hideContextMenu();
      toggleSelection(pageId, cardEl, checkbox);
    });
  });
}

// ------------------------------------------------- 卡片内联编辑
function startTitleEdit(cardEl, pageId) {
  const titleEl = cardEl.querySelector(".title");
  if (!titleEl || cardEl.querySelector(".title-edit-input")) return;
  const original = titleEl.textContent || "";
  const input = document.createElement("input");
  input.className = "title-edit-input";
  input.type = "text";
  input.value = original;
  input.maxLength = 200;
  titleEl.replaceWith(input);
  input.focus();
  input.select();

  let finished = false;
  const finish = async (save) => {
    if (finished) return;
    finished = true;
    const value = input.value.trim();
    if (!save || !value || value === original) {
      renderNotes();
      return;
    }
    try {
      await requestJson("/api/notes/title", {
        method: "POST",
        body: JSON.stringify({ page_id: pageId, title: value }),
      });
      const note = state.notes.find((item) => item.id === pageId);
      if (note) note.title = value;
      setMessage("标题已更新。", "success");
    } catch (error) {
      setMessage(error.message || "标题更新失败。", "error");
    }
    renderNotes();
  };

  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter") finish(true);
    else if (event.key === "Escape") finish(false);
  });
  input.addEventListener("blur", () => finish(true));
  input.addEventListener("click", (event) => event.stopPropagation());
}

function toggleTagRemoveMode(pageId) {
  if (state.tagRemoveModePageId === pageId) {
    const picked = Array.from(state.tagRemoveSelection || []);
    if (picked.length) {
      removeTagsFromNote(pageId, picked);
      return;
    }
    state.tagRemoveModePageId = null;
    state.tagRemoveSelection = new Set();
    renderNotes();
    setMessage("已退出标签删除模式。", "");
    return;
  }
  state.tagRemoveModePageId = pageId;
  state.tagRemoveSelection = new Set();
  state.albumRemoveModePageId = null;
  state.albumRemoveSelection = new Set();
  renderNotes();
  setMessage("点标签选中（变红），再点 － 删除；删除的标签会进回收站。", "");
}

function toggleTagRemoveSelection(pageId, tag) {
  const name = String(tag || "").trim();
  if (!name || state.tagRemoveModePageId !== pageId) return;
  if (state.tagRemoveSelection.has(name)) {
    state.tagRemoveSelection.delete(name);
  } else {
    state.tagRemoveSelection.add(name);
  }
  renderNotes();
}

async function removeTagsFromNote(pageId, tagNames) {
  const names = Array.from(tagNames || []).filter(Boolean);
  if (!names.length) return;
  try {
    for (const tag of names) {
      await requestJson("/api/notes/tags", {
        method: "POST",
        body: JSON.stringify({ page_id: pageId, action: "remove", tag }),
      });
    }
    const note = state.notes.find((item) => item.id === pageId);
    if (note) {
      const current = splitTags(note.tags);
      note.tags = current.filter((tag) => !names.includes(tag)).join(",");
    }
    state.tagRemoveModePageId = null;
    state.tagRemoveSelection = new Set();
    setMessage(`已移除 ${names.length} 个标签（可在回收站恢复）：${names.join("、")}`, "success");
    renderNotes();
  } catch (error) {
    setMessage(error.message || "删除标签失败。", "error");
  }
}

async function updateNoteTag(pageId, action, tag) {
  const name = String(tag || "").trim();
  if (!name) return;
  try {
    const result = await requestJson("/api/notes/tags", {
      method: "POST",
      body: JSON.stringify({ page_id: pageId, action, tag: name }),
    });
    const note = state.notes.find((item) => item.id === pageId);
    if (note && Array.isArray(result.tags)) note.tags = result.tags.join(",");
    setMessage(result.message || "标签已更新。", "success");
    renderNotes();
  } catch (error) {
    setMessage(error.message || "标签更新失败。", "error");
  }
}

let albumPickerElement = null;

function isInsideAlbumPicker(target) {
  return Boolean(albumPickerElement && target && albumPickerElement.contains(target));
}

function handleAlbumPickerOutsideClick(event) {
  // 点菜单内部（选择专辑、滚动条）不算“点外面”
  if (isInsideAlbumPicker(event.target)) return;
  closeAlbumPicker();
}

function handleAlbumPickerScroll(event) {
  // 菜单自己滚动时不关闭；只有页面/网格滚动才关闭
  if (isInsideAlbumPicker(event.target)) return;
  closeAlbumPicker();
}

function closeAlbumPicker() {
  if (!albumPickerElement) return;
  albumPickerElement.remove();
  albumPickerElement = null;
  document.removeEventListener("click", handleAlbumPickerOutsideClick, true);
  window.removeEventListener("resize", closeAlbumPicker);
  window.removeEventListener("scroll", handleAlbumPickerScroll, true);
}

function openAlbumPicker(pageId, anchor, mode = "move", point = null) {
  closeAlbumPicker();
  const albums = (state.albums || []).map((album) => album.name || album).filter(Boolean);
  if (!albums.length) {
    setMessage("还没有可用专辑。", "error");
    return;
  }
  const menu = document.createElement("div");
  menu.className = "note-album-menu";
  menu.innerHTML = albums
    .map((name) => `<button type="button" data-album="${escapeAttr(name)}">${escapeHtml(name)}</button>`)
    .join("");
  document.body.appendChild(menu);
  albumPickerElement = menu;

  // 优先贴着鼠标点击的位置弹出，空间不够时向内收
  const menuRect = menu.getBoundingClientRect();
  const anchorRect = anchor?.getBoundingClientRect?.();
  const originX = point?.x ?? anchorRect?.left ?? 12;
  const originY = point?.y ?? (anchorRect ? anchorRect.bottom : 12);
  let left = originX;
  let top = originY + 6;
  if (left + menuRect.width > window.innerWidth - 12) {
    left = Math.max(12, window.innerWidth - menuRect.width - 12);
  }
  if (top + menuRect.height > window.innerHeight - 12) {
    top = Math.max(12, originY - menuRect.height - 6);
  }
  menu.style.left = `${Math.max(12, left)}px`;
  menu.style.top = `${Math.max(12, top)}px`;

  menu.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-album]");
    if (!button) return;
    const albumName = button.dataset.album;
    closeAlbumPicker();
    if (mode === "append") {
      await addNoteToAlbum(pageId, albumName);
    } else {
      await moveNoteToAlbum(pageId, albumName);
    }
  });

  window.setTimeout(() => {
    document.addEventListener("click", handleAlbumPickerOutsideClick, true);
    window.addEventListener("resize", closeAlbumPicker);
    window.addEventListener("scroll", handleAlbumPickerScroll, true);
  }, 0);
}

function toggleAlbumRemoveMode(pageId) {
  closeAlbumPicker();
  if (state.albumRemoveModePageId === pageId) {
    const picked = Array.from(state.albumRemoveSelection || []);
    if (picked.length) {
      removeAlbumsFromNote(pageId, picked);
      return;
    }
    state.albumRemoveModePageId = null;
    state.albumRemoveSelection = new Set();
    renderNotes();
    setMessage("已退出移除模式。", "");
    return;
  }
  state.albumRemoveModePageId = pageId;
  state.albumRemoveSelection = new Set();
  renderNotes();
  setMessage("点专辑选中（变红），再点 － 删除。", "");
}

function toggleAlbumRemoveSelection(pageId, albumName) {
  const name = String(albumName || "").trim();
  if (!name) return;
  if (state.albumRemoveModePageId !== pageId) return;
  if (state.albumRemoveSelection.has(name)) {
    state.albumRemoveSelection.delete(name);
  } else {
    state.albumRemoveSelection.add(name);
  }
  renderNotes();
}

async function removeAlbumsFromNote(pageId, albumNames) {
  const names = Array.from(albumNames || []).filter(Boolean);
  if (!names.length) return;
  try {
    for (const name of names) {
      await requestJson("/api/notes/add-to-album", {
        method: "POST",
        body: JSON.stringify({ page_ids: [pageId], album_name: name, mode: "remove" }),
      });
    }
    const note = state.notes.find((item) => item.id === pageId);
    if (note) note.albums = (note.albums || []).filter((item) => !names.includes(item));
    state.albumRemoveModePageId = null;
    state.albumRemoveSelection = new Set();
    setMessage(`已移除 ${names.length} 个专辑：${names.join("、")}`, "success");
    renderNotes();
  } catch (error) {
    setMessage(error.message || "移除专辑失败。", "error");
  }
}

async function addNoteToAlbum(pageId, albumName) {
  try {
    const result = await requestJson("/api/notes/add-to-album", {
      method: "POST",
      body: JSON.stringify({ page_ids: [pageId], album_name: albumName, mode: "append" }),
    });
    const note = state.notes.find((item) => item.id === pageId);
    if (note) {
      note.albums = Array.from(new Set([...(note.albums || []), albumName]));
    }
    setMessage(result?.message || `已添加专辑：${albumName}`, "success");
    renderNotes();
  } catch (error) {
    setMessage(error.message || "添加专辑失败。", "error");
  }
}

async function removeNoteFromAlbum(pageId, albumName) {
  if (!albumName) return;
  try {
    const result = await requestJson("/api/notes/add-to-album", {
      method: "POST",
      body: JSON.stringify({ page_ids: [pageId], album_name: albumName, mode: "remove" }),
    });
    const note = state.notes.find((item) => item.id === pageId);
    if (note) {
      note.albums = (note.albums || []).filter((item) => item !== albumName);
    }
    setMessage(result?.message || `已移除专辑：${albumName}`, "success");
    renderNotes();
  } catch (error) {
    setMessage(error.message || "移除专辑失败。", "error");
  }
}

async function moveNoteToAlbum(pageId, albumName) {
  try {
    const result = await requestJson("/api/notes/add-to-album", {
      method: "POST",
      body: JSON.stringify({ page_ids: [pageId], album_name: albumName, mode: "move" }),
    });
    const note = state.notes.find((item) => item.id === pageId);
    if (note) note.albums = [albumName];
    setMessage(`已移到专辑：${albumName}`, "success");
    renderNotes();
    if (result && result.failed) setMessage(result.message || "部分笔记更新失败。", "error");
  } catch (error) {
    setMessage(error.message || "切换专辑失败。", "error");
  }
}

async function writeClipboardText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (error) {
      // Fall back for embedded pages that deny the Clipboard API.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-1000px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied =
    typeof document.execCommand === "function" && document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("浏览器未允许复制");
}

function ensureVideoOverlay() {
  let overlay = document.querySelector("#localVideoOverlay");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "localVideoOverlay";
  overlay.className = "video-overlay";
  overlay.innerHTML = `
    <div class="video-player-box" role="dialog" aria-modal="true">
      <header class="video-player-head">
        <strong id="localVideoTitle">视频</strong>
        <button id="localVideoClose" class="video-player-close" type="button" aria-label="关闭">×</button>
      </header>
      <video id="localVideoPlayer" controls playsinline preload="metadata"></video>
    </div>
  `;
  document.body.appendChild(overlay);
  const close = () => {
    const video = overlay.querySelector("#localVideoPlayer");
    video.pause();
    video.removeAttribute("src");
    video.load();
    overlay.classList.remove("is-open");
    document.body.classList.remove("lightbox-open");
  };
  overlay.querySelector("#localVideoClose").addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  return overlay;
}

function openVideoPlayer(url, title = "视频") {
  if (!url) return;
  const overlay = ensureVideoOverlay();
  overlay.querySelector("#localVideoTitle").textContent = title || "视频";
  const video = overlay.querySelector("#localVideoPlayer");
  video.src = url;
  overlay.classList.add("is-open");
  document.body.classList.add("lightbox-open");
  video.play().catch(() => {});
}

function ensureVideoSplitModal() {
  let overlay = document.querySelector("#videoSplitOverlay");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "videoSplitOverlay";
  overlay.className = "video-split-overlay";
  overlay.innerHTML = `
    <div class="video-split-panel" role="dialog" aria-modal="true">
      <header class="video-split-head">
        <strong id="videoSplitTitle">视频拆分</strong>
        <div class="video-split-head-actions">
          <button id="videoSplitClose" class="materials-btn" type="button">关闭</button>
        </div>
      </header>
      <div class="video-split-body">
        <div class="video-split-left">
          <video id="videoSplitPlayer" controls playsinline preload="metadata"></video>
        </div>
        <div class="video-split-right">
          <div class="video-split-toolbar">
            <button id="videoSplitCapture" class="materials-btn materials-btn-primary" type="button">截取当前帧</button>
            <button id="videoSplitSaveStoryboard" class="materials-btn" type="button">保存分镜</button>
            <span id="videoSplitHint">播放到想要的画面，点「截取当前帧」，再点「加入拆图」。</span>
          </div>
          <div id="videoSplitFrames" class="video-split-frames">
            <div id="videoSplitCurrent" class="video-split-current"></div>
            <div id="videoSplitGrid" class="video-split-grid"></div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  const close = () => {
    const video = overlay.querySelector("#videoSplitPlayer");
    video.pause();
    overlay.classList.remove("is-open");
    document.body.classList.remove("lightbox-open");
    state.videoSplit = null;
  };
  overlay.querySelector("#videoSplitClose").addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  overlay.querySelector("#videoSplitCapture").addEventListener("click", captureVideoFrame);
  overlay.querySelector("#videoSplitSaveStoryboard").addEventListener("click", saveVideoStoryboard);
  overlay.querySelector("#videoSplitFrames").addEventListener("click", (event) => {
    const select = event.target.closest("[data-frame-select]");
    if (select) {
      state.videoSplit.currentUrl = select.dataset.frameSelect;
      renderVideoSplitFrames();
      return;
    }
    const edit = event.target.closest("[data-shot-edit]");
    if (edit) {
      openShotEditor(edit.dataset.shotEdit);
      return;
    }
    const add = event.target.closest("[data-add-frame]");
    if (add) {
      const frame = state.videoSplit?.frames?.find((item) => item.url === add.dataset.addFrame);
      if (frame) addFrameToPicker(frame);
      return;
    }
    const remove = event.target.closest("[data-remove-frame]");
    if (remove) {
      const url = remove.dataset.removeFrame;
      state.videoSplit.frames = state.videoSplit.frames.filter((item) => item.url !== url);
      if (state.videoSplit.currentUrl === url) state.videoSplit.currentUrl = "";
      renderVideoSplitFrames();
      fetch("/api/videos/frame/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note_url: state.videoSplit.noteUrl, url }),
      }).catch(() => {});
    }
  });
  return overlay;
}

function openVideoSplit(noteUrl, title, videoUrl, pageId = "") {
  if (!noteUrl || !videoUrl) return;
  const overlay = ensureVideoSplitModal();
  state.videoSplit = { noteUrl, title, videoUrl, pageId, frames: [] };
  overlay.querySelector("#videoSplitTitle").textContent = `视频拆分 · ${title || ""}`;
  overlay.querySelector("#videoSplitHint").textContent =
    "播放到想要的画面，点「截取当前帧」，再点「加入拆图」。";
  overlay.querySelector("#videoSplitCurrent").innerHTML = "";
  overlay.querySelector("#videoSplitGrid").innerHTML =
    '<div class="video-split-empty">正在读取已保存的截帧…</div>';
  fetch(`/api/videos/frames?note_url=${encodeURIComponent(noteUrl)}`)
    .then((response) => response.json())
    .then((data) => {
      if (!data.ok) return;
      state.videoSplit.frames = data.frames || [];
      state.videoSplit.currentUrl = (data.frames || [])[0]?.url || "";
      renderVideoSplitFrames();
    })
    .catch(() => {
      renderVideoSplitFrames();
    });
  const video = overlay.querySelector("#videoSplitPlayer");
  video.src = videoUrl;
  overlay.classList.add("is-open");
  document.body.classList.add("lightbox-open");
  video.play().catch(() => {});
}

async function saveVideoStoryboard() {
  const split = state.videoSplit;
  if (!split?.noteUrl) return;
  const overlay = ensureVideoSplitModal();
  const hint = overlay.querySelector("#videoSplitHint");
  const button = overlay.querySelector("#videoSplitSaveStoryboard");
  button.disabled = true;
  hint.textContent = "正在保存分镜到素材库…";
  try {
    const response = await fetch("/api/videos/storyboard/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note_url: split.noteUrl, page_id: split.pageId || "" }),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "保存失败");
    hint.textContent = data.message || "分镜已保存到素材库·视频。";
  } catch (error) {
    hint.textContent = error.message || "保存失败";
  } finally {
    button.disabled = false;
  }
}

async function captureVideoFrame() {
  const split = state.videoSplit;
  if (!split) return;
  const overlay = ensureVideoSplitModal();
  const video = overlay.querySelector("#videoSplitPlayer");
  const button = overlay.querySelector("#videoSplitCapture");
  const hint = overlay.querySelector("#videoSplitHint");
  button.disabled = true;
  hint.textContent = "正在截帧…";
  try {
    const response = await fetch("/api/videos/frame", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note_url: split.noteUrl, seconds: video.currentTime || 0 }),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "截帧失败");
    split.frames.unshift(data.frame);
    split.currentUrl = data.frame.url;
    renderVideoSplitFrames();
    hint.textContent = `已截取 ${Number(data.frame.seconds).toFixed(1)}s 的画面。`;
  } catch (error) {
    hint.textContent = error.message || "截帧失败";
  } finally {
    button.disabled = false;
  }
}

function videoSplitSummary(shot) {
  if (!shot || !shot.index) return "点击设置分镜";
  return `#${shot.index} ${shot.size || ""}${shot.angle ? " · " + shot.angle : ""}${
    shot.move ? " · " + shot.move : ""
  }`;
}

function renderVideoSplitFrames() {
  const overlay = ensureVideoSplitModal();
  const frames = state.videoSplit?.frames || [];
  const currentBox = overlay.querySelector("#videoSplitCurrent");
  const grid = overlay.querySelector("#videoSplitGrid");
  if (!frames.length) {
    state.videoSplit.currentUrl = "";
    currentBox.innerHTML = "";
    grid.innerHTML = '<div class="video-split-empty">还没有截帧，播放后点「截取当前帧」。</div>';
    return;
  }
  let current = frames.find((frame) => frame.url === state.videoSplit.currentUrl);
  if (!current) current = frames[0];
  state.videoSplit.currentUrl = current.url;
  const shot = current.shot || {};
  const note = shot.note
    ? `<span class="video-split-frame-note">${escapeHtml(shot.note)}</span>`
    : "";
  currentBox.innerHTML = `
    <img class="video-split-current-img" src="${escapeAttr(current.url)}" alt="当前帧" />
    <button class="video-split-frame-meta" type="button" data-shot-edit="${escapeAttr(
      current.url
    )}" title="点击设置分镜">
      <span class="video-split-frame-time">当前帧 · ${Number(current.seconds).toFixed(1)}s</span>
      <span class="video-split-frame-shot">${escapeHtml(videoSplitSummary(shot))}</span>
      ${note}
    </button>
    <div class="video-split-frame-actions">
      <button class="materials-btn" type="button" data-shot-edit="${escapeAttr(current.url)}">分镜</button>
      <button class="materials-btn materials-btn-primary" type="button" data-add-frame="${escapeAttr(
        current.url
      )}">加入拆图</button>
      <button class="materials-btn materials-btn-danger" type="button" data-remove-frame="${escapeAttr(
        current.url
      )}">删除</button>
    </div>
  `;
  const ordered = [...frames].sort((a, b) => {
    const ai = Number(a.shot?.index) || 0;
    const bi = Number(b.shot?.index) || 0;
    if (ai && bi) return ai - bi;
    if (ai) return -1;
    if (bi) return 1;
    return (Number(a.seconds) || 0) - (Number(b.seconds) || 0);
  });
  grid.innerHTML = ordered
    .map((frame) => {
      const index = Number(frame.shot?.index) || 0;
      const label = index ? `#${index} · ${Number(frame.seconds).toFixed(1)}s` : `${Number(frame.seconds).toFixed(1)}s`;
      return `
        <button class="video-split-thumb${
          frame.url === current.url ? " is-current" : ""
        }" type="button" data-frame-select="${escapeAttr(frame.url)}" title="${escapeHtml(
        `${label} · ${videoSplitSummary(frame.shot)}`
      )}">
          <img src="${escapeAttr(frame.url)}" alt="" loading="lazy" />
          <span>${escapeHtml(label)}</span>
        </button>
      `;
    })
    .join("");
}
function addFrameToPicker(frame) {
  if (!frame?.url) return;
  const nextIndex =
    Math.max(0, ...(state.imagePickerImages || []).map((item) => Number(item.index) || 0)) + 1;
  const image = {
    index: nextIndex,
    source_url: frame.url,
    local_url: frame.url,
    captured_from_video: true,
    captured_seconds: frame.seconds,
    captured_shot: frame.shot || null,
  };
  state.imagePickerImages = [...(state.imagePickerImages || []), image];
  state.selectedImageKeys.add(imageKey(image));
  renderImagePicker();
  setImageMaterialNotice(`已把 ${Number(frame.seconds).toFixed(1)}s 的截帧加入拆图列表，勾选后保存素材。`, "success");
}
const SHOT_SIZES = ["远景", "全景", "中景", "近景", "特写"];
const SHOT_ANGLES = ["平视", "俯拍", "仰拍", "侧拍"];
const SHOT_MOVES = ["固定", "推", "拉", "摇", "移", "跟"];

function ensureShotEditor() {
  let overlay = document.querySelector("#shotEditorOverlay");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "shotEditorOverlay";
  overlay.className = "shot-editor-overlay";
  overlay.innerHTML = `
    <div class="shot-editor-panel" role="dialog" aria-modal="true">
      <strong>设置分镜</strong>
      <label>镜头序号 <input id="shotEditorIndex" type="number" min="1" step="1" /></label>
      <label>景别
        <select id="shotEditorSize">${SHOT_SIZES.map((v) => `<option>${v}</option>`).join("")}</select>
      </label>
      <label>机位
        <select id="shotEditorAngle">${SHOT_ANGLES.map((v) => `<option>${v}</option>`).join("")}</select>
      </label>
      <label>运镜
        <select id="shotEditorMove">${SHOT_MOVES.map((v) => `<option>${v}</option>`).join("")}</select>
      </label>
      <label class="is-note">备注
        <textarea id="shotEditorNote" rows="2" placeholder="这张画面的补充说明"></textarea>
      </label>
      <div class="shot-editor-actions">
        <button id="shotEditorSave" class="materials-btn materials-btn-primary" type="button">保存</button>
        <button id="shotEditorCancel" class="materials-btn" type="button">取消</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.querySelector("#shotEditorCancel").addEventListener("click", () => {
    overlay.classList.remove("is-open");
  });
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) overlay.classList.remove("is-open");
  });
  overlay.querySelector("#shotEditorSave").addEventListener("click", async () => {
    const frame = state.videoSplit?.frames?.find((item) => item.url === overlay.dataset.frameUrl);
    if (!frame) return;
    const shot = {
      index: Math.max(1, parseInt(overlay.querySelector("#shotEditorIndex").value, 10) || 1),
      size: overlay.querySelector("#shotEditorSize").value,
      angle: overlay.querySelector("#shotEditorAngle").value,
      move: overlay.querySelector("#shotEditorMove").value,
      note: overlay.querySelector("#shotEditorNote").value.trim(),
    };
    try {
      const response = await fetch("/api/videos/frame/shot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note_url: state.videoSplit.noteUrl, url: frame.url, shot }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "保存失败");
      frame.shot = shot;
      overlay.classList.remove("is-open");
      renderVideoSplitFrames();
      ensureVideoSplitModal().querySelector("#videoSplitHint").textContent = data.message || "分镜信息已保存。";
    } catch (error) {
      ensureVideoSplitModal().querySelector("#videoSplitHint").textContent = error.message || "保存失败";
    }
  });
  return overlay;
}

function openShotEditor(frameUrl) {
  const frame = state.videoSplit?.frames?.find((item) => item.url === frameUrl);
  if (!frame) return;
  const overlay = ensureShotEditor();
  overlay.dataset.frameUrl = frameUrl;
  const shot = frame.shot || {};
  overlay.querySelector("#shotEditorIndex").value = shot.index || String((state.videoSplit.frames || []).length);
  overlay.querySelector("#shotEditorSize").value = shot.size || "中景";
  overlay.querySelector("#shotEditorAngle").value = shot.angle || "平视";
  overlay.querySelector("#shotEditorMove").value = shot.move || "固定";
  overlay.querySelector("#shotEditorNote").value = shot.note || "";
  overlay.classList.add("is-open");
}
function openAuthorProfile(button) {
  const author = String(button.dataset.author || "").trim();
  const noteUrl = String(button.dataset.noteUrl || "").trim();
  const authorUrl = String(button.dataset.authorUrl || "").trim();
  if (!author) return;
  if (authorUrl) {
    window.open(authorUrl, "_blank", "noopener,noreferrer");
    setMessage(`已打开作者主页：${author}`, "success");
    return;
  }
  const isDouyin = /douyin\.com/i.test(noteUrl);
  const target = isDouyin
    ? `https://www.douyin.com/search/${encodeURIComponent(author)}?type=user`
    : `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(author)}&source=web_explore_feed`;
  window.open(target, "_blank", "noopener,noreferrer");
  setMessage(`该笔记还没存作者主页，已在${isDouyin ? "抖音" : "小红书"}搜索：${author}`, "success");
}

async function copyAuthorName(button) {
  const author = String(button.dataset.author || "").trim();
  if (!author) return;
  const copyState = button.querySelector(".author-copy-state");
  try {
    await writeClipboardText(author);
    button.classList.add("is-copied");
    if (copyState) copyState.textContent = "已复制";
    setMessage(`已复制作者名：${author}`, "success");
    window.setTimeout(() => {
      button.classList.remove("is-copied");
      if (copyState) copyState.textContent = "复制";
    }, 1600);
  } catch (error) {
    setMessage(`复制作者名失败：${error.message}`, "error");
  }
}

function toggleSelection(pageId, cardEl, checkbox) {
  if (!pageId) return;
  if (state.selectedIds.has(pageId)) {
    state.selectedIds.delete(pageId);
    cardEl.classList.remove("is-selected");
    checkbox.checked = false;
  } else {
    state.selectedIds.add(pageId);
    cardEl.classList.add("is-selected");
    checkbox.checked = true;
  }
  updateSelection();
}

function imageKey(image) {
  return image.client_id || image.asset_id || image.source_url || String(image.index || "");
}

function setImagePickerOpen(isOpen) {
  el.imagePickerModal.classList.toggle("is-open", isOpen);
  el.imagePickerModal.setAttribute("aria-hidden", String(!isOpen));
  el.imagePickerBackdrop.classList.toggle("is-visible", isOpen);
  document.body.classList.toggle("album-editor-open", isOpen);
}

function closeImagePicker() {
  if (state.imagePickerBusy) return;
  state.imagePickerNoteId = "";
  state.imagePickerImages = [];
  state.selectedImageKeys = new Set();
  setImagePickerOpen(false);
}

function setImagePickerBusy(isBusy) {
  state.imagePickerBusy = isBusy;
  el.imagePickerModal.setAttribute("aria-busy", String(isBusy));
  el.imagePickerRefresh.disabled = isBusy || !state.imagePickerNoteId;
  el.saveMaterialsButton.disabled = isBusy || state.selectedImageKeys.size === 0;
  setMaterialRatingDisabled(isBusy);
}

function materialRatingValue() {
  return Number(el.materialRatingSelect?.value || 0);
}

function setMaterialRating(value) {
  if (!el.materialRatingSelect || !el.materialRatingStars) return;
  const rating = Math.max(0, Math.min(Number(value) || 0, 5));
  el.materialRatingSelect.value = rating ? String(rating) : "";
  renderMaterialRatingStars(rating);
}

function renderMaterialRatingStars(previewValue = materialRatingValue()) {
  if (!el.materialRatingStars) return;
  const rating = Math.max(0, Math.min(Number(previewValue) || 0, 5));
  el.materialRatingStars.querySelectorAll(".material-rating-star").forEach((button) => {
    const buttonRating = Number(button.dataset.rating || 0);
    button.classList.toggle("is-active", buttonRating <= rating);
    button.setAttribute(
      "aria-checked",
      String(buttonRating === materialRatingValue() && materialRatingValue() > 0)
    );
    button.tabIndex = buttonRating === Math.max(1, materialRatingValue()) ? 0 : -1;
  });
}

function setMaterialRatingDisabled(isDisabled) {
  if (!el.materialRatingStars) return;
  el.materialRatingStars.classList.toggle("is-disabled", isDisabled);
  el.materialRatingStars.querySelectorAll(".material-rating-star").forEach((button) => {
    button.disabled = isDisabled;
  });
}

function bindMaterialRatingStars() {
  if (!el.materialRatingStars) return;
  el.materialRatingStars.addEventListener("click", (event) => {
    const button = event.target.closest(".material-rating-star");
    if (!button || button.disabled) return;
    const nextRating = Number(button.dataset.rating || 0);
    setMaterialRating(materialRatingValue() === nextRating ? 0 : nextRating);
  });
  el.materialRatingStars.addEventListener("pointerover", (event) => {
    const button = event.target.closest(".material-rating-star");
    if (!button || button.disabled) return;
    renderMaterialRatingStars(Number(button.dataset.rating || 0));
  });
  el.materialRatingStars.addEventListener("pointerleave", () => {
    renderMaterialRatingStars();
  });
  el.materialRatingStars.addEventListener("keydown", (event) => {
    if (event.target.disabled) return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      setMaterialRating(Math.min(5, materialRatingValue() + 1 || 1));
      focusActiveMaterialRatingStar();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      setMaterialRating(Math.max(0, materialRatingValue() - 1));
      focusActiveMaterialRatingStar();
    } else if (event.key === "Home") {
      event.preventDefault();
      setMaterialRating(1);
      focusActiveMaterialRatingStar();
    } else if (event.key === "End") {
      event.preventDefault();
      setMaterialRating(5);
      focusActiveMaterialRatingStar();
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      setMaterialRating(0);
      focusActiveMaterialRatingStar();
    }
  });
  renderMaterialRatingStars();
}

function focusActiveMaterialRatingStar() {
  const rating = Math.max(1, materialRatingValue());
  el.materialRatingStars
    ?.querySelector(`.material-rating-star[data-rating="${rating}"]`)
    ?.focus();
}

function setImageMaterialNotice(message = "", type = "", links = []) {
  if (!el.imageMaterialNotice) return;
  el.imageMaterialNotice.className = `image-material-notice${type ? ` is-${type}` : ""}`;
  el.imageMaterialNotice.textContent = "";
  if (!message && !links.length) return;

  const text = document.createElement("span");
  text.textContent = message;
  el.imageMaterialNotice.appendChild(text);

  links.forEach((link, index) => {
    if (!link?.url) return;
    const anchor = document.createElement("a");
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    anchor.title = link.fullTitle || link.title || "";
    anchor.textContent = link.title || `素材 ${index + 1}`;
    el.imageMaterialNotice.appendChild(anchor);
  });
}

function renderImagePicker() {
  ensurePickerUploadButton();
  const note = getNoteById(state.imagePickerNoteId);
  el.imagePickerTitle.textContent = note?.title || "摄影拆图";
  el.imagePickerSubtitle.textContent = note?.author
    ? `@${note.author}`
    : "选择要沉淀的图片，手动填写学习信息后保存到素材库。";
  el.imagePickerMeta.textContent = state.imagePickerImages.length
    ? `共 ${state.imagePickerImages.length} 张图片，已选 ${state.selectedImageKeys.size} 张`
    : "没有可用图片";
  el.saveMaterialsButton.disabled =
    state.imagePickerBusy || state.selectedImageKeys.size === 0;

  const video = note?.local_video;
  const videoTile = video
    ? `
        <div class="image-tile is-video" data-note-url="${escapeAttr(note?.url || "")}" data-note-page-id="${escapeAttr(note?.id || "")}" data-video-url="${escapeAttr(video.video_url)}" data-video-title="${escapeAttr(
        note?.title || "视频"
      )}" title="点击播放视频">
          <img class="image-tile-preview" src="${escapeAttr(note?.cover_local || note?.cover || "")}" referrerpolicy="no-referrer" loading="lazy" alt="视频" />
          <span class="video-tile-play" aria-hidden="true">▶</span>
          <span class="image-tile-index">视频</span>
        </div>
      `
    : "";

  if (!state.imagePickerImages.length) {
    el.imagePickerGrid.innerHTML =
      videoTile ||
      '<div class="image-picker-empty">没有提取到图片。可以点“重新提取图片”，也可以点“上传图片”或在上方粘贴区按 Ctrl+V 加入图片。</div>';
    return;
  }

  el.imagePickerGrid.innerHTML = state.imagePickerImages
    .map((image) => {
      const key = imageKey(image);
      const preview = image.local_url || image.source_url;
      const isSelected = state.selectedImageKeys.has(key);
      return `
        <div class="image-tile${isSelected ? " is-selected" : ""}" data-image-key="${escapeAttr(key)}">
          <img class="image-tile-preview" src="${escapeAttr(preview)}" referrerpolicy="no-referrer" loading="lazy" alt="第 ${image.index} 张图片" />
          <input type="checkbox" ${isSelected ? "checked" : ""} aria-label="选择第 ${image.index} 张图片" />
          <span class="image-tile-index">#${image.index}</span>
          ${image.captured_shot ? `<span class="image-tile-shot">#${image.captured_shot.index} ${escapeAttr(image.captured_shot.size)}</span>` : ""}
          <button class="image-tile-remove" type="button" data-remove-key="${escapeAttr(key)}" aria-label="移除第 ${image.index} 张图片" title="从待保存列表移除">×</button>
        </div>
      `;
    })
    .join("");

  if (videoTile) {
    el.imagePickerGrid.innerHTML = videoTile + el.imagePickerGrid.innerHTML;
  }
}

function ensurePickerUploadButton() {
  const toolbar = document.querySelector(".image-picker-toolbar");
  if (!toolbar || document.querySelector("#imagePickerUploadButton")) return;
  let actions = toolbar.querySelector(".image-picker-toolbar-actions");
  if (!actions) {
    actions = document.createElement("div");
    actions.className = "image-picker-toolbar-actions";
    toolbar.querySelectorAll("button").forEach((btn) => actions.appendChild(btn));
    toolbar.appendChild(actions);
  }
  const button = document.createElement("button");
  button.id = "imagePickerUploadButton";
  button.type = "button";
  button.className = "secondary-button";
  button.textContent = "上传图片";
  button.title = "从本地选择图片加入待保存列表";
  const input = ensurePickerUploadInput();
  button.addEventListener("click", () => input.click());
  actions.appendChild(button);
}

function ensurePickerUploadInput() {
  let input = document.querySelector("#imagePickerUploadInput");
  if (input) return input;
  input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  input.id = "imagePickerUploadInput";
  input.hidden = true;
  input.addEventListener("change", async () => {
    const files = Array.from(input.files || []);
    input.value = "";
    if (files.length) await addImageFilesToPicker(files, { source: "upload" });
  });
  document.body.appendChild(input);
  return input;
}

function removePickerImage(key) {
  const index = state.imagePickerImages.findIndex((image) => imageKey(image) === key);
  if (index < 0) return;
  const [removed] = state.imagePickerImages.splice(index, 1);
  state.selectedImageKeys.delete(key);
  if (state.imagePreviewKey === key) {
    closeImagePreview();
  }
  renderImagePicker();
  setImageMaterialNotice(`已从待保存列表移除第 ${removed?.index ?? ""} 张图片。`, "success");

  const sourceUrl = String(removed?.source_url || "");
  const persistKey = removed?.asset_id || (sourceUrl && !sourceUrl.startsWith("data:") ? sourceUrl : "");
  if (state.imagePickerNoteId && persistKey) {
    // 记到服务端，重新打开拆图时不再出现
    requestJson("/api/notes/images/hide", {
      method: "POST",
      body: JSON.stringify({ page_id: state.imagePickerNoteId, key: persistKey }),
    }).catch(() => {});
  }
  if (removed?.source_url) {
    requestJson("/api/trash/picker", {
      method: "POST",
      body: JSON.stringify({
        note_page_id: state.imagePickerNoteId || "",
        title: removed.title || `拆图图片 #${removed.index || ""}`,
        source_url: removed.source_url,
        index: removed.index || null,
        key: persistKey,
      }),
    }).catch(() => {});
  }
}

// ------------------------------------------------------------------ 回收站
function formatTrashTime(timestamp) {
  const date = new Date(Number(timestamp || 0) * 1000);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
    if (deleteButton) {
      deleteTrashItem(deleteButton.dataset.trashDelete);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay.classList.contains("is-open")) {
      overlay.classList.remove("is-open");
    }
  });
  return overlay;
}

function trashThumb(item) {
  if (item.image_file) return `/trash-images/${item.image_file}`;
  if (item.image_url && !item.image_url.startsWith("data:")) return item.image_url;
  return "";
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
          <div class="trash-thumb">${thumb ? `<img src="${escapeAttr(thumb)}" alt="" referrerpolicy="no-referrer" />` : '<span>无预览</span>'}</div>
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
      body: JSON.stringify({ id }),
    });
    if (result.kind === "picker_image" && result.item) {
      await restorePickerImage(result.item);
    }
    setMessage(result.message || "已恢复。", "success");
    await openTrash();
    if (result.kind !== "picker_image") await loadNotes();
  } catch (error) {
    setMessage(error.message || "恢复失败。", "error");
  }
}

async function restorePickerImage(item) {
  const pageId = item.note_page_id;
  if (!pageId) {
    setMessage("这条图片缺少来源笔记，无法恢复到拆图列表。", "error");
    return;
  }
  const unhideKey = item.extra?.key || item.source_url || "";
  if (unhideKey) {
    await requestJson("/api/notes/images/unhide", {
      method: "POST",
      body: JSON.stringify({ page_id: pageId, key: unhideKey }),
    }).catch(() => {});
  }
  const modal = document.querySelector("#imagePickerModal");
  if (!modal?.classList.contains("is-open") || state.imagePickerNoteId !== pageId) {
    await openImagePicker(pageId);
  }
  const index = Number(item.image_index) || nextPastedImageIndex();
  const existing = state.imagePickerImages.find(
    (image) => String(image.index) === String(index) || image.source_url === item.source_url
  );
  if (existing) {
    state.selectedImageKeys.add(imageKey(existing));
    renderImagePicker();
    setImageMaterialNotice("这张图片已经在拆图列表里，已为你勾选。", "success");
    return;
  }
  const image = {
    client_id: `restored-${Date.now()}`,
    source_url: item.source_url,
    local_url: item.source_url,
    index,
    title: item.title || `拆图图片 #${index}`,
    restored: true,
  };
  state.imagePickerImages = [...state.imagePickerImages, image];
  state.selectedImageKeys.add(imageKey(image));
  renderImagePicker();
  setImageMaterialNotice("已把这张图片恢复到拆图列表。", "success");
}

async function deleteTrashItem(id) {
  try {
    await requestJson("/api/trash/delete", { method: "POST", body: JSON.stringify({ id }) });
    await openTrash();
  } catch (error) {
    setMessage(error.message || "删除失败。", "error");
  }
}

async function emptyTrash() {
  if (!window.confirm("确定清空回收站？清空后不可在这里恢复。")) return;
  try {
    await requestJson("/api/trash/empty", { method: "POST", body: "{}" });
    await openTrash();
    setMessage("回收站已清空。", "success");
  } catch (error) {
    setMessage(error.message || "清空失败。", "error");
  }
}

let imagePreviewFormHome = null;

// ------------------------------------------------------- 大图标注（框选/画笔/文字）
const ANNOTATE_COLORS = ["#ff3b30", "#ffd60a", "#30d158", "#0a84ff", "#ffffff", "#111111"];
const ANNOTATE_WIDTHS = [2, 4, 8, 14];
const ANNOTATE_OPACITIES = [0.3, 0.5, 0.75, 1];

function annotationStoreKey() {
  return state.imagePreviewKey || "";
}

function currentAnnotations() {
  const key = annotationStoreKey();
  return (state.imageAnnotations[key] = state.imageAnnotations[key] || []);
}

function newAnnotationId() {
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function measureTextWidth(text, size, weight = 600) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  ctx.font = `${weight} ${size}px -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif`;
  return ctx.measureText(text).width;
}

function annotationHandles(item, ir, ox, oy) {
  const box = annotationBounds(item, ir, ox, oy);
  return {
    box,
    points: {
      n: { x: box.x + box.w / 2, y: box.y },
      ne: { x: box.x + box.w, y: box.y },
      s: { x: box.x + box.w / 2, y: box.y + box.h },
      w: { x: box.x, y: box.y + box.h / 2 },
      e: { x: box.x + box.w, y: box.y + box.h / 2 },
    },
  };
}

function annotationBounds(item, ir, ox, oy) {
  if (item.type === "rect" || item.type === "ellipse") {
    return { x: ox + item.x * ir.width, y: oy + item.y * ir.height, w: item.w * ir.width, h: item.h * ir.height };
  }
  if (item.type === "line" || item.type === "arrow") {
    const x1 = ox + item.x1 * ir.width;
    const y1 = oy + item.y1 * ir.height;
    const x2 = ox + item.x2 * ir.width;
    const y2 = oy + item.y2 * ir.height;
    return {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      w: Math.max(2, Math.abs(x2 - x1)),
      h: Math.max(2, Math.abs(y2 - y1)),
    };
  }
  if (item.type === "pen" || item.type === "erase") {
    let minX = 1, minY = 1, maxX = 0, maxY = 0;
    item.points.forEach((point) => {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    });
    return {
      x: ox + minX * ir.width,
      y: oy + minY * ir.height,
      w: Math.max(2, (maxX - minX) * ir.width),
      h: Math.max(2, (maxY - minY) * ir.height),
    };
  }
  const size = Math.max(10, (item.size || 0.03) * ir.height);
  return {
    x: ox + item.x * ir.width,
    y: oy + item.y * ir.height,
    w: measureTextWidth(item.text || "", size, item.fontWeight || 600),
    h: size * 1.2,
  };
}

function redrawAnnotations() {
  const overlay = document.querySelector("#imagePreviewOverlay");
  if (!overlay) return;
  const stage = overlay.querySelector(".image-preview-stage");
  const canvas = overlay.querySelector(".image-annotate-canvas");
  const img = overlay.querySelector(".image-preview-img");
  if (!stage || !canvas || !img) return;

  const sr = stage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(sr.width * dpr));
  canvas.height = Math.max(1, Math.round(sr.height * dpr));
  canvas.style.width = `${sr.width}px`;
  canvas.style.height = `${sr.height}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, sr.width, sr.height);

  if (!state.annotationVisible) return;
  const ir = img.getBoundingClientRect();
  if (!ir.width) return;
  const ox = ir.left - sr.left;
  const oy = ir.top - sr.top;

  const drawItem = (item, isDraft = false) => {
    const color = item.color || "#ff3b30";
    const width = item.lineWidth || 3;
    ctx.globalAlpha = 1;
    if (item.type === "erase") {
      const brush = Math.max(4, (item.sizeN || 0.02) * ir.width);
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = item.opacity ?? 1;
      ctx.strokeStyle = "#000";
      ctx.fillStyle = "#000";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = brush;
      const pts = item.points.map((point) => ({
        x: ox + point.x * ir.width,
        y: oy + point.y * ir.height,
      }));
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, brush / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if (item.type === "rect") {
      const box = annotationBounds(item, ir, ox, oy);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
    } else if (item.type === "ellipse") {
      const box = annotationBounds(item, ir, ox, oy);
      ctx.beginPath();
      ctx.ellipse(box.x + box.w / 2, box.y + box.h / 2, Math.max(1, box.w / 2), Math.max(1, box.h / 2), 0, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    } else if (item.type === "line" || item.type === "arrow") {
      const x1 = ox + item.x1 * ir.width;
      const y1 = oy + item.y1 * ir.height;
      const x2 = ox + item.x2 * ir.width;
      const y2 = oy + item.y2 * ir.height;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      if (item.type === "arrow") {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const head = Math.max(10, width * 4);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 7), y2 - head * Math.sin(angle - Math.PI / 7));
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 7), y2 - head * Math.sin(angle + Math.PI / 7));
        ctx.stroke();
      }
    } else if (item.type === "pen") {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const pts = item.points.map((point) => ({
        x: ox + point.x * ir.width,
        y: oy + point.y * ir.height,
      }));
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, Math.max(1, width / 2), 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i += 1) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
    } else if (item.type === "text") {
      const size = Math.max(10, (item.size || 0.03) * ir.height);
      const textX = ox + item.x * ir.width;
      const textY = oy + item.y * ir.height;
      ctx.font = `600 ${size}px -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif`;
      ctx.textBaseline = "top";
      const weightPct = item.weightPct ?? 30;
      if (weightPct > 0.5) {
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.strokeStyle = color;
        ctx.lineWidth = (weightPct / 100) * size * 0.14;
        ctx.strokeText(item.text || "", textX, textY);
      }
      ctx.fillStyle = color;
      ctx.fillText(item.text || "", textX, textY);
    }
    ctx.globalAlpha = 1;
    if (!isDraft && state.selectedAnnotationId === item.id) {
      const handles = annotationHandles(item, ir, ox, oy);
      const box = handles.box;
      ctx.save();
      ctx.strokeStyle = "#0a84ff";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(box.x - 3, box.y - 3, box.w + 6, box.h + 6);
      ctx.setLineDash([]);
      ctx.fillStyle = "#ffffff";
      Object.values(handles.points).forEach((point) => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    }
  };

  currentAnnotations().forEach((item) => drawItem(item));
  if (state.annotationDraft) drawItem(state.annotationDraft, true);
}

function annotationPoint(event) {
  const overlay = document.querySelector("#imagePreviewOverlay");
  const img = overlay?.querySelector(".image-preview-img");
  if (!img) return null;
  const ir = img.getBoundingClientRect();
  if (!ir.width || !ir.height) return null;
  return {
    x: Math.min(1, Math.max(0, (event.clientX - ir.left) / ir.width)),
    y: Math.min(1, Math.max(0, (event.clientY - ir.top) / ir.height)),
    rect: ir,
  };
}

function annotationHitTest(event) {
  const overlay = document.querySelector("#imagePreviewOverlay");
  const img = overlay?.querySelector(".image-preview-img");
  const stage = overlay?.querySelector(".image-preview-stage");
  if (!img || !stage) return null;
  const ir = img.getBoundingClientRect();
  const sr = stage.getBoundingClientRect();
  const x = event.clientX - sr.left;
  const y = event.clientY - sr.top;
  const ox = ir.left - sr.left;
  const oy = ir.top - sr.top;
  const list = currentAnnotations();
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const item = list[i];
    if (item.type === "erase") continue;
    const box = annotationBounds(item, ir, ox, oy);
    const pad = 8;
    if (x < box.x - pad || x > box.x + box.w + pad || y < box.y - pad || y > box.y + box.h + pad) {
      continue;
    }
    if (item.type === "line" || item.type === "arrow") {
      const x1 = ox + item.x1 * ir.width;
      const y1 = oy + item.y1 * ir.height;
      const x2 = ox + item.x2 * ir.width;
      const y2 = oy + item.y2 * ir.height;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len));
      const dist = Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
      if (dist > Math.max(10, (item.lineWidth || 3))) continue;
    }
    if (item.type === "ellipse") {
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      const nx = (x - cx) / Math.max(1, box.w / 2);
      const ny = (y - cy) / Math.max(1, box.h / 2);
      if (nx * nx + ny * ny > 1.12) continue;
    }
    if (item.type === "pen") {
      // 画笔按线段距离判断，避免大范围空白也命中
      const px = (x - ox) / ir.width;
      const py = (y - oy) / ir.height;
      const near = item.points.some((point, index) => {
        if (index === 0) return Math.hypot(point.x - px, point.y - py) < 0.02;
        const prev = item.points[index - 1];
        const ax = prev.x, ay = prev.y, bx = point.x, by = point.y;
        const dx = bx - ax, dy = by - ay;
        const len = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
        const cx2 = ax + t * dx, cy2 = ay + t * dy;
        return Math.hypot(px - cx2, py - cy2) < 0.02;
      });
      if (!near) continue;
    }
    return item;
  }
  return null;
}

function setAnnotationTool(tool) {
  state.annotationTool = state.annotationTool === tool ? null : tool;
  state.selectedAnnotationId = null;
  if (state.annotationTool) state.annotationVisible = true;
  updateAnnotationBar();
  redrawAnnotations();
}

function updateAnnotationBar() {
  const overlay = document.querySelector("#imagePreviewOverlay");
  if (!overlay) return;
  const bar = overlay.querySelector(".image-annotate-bar");
  const canvas = overlay.querySelector(".image-annotate-canvas");
  if (!bar || !canvas) return;
  bar.querySelectorAll("[data-annotate-tool]").forEach((button) => {
    const tool = button.dataset.annotateTool;
    if (tool === "toggle") {
      button.textContent = state.annotationVisible ? "隐藏标注" : "显示标注";
      button.classList.toggle("is-active", state.annotationVisible);
    } else {
      button.classList.toggle("is-active", state.annotationTool === tool);
    }
  });
  const interactive = state.annotationVisible || Boolean(state.annotationTool);
  canvas.classList.toggle("is-drawing", Boolean(state.annotationTool) && state.annotationTool !== "select");
  canvas.style.pointerEvents = interactive ? "auto" : "none";
  canvas.style.cursor = state.annotationTool && state.annotationTool !== "select" ? "crosshair" : "default";
  const shapeTools = ["rect", "ellipse", "line", "arrow"];
  bar.querySelector(".annotate-shapes-trigger")?.classList.toggle("is-active", shapeTools.includes(state.annotationTool));

  // 橡皮擦：选项面板 + 光标圆点
  const eraserOptions = overlay.querySelector(".eraser-options");
  if (eraserOptions) eraserOptions.hidden = state.annotationTool !== "eraser";
  const eraserCursor = overlay.querySelector(".eraser-cursor");
  if (eraserCursor) {
    const brushSize = state.eraserSize || 24;
    eraserCursor.style.width = `${brushSize}px`;
    eraserCursor.style.height = `${brushSize}px`;
    eraserCursor.style.borderWidth = "1.5px";
    eraserCursor.style.opacity = String(Math.max(0.2, state.eraserOpacity ?? 1));
    if (state.annotationTool !== "eraser") eraserCursor.hidden = true;
  }
  canvas.classList.toggle("is-color-picking", state.colorPickMode);
}

let annotationMenuOutsideHandler = null;

function closeAnnotationMenu() {
  const menu = document.querySelector("#annotationMenu");
  if (menu) menu.remove();
  if (annotationMenuOutsideHandler) {
    document.removeEventListener("click", annotationMenuOutsideHandler, true);
    annotationMenuOutsideHandler = null;
  }
}

function annotationHandleAt(event) {
  if (!state.selectedAnnotationId) return null;
  const overlay = document.querySelector("#imagePreviewOverlay");
  const img = overlay?.querySelector(".image-preview-img");
  const stage = overlay?.querySelector(".image-preview-stage");
  if (!img || !stage) return null;
  const item = currentAnnotations().find((entry) => entry.id === state.selectedAnnotationId);
  if (!item) return null;
  const ir = img.getBoundingClientRect();
  const sr = stage.getBoundingClientRect();
  const handles = annotationHandles(item, ir, ir.left - sr.left, ir.top - sr.top);
  const x = event.clientX - sr.left;
  const y = event.clientY - sr.top;
  for (const [key, point] of Object.entries(handles.points)) {
    if (Math.hypot(point.x - x, point.y - y) <= 11) return key;
  }
  return null;
}

function beginAnnotationResize(item, handle, event) {
  const overlay = document.querySelector("#imagePreviewOverlay");
  const img = overlay?.querySelector(".image-preview-img");
  const stage = overlay?.querySelector(".image-preview-stage");
  const point = annotationPoint(event);
  if (!img || !stage || !point) return;
  const ir = img.getBoundingClientRect();
  const sr = stage.getBoundingClientRect();
  const boxPx = annotationBounds(item, ir, ir.left - sr.left, ir.top - sr.top);
  state.annotationResize = {
    id: item.id,
    handle,
    box: {
      x: (boxPx.x - (ir.left - sr.left)) / ir.width,
      y: (boxPx.y - (ir.top - sr.top)) / ir.height,
      w: boxPx.w / ir.width,
      h: boxPx.h / ir.height,
    },
    origin: JSON.parse(JSON.stringify(item)),
    startX: point.x,
    startY: point.y,
  };
}

function applyAnnotationResize(event) {
  const resize = state.annotationResize;
  if (!resize) return false;
  const point = annotationPoint(event);
  if (!point) return false;
  const dx = point.x - resize.startX;
  const dy = point.y - resize.startY;
  let { x, y, w, h } = resize.box;
  const min = 0.006;
  if (resize.handle === "ne") {
    const factor = Math.max(min / w, (w + dx) / w);
    const nextW = w * factor;
    const nextH = h * factor;
    x = resize.box.x;
    y = resize.box.y + h - nextH;
    w = nextW;
    h = nextH;
  } else {
    if (resize.handle.includes("e")) w = Math.max(min, w + dx);
    if (resize.handle.includes("w")) {
      const next = Math.max(min, w - dx);
      x += w - next;
      w = next;
    }
    if (resize.handle.includes("s")) h = Math.max(min, h + dy);
    if (resize.handle.includes("n")) {
      const next = Math.max(min, h - dy);
      y += h - next;
      h = next;
    }
  }
  const item = currentAnnotations().find((entry) => entry.id === resize.id);
  if (!item) return false;
  const origin = resize.origin;
  const clamp = (value) => Math.min(1, Math.max(0, value));
  if (item.type === "rect" || item.type === "ellipse") {
    item.x = x;
    item.y = y;
    item.w = w;
    item.h = h;
  } else if (item.type === "line" || item.type === "arrow") {
    const sx = w / (resize.box.w || 1);
    const sy = h / (resize.box.h || 1);
    const origin2 = resize.origin;
    const mapX = (value) => clamp(x + (value - resize.box.x) * sx);
    const mapY = (value) => clamp(y + (value - resize.box.y) * sy);
    item.x1 = mapX(origin2.x1);
    item.y1 = mapY(origin2.y1);
    item.x2 = mapX(origin2.x2);
    item.y2 = mapY(origin2.y2);
  } else if (item.type === "pen") {
    const sx = w / (resize.box.w || 1);
    const sy = h / (resize.box.h || 1);
    item.points = origin.points.map((pt) => ({
      x: clamp(x + (pt.x - resize.box.x) * sx),
      y: clamp(y + (pt.y - resize.box.y) * sy),
    }));
  } else {
    const sx = w / (resize.box.w || 1);
    const sy = h / (resize.box.h || 1);
    const factor = Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy;
    item.size = Math.max(0.004, origin.size * factor);
    item.x = x;
    item.y = y;
  }
  redrawAnnotations();
  return true;
}

function hsvToRgb(h, s, v) {
  const hue = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((value) => Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0")).join("")}`;
}

function hexToRgb(hex) {
  const value = String(hex || "").replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return null;
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function drawColorWheel(canvas) {
  const size = canvas.width;
  const ctx = canvas.getContext("2d");
  const radius = size / 2;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - radius + 0.5;
      const dy = y - radius + 0.5;
      const distance = Math.hypot(dx, dy);
      const offset = (y * size + x) * 4;
      if (distance > radius) {
        image.data[offset + 3] = 0;
        continue;
      }
      const hue = (Math.atan2(dy, dx) * 180) / Math.PI;
      const sat = Math.min(1, distance / radius);
      const [r, g, b] = hsvToRgb(hue, sat, 1);
      image.data[offset] = r;
      image.data[offset + 1] = g;
      image.data[offset + 2] = b;
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function pickWheelColor(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const radius = rect.width / 2;
  const dx = clientX - rect.left - radius;
  const dy = clientY - rect.top - radius;
  if (Math.hypot(dx, dy) > radius) return null;
  const hue = (Math.atan2(dy, dx) * 180) / Math.PI;
  const sat = Math.min(1, Math.hypot(dx, dy) / radius);
  const [r, g, b] = hsvToRgb(hue, sat, 1);
  return rgbToHex(r, g, b);
}

function sampleImagePixel(clientX, clientY) {
  const img = document.querySelector("#imagePreviewOverlay .image-preview-img");
  if (!img) return null;
  const rect = img.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const nx = (clientX - rect.left) / rect.width;
  const ny = (clientY - rect.top) / rect.height;
  if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || Math.round(rect.width);
  canvas.height = img.naturalHeight || Math.round(rect.height);
  const ctx = canvas.getContext("2d");
  try {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const px = Math.min(canvas.width - 1, Math.round(nx * canvas.width));
    const py = Math.min(canvas.height - 1, Math.round(ny * canvas.height));
    const data = ctx.getImageData(px, py, 1, 1).data;
    return rgbToHex(data[0], data[1], data[2]);
  } catch (error) {
    // 跨域图片会污染画布，取色失败
    return null;
  }
}

function openAnnotationMenu(item, event) {
  closeAnnotationMenu();
  const overlay = document.querySelector("#imagePreviewOverlay");
  if (!overlay) return;
  const img = overlay.querySelector(".image-preview-img");
  const imageHeight = img?.getBoundingClientRect().height || 1;
  const isText = item.type === "text";
  const sizeValue = isText
    ? Math.round((item.size || 0.03) * imageHeight)
    : Math.round(item.lineWidth || 3);
  const minSize = isText ? 10 : 1;
  const maxSize = isText ? 96 : 24;
  const sizeLabel = isText ? "字号" : "粗细";

  const menu = document.createElement("div");
  menu.id = "annotationMenu";
  menu.className = "annotation-menu";
  const weightValue = Math.round(item.weightPct ?? 30);
  menu.innerHTML = `
    <button type="button" class="annotation-menu-delete" data-annotation-act="delete">删除标注</button>
    <div class="annotation-menu-label">颜色</div>
    <div class="annotation-menu-row">
      ${ANNOTATE_COLORS.map((color) => `<button type="button" class="annotation-swatch${item.color === color ? " is-active" : ""}" style="background:${color}" data-annotation-color="${color}" aria-label="颜色 ${color}"></button>`).join("")}
      <button type="button" class="annotation-swatch annotation-swatch-wheel" data-color-wheel aria-label="自定义颜色"></button>
    </div>
    <div class="annotation-menu-label">${sizeLabel} <span class="annotation-size-value">${sizeValue}px</span></div>
    <input class="annotation-slider" data-slider="size" type="range" min="${minSize}" max="${maxSize}" step="1" value="${Math.min(maxSize, Math.max(minSize, sizeValue))}" />
    ${
      isText
        ? `<div class="annotation-menu-label">字重 <span class="annotation-weight-value">${weightValue}</span></div>
           <input class="annotation-slider" data-slider="weight" type="range" min="0" max="100" step="1" value="${weightValue}" />`
        : ""
    }
  `;
  menu.style.left = `${Math.min(event.clientX, window.innerWidth - 230)}px`;
  menu.style.top = `${Math.min(event.clientY, window.innerHeight - 190)}px`;
  overlay.appendChild(menu);

  const applyColor = (hex) => {
    item.color = hex;
    state.annotateStyle.color = hex;
    menu.querySelectorAll(".annotation-swatch[data-annotation-color]").forEach((swatch) => {
      swatch.classList.toggle("is-active", swatch.dataset.annotationColor === hex);
    });
    const hexInput = menu.querySelector(".annotation-hex-input");
    if (hexInput) hexInput.value = hex.replace("#", "");
    redrawAnnotations();
  };
  let colorPopover = null;
  menu.querySelector("[data-color-wheel]")?.addEventListener("click", (wheelEvent) => {
    wheelEvent.preventDefault();
    wheelEvent.stopPropagation();
    if (colorPopover) {
      colorPopover.remove();
      colorPopover = null;
      return;
    }
    colorPopover = document.createElement("div");
    colorPopover.className = "annotation-color-popover";
    colorPopover.innerHTML = `
      <canvas class="annotation-color-wheel" width="150" height="150"></canvas>
      <div class="annotation-color-hex"><span>#</span><input class="annotation-hex-input" maxlength="6" value="${(item.color || "#ff3b30").replace("#", "")}" /></div>
      <button type="button" class="annotation-eyedropper">取色笔：点图片取色</button>
    `;
    menu.appendChild(colorPopover);
    const wheelCanvas = colorPopover.querySelector(".annotation-color-wheel");
    drawColorWheel(wheelCanvas);
    let wheelDragging = false;
    const pick = (pointerEvent) => {
      const hex = pickWheelColor(wheelCanvas, pointerEvent.clientX, pointerEvent.clientY);
      if (hex) applyColor(hex);
    };
    wheelCanvas.addEventListener("pointerdown", (pointerEvent) => {
      wheelDragging = true;
      pointerEvent.preventDefault();
      pointerEvent.stopPropagation();
      wheelCanvas.setPointerCapture?.(pointerEvent.pointerId);
      pick(pointerEvent);
    });
    wheelCanvas.addEventListener("pointermove", (pointerEvent) => {
      if (wheelDragging) pick(pointerEvent);
    });
    wheelCanvas.addEventListener("pointerup", () => { wheelDragging = false; });
    const hexInput = colorPopover.querySelector(".annotation-hex-input");
    hexInput?.addEventListener("click", (inputEvent) => inputEvent.stopPropagation());
    hexInput?.addEventListener("change", () => {
      const rgb = hexToRgb(hexInput.value);
      if (rgb) applyColor(rgbToHex(rgb[0], rgb[1], rgb[2]));
      else hexInput.value = (item.color || "").replace("#", "");
    });
    colorPopover.querySelector(".annotation-eyedropper")?.addEventListener("click", (pickEvent) => {
      pickEvent.preventDefault();
      pickEvent.stopPropagation();
      state.colorPickMode = true;
      state.colorPickApply = applyColor;
      closeAnnotationMenu();
      updateAnnotationBar();
      setMessage("取色笔已开启：点击图片读取颜色", "success");
    });
  });

  const sizeSlider = menu.querySelector('[data-slider="size"]');
  const sizeText = menu.querySelector(".annotation-size-value");
  sizeSlider?.addEventListener("input", (inputEvent) => {
    inputEvent.stopPropagation();
    const value = Number(sizeSlider.value) || minSize;
    if (sizeText) sizeText.textContent = `${value}px`;
    if (isText) {
      item.size = value / imageHeight;
      state.annotateStyle.textSizePx = value;
    } else {
      item.lineWidth = value;
      state.annotateStyle.lineWidth = value;
    }
    redrawAnnotations();
  });
  sizeSlider?.addEventListener("click", (clickEvent) => clickEvent.stopPropagation());

  const weightSlider = menu.querySelector('[data-slider="weight"]');
  const weightText = menu.querySelector(".annotation-weight-value");
  weightSlider?.addEventListener("input", (inputEvent) => {
    inputEvent.stopPropagation();
    const value = Math.max(0, Math.min(100, Number(weightSlider.value) || 0));
    if (weightText) weightText.textContent = `${value}`;
    item.weightPct = value;
    state.annotateStyle.textWeightPct = value;
    redrawAnnotations();
  });
  weightSlider?.addEventListener("click", (clickEvent) => clickEvent.stopPropagation());

  menu.addEventListener("click", (menuEvent) => {
    const target = menuEvent.target.closest("[data-annotation-act], [data-annotation-color]");
    if (!target) return;
    menuEvent.preventDefault();
    menuEvent.stopPropagation();
    if (target.dataset.annotationAct === "delete") {
      const list = currentAnnotations();
      const index = list.findIndex((entry) => entry.id === item.id);
      if (index >= 0) list.splice(index, 1);
      state.selectedAnnotationId = null;
      closeAnnotationMenu();
      redrawAnnotations();
      return;
    }
    if (target.dataset.annotationColor) {
      item.color = target.dataset.annotationColor;
      state.annotateStyle.color = item.color;
      menu.querySelectorAll(".annotation-swatch").forEach((swatch) => {
        swatch.classList.toggle("is-active", swatch.dataset.annotationColor === item.color);
      });
      redrawAnnotations();
    }
  });
  window.setTimeout(() => {
    annotationMenuOutsideHandler = (outsideEvent) => {
      const menuEl = document.querySelector("#annotationMenu");
      if (!menuEl) return;
      if (menuEl.contains(outsideEvent.target)) return;
      closeAnnotationMenu();
    };
    document.addEventListener("click", annotationMenuOutsideHandler, true);
  }, 0);
}

function handleAnnotationTool(tool) {
  switch (tool) {
    case "select":
      setAnnotationTool("select");
      break;
    case "rect":
    case "ellipse":
    case "line":
    case "arrow":
    case "pen":
    case "text":
    case "eraser":
      setAnnotationTool(tool);
      break;
    case "undo": {
      const list = currentAnnotations();
      list.pop();
      state.selectedAnnotationId = null;
      redrawAnnotations();
      break;
    }
    case "clear": {
      state.imageAnnotations[annotationStoreKey()] = [];
      state.selectedAnnotationId = null;
      redrawAnnotations();
      break;
    }
    case "toggle":
      state.annotationVisible = !state.annotationVisible;
      state.annotationTool = state.annotationVisible ? "select" : null;
      state.selectedAnnotationId = null;
      closeAnnotationMenu();
      updateAnnotationBar();
      redrawAnnotations();
      break;
    default:
      break;
  }
}

function positionPreviewStartButton() {
  const overlay = document.querySelector("#imagePreviewOverlay");
  if (!overlay || overlay.classList.contains("is-split")) return;
  const button = overlay.querySelector(".image-preview-start");
  const img = overlay.querySelector(".image-preview-img");
  if (!button || !img) return;
  const rect = img.getBoundingClientRect();
  if (!rect.width) return;
  const buttonWidth = 40;
  let left = rect.right + 10;
  if (left + buttonWidth > window.innerWidth - 8) {
    left = window.innerWidth - buttonWidth - 8;
  }
  button.style.left = `${Math.round(left)}px`;
  button.style.top = `${Math.round(rect.top + rect.height / 2)}px`;
  button.style.right = "auto";
}

function toggleImagePreviewSplit(show) {
  const overlay = document.querySelector("#imagePreviewOverlay");
  const form = document.querySelector("#imageMaterialForm");
  if (!overlay || !form) return;
  const side = overlay.querySelector(".image-preview-side");
  if (show) {
    if (!imagePreviewFormHome || !imagePreviewFormHome.parent) {
      imagePreviewFormHome = { parent: form.parentElement, next: form.nextElementSibling };
    }
    side.hidden = false;
    side.appendChild(form);
    overlay.classList.add("is-split");
    window.requestAnimationFrame(redrawAnnotations);
    const startButton = overlay.querySelector(".image-preview-start");
    if (startButton) {
      startButton.setAttribute("aria-pressed", "true");
      startButton.classList.add("is-hidden");
    }
    // 分屏后默认选中当前正在看的那张，否则“保存选中图片”是禁用的
    if (state.imagePreviewKey) {
      state.selectedImageKeys = new Set([state.imagePreviewKey]);
      renderImagePicker();
    }
    return;
  }
  overlay.classList.remove("is-split");
  if (side) side.hidden = true;
  if (imagePreviewFormHome?.parent) {
    imagePreviewFormHome.parent.insertBefore(form, imagePreviewFormHome.next || null);
  }
  const startButton = overlay.querySelector(".image-preview-start");
  if (startButton) {
    startButton.setAttribute("aria-pressed", "false");
    startButton.classList.remove("is-hidden");
  }
  window.requestAnimationFrame(positionPreviewStartButton);
  window.requestAnimationFrame(redrawAnnotations);
}

function positionImageResetButton() {
  const overlay = document.querySelector("#imagePreviewOverlay");
  const button = overlay?.querySelector(".image-preview-reset");
  const img = overlay?.querySelector(".image-preview-img");
  if (!button || !img) return;
  const rect = img.getBoundingClientRect();
  if (!rect.width) return;
  const zoomed =
    Math.abs((state.imageZoomScale || 1) - 1) > 0.01 ||
    Math.abs(state.imagePanX || 0) > 1 ||
    Math.abs(state.imagePanY || 0) > 1;
  button.classList.toggle("is-visible", zoomed);
  if (!zoomed) return;
  const halfWidth = button.offsetWidth / 2 || 34;
  let left = rect.left + rect.width / 2;
  left = Math.min(Math.max(left, halfWidth + 12), window.innerWidth - halfWidth - 12);
  let top = rect.bottom + 12;
  // 贴到视口底部时抬高一些，避开底部的百分比计数
  if (top > window.innerHeight - 112) top = window.innerHeight - 112;
  button.style.left = `${Math.round(left)}px`;
  button.style.top = `${Math.round(top)}px`;
}

function applyImageZoom(scale, panX = null, panY = null) {
  const overlay = document.querySelector("#imagePreviewOverlay");
  if (!overlay) return;
  const img = overlay.querySelector(".image-preview-img");
  const label = overlay.querySelector(".image-preview-zoom");
  const next = Math.min(4, Math.max(0.4, Number(scale) || 1));
  const width = img?.offsetWidth || 0;
  const height = img?.offsetHeight || 0;
  const maxX = Math.max(0, (next - 1) * (width / 2) + 40);
  const maxY = Math.max(0, (next - 1) * (height / 2) + 40);
  let x = panX === null ? (state.imagePanX || 0) : Number(panX) || 0;
  let y = panY === null ? (state.imagePanY || 0) : Number(panY) || 0;
  x = Math.max(-maxX, Math.min(maxX, x));
  y = Math.max(-maxY, Math.min(maxY, y));
  state.imageZoomScale = next;
  state.imagePanX = x;
  state.imagePanY = y;
  if (img) img.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${next})`;
  if (label) {
    label.textContent = `${Math.round(next * 100)}%`;
    label.classList.toggle(
      "is-visible",
      Math.abs(next - 1) > 0.01 || Math.abs(x) > 1 || Math.abs(y) > 1
    );
  }
  positionImageResetButton();
  redrawAnnotations();
}

function applyZoomAtPoint(clientX, clientY, targetScale) {
  const overlay = document.querySelector("#imagePreviewOverlay");
  const img = overlay?.querySelector(".image-preview-img");
  if (!img) return;
  const rect = img.getBoundingClientRect();
  const s0 = state.imageZoomScale || 1;
  const s1 = Math.min(4, Math.max(0.4, Number(targetScale) || s0));
  if (Math.abs(s1 - s0) < 0.0001) return;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const qx = (clientX - cx) / s0;
  const qy = (clientY - cy) / s0;
  applyImageZoom(
    s1,
    (state.imagePanX || 0) + qx * (s0 - s1),
    (state.imagePanY || 0) + qy * (s0 - s1)
  );
}

function resetImageZoom() {
  const overlay = document.querySelector("#imagePreviewOverlay");
  const img = overlay?.querySelector(".image-preview-img");
  if (img) img.style.transformOrigin = "50% 50%";
  applyImageZoom(1, 0, 0);
}

function ensureImagePreviewOverlay() {
  let overlay = document.querySelector("#imagePreviewOverlay");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "imagePreviewOverlay";
  overlay.className = "image-preview-overlay";
  overlay.innerHTML = `
    <div class="image-preview-stage">
      <img class="image-preview-img" alt="" />
      <canvas class="image-annotate-canvas"></canvas>
      <div class="image-annotate-bar">
        <button type="button" data-annotate-tool="select" title="选择/移动标注">↖</button>
        <div class="annotate-shapes">
          <button type="button" class="annotate-shapes-trigger" title="形状：框选/圆形/直线/箭头">▢▾</button>
          <div class="annotate-shapes-menu" hidden>
            <button type="button" data-shape="rect">框选</button>
            <button type="button" data-shape="ellipse">圆形</button>
            <button type="button" data-shape="line">直线</button>
            <button type="button" data-shape="arrow">箭头</button>
          </div>
        </div>
        <button type="button" data-annotate-tool="pen" title="画笔标注">✎</button>
        <button type="button" data-annotate-tool="eraser" title="橡皮擦：点/划过标注即删除">⌫</button>
        <button type="button" data-annotate-tool="text" title="文字标注">T</button>
        <button type="button" data-annotate-tool="undo" title="撤销上一笔">↶</button>
        <button type="button" data-annotate-tool="clear" title="清除全部标注">🗑</button>
        <button type="button" class="image-annotate-toggle" data-annotate-tool="toggle" title="显示/隐藏标注">显示标注</button>
        <div class="eraser-options" hidden>
          <label>大小 <input type="range" data-eraser="size" min="4" max="80" step="1" value="24" /></label>
          <label>透明度 <input type="range" data-eraser="opacity" min="10" max="100" step="5" value="100" /></label>
        </div>
      </div>
      <button class="image-preview-nav is-prev" type="button" aria-label="上一张">‹</button>
      <button class="image-preview-nav is-next" type="button" aria-label="下一张">›</button>
      <div class="image-preview-counter" aria-live="polite"></div>
      <div class="image-preview-zoom" aria-live="polite"></div>
    </div>
    <div class="image-preview-side" hidden>
      <div class="image-preview-side-head">
        <span>拆图选项</span>
        <span class="image-preview-side-actions">
          <button class="image-preview-side-save" type="button">保存</button>
          <button class="image-preview-side-collapse" type="button">收起</button>
        </span>
      </div>
    </div>
    <button class="image-preview-start" type="button" title="在右侧展开拆图选项" aria-pressed="false">开始</button>
    <button class="image-preview-reset" type="button" title="还原图片大小">还原</button>
    <button class="image-preview-close" type="button" aria-label="关闭图片预览">×</button>
    <div class="eraser-cursor" hidden></div>
  `;
  document.body.appendChild(overlay);
  const previewImg = overlay.querySelector(".image-preview-img");
  if (previewImg) {
    previewImg.title = "长按左键向右滑放大、向左滑缩小｜放大后滚轮上下滑动｜点左下角百分比复位";
  }
  previewImg?.addEventListener("load", positionPreviewStartButton);
  previewImg?.addEventListener("load", positionImageResetButton);
  window.addEventListener("resize", positionPreviewStartButton);
  window.addEventListener("resize", positionImageResetButton);
  window.addEventListener("resize", redrawAnnotations);

  // 标注画布：选择/移动、框选、画笔、文字、右键菜单
  const annotateCanvas = overlay.querySelector(".image-annotate-canvas");
  const styleOf = () => ({ ...state.annotateStyle });
  annotateCanvas?.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    if (!state.annotationVisible && !state.colorPickMode) return;
    event.preventDefault();
    event.stopPropagation();

    if (state.colorPickMode) {
      const hex = sampleImagePixel(event.clientX, event.clientY);
      state.colorPickMode = false;
      if (hex && typeof state.colorPickApply === "function") {
        state.colorPickApply(hex);
        setMessage(`已取色：${hex}`, "success");
      } else {
        setMessage("取色失败：这张图不允许读取像素（跨域），可以手动输入色号。", "error");
      }
      state.colorPickApply = null;
      updateAnnotationBar();
      return;
    }

    const activeTool = state.annotationTool || "select";
    if (activeTool === "eraser") {
      const point = annotationPoint(event);
      if (!point) return;
      state.annotationErasing = true;
      state.annotationDraft = {
        id: newAnnotationId(),
        type: "erase",
        points: [{ x: point.x, y: point.y }],
        sizeN: state.eraserSize / (point.rect.width || 1),
        opacity: state.eraserOpacity,
      };
      redrawAnnotations();
      return;
    }

    closeAnnotationMenu();
    const tool = activeTool;

    if (tool === "select") {
      const handle = annotationHandleAt(event);
      if (handle) {
        const item = currentAnnotations().find((entry) => entry.id === state.selectedAnnotationId);
        if (item) {
          beginAnnotationResize(item, handle, event);
          annotateCanvas.style.cursor = "nwse-resize";
          return;
        }
      }
      const hit = annotationHitTest(event);
      if (hit) {
        state.selectedAnnotationId = hit.id;
        const point = annotationPoint(event);
        state.annotationMove = {
          id: hit.id,
          startX: point.x,
          startY: point.y,
          origin: JSON.parse(JSON.stringify(hit)),
        };
        annotateCanvas.style.cursor = "grabbing";
        redrawAnnotations();
      } else {
        state.selectedAnnotationId = null;
        redrawAnnotations();
        // 空白处按下时，把缩放手势转交给图片（标注显示时也能缩放）
        previewImg.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true,
          clientX: event.clientX,
          clientY: event.clientY,
          button: 0,
        }));
      }
      return;
    }

    const point = annotationPoint(event);
    if (!point) return;
    if (tool === "text") {
      const text = window.prompt("输入标注文字");
      if (text && text.trim()) {
        const ir = point.rect;
        const item = {
          id: newAnnotationId(),
          type: "text",
          x: point.x,
          y: point.y,
          text: text.trim(),
          size: (state.annotateStyle.textSizePx || 24) / (ir.height || 1),
          weightPct: state.annotateStyle.textWeightPct ?? 30,
          color: state.annotateStyle.color,
          lineWidth: state.annotateStyle.lineWidth,
        };
        currentAnnotations().push(item);
        state.selectedAnnotationId = item.id;
        setAnnotationTool("select");
        redrawAnnotations();
      }
      return;
    }
    state.annotationDraft = (() => {
      if (tool === "line" || tool === "arrow") {
        return {
          id: newAnnotationId(), type: tool,
          startX: point.x, startY: point.y,
          x1: point.x, y1: point.y, x2: point.x, y2: point.y,
          ...styleOf(),
        };
      }
      if (tool === "ellipse") {
        return {
          id: newAnnotationId(), type: "ellipse",
          startX: point.x, startY: point.y,
          x: point.x, y: point.y, w: 0, h: 0,
          ...styleOf(),
        };
      }
      if (tool === "rect") {
        return {
          id: newAnnotationId(), type: "rect",
          startX: point.x, startY: point.y,
          x: point.x, y: point.y, w: 0, h: 0,
          ...styleOf(),
        };
      }
      return { id: newAnnotationId(), type: "pen", points: [{ x: point.x, y: point.y }], ...styleOf() };
    })();
    redrawAnnotations();
  });  annotateCanvas?.addEventListener("contextmenu", (event) => {
    if (!state.annotationVisible) return;
    const hit = annotationHitTest(event);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    state.selectedAnnotationId = hit.id;
    redrawAnnotations();
    openAnnotationMenu(hit, event);
  });
  annotateCanvas?.addEventListener("wheel", (event) => {
    if (!state.annotationVisible) return;
    if ((state.imageZoomScale || 1) <= 1.001) return;
    event.preventDefault();
    previewImg.dispatchEvent(new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      shiftKey: event.shiftKey,
    }));
  }, { passive: false });

  // 橡皮擦光标圆点 + 大小/透明度滑块
  const eraserCursorEl = overlay.querySelector(".eraser-cursor");
  overlay.addEventListener("mousemove", (event) => {
    if (!eraserCursorEl) return;
    if (state.annotationTool !== "eraser" || !state.imagePreviewOpen) {
      eraserCursorEl.hidden = true;
      return;
    }
    eraserCursorEl.hidden = false;
    eraserCursorEl.style.left = `${event.clientX}px`;
    eraserCursorEl.style.top = `${event.clientY}px`;
  });
  overlay.addEventListener("mouseleave", () => {
    if (eraserCursorEl) eraserCursorEl.hidden = true;
  });
  overlay.querySelectorAll("[data-eraser]").forEach((input) => {
    input.addEventListener("input", () => {
      if (input.dataset.eraser === "size") state.eraserSize = Number(input.value) || 24;
      else state.eraserOpacity = (Number(input.value) || 100) / 100;
      updateAnnotationBar();
    });
    input.addEventListener("click", (clickEvent) => clickEvent.stopPropagation());
  });
  document.addEventListener("mousemove", (event) => {
    if (state.annotationErasing) {
      const draft = state.annotationDraft;
      if (draft && draft.type === "erase") {
        const point = annotationPoint(event);
        if (point) {
          const last = draft.points[draft.points.length - 1];
          if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 0.0008) {
            draft.points.push({ x: point.x, y: point.y });
            redrawAnnotations();
          }
        }
      }
      return;
    }
    if (state.annotationResize) {
      if (applyAnnotationResize(event)) return;
    }
    const moving = state.annotationMove;
    if (moving) {
      const point = annotationPoint(event);
      if (!point) return;
      const item = currentAnnotations().find((entry) => entry.id === moving.id);
      if (!item) return;
      const dx = point.x - moving.startX;
      const dy = point.y - moving.startY;
      if (item.type === "pen") {
        item.points = moving.origin.points.map((p) => ({
          x: Math.min(1, Math.max(0, p.x + dx)),
          y: Math.min(1, Math.max(0, p.y + dy)),
        }));
      } else if (item.type === "line" || item.type === "arrow") {
        const clamp = (value) => Math.min(1, Math.max(0, value));
        item.x1 = clamp(moving.origin.x1 + dx);
        item.y1 = clamp(moving.origin.y1 + dy);
        item.x2 = clamp(moving.origin.x2 + dx);
        item.y2 = clamp(moving.origin.y2 + dy);
      } else {
        item.x = Math.min(1, Math.max(0, moving.origin.x + dx));
        item.y = Math.min(1, Math.max(0, moving.origin.y + dy));
      }
      redrawAnnotations();
      return;
    }
    const draft = state.annotationDraft;
    if (!draft) return;
    const point = annotationPoint(event);
    if (!point) return;
    if (draft.type === "rect" || draft.type === "ellipse") {
      draft.x = Math.min(draft.startX, point.x);
      draft.y = Math.min(draft.startY, point.y);
      draft.w = Math.abs(point.x - draft.startX);
      draft.h = Math.abs(point.y - draft.startY);
    } else if (draft.type === "line" || draft.type === "arrow") {
      draft.x2 = point.x;
      draft.y2 = point.y;
    } else {
      const last = draft.points[draft.points.length - 1];
      if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 0.0012) {
        draft.points.push({ x: point.x, y: point.y });
      }
    }
    redrawAnnotations();
  });
  document.addEventListener("mouseup", () => {
    state.annotationErasing = false;
    if (state.annotationResize) {
      state.annotationResize = null;
      updateAnnotationBar();
      return;
    }
    if (state.annotationMove) {
      state.annotationMove = null;
      updateAnnotationBar();
      return;
    }
    const draft = state.annotationDraft;
    if (!draft) return;
    state.annotationDraft = null;
    let committed = null;
    if (draft.type === "rect" || draft.type === "ellipse") {
      if (draft.w > 0.003 && draft.h > 0.003) committed = draft;
    } else if (draft.type === "line" || draft.type === "arrow") {
      if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 0.01) committed = draft;
    } else if (draft.type === "erase") {
      if (draft.points.length >= 1) committed = draft;
    } else if (draft.points.length > 1) {
      committed = draft;
    }
    if (committed) {
      delete committed.startX;
      delete committed.startY;
      currentAnnotations().push(committed);
      if (committed.type === "erase") {
        state.selectedAnnotationId = null;
      } else {
        // 画完自动切回选择工具，方便马上拖动位置
        state.annotationTool = "select";
        state.selectedAnnotationId = committed.id;
      }
      updateAnnotationBar();
    }
    redrawAnnotations();
  });

  // 长按左键：右滑放大、左滑缩小，以按下点为锚点
  let zoomDrag = null;
  const endZoomDrag = () => {
    if (!zoomDrag) return;
    zoomDrag = null;
    previewImg?.classList.remove("is-zooming");
  };
  previewImg?.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    zoomDrag = {
      startX: event.clientX,
      startY: event.clientY,
      startScale: state.imageZoomScale || 1,
    };
    previewImg.classList.add("is-zooming");
  });
  previewImg?.addEventListener("contextmenu", (event) => event.preventDefault());
  document.addEventListener("mousemove", (event) => {
    if (!zoomDrag) return;
    const dx = event.clientX - zoomDrag.startX;
    // 右滑（dx>0）放大，左滑缩小；指数手感，滑得越远变化越快
    const target = zoomDrag.startScale * Math.exp(dx / 320);
    applyZoomAtPoint(zoomDrag.startX, zoomDrag.startY, target);
  });
  document.addEventListener("mouseup", endZoomDrag);
  window.addEventListener("blur", endZoomDrag);
  previewImg?.addEventListener("wheel", (event) => {
    if ((state.imageZoomScale || 1) <= 1.001) return;
    event.preventDefault();
    const step = event.deltaY;
    if (event.shiftKey) {
      applyImageZoom(state.imageZoomScale, (state.imagePanX || 0) - step, state.imagePanY || 0);
    } else {
      applyImageZoom(state.imageZoomScale, state.imagePanX || 0, (state.imagePanY || 0) - step);
    }
  }, { passive: false });

  overlay.addEventListener("click", (event) => {
    const shapesTrigger = event.target.closest(".annotate-shapes-trigger");
    if (shapesTrigger) {
      event.preventDefault();
      event.stopPropagation();
      const menu = overlay.querySelector(".annotate-shapes-menu");
      if (menu) menu.hidden = !menu.hidden;
      return;
    }
    const shapeButton = event.target.closest("[data-shape]");
    if (shapeButton) {
      event.preventDefault();
      event.stopPropagation();
      const menu = overlay.querySelector(".annotate-shapes-menu");
      if (menu) menu.hidden = true;
      setAnnotationTool(shapeButton.dataset.shape);
      return;
    }
    const annotateButton = event.target.closest("[data-annotate-tool]");
    if (annotateButton) {
      event.preventDefault();
      event.stopPropagation();
      handleAnnotationTool(annotateButton.dataset.annotateTool);
      return;
    }
    if (event.target.closest(".image-preview-reset")) {
      resetImageZoom();
      return;
    }
    if (event.target.closest(".image-preview-zoom")) {
      resetImageZoom();
      return;
    }
    if (event.target.closest(".image-preview-start")) {
      toggleImagePreviewSplit(true);
      return;
    }
    if (event.target.closest(".image-preview-side-collapse")) {
      toggleImagePreviewSplit(false);
      return;
    }
    if (event.target.closest(".image-preview-side-save")) {
      const form = document.querySelector("#imageMaterialForm");
      if (form) form.requestSubmit();
      return;
    }
    if (event.target.closest(".image-preview-nav.is-prev")) {
      stepImagePreview(-1);
      return;
    }
    if (event.target.closest(".image-preview-nav.is-next")) {
      stepImagePreview(1);
      return;
    }
    if (event.target === overlay || event.target.closest(".image-preview-close")) {
      closeImagePreview();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (!state.imagePreviewOpen) return;
    if (event.key === "Escape") {
      closeAnnotationMenu();
      closeImagePreview();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepImagePreview(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepImagePreview(1);
    }
  });
  return overlay;
}

function renderImagePreview() {
  const overlay = ensureImagePreviewOverlay();
  const images = state.imagePickerImages || [];
  const index = images.findIndex((image) => imageKey(image) === state.imagePreviewKey);
  const image = index >= 0 ? images[index] : null;
  const img = overlay.querySelector(".image-preview-img");
  const counter = overlay.querySelector(".image-preview-counter");
  const prev = overlay.querySelector(".image-preview-nav.is-prev");
  const next = overlay.querySelector(".image-preview-nav.is-next");
  if (!image) {
    closeImagePreview();
    return;
  }
  img.src = image.local_url || image.source_url || "";
  img.alt = `第 ${image.index || index + 1} 张图片`;
  const hasMultiple = images.length > 1;
  prev.disabled = !hasMultiple;
  next.disabled = !hasMultiple;
  counter.textContent = `${index + 1} / ${images.length}`;
  resetImageZoom();
  updateAnnotationBar();
  redrawAnnotations();
  overlay.classList.add("is-open");
  state.imagePreviewOpen = true;
  window.requestAnimationFrame(positionPreviewStartButton);
}

function openImagePreview(image) {
  if (!image) return;
  rememberMaterialDraft(state.imagePreviewKey);
  state.imagePreviewKey = imageKey(image);
  restoreMaterialDraftFor(state.imagePreviewKey);
  renderImagePreview();
  // 点图即进入拆图分屏，不需要再点「开始」
  toggleImagePreviewSplit(true);
}

const MATERIAL_TAG_FIELD_KEYS = [
  "compositionTagsInput",
  "colorTagsInput",
  "actionTagsInput",
  "clothingTagsInput",
  "moodTagsInput",
  "peopleTagsInput",
  "lightTagsInput",
  "sceneInput",
  "timeTagsInput",
  "weatherTagsInput",
  "angleTagsInput",
  "focalLengthTagsInput",
  "customTagsInput",
];

const MATERIAL_PLAIN_FIELD_KEYS = [
  "shotTypeSelect",
  "learningNoteTextarea",
  "remakeHintTextarea",
  "materialStatusSelect",
  "materialRatingSelect",
];

function captureMaterialFormState() {
  const snapshot = { tags: {}, plain: {}, remakeReady: false };
  MATERIAL_TAG_FIELD_KEYS.forEach((key) => {
    const input = el[key];
    const field = input ? state.tokenFields.get(input) : null;
    snapshot.tags[key] = field ? field.getValues() : [];
  });
  MATERIAL_PLAIN_FIELD_KEYS.forEach((key) => {
    const node = el[key];
    if (node) snapshot.plain[key] = node.value;
  });
  snapshot.remakeReady = Boolean(el.remakeReadyCheckbox?.checked);
  return snapshot;
}

function restoreMaterialFormState(snapshot) {
  const source = snapshot || state.materialFormDefaults || { tags: {}, plain: {} };
  MATERIAL_TAG_FIELD_KEYS.forEach((key) => {
    const input = el[key];
    const field = input ? state.tokenFields.get(input) : null;
    if (field) field.setValues((source.tags && source.tags[key]) || []);
  });
  MATERIAL_PLAIN_FIELD_KEYS.forEach((key) => {
    const node = el[key];
    if (!node) return;
    const value = source.plain && key in source.plain ? source.plain[key] : "";
    node.value = value;
  });
  if (el.remakeReadyCheckbox) {
    el.remakeReadyCheckbox.checked = Boolean(source.remakeReady);
  }
  setImageMaterialNotice("", "");
}

function rememberMaterialDraft(key) {
  if (!key) return;
  if (!state.materialDrafts) state.materialDrafts = new Map();
  state.materialDrafts.set(key, captureMaterialFormState());
}

const MATERIAL_GROUP_TO_FIELD = {
  composition: "compositionTagsInput",
  color: "colorTagsInput",
  action: "actionTagsInput",
  clothing: "clothingTagsInput",
  mood: "moodTagsInput",
  people: "peopleTagsInput",
  light: "lightTagsInput",
  scene: "sceneInput",
  time: "timeTagsInput",
  weather: "weatherTagsInput",
  angle: "angleTagsInput",
  focal_length: "focalLengthTagsInput",
  shot: "shotTypeSelect",
  custom: "customTagsInput",
};

function snapshotFromMaterial(material) {
  if (!material) return null;
  const snapshot = { tags: {}, plain: {}, remakeReady: Boolean(material.remake_ready) };
  Object.entries(MATERIAL_GROUP_TO_FIELD).forEach(([group, fieldKey]) => {
    const values = (material.tags && material.tags[group]) || [];
    if (fieldKey === "shotTypeSelect") {
      snapshot.plain.shotTypeSelect = values[0] || "";
    } else {
      snapshot.tags[fieldKey] = values;
    }
  });
  snapshot.plain.learningNoteTextarea = material.learning_note || "";
  snapshot.plain.remakeHintTextarea = material.remake_hint || "";
  snapshot.plain.materialStatusSelect = material.status || "";
  snapshot.plain.materialRatingSelect = material.rating ? String(material.rating) : "";
  return snapshot;
}

function restoreMaterialDraftFor(key) {
  if (!state.materialDrafts) state.materialDrafts = new Map();
  const draft = state.materialDrafts.get(key);
  if (draft) {
    restoreMaterialFormState(draft);
    return;
  }
  const image = (state.imagePickerImages || []).find((item) => imageKey(item) === key);
  const material = image ? state.materialByImage?.get(Number(image.index)) : null;
  restoreMaterialFormState(material ? snapshotFromMaterial(material) : null);
}

async function loadMaterialsForCurrentNote(pageId) {
  if (!pageId) return;
  try {
    const data = await requestJson(`/api/materials/for-note?page_id=${encodeURIComponent(pageId)}`);
    const map = new Map();
    (data.materials || []).forEach((material) => {
      const index = Number(material.image_index) || 0;
      if (index) map.set(index, material);
    });
    state.materialByImage = map;
  } catch (error) {
    state.materialByImage = new Map();
  }
}

function stepImagePreview(delta) {
  const images = state.imagePickerImages || [];
  if (images.length <= 1) return;
  const current = images.findIndex((image) => imageKey(image) === state.imagePreviewKey);
  if (current < 0) return;
  const nextIndex = (current + delta + images.length) % images.length;
  // 切换图片：先存下当前这张的填写内容，再恢复目标图片自己的（没有就重置）
  rememberMaterialDraft(state.imagePreviewKey);
  state.imagePreviewKey = imageKey(images[nextIndex]);
  restoreMaterialDraftFor(state.imagePreviewKey);
  // 分屏填标签时，切换图片就把选中项切换到当前这张，保证保存的是眼前这张
  const overlay = document.querySelector("#imagePreviewOverlay");
  if (overlay?.classList.contains("is-split")) {
    state.selectedImageKeys = new Set([state.imagePreviewKey]);
    renderImagePicker();
  }
  renderImagePreview();
}

function closeImagePreview() {
  const overlay = document.querySelector("#imagePreviewOverlay");
  if (!overlay) return;
  toggleImagePreviewSplit(false);
  overlay.classList.remove("is-open");
  state.imagePreviewOpen = false;
  state.imagePreviewKey = "";
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result || "")));
    reader.addEventListener("error", () => reject(new Error("读取剪切板图片失败。")));
    reader.readAsDataURL(file);
  });
}

function nextPastedImageIndex(offset = 0) {
  const maxIndex = state.imagePickerImages.reduce(
    (maxValue, image) => Math.max(maxValue, Number(image.index || 0)),
    0
  );
  return maxIndex + offset + 1;
}

async function addImageFilesToPicker(files, { source = "clipboard" } = {}) {
  const imageFiles = Array.from(files || []).filter((file) =>
    String(file?.type || "").startsWith("image/")
  );
  if (!imageFiles.length) {
    setImageMaterialNotice("没有可用图片。", "error");
    return;
  }

  if (state.imagePickerImages.length + imageFiles.length > 20) {
    setImageMaterialNotice("单次最多保留 20 张待保存图片，请先保存或减少添加数量。", "error");
    return;
  }

  try {
    const imported = [];
    for (const [offset, file] of imageFiles.entries()) {
      const dataUrl = await fileToDataUrl(file);
      const index = nextPastedImageIndex(offset);
      imported.push({
        client_id: `${source}-${Date.now()}-${offset}`,
        source_url: dataUrl,
        local_url: dataUrl,
        index,
        title: `${source === "upload" ? "上传图片" : "剪切板图片"} #${index}`,
        pasted: source !== "upload",
        uploaded: source === "upload",
      });
    }
    state.imagePickerImages = [...state.imagePickerImages, ...imported];
    imported.forEach((image) => state.selectedImageKeys.add(imageKey(image)));
    renderImagePicker();
    setImageMaterialNotice(`已加入 ${imported.length} 张图片。`, "success");
  } catch (error) {
    setImageMaterialNotice(error.message || "读取图片失败。", "error");
  }
}

function handleImagePaste(event) {
  if (!el.imagePickerModal.classList.contains("is-open")) return;
  const files = Array.from(event.clipboardData?.files || []);
  if (!files.some((file) => String(file.type || "").startsWith("image/"))) return;
  event.preventDefault();
  addImageFilesToPicker(files);
}

async function openImagePicker(pageId, { refresh = false } = {}) {
  const note = getNoteById(pageId);
  if (!note) return;
  state.imagePickerNoteId = pageId;
  state.imagePickerImages = [];
  state.selectedImageKeys = new Set();
  setImageMaterialNotice("");
  setImagePickerOpen(true);
  renderImagePicker();
  setImagePickerBusy(true);
  el.imagePickerMeta.textContent = refresh ? "正在重新提取图片..." : "正在加载图片...";

  try {
    const data = await requestJson(
      `/api/notes/images?${buildQueryParams({ page_id: pageId, refresh: refresh ? "1" : "" })}`
    );
    state.imagePickerImages = data.images || [];
    if (state.imagePickerImages.length === 1) {
      state.selectedImageKeys.add(imageKey(state.imagePickerImages[0]));
    }
    // 拉取这篇笔记已保存的素材，重新进入拆图时回填每张图选过的标签
    state.materialDrafts = new Map();
    await loadMaterialsForCurrentNote(pageId);
    renderImagePicker();
  } catch (error) {
    el.imagePickerGrid.innerHTML = `<div class="image-picker-empty">${escapeHtml(error.message)}</div>`;
    setMessage(error.message, "error");
  } finally {
    setImagePickerBusy(false);
  }
}

function toggleImageSelection(key) {
  if (!key) return;
  if (state.selectedImageKeys.has(key)) {
    state.selectedImageKeys.delete(key);
  } else {
    state.selectedImageKeys.add(key);
  }
  renderImagePicker();
}

function selectedImageItems() {
  return state.imagePickerImages.filter((image) =>
    state.selectedImageKeys.has(imageKey(image))
  );
}

async function submitPhotoMaterials(event) {
  event.preventDefault();
  if (state.imagePickerBusy) return;
  const previewOverlay = document.querySelector("#imagePreviewOverlay");
  const focusImage =
    state.imagePreviewOpen && state.imagePreviewKey
      ? (state.imagePickerImages || []).find((image) => imageKey(image) === state.imagePreviewKey)
      : null;
  const inSplitMode = Boolean(
    previewOverlay?.classList.contains("is-split") && state.imagePreviewOpen && state.imagePreviewKey
  );
  // 只要预览开着，就只保存眼前这一张，避免把同一套标签写到多张图上
  const selected = focusImage ? [focusImage] : selectedImageItems();
  if (!selected.length) {
    setImageMaterialNotice("请先选择至少一张图片。", "error");
    return;
  }

  const sharedFields = {
    composition_tags: tokenFieldValue(el.compositionTagsInput),
    action_tags: tokenFieldValue(el.actionTagsInput),
    scene: tokenFieldValue(el.sceneInput),
    shot_type: tokenFieldValue(el.shotTypeSelect),
    clothing_tags: tokenFieldValue(el.clothingTagsInput),
    weather_tags: tokenFieldValue(el.weatherTagsInput),
    time_tags: tokenFieldValue(el.timeTagsInput),
    people_tags: tokenFieldValue(el.peopleTagsInput),
    focal_length_tags: tokenFieldValue(el.focalLengthTagsInput),
    angle_tags: tokenFieldValue(el.angleTagsInput),
    light_tags: tokenFieldValue(el.lightTagsInput),
    color_tags: tokenFieldValue(el.colorTagsInput),
    mood_tags: tokenFieldValue(el.moodTagsInput),
    custom_tags: tokenFieldValue(el.customTagsInput),
    learning_note: el.learningNoteTextarea.value,
    remake_hint: el.remakeHintTextarea.value,
    status: el.materialStatusSelect.value,
    rating: el.materialRatingSelect.value,
    remake_ready: el.remakeReadyCheckbox.checked,
    upload_to_notion: el.materialUploadCheckbox.checked,
  };
  const items = selected.map((image) => ({ ...image, ...sharedFields }));

  setImagePickerBusy(true);
  el.saveMaterialsButton.textContent = "正在保存...";
  setImageMaterialNotice(
    el.materialUploadCheckbox.checked
      ? `正在保存 ${selected.length} 张图片并上传到 Notion，可能需要几秒...`
      : `正在保存 ${selected.length} 张图片...`,
    "busy"
  );
  try {
    const data = await requestJson("/api/materials/photo", {
      method: "POST",
      body: JSON.stringify({
        page_id: state.imagePickerNoteId,
        items,
      }),
    });
    const createdLinks = (data.created || []).map((item) => ({
      title: item.index ? `素材 #${item.index}` : "素材",
      fullTitle: item.title || "",
      url: item.url,
    }));
    if (data.failed) {
      const firstFailure = data.failures?.[0]?.error;
      setImageMaterialNotice(
        `${data.message || "部分素材保存失败。"}${firstFailure ? ` ${firstFailure}` : ""}`,
        "error",
        createdLinks
      );
      setMessage(data.message || "部分摄影素材保存失败。", "error");
    } else {
      setImageMaterialNotice(
        data.message || `已保存 ${createdLinks.length} 张摄影素材。`,
        "success",
        createdLinks
      );
      setMessage(data.message || "摄影素材已保存。", "success");
      notifyMaterialsUpdated();
      const overlay = previewOverlay;
      if (inSplitMode) {
        // 分屏里保存：保留当前这张的勾选、标签和右侧滚动位置
        const side = overlay.querySelector(".image-preview-side");
        const sideScroll = side ? side.scrollTop : 0;
        state.selectedImageKeys = new Set([state.imagePreviewKey]);
        rememberMaterialDraft(state.imagePreviewKey);
        renderImagePicker();
        if (side) side.scrollTop = sideScroll;
        if (!overlay.classList.contains("is-split")) toggleImagePreviewSplit(true);
      } else {
        state.selectedImageKeys = new Set();
        renderImagePicker();
        if (state.imagePreviewOpen) closeImagePreview();
      }
    }
  } catch (error) {
    const helpText = error.message.includes("NOTION_MATERIAL_DATABASE_ID")
      ? `${error.message} 保存前需要先在 program/config.json 配置摄影素材库。`
      : error.message;
    setImageMaterialNotice(helpText, "error");
    setMessage(helpText, "error");
  } finally {
    el.saveMaterialsButton.textContent = "保存选中图片";
    setImagePickerBusy(false);
  }
}

function onCoverError(img) {
  // Avoid infinite retry loops if the local fallback also fails.
  if (img.dataset.coverRetried) {
    img.classList.add("is-failed");
    return;
  }
  img.dataset.coverRetried = "1";

  const cardEl = img.closest(".card");
  const pageId = cardEl && cardEl.dataset.pageId;
  if (!pageId) {
    img.classList.add("is-failed");
    return;
  }

  fetch("/api/notes/cover", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page_id: pageId }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data && data.ok && data.cover) {
        img.src = data.cover;
      } else {
        img.classList.add("is-failed");
      }
    })
    .catch(() => {
      img.classList.add("is-failed");
    });
}

function renderCard(note) {
  const title = note.title || "未命名笔记";
  const sourceUrl = note.url || "";
  const notionUrl = note.notion_url || "#";
  const cover = note.cover || "";
  const isSelected = state.selectedIds.has(note.id);
  const status = note.status || "";
  const statusClass = status ? "" : "is-empty";

  const tagRemoveMode = state.tagRemoveModePageId === note.id;
  const tagChips = renderEditableTags(splitTags(note.tags), note.id, tagRemoveMode, state.tagRemoveSelection);
  const removeMode = state.albumRemoveModePageId === note.id;
  const albumChips = renderAlbumChips(note.albums || [], note.id, removeMode, state.albumRemoveSelection);

  const coverHtml = cover
    ? `<img class="cover-img" src="${escapeAttr(cover)}" referrerpolicy="no-referrer" loading="lazy" alt="" onerror="onCoverError(this)" />`
    : '<div class="cover-fallback">无封面</div>';

  return `
    <article class="card ${isSelected ? "is-selected" : ""}" data-page-id="${escapeHtml(note.id)}">
      <div class="cover">
        ${coverHtml}
        <input type="checkbox" class="check" ${isSelected ? "checked" : ""} aria-label="选择笔记" />
      </div>
      <div class="body">
        <div class="title">${escapeHtml(title)}</div>
        ${
          note.author
            ? `
              <button
                class="author-copy"
                type="button"
                data-author="${escapeAttr(note.author)}"
                data-note-url="${escapeAttr(note.url || "")}"
                data-author-url="${escapeAttr(note.author_url || "")}"
                title="点击打开作者主页（按昵称搜索）｜Shift+点击复制作者名"
                aria-label="打开作者主页 ${escapeAttr(note.author)}"
              >
                <span class="author-mark" aria-hidden="true">@</span>
                <span class="author-name">${escapeHtml(note.author)}</span>
                <span class="author-copy-state" aria-hidden="true">↗</span>
              </button>
            `
            : ""
        }
        ${tagChips}
        <div class="card-bottom">
          <div class="card-bottom-row card-bottom-row-albums">
            <div class="card-bottom-albums">
              ${albumChips}
              <span class="album-tools">
                <button class="album-tool album-tool-add" type="button" data-page-id="${escapeAttr(note.id)}" title="给这篇增加专辑" aria-label="增加专辑">＋</button>
                <button class="album-tool album-tool-remove${removeMode ? " is-active" : ""}" type="button" data-page-id="${escapeAttr(note.id)}" title="${removeMode ? "退出移除模式" : "进入移除专辑模式"}" aria-label="移除专辑">－</button>
              </span>
            </div>
            <button class="card-bottom-split split-images-button" type="button" data-page-id="${escapeAttr(note.id)}">拆图</button>
          </div>
          <div class="card-bottom-row card-bottom-row-status">
            <span class="card-bottom-status status ${statusClass}" title="状态：${escapeAttr(status || "无状态")}">
              <span class="status-label">状态</span>
              <span class="status-text">${escapeHtml(status || "无状态")}</span>
            </span>
            <span class="card-bottom-links links">
              ${sourceUrl ? `<a class="source-link" href="${escapeAttr(sourceUrl)}" data-page-id="${escapeAttr(note.id)}" target="_blank" rel="noreferrer">原文</a>` : ""}
              <a href="${escapeAttr(notionUrl)}" target="_blank" rel="noreferrer">Notion</a>
            </span>
          </div>
        </div>
      </div>
    </article>
  `;
}

function stableTagColorIndex(value) {
  let hash = 0;
  for (const character of String(value || "")) {
    hash = (hash * 31 + character.codePointAt(0)) | 0;
  }
  return Math.abs(hash) % TAG_COLOR_COUNT;
}

function renderChips(items, className = "tag", { colorful = false } = {}) {
  if (!items.length) return "";
  return `<div class="tag-list">${items
    .map((item) => {
      const colorClass = colorful
        ? ` is-color-${stableTagColorIndex(item)}`
        : "";
      return `<span class="${className}${colorClass}">${escapeHtml(item)}</span>`;
    })
    .join("")}</div>`;
}

function renderEditableTags(items, pageId, removeMode = false, removeSelection = null) {
  const selected = removeSelection instanceof Set ? removeSelection : new Set();
  const chips = (items || [])
    .map((item) => {
      const picked = removeMode && selected.has(item);
      const classes = [
        "tag",
        `is-color-${stableTagColorIndex(item)}`,
        "tag-editable",
        removeMode ? "is-remove-mode" : "",
        picked ? "is-remove-target" : "",
      ].filter(Boolean).join(" ");
      const hint = removeMode
        ? (picked ? "再点一下取消选中" : "点击选中，再点 － 删除")
        : "标签";
      return `
        <span class="${classes}" data-tag="${escapeAttr(item)}" data-page-id="${escapeAttr(pageId)}" title="${hint}">
          <span class="tag-label">${escapeHtml(item)}</span>
          ${removeMode ? `<span class="tag-mark">${picked ? "×" : "○"}</span>` : ""}
        </span>`;
    })
    .join("");
  return `<div class="tag-list tag-list-editable" data-page-id="${escapeAttr(pageId)}">${chips}<span class="tag-tools"><button class="tag-tool tag-tool-add" type="button" title="添加标签" aria-label="添加标签">＋</button><button class="tag-tool tag-tool-remove${removeMode ? " is-active" : ""}" type="button" title="${removeMode ? "删除选中的标签" : "进入删除标签模式"}" aria-label="删除标签">－</button></span></div>`;
}

function renderAlbumChips(items, pageId = "", removeMode = false, removeSelection = null) {
  const selected = removeSelection instanceof Set ? removeSelection : new Set();
  if (!items.length) {
    return pageId
      ? `<div class="album-list" aria-label="当前专辑"><span class="album-chip is-clickable is-empty${removeMode ? " is-remove-mode" : ""}" data-page-id="${escapeAttr(pageId)}" title="点击选择专辑"><span class="album-chip-label">未分类</span><span class="album-chip-caret">▾</span></span></div>`
      : "";
  }
  return `<div class="album-list" aria-label="当前专辑">${items
    .map((item) => {
      const isPicked = removeMode && selected.has(item);
      const classes = [
        "album-chip",
        pageId ? "is-clickable" : "",
        removeMode ? "is-remove-mode" : "",
        isPicked ? "is-remove-target" : "",
      ].filter(Boolean).join(" ");
      const hint = removeMode
        ? (isPicked ? "再点一下取消选中" : "点击选中，再点 － 删除")
        : "点击切换专辑";
      return `
        <span class="${classes}" ${pageId ? `data-page-id="${escapeAttr(pageId)}" data-album="${escapeAttr(item)}"` : ""} title="${pageId ? hint : `专辑：${escapeAttr(item)}`}" aria-label="专辑：${escapeAttr(item)}">
          <span class="album-chip-label">${escapeHtml(item)}</span>
          ${pageId ? `<span class="album-chip-caret">${removeMode ? (isPicked ? "×" : "○") : "▾"}</span>` : ""}
        </span>
      `;
    })
    .join("")}</div>`;
}

function splitTags(tags) {
  if (!tags) return [];
  return tags
    .split(/[,\s，#]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function updateSelection() {
  const selectedCount = state.selectedIds.size;
  const hasSelection = selectedCount > 0;
  const hasAlbum = Boolean(filterValue(el.targetAlbumSelect.value));
  const hasStatus = Boolean(filterValue(el.batchStatusSelect.value));

  el.selectedCount.textContent = selectedCount;
  if (el.selectionInlineCount) {
    el.selectionInlineCount.textContent = hasSelection
      ? `已选 ${selectedCount} 篇`
      : "未选择";
    el.selectionInlineCount.classList.toggle("has-selection", hasSelection);
  }
  el.selectAllButton.disabled = state.batchBusy || state.notes.length === 0;
  el.clearSelectionButton.disabled = state.batchBusy || !hasSelection;
  el.targetAlbumSelect.disabled = state.batchBusy;
  el.batchStatusSelect.disabled = state.batchBusy;
  el.aiClassifyButton.disabled = state.batchBusy || !hasSelection;
  el.batchStatusButton.disabled = state.batchBusy || !hasSelection || !hasStatus;
  el.repairCoverButton.disabled = state.batchBusy || !hasSelection;
  el.cleanTagsButton.disabled = state.batchBusy || !hasSelection;
  el.mergeDuplicatesButton.disabled = state.batchBusy || selectedCount < 2;
  el.albumActionButtons.forEach((button) => {
    button.disabled = state.batchBusy || !hasSelection || !hasAlbum;
  });
  el.createAlbumButton.disabled = state.batchBusy || state.albumEditorBusy;
  el.renameAlbumButton.disabled =
    state.batchBusy || state.albumEditorBusy || !getSelectedTargetAlbum();
  syncAlbumPickers();
}

function handleTargetAlbumChange() {
  updateSelection();
}

function selectAllVisible() {
  state.notes.forEach((note) => state.selectedIds.add(note.id));
  renderNotes();
  updateSelection();
}

function clearSelection() {
  state.selectedIds.clear();
  renderNotes();
  updateSelection();
}

function shouldClearSelectionOnBlankClick(event) {
  if (!state.selectedIds.size || state.dragSelect || state.suppressNextCardClick) {
    return false;
  }
  if (event.button && event.button !== 0) return false;

  const target = event.target;
  if (
    target.closest?.(
      [
        ".card",
        ".control-dock",
        ".bulk-panel",
        ".album-description-panel",
        ".album-picker",
        ".description-dock-trigger",
        ".description-panel-backdrop",
        ".album-editor-modal",
        ".album-editor-backdrop",
        ".context-menu",
        ".selection-gesture-hint",
        "a",
        "button",
        "input",
        "select",
        "textarea",
        "label",
      ].join(", ")
    )
  ) {
    return false;
  }

  return Boolean(
    target === document.body ||
      target === el.backgroundLayer ||
      target.closest?.(".app-shell, .grid-wrap, .grid")
  );
}

function setBatchBusy(button, isBusy, busyLabel = "处理中...") {
  state.batchBusy = isBusy;
  el.bulkPanel.setAttribute("aria-busy", String(isBusy));
  el.bulkPanel.classList.toggle("is-busy", isBusy);
  if (button) {
    if (isBusy) {
      button.dataset.idleLabel = button.textContent;
      button.textContent = busyLabel;
      button.classList.add("is-loading");
    } else {
      button.textContent = button.dataset.idleLabel || button.textContent;
      button.classList.remove("is-loading");
    }
  }
  updateSelection();
}

function formatElapsed(seconds) {
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  const restSeconds = seconds % 60;
  return restSeconds ? `${minutes} 分 ${restSeconds} 秒` : `${minutes} 分`;
}

function describeBatchAction(action, payload, count) {
  if (action === "status") {
    return `正在将 ${count} 篇笔记改为「${payload.status}」`;
  }
  if (action === "album") {
    const modeLabels = {
      append: "追加到专辑",
      move: "移动到专辑",
      remove: "从专辑移除",
    };
    return `正在将 ${count} 篇笔记${modeLabels[payload.mode] || "整理到专辑"}「${payload.album_name}」`;
  }
  if (action === "ai-classify") return `正在重新分类 ${count} 篇笔记`;
  if (action === "repair-cover") return `正在补全 ${count} 篇笔记的封面`;
  if (action === "clean-tags") return `正在清理 ${count} 篇笔记的无效标签`;
  if (action === "merge-duplicates") return `正在检查并合并 ${count} 篇笔记的重复记录`;
  return `正在处理 ${count} 篇笔记`;
}

function stopBatchProgress() {
  if (!state.batchProgressTimer) return;
  clearInterval(state.batchProgressTimer);
  state.batchProgressTimer = 0;
}

function startBatchProgress({ action, payload, count }) {
  stopBatchProgress();
  const startedAt = Date.now();
  const baseMessage = describeBatchAction(action, payload, count);

  const renderProgress = () => {
    const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    const slowHint =
      elapsed >= BATCH_SLOW_HINT_SECONDS
        ? "Notion 正在写入，仍在等待返回；这通常不是页面卡死。"
        : "请保持页面打开。";
    setMessage(`${baseMessage}… 已等待 ${formatElapsed(elapsed)}。${slowHint}`, "busy");
  };

  renderProgress();
  state.batchProgressTimer = window.setInterval(
    renderProgress,
    BATCH_PROGRESS_TICK_MS
  );
}

async function runBatchAction({
  action,
  button,
  payload = {},
  busyLabel = "处理中...",
  confirmText = "",
}) {
  const pageIds = Array.from(state.selectedIds);
  if (!pageIds.length || state.batchBusy) return;
  if (confirmText && !window.confirm(confirmText)) return;

  setBatchBusy(button, true, busyLabel);
  startBatchProgress({ action, payload, count: pageIds.length });

  try {
    const data = await requestJson("/api/notes/batch", {
      method: "POST",
      body: JSON.stringify({
        action,
        page_ids: pageIds,
        ...payload,
      }),
    });
    const firstFailure = data.failures?.[0]?.error;
    const resultMessage =
      data.message || "批量操作已完成。";
    const detailedMessage =
      data.failed && firstFailure
        ? `${resultMessage} 首个失败原因：${firstFailure}`
        : resultMessage;
    const resultType = data.failed ? "error" : "success";
    await loadNotes();
    setMessage(detailedMessage, resultType);
  } catch (error) {
    setMessage(error.message, "error");
  } finally {
    stopBatchProgress();
    setBatchBusy(button, false);
  }
}

function runAlbumAction(event) {
  const button = event.currentTarget;
  const mode = button.dataset.albumMode;
  const albumName = filterValue(el.targetAlbumSelect.value);
  if (!albumName) return;

  const labels = {
    append: "追加专辑",
    move: "移动专辑",
    remove: "移除专辑",
  };
  let confirmText = "";
  if (mode === "move") {
    confirmText = `移动后会用目标专辑替换所选 ${state.selectedIds.size} 篇笔记的原有专辑，确定继续吗？`;
  } else if (mode === "remove") {
    confirmText = `确定从所选 ${state.selectedIds.size} 篇笔记中移除该专辑吗？`;
  }

  runBatchAction({
    action: "album",
    button,
    payload: { album_name: albumName, mode },
    busyLabel: `${labels[mode]}中...`,
    confirmText,
  });
}

function runAiClassification() {
  runBatchAction({
    action: "ai-classify",
    button: el.aiClassifyButton,
    busyLabel: "AI 分类中...",
    confirmText: `AI 会重新分析并替换所选 ${state.selectedIds.size} 篇笔记的当前专辑，确定继续吗？`,
  });
}

function runStatusUpdate() {
  const status = filterValue(el.batchStatusSelect.value);
  if (!status) return;
  runBatchAction({
    action: "status",
    button: el.batchStatusButton,
    payload: { status },
    busyLabel: "修改状态中...",
  });
}

function runCoverRepair() {
  runBatchAction({
    action: "repair-cover",
    button: el.repairCoverButton,
    busyLabel: "修复封面中...",
  });
}

function runTagCleanup() {
  runBatchAction({
    action: "clean-tags",
    button: el.cleanTagsButton,
    busyLabel: "清理标签中...",
  });
}

function runDuplicateMerge() {
  runBatchAction({
    action: "merge-duplicates",
    button: el.mergeDuplicatesButton,
    busyLabel: "合并重复项中...",
    confirmText:
      `将检查所选 ${state.selectedIds.size} 篇笔记。重复项的标签和专辑会先合并，` +
      "随后移入 Notion 回收站；该操作不可在管理台内撤销。确定继续吗？",
  });
}

function openContextNoteLink(type) {
  const note = getNoteById(state.contextNoteId);
  const url = type === "source" ? note?.url : note?.notion_url;
  if (!url || url === "#") {
    setMessage(type === "source" ? "这篇笔记没有原文链接。" : "这篇笔记没有 Notion 链接。", "error");
    hideContextMenu();
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
  hideContextMenu();
}

async function updateContextNoteStatus(status) {
  const pageId = state.contextNoteId;
  const note = getNoteById(pageId);
  if (!pageId || !note || !status) {
    hideContextMenu();
    return;
  }
  if (note.status === status) {
    hideContextMenu();
    return;
  }

  hideContextMenu();
  setMessage(`正在将《${note.title || "未命名笔记"}》改为「${status}」...`, "busy");

  try {
    const data = await requestJson("/api/notes/batch", {
      method: "POST",
      body: JSON.stringify({
        action: "status",
        page_ids: [pageId],
        status,
      }),
    });
    if (data.failed) {
      const firstFailure = data.failures?.[0]?.error;
      setMessage(
        `${data.message || "状态修改失败。"}${firstFailure ? ` 首个失败原因：${firstFailure}` : ""}`,
        "error"
      );
      return;
    }

    note.status = status;
    const activeStatus = filterValue(el.statusSelect.value);
    if (activeStatus && activeStatus !== status) {
      removeRenderedCard(pageId);
    } else {
      updateRenderedCardStatus(pageId, status);
    }
    setMessage(data.message || `已改为「${status}」。`, data.failed ? "error" : "success");
  } catch (error) {
    setMessage(error.message, "error");
  }
}

async function deleteContextNote() {
  const pageId = state.contextNoteId;
  const note = getNoteById(pageId);
  if (!pageId || !note) {
    hideContextMenu();
    return;
  }

  const title = note.title || "未命名笔记";
  if (!window.confirm(`确定要删除《${title}》吗？\n\n该操作会把这篇笔记移入 Notion 回收站。`)) {
    hideContextMenu();
    return;
  }

  hideContextMenu();
  setMessage("正在删除笔记...");

  try {
    const data = await requestJson("/api/notes/delete", {
      method: "POST",
      body: JSON.stringify({ page_id: pageId }),
    });
    state.selectedIds.delete(pageId);
    state.notes = state.notes.filter((item) => item.id !== pageId);
    renderNotes();
    updateSelection();
    updateResultMeta();
    setMessage(data.message || "笔记已移入 Notion 回收站。", "success");
  } catch (error) {
    setMessage(error.message, "error");
  }
}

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

function truncate(value, length) {
  return value.length > length ? `${value.slice(0, length)}...` : value;
}

function initializeTokenFields() {
  for (const [inputKey, label, options] of [...TOKEN_FIELD_INPUTS, ...MATERIAL_TOKEN_FIELD_INPUTS]) {
    const input = el[inputKey];
    if (!input || state.tokenFields.has(input)) continue;
    const isMaterialField = MATERIAL_TOKEN_FIELD_INPUTS.some(([key]) => key === inputKey);
    state.tokenFields.set(
      input,
      new TokenField(input, label, isMaterialField ? { ...options, persistKey: inputKey } : options)
    );
  }
}

function bindEvents() {
  ensureContextMenu();
  initializeTokenFields();
  el.searchButton.addEventListener("click", loadNotes);
  el.refreshButton.addEventListener("click", loadNotes);
  el.selectAllButton.addEventListener("click", selectAllVisible);
  el.clearSelectionButton.addEventListener("click", clearSelection);
  el.aiClassifyButton.addEventListener("click", runAiClassification);
  el.batchStatusButton.addEventListener("click", runStatusUpdate);
  el.repairCoverButton.addEventListener("click", runCoverRepair);
  el.cleanTagsButton.addEventListener("click", runTagCleanup);
  el.mergeDuplicatesButton.addEventListener("click", runDuplicateMerge);
  el.albumActionButtons.forEach((button) => {
    button.addEventListener("click", runAlbumAction);
  });
  el.notesGrid.addEventListener("pointerdown", handleNotesGridPointerDown);
  window.addEventListener("pointermove", handleDragSelectionPointerMove, {
    passive: false,
  });
  window.addEventListener("pointerup", handleDragSelectionPointerUp);
  window.addEventListener("pointercancel", handleDragSelectionCancel);
  el.createAlbumButton.addEventListener("click", () =>
    openAlbumEditor("create")
  );
  el.renameAlbumButton.addEventListener("click", () =>
    openAlbumEditor("rename")
  );
  el.albumEditorForm.addEventListener("submit", submitAlbumEditor);
  el.albumEditorClose.addEventListener("click", () => closeAlbumEditor());
  el.albumEditorCancel.addEventListener("click", () => closeAlbumEditor());
  el.albumEditorBackdrop.addEventListener("click", () => closeAlbumEditor());
  el.imagePickerClose.addEventListener("click", closeImagePicker);
  el.imagePickerBackdrop.addEventListener("click", closeImagePicker);
  el.imagePickerRefresh.addEventListener("click", () => {
    if (state.imagePickerNoteId) {
      openImagePicker(state.imagePickerNoteId, { refresh: true });
    }
  });
  el.imageDownloadButton?.addEventListener("click", openImageDownloadDialog);
  el.imagePasteZone?.addEventListener("click", () => {
    el.imagePasteZone.focus();
  });
  el.imagePasteZone?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      el.imagePasteZone.focus();
    }
  });
  el.imagePasteZone?.addEventListener("dragover", (event) => {
    event.preventDefault();
    el.imagePasteZone.classList.add("is-dragover");
  });
  el.imagePasteZone?.addEventListener("dragleave", () => {
    el.imagePasteZone.classList.remove("is-dragover");
  });
  el.imagePasteZone?.addEventListener("drop", (event) => {
    event.preventDefault();
    el.imagePasteZone.classList.remove("is-dragover");
    addImageFilesToPicker(event.dataTransfer?.files || []);
  });
  window.addEventListener("paste", (event) => {
    if (document.activeElement === el.imagePasteZone) {
      handleImagePaste(event);
    }
  });
  el.imagePickerGrid.addEventListener("click", (event) => {
    const removeButton = event.target.closest(".image-tile-remove");
    if (removeButton) {
      event.preventDefault();
      const tile = removeButton.closest(".image-tile");
      removePickerImage(removeButton.dataset.removeKey || tile?.dataset.imageKey || "");
      return;
    }
    const tile = event.target.closest(".image-tile");
    if (!tile) return;
    if (tile.dataset.videoUrl) {
      event.preventDefault();
      openVideoSplit(tile.dataset.noteUrl, tile.dataset.videoTitle || "视频", tile.dataset.videoUrl, tile.dataset.notePageId);
      return;
    }
    if (!tile.dataset.imageKey) return;
    event.preventDefault();
    if (event.target.closest(".image-tile-preview")) {
      const image = state.imagePickerImages.find(
        (item) => imageKey(item) === tile.dataset.imageKey
      );
      openImagePreview(image);
      return;
    }
    toggleImageSelection(tile.dataset.imageKey);
  });
  bindMaterialRatingStars();
  el.imageMaterialForm.addEventListener("submit", submitPhotoMaterials);
  el.materialsButton?.addEventListener("click", () => {
    const materialsWindow = window.open("/materials.html", "_blank");
    window.setTimeout(() => publishBackgroundToMaterials(materialsWindow), 250);
    window.setTimeout(() => publishBackgroundToMaterials(materialsWindow), 900);
  });
  document.querySelector("#trashButton")?.addEventListener("click", openTrash);
  el.aestheticButton?.addEventListener("click", () => {
    window.open("/aesthetic.html", "_blank", "noopener,noreferrer");
  });
  el.statusSelect.addEventListener("change", loadNotes);
  el.albumFilterSelect.addEventListener("change", loadNotes);
  el.targetAlbumSelect.addEventListener("change", handleTargetAlbumChange);
  el.batchStatusSelect.addEventListener("change", updateSelection);
  el.backgroundButton.addEventListener("click", () => el.backgroundInput.click());
  el.clearBackgroundButton.addEventListener("click", clearBackground);
  el.backgroundInput.addEventListener("change", () => {
    handleBackgroundUpload(el.backgroundInput.files?.[0]);
  });
  el.descriptionSearchInput.addEventListener("input", renderAlbumDescriptionList);
  el.albumDescriptionToggle.addEventListener("click", () =>
    setDescriptionPanelOpen(true)
  );
  el.albumDescriptionClose.addEventListener("click", () =>
    setDescriptionPanelOpen(false)
  );
  el.descriptionPanelBackdrop.addEventListener("click", () =>
    setDescriptionPanelOpen(false)
  );
  el.descriptionDomainAll.addEventListener("click", () =>
    selectDescriptionDomain("")
  );
  el.descriptionDomainFilters.addEventListener("click", (event) => {
    const button = event.target.closest(".description-domain-button");
    if (button) selectDescriptionDomain(button.dataset.domain);
  });
  el.descriptionAlbumList.addEventListener("click", (event) => {
    const button = event.target.closest(".description-album-item");
    if (button) selectDescriptionAlbum(button.dataset.albumName);
  });
  el.descriptionAlbumList.addEventListener("dragstart", (event) => {
    const button = event.target.closest(".description-album-item");
    if (!button) return;
    state.draggedAlbumName = button.dataset.albumName || "";
    button.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", state.draggedAlbumName);
  });
  el.descriptionAlbumList.addEventListener("dragover", (event) => {
    const button = event.target.closest(".description-album-item");
    if (!button || !state.draggedAlbumName) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    el.descriptionAlbumList
      .querySelectorAll(".description-album-item.is-drag-over")
      .forEach((item) =>
        item.classList.remove("is-drag-over", "is-drop-before", "is-drop-after")
      );
    if (button.dataset.albumName !== state.draggedAlbumName) {
      const rect = button.getBoundingClientRect();
      const isAfter = event.clientY > rect.top + rect.height / 2;
      button.classList.add("is-drag-over");
      button.classList.toggle("is-drop-before", !isAfter);
      button.classList.toggle("is-drop-after", isAfter);
    }
  });
  el.descriptionAlbumList.addEventListener("dragleave", (event) => {
    const button = event.target.closest(".description-album-item");
    if (button && !button.contains(event.relatedTarget)) {
      button.classList.remove("is-drag-over", "is-drop-before", "is-drop-after");
    }
  });
  el.descriptionAlbumList.addEventListener("drop", (event) => {
    const button = event.target.closest(".description-album-item");
    if (!button || !state.draggedAlbumName) return;
    event.preventDefault();
    moveAlbumTo(state.draggedAlbumName, button.dataset.albumName || "", {
      after: button.classList.contains("is-drop-after"),
    });
    clearAlbumDragState();
  });
  el.descriptionAlbumList.addEventListener("dragend", clearAlbumDragState);
  getDescriptionTextareas().forEach((textarea) => {
    textarea.addEventListener("input", handleDescriptionDraft);
  });
  el.saveDescriptionButton.addEventListener("click", () => saveAlbumDescription());
  el.clearDescriptionButton.addEventListener("click", () =>
    saveAlbumDescription({ clear: true })
  );

  for (const input of [el.searchInput, el.titleInput, el.authorInput, el.tagInput]) {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        state.tokenFields.get(input)?.commitDraft();
        loadNotes();
      }
    });
  }

  document.addEventListener("click", (event) => {
    if (!el.contextMenu || el.contextMenu.contains(event.target)) return;
    if (!event.target.closest?.(".album-picker")) closeAlbumPickers();
    hideContextMenu();
    if (shouldClearSelectionOnBlankClick(event)) {
      clearSelection();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.dragSelect?.active) {
      handleDragSelectionCancel({ pointerId: state.dragSelect.pointerId });
      return;
    }
    if (event.key === "Escape") {
      closeAlbumPickers();
      hideContextMenu();
      if (el.albumEditorModal.classList.contains("is-open")) {
        closeAlbumEditor();
      } else if (el.imagePickerModal.classList.contains("is-open")) {
        closeImagePicker();
      } else if (state.descriptionPanelOpen) {
        setDescriptionPanelOpen(false);
      }
    }
  });
  window.addEventListener("blur", hideContextMenu);
  window.addEventListener("resize", () => {
    closeAlbumPickers();
    hideContextMenu();
    setDescriptionPanelOpen(state.descriptionPanelOpen, { persist: false });
  });
  window.addEventListener("scroll", (event) => {
    if (event.target?.closest?.(".album-picker-menu")) return;
    closeAlbumPickers();
    hideContextMenu();
  }, true);

  if (el.loadMoreSentinel && "IntersectionObserver" in window) {
    const loadMoreObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMoreNotes();
        }
      },
      { root: null, rootMargin: "900px 0px", threshold: 0 }
    );
    loadMoreObserver.observe(el.loadMoreSentinel);
  } else {
    window.addEventListener("scroll", () => {
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 900;
      if (nearBottom) loadMoreNotes();
    });
  }
}

async function init() {
  registerServiceWorker();
  loadSavedBackground();
  bindEvents();
  bindDockToggle();
  enhanceActionSelects();
  state.materialFormDefaults = captureMaterialFormState();
  restoreDescriptionPanelState();
  try {
    await loadAlbums();
    await loadAlbumDescriptions();
    await loadNotes();
  } catch (error) {
    el.resultMeta.textContent = "连接失败";
    setMessage(error.message, "error");
  }
}

function registerServiceWorker() {
  const canRegister =
    "serviceWorker" in navigator &&
    (location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1");
  if (!canRegister) return;
  navigator.serviceWorker.register("/sw.js").catch(() => {
    // The app remains fully online-capable if browser policy blocks registration.
  });
}

init();

// ------------------------------------------------------- 上方控制区折叠
function setDockCollapsed(collapsed, options = {}) {
  const dock = document.querySelector("#controlDock");
  const button = document.querySelector("#dockToggle");
  if (!dock || !button) return;
  state.dockCollapsed = collapsed;
  if (collapsed) {
    if (!options.instant) {
      dock.style.maxHeight = `${dock.scrollHeight}px`;
      // 强制回流后再收，动画才生效
      void dock.offsetHeight;
    }
    dock.classList.add("is-collapsed");
    dock.style.maxHeight = "0px";
  } else {
    dock.classList.remove("is-collapsed");
    dock.style.maxHeight = `${dock.scrollHeight}px`;
    window.setTimeout(() => {
      if (!state.dockCollapsed) dock.style.maxHeight = "";
    }, 360);
  }
  const arrow = button.querySelector(".dock-toggle-arrow") || button;
  arrow.textContent = collapsed ? "⌄" : "⌃";
  button.setAttribute("aria-expanded", String(!collapsed));
  button.title = collapsed ? "展开上方区域" : "收起上方区域";
  try {
    window.localStorage.setItem("xhs.dockCollapsed", collapsed ? "1" : "0");
  } catch (error) {
    // 忽略存储失败
  }
}

function bindDockToggle() {
  const button = document.querySelector("#dockToggle");
  const dock = document.querySelector("#controlDock");
  if (!button || !dock) return;
  button.addEventListener("click", () => setDockCollapsed(!state.dockCollapsed));
  let collapsed = false;
  try {
    collapsed = window.localStorage.getItem("xhs.dockCollapsed") === "1";
  } catch (error) {
    collapsed = false;
  }
  if (collapsed) setDockCollapsed(true, { instant: true });
}
// ------------------------------------------------------- 自定义下拉（避免弹出列表被面板裁切）
let actionSelectMenuEl = null;

function closeActionSelectMenu() {
  if (!actionSelectMenuEl) return;
  actionSelectMenuEl.remove();
  actionSelectMenuEl = null;
  document.removeEventListener("click", handleActionMenuOutside, true);
  document.removeEventListener("keydown", handleActionMenuKey, true);
}

function handleActionMenuOutside(event) {
  if (!actionSelectMenuEl) return;
  if (actionSelectMenuEl.contains(event.target)) return;
  closeActionSelectMenu();
}

function handleActionMenuKey(event) {
  if (event.key === "Escape") closeActionSelectMenu();
}

function syncActionSelectTriggers() {
  document.querySelectorAll(".action-select-trigger").forEach((trigger) => {
    const select = trigger.nextElementSibling;
    if (!select || select.tagName !== "SELECT") return;
    const option = select.options[select.selectedIndex];
    const label = option ? option.textContent : "";
    if (trigger.textContent !== label) trigger.textContent = label;
    if (trigger.disabled !== select.disabled) trigger.disabled = select.disabled;
  });
}

function openActionSelectMenu(select, trigger) {
  closeActionSelectMenu();
  syncActionSelectTriggers();
  const options = Array.from(select.options);
  if (!options.length) return;
  const rect = trigger.getBoundingClientRect();
  const menu = document.createElement("div");
  menu.className = "action-select-menu";
  menu.setAttribute("role", "listbox");
  const width = Math.min(Math.max(rect.width, 220), window.innerWidth - 16);
  menu.style.width = `${width}px`;
  menu.style.left = `${Math.min(Math.max(8, rect.left), window.innerWidth - width - 8)}px`;
  const below = window.innerHeight - rect.bottom - 14;
  const above = rect.top - 14;
  const openUp = below < 200 && above > below;
  menu.style.maxHeight = `${Math.min(400, Math.max(150, openUp ? above : below))}px`;
  if (openUp) menu.style.bottom = `${window.innerHeight - rect.top + 6}px`;
  else menu.style.top = `${rect.bottom + 6}px`;

  const searchable = options.length > 8;
  menu.innerHTML = `
    ${searchable ? '<input class="action-select-search" type="search" placeholder="搜索…" autocomplete="off" />' : ""}
    <div class="action-select-list"></div>
  `;
  const list = menu.querySelector(".action-select-list");
  const render = (keyword = "") => {
    const text = keyword.trim().toLowerCase();
    list.innerHTML = "";
    const matched = options.filter(
      (option) => !text || String(option.textContent || "").toLowerCase().includes(text)
    );
    if (!matched.length) {
      const empty = document.createElement("div");
      empty.className = "action-select-empty";
      empty.textContent = "没有匹配项";
      list.appendChild(empty);
      return;
    }
    matched.forEach((option) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "action-select-item";
      item.setAttribute("role", "option");
      item.textContent = option.textContent || "";
      if (option.value === select.value) item.classList.add("is-selected");
      if (option.disabled) item.disabled = true;
      item.addEventListener("click", (itemEvent) => {
        itemEvent.stopPropagation();
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        closeActionSelectMenu();
      });
      list.appendChild(item);
    });
  };
  render();
  document.body.appendChild(menu);
  actionSelectMenuEl = menu;
  const search = menu.querySelector(".action-select-search");
  search?.addEventListener("input", () => render(search.value));
  const selectedItem = menu.querySelector(".action-select-item.is-selected");
  selectedItem?.scrollIntoView({ block: "nearest" });
  if (search) search.focus();
  window.setTimeout(() => {
    document.addEventListener("click", handleActionMenuOutside, true);
    document.addEventListener("keydown", handleActionMenuKey, true);
  }, 0);
}

function enhanceActionSelects() {
  for (const id of ["batchStatusSelect"]) {
    const select = document.querySelector(`#${id}`);
    if (!select || select.dataset.customSelect === "1") continue;
    select.dataset.customSelect = "1";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "action-select action-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-label", select.getAttribute("aria-label") || "选择");
    select.parentNode.insertBefore(trigger, select);
    select.classList.add("action-select-native");
    // 双保险：内联隐藏，避免旧 CSS 缓存时原生 select 与自定义按钮同时出现
    select.style.display = "none";
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
    const sync = () => {
      const option = select.options[select.selectedIndex];
      trigger.textContent = option ? option.textContent : "";
      trigger.disabled = select.disabled;
    };
    sync();
    new MutationObserver(sync).observe(select, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    select.addEventListener("change", sync);
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openActionSelectMenu(select, trigger);
    });
  }
  document.addEventListener("click", syncActionSelectTriggers, true);
}
// ------------------------------------------------------- 下载原图（按需实时抓取）
function closeImageDownloadDialog() {
  const dialog = document.querySelector("#imageDownloadDialog");
  if (dialog) dialog.remove();
}

function notifyMaterialsUpdated() {
  try {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("xhs-materials");
      channel.postMessage({ type: "materials-updated", at: Date.now() });
      channel.close();
    }
    window.localStorage.setItem("xhs.materialsUpdatedAt", String(Date.now()));
  } catch (error) {
    // 忽略广播失败
  }
}

function openImageDownloadDialog() {
  closeImageDownloadDialog();
  const images = (state.imagePickerImages || []).slice();
  if (!images.length) {
    setMessage("当前还没有可下载的图片，先点「重新提取图片」。", "error");
    return;
  }
  const note = getNoteById(state.imagePickerNoteId);
  const dialog = document.createElement("div");
  dialog.id = "imageDownloadDialog";
  dialog.className = "image-download-dialog";
  dialog.innerHTML = `
    <div class="image-download-panel" role="dialog" aria-modal="true" aria-label="下载原图">
      <header class="image-download-head">
        <div>
          <strong>下载原图</strong>
          <small>按原地址实时下载，不使用本地缓存</small>
        </div>
        <button type="button" class="image-download-close" aria-label="关闭">×</button>
      </header>
      <div class="image-download-tools">
        <label class="image-download-all">
          <input type="checkbox" id="imageDownloadAll" />
          <span>全部选择</span>
        </label>
        <span class="image-download-count">已选 0 / ${images.length} 张</span>
      </div>
      <div class="image-download-grid">
        ${images
          .map((image, index) => {
            const key = imageKey(image);
            const preview = image.local_url || image.source_url || "";
            return `
              <label class="image-download-item">
                <input type="checkbox" data-download-key="${escapeAttr(key)}" data-download-url="${escapeAttr(image.source_url || "")}" data-download-index="${image.index || index + 1}" />
                <img src="${escapeAttr(preview)}" alt="" loading="lazy" />
                <span class="image-download-index">#${image.index || index + 1}</span>
              </label>
            `;
          })
          .join("")}
      </div>
      <footer class="image-download-foot">
        <span class="image-download-hint">勾选后点下载，会打包成 zip</span>
        <div class="image-download-actions">
          <button type="button" class="secondary-button image-download-cancel">取消</button>
          <button type="button" class="primary-button image-download-confirm">下载选中</button>
        </div>
      </footer>
    </div>
  `;
  document.body.appendChild(dialog);

  const allCheckbox = dialog.querySelector("#imageDownloadAll");
  const itemCheckboxes = [...dialog.querySelectorAll("[data-download-key]")];
  const countLabel = dialog.querySelector(".image-download-count");
  const confirmButton = dialog.querySelector(".image-download-confirm");
  const syncCount = () => {
    const checked = itemCheckboxes.filter((box) => box.checked).length;
    countLabel.textContent = `已选 ${checked} / ${images.length} 张`;
    allCheckbox.checked = checked === images.length && checked > 0;
    allCheckbox.indeterminate = checked > 0 && checked < images.length;
    confirmButton.disabled = checked === 0;
  };
  allCheckbox.addEventListener("change", () => {
    itemCheckboxes.forEach((box) => {
      box.checked = allCheckbox.checked;
    });
    syncCount();
  });
  itemCheckboxes.forEach((box) => box.addEventListener("change", syncCount));
  syncCount();

  dialog.querySelector(".image-download-close")?.addEventListener("click", closeImageDownloadDialog);
  dialog.querySelector(".image-download-cancel")?.addEventListener("click", closeImageDownloadDialog);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeImageDownloadDialog();
  });

  confirmButton.addEventListener("click", async () => {
    const items = itemCheckboxes
      .filter((box) => box.checked)
      .map((box) => ({
        key: box.dataset.downloadKey,
        url: box.dataset.downloadUrl || "",
        index: box.dataset.downloadIndex || "",
      }));
    if (!items.length) return;
    // 小红书未登录时只能拿到压缩图，先让用户选择：登录 or 继续
    if (!window.__xhsPromptSkip) {
      const hasXhs = items.some((item) => /xhscdn\.com|xiaohongshu\.com/i.test(item.url || ""));
      if (hasXhs) {
        let loggedIn = true;
        try {
          const session = await fetch("/api/xhs/session").then((response) => response.json());
          loggedIn = Boolean(session.logged_in);
        } catch (error) {
          loggedIn = true;
        }
        if (!loggedIn) {
          promptXhsLogin(() => {
            window.__xhsPromptSkip = true;
            confirmButton.click();
          });
          return;
        }
      }
    }
    confirmButton.disabled = true;
    const originalText = confirmButton.textContent;
    confirmButton.textContent = "正在下载原图…";
    try {
      const response = await fetch("/api/notes/images/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page_id: state.imagePickerNoteId, items }),
      });
      if (!response.ok) {
        let message = "下载失败";
        try {
          const data = await response.json();
          message = data.error || message;
        } catch (error) {
          // ignore
        }
        throw new Error(message);
      }
      const blob = await response.blob();
      const count = response.headers.get("X-Downloaded-Count") || items.length;
      const failed = Number(response.headers.get("X-Failed-Count") || 0);
      const disposition = response.headers.get("Content-Disposition") || "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match ? match[1] : `xhs-images-${Date.now()}.zip`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setMessage(
        failed ? `已下载 ${count} 张原图，${failed} 张失败（可重试）` : `已下载 ${count} 张原图`,
        failed ? "error" : "success"
      );
      closeImageDownloadDialog();
    } catch (error) {
      setMessage(error.message || "下载失败", "error");
      confirmButton.disabled = false;
      confirmButton.textContent = originalText;
    }
  });
}
function promptXhsLogin(onContinue) {
  const existing = document.querySelector("#xhsLoginDialog");
  if (existing) existing.remove();
  const dialog = document.createElement("div");
  dialog.id = "xhsLoginDialog";
  dialog.className = "image-download-dialog";
  dialog.innerHTML = `
    <div class="xhs-login-panel" role="dialog" aria-modal="true" aria-label="小红书未登录">
      <header class="image-download-head">
        <div>
          <strong>小红书未登录</strong>
          <small>未登录只能下载 1040 宽的压缩图（webp）</small>
        </div>
        <button type="button" class="xhs-login-close" aria-label="关闭">×</button>
      </header>
      <div class="xhs-login-body">
        <p>登录后可下载更高清的原图。登录方式：</p>
        <ol>
          <li>点「去登录」打开小红书网页版并扫码登录</li>
          <li>把浏览器 Cookie 里的 <code>web_session</code> 填到
            <code>program/config.json</code> 的 <code>XHS_COOKIE</code></li>
          <li>重启服务后再回来下载</li>
        </ol>
        <p class="xhs-login-note">不想登录也没关系，点「继续下载」拿到的就是目前能拿到的最清晰版本。</p>
      </div>
      <footer class="image-download-foot">
        <span class="image-download-hint">选择继续会下载压缩图</span>
        <div class="image-download-actions">
          <button type="button" class="secondary-button xhs-login-continue">继续下载</button>
          <button type="button" class="primary-button xhs-login-go">去登录</button>
        </div>
      </footer>
    </div>
  `;
  document.body.appendChild(dialog);
  const close = () => dialog.remove();
  dialog.querySelector(".xhs-login-close")?.addEventListener("click", close);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog.querySelector(".xhs-login-continue")?.addEventListener("click", () => {
    close();
    if (typeof onContinue === "function") onContinue();
  });
  dialog.querySelector(".xhs-login-go")?.addEventListener("click", () => {
    window.open("https://www.xiaohongshu.com/explore", "_blank", "noopener,noreferrer");
    setMessage("已打开小红书：登录后把 Cookie 里的 web_session 填到 config.json 的 XHS_COOKIE", "success");
    close();
  });
}