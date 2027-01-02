let pipWindow = null;
let pipSyncTimer = null;
let _lastPipGridSignature = "";

const PIP_WIDTH_KEY = "sp_pip_width";
const PIP_HEIGHT_KEY = "sp_pip_height";
const PIP_SHOW_META_KEY = "sp_pip_show_meta";
const PIP_SHOW_PROGRESS_KEY = "sp_pip_show_progress";

const PIP_DEFAULT_SIZE = Object.freeze({
  width: 584,
  height: 138
});

function normalizePipDimensions(width, height) {
  const w = Number(width);
  const h = Number(height);
  return {
    width: Number.isFinite(w) && w >= 240 ? Math.round(w) : PIP_DEFAULT_SIZE.width,
    height: Number.isFinite(h) && h >= 120 ? Math.round(h) : PIP_DEFAULT_SIZE.height
  };
}

function persistPipWindowDimensions(win) {
  if (!win || win.closed) return;
  localStorage.removeItem("sp_pip_width");
  localStorage.removeItem("sp_pip_height");
  applyPipWindowSize(win, PIP_DEFAULT_SIZE.width, PIP_DEFAULT_SIZE.height);
}

function getPipConfig() {
  localStorage.removeItem("sp_pip_width");
  localStorage.removeItem("sp_pip_height");
  return {
    width: PIP_DEFAULT_SIZE.width,
    height: PIP_DEFAULT_SIZE.height,
    showMeta: localStorage.getItem(PIP_SHOW_META_KEY) !== "0",
    showProgress: localStorage.getItem(PIP_SHOW_PROGRESS_KEY) !== "0"
  };
}

function savePipConfig(cfg) {
  localStorage.removeItem("sp_pip_width");
  localStorage.removeItem("sp_pip_height");
  localStorage.setItem(PIP_SHOW_META_KEY, cfg.showMeta ? "1" : "0");
  localStorage.setItem(PIP_SHOW_PROGRESS_KEY, cfg.showProgress ? "1" : "0");
}

function applyPipWindowSize(win, width, height) {
  if (!win || win.closed) return;
  try {
    const padW = Math.max(0, (win.outerWidth || width) - (win.innerWidth || width));
    const padH = Math.max(0, (win.outerHeight || height) - (win.innerHeight || height));
    win.resizeTo(width + padW, height + padH);
  } catch (_) {}
}


function enforcePipConfiguredSize(win) {
  if (!win || win.closed) return;
  applyPipWindowSize(win, PIP_DEFAULT_SIZE.width, PIP_DEFAULT_SIZE.height);
  if (typeof win.requestAnimationFrame === "function") {
    win.requestAnimationFrame(() => {
      applyPipWindowSize(win, PIP_DEFAULT_SIZE.width, PIP_DEFAULT_SIZE.height);
    });
  }
}

async function togglePipMode(autoOpened = false) {
  if (pipWindow && !pipWindow.closed) {
    pipWindow.close();
    return;
  }
  if (!("documentPictureInPicture" in window)) {
    if (!autoOpened) {
      setFeedback("ERROR Document Picture-in-Picture not supported", true);
    }
    return;
  }

  clearInterval(pipSyncTimer);
  pipSyncTimer = null;
  _lastPipGridSignature = "";

  localStorage.removeItem("sp_pip_width");
  localStorage.removeItem("sp_pip_height");

  try {
    pipWindow = await documentPictureInPicture.requestWindow({
      width: PIP_DEFAULT_SIZE.width,
      height: PIP_DEFAULT_SIZE.height
    });
    automaticVisibility = Boolean(autoOpened);

    for (const styleSheet of document.styleSheets) {
      try {
        if (styleSheet.href) {
          const link = pipWindow.document.createElement("link");
          link.rel = "stylesheet";
          link.href = styleSheet.href;
          pipWindow.document.head.appendChild(link);
        } else {
          const cssRules = [...styleSheet.cssRules].map(r => r.cssText).join("\n");
          const style = pipWindow.document.createElement("style");
          style.textContent = cssRules;
          pipWindow.document.head.appendChild(style);
        }
      } catch (_) {}
    }

    buildPipLayout(pipWindow.document);
    if (typeof queueTabActive !== "undefined" && !queueTabActive) {
      if (typeof queueTabButtonClick === "function") {
        queueTabButtonClick(true);
      } else {
        queueTabActive = true;
      }
    }
    syncPipState();

    applyPipWindowSize(pipWindow, PIP_DEFAULT_SIZE.width, PIP_DEFAULT_SIZE.height);
    const defaultSizeTimer = setTimeout(() => {
      applyPipWindowSize(pipWindow, PIP_DEFAULT_SIZE.width, PIP_DEFAULT_SIZE.height);
    }, 150);

    let resizeAttempts = 0;
    const maxResizeAttempts = 12;
    const retryResize = setInterval(() => {
      resizeAttempts += 1;
      if (!pipWindow || pipWindow.closed || resizeAttempts > maxResizeAttempts) {
        clearInterval(retryResize);
        return;
      }
      applyPipWindowSize(pipWindow, PIP_DEFAULT_SIZE.width, PIP_DEFAULT_SIZE.height);
      const curW = pipWindow.outerWidth || pipWindow.innerWidth;
      const curH = pipWindow.outerHeight || pipWindow.innerHeight;
      if (Math.abs(curW - PIP_DEFAULT_SIZE.width) <= 2 && Math.abs(curH - PIP_DEFAULT_SIZE.height) <= 2) {
        clearInterval(retryResize);
      }
    }, 200);

    pipSyncTimer = setInterval(syncPipState, 200);

    pipWindow.addEventListener("pagehide", () => {
      clearTimeout(defaultSizeTimer);
      clearInterval(retryResize);
      clearInterval(pipSyncTimer);
      pipSyncTimer = null;
      _lastPipGridSignature = "";
      automaticVisibility = false;
      pipWindow = null;
      const pipBtn = document.getElementById("pip-mode-btn");
      if (pipBtn) pipBtn.classList.remove("active");
    }, { once: true });

    const pipBtn = document.getElementById("pip-mode-btn");
    if (pipBtn) pipBtn.classList.add("active");
  } catch (err) {
    automaticVisibility = false;
    pipWindow = null;
    if (!autoOpened) {
      setFeedback("ERROR PiP: " + err.message, true);
    }
  }
}

function buildPipProgressRow() {
  const row = document.createElement("div");
  row.id = "pip-progress-row";
  row.className = "pip-progress-row";

  const elapsed = document.createElement("span");
  elapsed.id = "pip-time-elapsed";
  elapsed.className = "pip-time-label";
  elapsed.textContent = "0:00";

  const progressWrap = document.createElement("div");
  progressWrap.id = "pip-progress-wrap";
  progressWrap.className = "np-progress pip-progress";

  const presetsLayer = document.createElement("div");
  presetsLayer.id = "pip-preset-splits";
  presetsLayer.className = "pip-preset-splits";

  const progressBar = document.createElement("div");
  progressBar.id = "pip-progress-bar";
  progressWrap.append(presetsLayer, progressBar);

  const hoverTime = document.createElement("div");
  hoverTime.id = "pip-progress-hover";
  hoverTime.className = "pip-progress-hover";
  hoverTime.style.cssText = "position:fixed;display:none;pointer-events:none;z-index:10000;padding:2px 6px;border-radius:4px;font-size:10px;line-height:1.2;white-space:nowrap;background:var(--surface-2,#0f1013);color:var(--text,#e8ecf2);border:1px solid var(--line,#182c1e);transform:translate(-50%,-100%);";

  progressWrap.addEventListener("click", async e => {
    if (progressWrap.dataset.presetHit === "1") {
      delete progressWrap.dataset.presetHit;
      return;
    }
    if (e.target.closest("#pip-volume-overlay")) return;
    if (!currentTrack) return;
    const rect = progressWrap.getBoundingClientRect();
    if (!rect.width) return;
    const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const duration = currentTrack.durationMs || (lastState && lastState.duration) || 1;
    const seekMs = Math.floor(fraction * duration);
    if (lastState) {
      lastState.position = seekMs;
      lastState.timestamp = Date.now();
    }
    if (typeof OFFLINE !== "undefined" && OFFLINE && typeof applyOfflineSimulatedState === "function") {
      applyOfflineSimulatedState(lastState ? lastState.paused : false, seekMs);
    } else if (player) {
      await player.seek(seekMs);
    }
    syncPipState();
  });

  const total = document.createElement("span");
  total.id = "pip-time-total";
  total.className = "pip-time-label";
  total.textContent = "0:00";

  row.append(elapsed, progressWrap, total, hoverTime);
  return row;
}

function syncPipProgress(doc, cfg) {
  const row = doc.getElementById("pip-progress-row");
  if (!row) return;
  row.style.display = cfg.showProgress ? "flex" : "none";
  if (!cfg.showProgress) return;

  const hasTrack = Boolean(currentTrack);
  const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
  let pos = 0;
  if (lastState) {
    pos = lastState.paused
      ? lastState.position
      : lastState.position + (Date.now() - lastState.timestamp);
    pos = Math.min(dur, Math.max(0, pos));
  }

  const elapsedEl = doc.getElementById("pip-time-elapsed");
  const totalEl = doc.getElementById("pip-time-total");
  if (elapsedEl) elapsedEl.textContent = typeof formatMs === "function" ? formatMs(pos) : "0:00";
  if (totalEl) totalEl.textContent = typeof formatMs === "function" ? formatMs(dur) : "0:00";

  const pipBar = doc.getElementById("pip-progress-bar");
  if (pipBar) {
    pipBar.style.position = "relative";
    pipBar.style.zIndex = "3";
    pipBar.style.width = (pos / dur * 100) + "%";
  }

  const splitsEl = doc.getElementById("pip-preset-splits");
  const progressWrap = doc.getElementById("pip-progress-wrap");
  if (!splitsEl || !progressWrap) return;

  progressWrap.style.position = "relative";
  progressWrap.style.overflow = "hidden";
  splitsEl.style.position = "absolute";
  splitsEl.style.inset = "0";
  splitsEl.style.zIndex = "10";
  splitsEl.style.pointerEvents = "none";

  let hoverEl = doc.getElementById("pip-progress-hover");
  if (!hoverEl) {
    hoverEl = doc.createElement("div");
    hoverEl.id = "pip-progress-hover";
    hoverEl.className = "pip-progress-hover";
    hoverEl.style.cssText = "position:fixed;display:none;pointer-events:none;z-index:10000;padding:2px 6px;border-radius:4px;font-size:10px;line-height:1.2;white-space:nowrap;background:var(--surface-2,#0f1013);color:var(--text,#e8ecf2);border:1px solid var(--line,#182c1e);transform:translate(-50%,-100%);";
    row.appendChild(hoverEl);
  }

  let activeRangeLayer = progressWrap.querySelector(".preset-time-range-highlight");
  if (!activeRangeLayer) {
    activeRangeLayer = doc.createElement("div");
    activeRangeLayer.className = "preset-time-range-highlight";
    progressWrap.insertBefore(activeRangeLayer, splitsEl);
  }
  activeRangeLayer.style.position = "absolute";
  activeRangeLayer.style.top = "0";
  activeRangeLayer.style.bottom = "0";
  activeRangeLayer.style.zIndex = "0";
  activeRangeLayer.style.pointerEvents = "none";

  const getPresetRanges = activeDur => {
    const slices = typeof getPreviewVisualSlices === "function"
      ? getPreviewVisualSlices(activeDur)
      : getPreviewRanges(activeDur);
    return slices.map(r => ({ ...r, preset: r.key }));
  };

  const presetRanges = getPresetRanges(dur);
  const count = presetRanges.length;

  const findSplitIdxAt = (clientX, ranges) => {
    const rect = splitsEl.getBoundingClientRect();
    if (!rect.width) return -1;
    const activeDur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 1);
    let bestIdx = -1;
    let bestDist = 11;
    for (let i = 0; i < ranges.length; i++) {
      const r = ranges[i];
      const seekRatio = typeof r.seekMs === "number"
        ? Math.max(0, Math.min(1, r.seekMs / activeDur))
        : Math.max(0, Math.min(1, r.start));
      const anchorX = rect.left + rect.width * seekRatio;
      const dist = Math.abs(clientX - anchorX);
      if (dist <= 10 && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  if (!progressWrap.dataset.pipSplitsBound) {
    progressWrap.dataset.pipSplitsBound = "1";
    progressWrap.addEventListener("pointermove", ev => {
      if (ev.target.closest("#pip-volume-overlay")) {
        hoverEl.style.display = "none";
        return;
      }
      const activeDur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
      const ranges = getPresetRanges(activeDur);
      const hitIdx = findSplitIdxAt(ev.clientX, ranges);
      progressWrap.style.cursor = hitIdx >= 0 ? "pointer" : "";
      for (let i = 0; i < splitsEl.children.length; i++) {
        splitsEl.children[i].classList.toggle("is-hover", i === hitIdx);
      }

      const rect = progressWrap.getBoundingClientRect();
      if (!rect.width || !currentTrack) {
        hoverEl.style.display = "none";
        return;
      }

      const snappedRange = hitIdx >= 0 ? ranges[hitIdx] : null;
      const targetMs = snappedRange && typeof snappedRange.seekMs === "number"
        ? snappedRange.seekMs
        : Math.floor(Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width)) * activeDur);
      const label = typeof formatMs === "function" ? formatMs(targetMs) : String(Math.floor(targetMs / 1000));
      const tag = snappedRange
        ? (ranges.length === 5 ? String(hitIdx + 1) : String.fromCharCode(65 + hitIdx))
        : "";
      hoverEl.textContent = tag ? `${tag} ${label}` : label;

      const anchorX = snappedRange && typeof snappedRange.seekMs === "number"
        ? rect.left + rect.width * Math.max(0, Math.min(1, snappedRange.seekMs / activeDur))
        : ev.clientX;
      const clampedX = Math.max(28, Math.min((doc.defaultView?.innerWidth || 584) - 28, anchorX));
      const clampedY = Math.max(18, rect.top - 4);
      hoverEl.style.left = clampedX + "px";
      hoverEl.style.top = clampedY + "px";
      hoverEl.style.display = "block";
    });
    progressWrap.addEventListener("pointerleave", () => {
      progressWrap.style.cursor = "";
      hoverEl.style.display = "none";
      for (let i = 0; i < splitsEl.children.length; i++) {
        splitsEl.children[i].classList.remove("is-hover");
      }
    });
    progressWrap.addEventListener("click", async ev => {
      if (ev.target.closest("#pip-volume-overlay")) return;
      const activeDur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
      const ranges = getPresetRanges(activeDur);
      const hitIdx = findSplitIdxAt(ev.clientX, ranges);
      if (hitIdx < 0) return;
      progressWrap.dataset.presetHit = "1";
      ev.stopImmediatePropagation();
      const item = ranges[hitIdx];
      if (!item) return;
      const targetMs = item.seekMs;
      if (typeof presetTracking !== "undefined") presetTracking = true;
      if (typeof lastPaintedPreset !== "undefined") lastPaintedPreset = null;
      if (lastState) {
        lastState.position = targetMs;
        lastState.timestamp = Date.now();
      }
      if (OFFLINE && typeof applyOfflineSimulatedState === "function") {
        if (typeof paintPresets === "function") paintPresets(item.key);
        applyOfflineSimulatedState(lastState ? lastState.paused : false, targetMs);
      } else if (player && currentTrack) {
        await player.seek(targetMs);
      }
      syncPipState();
    }, { capture: true });
  }

  if (splitsEl.children.length !== count) {
    splitsEl.innerHTML = "";
    splitsEl.style.pointerEvents = "none";
    splitsEl.style.cursor = "";
    for (let idx = 0; idx < count; idx++) {
      const seg = doc.createElement("span");
      seg.className = "pip-preset-seg";
      seg.dataset.idx = String(idx);
      seg.style.position = "relative";
      splitsEl.appendChild(seg);
    }
  }

  const presetOrder = ["A", "B", "C", "D", "E"];
  const presetPoints = presetOrder
    .map(p => ({ p, ms: typeof previewPosition === "function" ? previewPosition(dur, p) : null }))
    .filter(x => typeof x.ms === "number" && Number.isFinite(x.ms))
    .sort((a, b) => a.ms - b.ms);
  let matchedStartMs = null;
  let matchedEndMs = null;
  if (hasTrack && presetPoints.length) {
    if (pos < presetPoints[0].ms) {
      matchedStartMs = 0;
      matchedEndMs = presetPoints[0].ms;
    } else {
      for (let i = 0; i < presetPoints.length; i++) {
        if (pos >= presetPoints[i].ms) {
          matchedStartMs = presetPoints[i].ms;
          matchedEndMs = i + 1 < presetPoints.length ? presetPoints[i + 1].ms : dur;
        }
      }
    }
  }
  if (matchedStartMs !== null && matchedEndMs !== null && matchedEndMs > matchedStartMs && dur > 0) {
    const leftPct = Math.max(0, Math.min(100, (matchedStartMs / dur) * 100));
    const widthPct = Math.max(0, Math.min(100 - leftPct, ((matchedEndMs - matchedStartMs) / dur) * 100));
    activeRangeLayer.style.display = "block";
    activeRangeLayer.style.left = leftPct + "%";
    activeRangeLayer.style.width = widthPct + "%";
  } else {
    activeRangeLayer.style.display = "none";
    activeRangeLayer.style.left = "0%";
    activeRangeLayer.style.width = "0%";
  }

  const ratio = dur > 0 ? pos / dur : 0;
  for (let idx = 0; idx < count; idx++) {
    const seg = splitsEl.children[idx];
    if (!seg) continue;
    const r = presetRanges[idx];
    seg.style.width = ((r.end - r.start) * 100) + "%";
    const isSegActive = hasTrack && ratio >= r.start && ratio <= r.end;
    seg.classList.toggle("is-active", isSegActive);
    seg.style.zIndex = isSegActive ? "1" : "2";
  }
}

let trackListPipWindow = null;
let trackListPipSyncTimer = null;

function copyStylesToWindow(targetWin) {
  for (const styleSheet of document.styleSheets) {
    try {
      if (styleSheet.href) {
        const link = targetWin.document.createElement("link");
        link.rel = "stylesheet";
        link.href = styleSheet.href;
        targetWin.document.head.appendChild(link);
      } else {
        const cssRules = [...styleSheet.cssRules].map(r => r.cssText).join("\n");
        const style = targetWin.document.createElement("style");
        style.textContent = cssRules;
        targetWin.document.head.appendChild(style);
      }
    } catch (_) {}
  }
}

function findMatchingMainControl(controlId, fallbackSelector) {
  if (controlId) {
    const byId = document.getElementById(controlId);
    if (byId) return byId;
  }
  return fallbackSelector ? document.querySelector(fallbackSelector) : null;
}

function syncTrackListControls(doc) {
  const pipSearch = doc.getElementById("pip-track-search");
  const mainSearch = findMatchingMainControl(null, '.songs-filter-input, input[type="search"], input[id*="search"], input[class*="search"], #track-search, #filter-search');
  if (pipSearch && mainSearch && doc.activeElement !== pipSearch && pipSearch.value !== mainSearch.value) {
    pipSearch.value = mainSearch.value;
  }

  const pipFilterSelect = doc.getElementById("pip-track-filter");
  const currentFilterVal = typeof songHiddenFilter !== "undefined"
    ? songHiddenFilter
    : (pipFilterSelect ? pipFilterSelect.value : "all");

  if (pipFilterSelect && pipFilterSelect.value !== currentFilterVal) {
    pipFilterSelect.value = currentFilterVal;
  }

  const stageBtns = doc.querySelectorAll("#pip-track-filter-stages button");
  for (const btn of stageBtns) {
    btn.classList.toggle("active", btn.dataset.value === currentFilterVal);
  }

  const pipCycleDots = doc.getElementById("pip-cycle-dots-btn");
  if (pipCycleDots) {
    const d2 = typeof ratingDot2Filter !== "undefined" && ratingDot2Filter;
    const d3 = typeof ratingDot3Filter !== "undefined" && ratingDot3Filter;
    pipCycleDots.textContent = d3
      ? (typeof RATING_LIST_3_NAME !== "undefined" ? RATING_LIST_3_NAME : "")
      : (typeof RATING_LIST_2_NAME !== "undefined" ? RATING_LIST_2_NAME : "");
    pipCycleDots.classList.toggle("on", Boolean(d2 || d3));
  }

  const isQueueActive = Boolean(
    (typeof queueTabActive !== "undefined" && queueTabActive) ||
    document.querySelector(".queue-toolbar, #queue-toolbar") ||
    document.body.classList.contains("queue-mode") ||
    document.body.dataset.queueView === "1"
  );

  const pipQueueBtn = doc.getElementById("pip-queue-view-btn");
  if (pipQueueBtn) {
    pipQueueBtn.classList.toggle("on", isQueueActive);
    pipQueueBtn.classList.toggle("active", isQueueActive);
  }

  const queueSubBar = doc.getElementById("pip-queue-toolbar-slot");
  if (queueSubBar) {
    queueSubBar.style.display = isQueueActive ? "flex" : "none";
    if (isQueueActive && !doc.activeElement?.closest("#pip-queue-toolbar-slot")) {
      queueSubBar.innerHTML = "";
      if (typeof renderQueueToolbar === "function") {
        renderQueueToolbar(queueSubBar, doc);
        const prepended = queueSubBar.querySelector(".queue-toolbar");
        if (prepended) {
          prepended.style.cssText = "display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px;width:100%;";
          prepended.querySelectorAll("button").forEach(b => {
            if ((b.textContent || "").trim().toLowerCase().includes("bulk")) {
              b.addEventListener("click", ev => {
                ev.preventDefault();
                ev.stopPropagation();
                if (typeof openAddToQueuePanel === "function") openAddToQueuePanel(doc);
              }, { capture: true });
            }
          });
        }
      }
    }
  }
}

function buildTrackListToolbar(doc) {
  const toolbar = doc.createElement("div");
  toolbar.id = "pip-track-toolbar";
  toolbar.className = "songs-filters";
  toolbar.style.cssText = "display:flex;flex-direction:column;gap:6px;width:100%;flex-shrink:0;";

  const topRow = doc.createElement("div");
  topRow.style.cssText = "display:flex;flex-direction:row;align-items:center;flex-wrap:nowrap;gap:6px;width:100%;";

  const queueBtn = doc.createElement("button");
  queueBtn.type = "button";
  queueBtn.id = "pip-queue-view-btn";
  queueBtn.className = "outline-btn" + (typeof queueTabActive !== "undefined" && queueTabActive ? " on active" : "");
  queueBtn.innerHTML = '<i class="fa-solid fa-bars"></i>';
  queueBtn.title = "Queue";
  queueBtn.style.cssText = "flex-shrink:0;min-height:35px;height:35px;display:inline-flex;align-items:center;justify-content:center;";
  queueBtn.addEventListener("click", () => {
    if (typeof queueTabButtonClick === "function") {
      queueTabButtonClick(true);
    }
    const pipTrackList = doc.getElementById("track-list");
    if (pipTrackList) delete pipTrackList.dataset.lastHtml;
    syncTrackListPip(true);
  });

  const filterWrap = doc.createElement("div");
  filterWrap.className = "songs-filter-wrap";

  const searchInput = doc.createElement("input");
  searchInput.type = "text";
  searchInput.id = "pip-track-search";
  searchInput.className = "songs-filter-input";
  searchInput.placeholder = "Search name or artist";

  const mainSearch = findMatchingMainControl(null, '.songs-filter-input, input[type="search"], input[id*="search"], input[class*="search"], #track-search, #filter-search');
  if (mainSearch) {
    searchInput.value = mainSearch.value || "";
    searchInput.addEventListener("input", () => {
      mainSearch.value = searchInput.value;
      mainSearch.dispatchEvent(new Event("input", { bubbles: true }));
      mainSearch.dispatchEvent(new Event("change", { bubbles: true }));
      syncTrackListPip();
    });
  }

  const filterClear = doc.createElement("button");
  filterClear.type = "button";
  filterClear.className = "songs-filter-clear";
  filterClear.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  filterClear.title = "Clear filter";
  filterClear.addEventListener("click", () => {
    searchInput.value = "";
    if (mainSearch) {
      mainSearch.value = "";
      mainSearch.dispatchEvent(new Event("input", { bubbles: true }));
      mainSearch.dispatchEvent(new Event("change", { bubbles: true }));
    }
    syncTrackListPip();
  });

  filterWrap.append(searchInput, filterClear);

  const filterSelect = doc.createElement("select");
  filterSelect.id = "pip-track-filter";
  filterSelect.className = "pip-track-filter";
  filterSelect.style.display = "none";
  filterSelect.append(
    new Option("All", "all"),
    new Option("Unfiltered", "unhidden"),
    new Option("Filtered", "hidden")
  );
  filterSelect.value = typeof songHiddenFilter !== "undefined" ? songHiddenFilter : "all";

  const hiddenStages = [
    { value: "all", html: '<i class="fa-solid fa-layer-group"></i>', title: "All songs" },
    { value: "unhidden", html: '<i class="fa-solid fa-eye"></i>', title: "Unfiltered" },
    { value: "hidden", html: '<i class="fa-solid fa-eye-slash"></i>', title: "Filtered" }
  ];

  const hiddenStageGroup = doc.createElement("div");
  hiddenStageGroup.id = "pip-track-filter-stages";
  hiddenStageGroup.className = "stage-toggle-group";
  hiddenStageGroup.style.cssText = "display:inline-flex;flex-direction:row;align-items:center;flex-shrink:0;";

  const hiddenStageBtns = [];

  const paintHiddenStages = val => {
    for (const btn of hiddenStageBtns) {
      btn.classList.toggle("active", btn.dataset.value === val);
    }
  };

  for (const st of hiddenStages) {
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.className = "stage-toggle-btn";
    btn.dataset.value = st.value;
    btn.title = st.title;
    btn.innerHTML = st.html;
    btn.addEventListener("click", () => {
      filterSelect.value = st.value;
      if (typeof songHiddenFilter !== "undefined") {
        songHiddenFilter = st.value;
      }
      if (typeof _lastDisplayKey !== "undefined") {
        _lastDisplayKey = "";
      }
      paintHiddenStages(st.value);
      if (typeof renderTracks === "function") {
        renderTracks();
      }
      syncTrackListPip();
    });
    hiddenStageBtns.push(btn);
    hiddenStageGroup.appendChild(btn);
  }

  paintHiddenStages(filterSelect.value);

  const cycleDotsBtn = doc.createElement("button");
  cycleDotsBtn.type = "button";
  cycleDotsBtn.id = "pip-cycle-dots-btn";
  cycleDotsBtn.className = "outline-btn";
  cycleDotsBtn.style.cssText = "width:64px;min-width:64px;max-width:64px;padding:0;min-height:35px;height:35px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;text-align:center;";
  const paintCycleDots = () => {
    if (typeof ratingDot3Filter !== "undefined" && ratingDot3Filter) {
      cycleDotsBtn.textContent = typeof RATING_LIST_3_NAME !== "undefined" ? RATING_LIST_3_NAME : "";
      cycleDotsBtn.classList.add("on");
    } else if (typeof ratingDot2Filter !== "undefined" && ratingDot2Filter) {
      cycleDotsBtn.textContent = typeof RATING_LIST_2_NAME !== "undefined" ? RATING_LIST_2_NAME : "";
      cycleDotsBtn.classList.add("on");
    } else {
      cycleDotsBtn.textContent = typeof RATING_LIST_2_NAME !== "undefined" ? RATING_LIST_2_NAME : "";
      cycleDotsBtn.classList.remove("on");
    }
  };
  paintCycleDots();
  cycleDotsBtn.addEventListener("click", () => {
    if (typeof ratingDot2Filter !== "undefined" && typeof ratingDot3Filter !== "undefined") {
      if (!ratingDot2Filter && !ratingDot3Filter) {
        ratingDot2Filter = true;
        ratingDot3Filter = false;
      } else if (ratingDot2Filter && !ratingDot3Filter) {
        ratingDot2Filter = false;
        ratingDot3Filter = true;
      } else {
        ratingDot2Filter = false;
        ratingDot3Filter = false;
      }
    }
    paintCycleDots();
    if (typeof syncRatingDotFilterState === "function") {
      syncRatingDotFilterState();
    }
    syncTrackListPip();
  });

  topRow.append(queueBtn, filterWrap, filterSelect, cycleDotsBtn, hiddenStageGroup);

  const queueSubBar = doc.createElement("div");
  queueSubBar.id = "pip-queue-toolbar-slot";
  queueSubBar.className = "queue-toolbar";
  queueSubBar.style.cssText = "display:none;flex-direction:row;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:6px;width:100%;padding:2px 0;";

  toolbar.append(topRow, queueSubBar);
  return toolbar;
}

function syncTrackListPip(forceSync = false) {
  if (!trackListPipWindow || trackListPipWindow.closed) return;
  const doc = trackListPipWindow.document;
  if (!doc.body) return;

  const mainRootStyle = document.documentElement.style;
  for (let i = 0; i < mainRootStyle.length; i++) {
    const prop = mainRootStyle[i];
    if (prop.startsWith("--")) {
      doc.documentElement.style.setProperty(prop, mainRootStyle.getPropertyValue(prop));
    }
  }

  const srcName = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");
  const srcEntry = (typeof PLAYLISTS !== "undefined" && PLAYLISTS[srcName]) || (typeof cache !== "undefined" && cache[srcName]) || null;
  const titleStr = (srcEntry && (srcEntry.label || srcEntry.name)) || srcName || "";
  const coverSrc = (srcEntry && srcEntry.image) || (typeof PLACEHOLDER !== "undefined" ? PLACEHOLDER : "");

  let pipTitleBar = doc.getElementById("pip-track-title-bar");
  if (!pipTitleBar) {
    const wrap = doc.querySelector(".pip-track-list-wrap") || doc.body;
    pipTitleBar = doc.createElement("div");
    pipTitleBar.id = "pip-track-title-bar";
    pipTitleBar.className = "pip-track-title-bar";
    pipTitleBar.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0;max-width:100%;width:100%;padding:5px 8px;border-radius:var(--r-sm);background:var(--prmry3rad);border:1px solid var(--line);overflow:visible;flex-shrink:0;position:relative;";

    const pipTitleImg = doc.createElement("img");
    pipTitleImg.id = "pip-track-title-img";
    pipTitleImg.className = "pip-track-title-img";
    pipTitleImg.alt = "";
    pipTitleImg.style.cssText = "width:22px;height:22px;border-radius:4px;object-fit:cover;flex-shrink:0;border:1px solid var(--line);";

    const pipTitleText = doc.createElement("span");
    pipTitleText.id = "pip-track-title-text";
    pipTitleText.className = "pip-track-title-text";
    pipTitleText.style.cssText = "flex:1 1 0;min-width:0;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;font-weight:600;color:var(--text);letter-spacing:0.01em;";

    const pipTitleBadge = doc.createElement("button");
    pipTitleBadge.type = "button";
    pipTitleBadge.id = "pip-track-title-badge";
    pipTitleBadge.className = "pip-track-title-badge";
    pipTitleBadge.title = "Select playlist";
    pipTitleBadge.style.cssText = "width:22px;height:22px;padding:0;border-radius:4px;border:1px solid var(--line);background:var(--surface-2);overflow:hidden;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;";

    const pipPickerImg = doc.createElement("img");
    pipPickerImg.id = "pip-track-picker-img";
    pipPickerImg.alt = "";
    pipPickerImg.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
    pipTitleBadge.appendChild(pipPickerImg);

    pipTitleBadge.addEventListener("click", ev => {
      ev.stopPropagation();
      let picker = doc.getElementById("pip-playlist-picker");
      if (picker) {
        picker.remove();
        return;
      }
      picker = doc.createElement("div");
      picker.id = "pip-playlist-picker";
      picker.style.cssText = "position:fixed;top:38px;right:8px;z-index:9999;display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:4px;padding:6px;max-width:min(240px,calc(100vw - 16px));max-height:190px;overflow-y:auto;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-sm);";

      const names = typeof gridOrder === "function"
        ? [...new Set([...gridOrder("source"), ...(typeof SOURCE_CANDIDATES !== "undefined" ? SOURCE_CANDIDATES : [])])]
        : Object.keys(typeof PLAYLISTS !== "undefined" ? PLAYLISTS : {});
      const currentListName = typeof sourceName === "function" ? sourceName() : "";

      for (const name of names) {
        const entry = (typeof PLAYLISTS !== "undefined" && PLAYLISTS[name]) || (typeof cache !== "undefined" && cache[name]);
        if (!entry) continue;
        const pBtn = doc.createElement("button");
        pBtn.type = "button";
        pBtn.title = entry.label || name;
        pBtn.style.cssText = `width:34px;height:34px;padding:0;border-radius:4px;overflow:hidden;cursor:pointer;background:var(--bg);border:1px solid ${name === currentListName ? "var(--prmry1)" : "var(--line)"};`;
        const pImg = doc.createElement("img");
        pImg.alt = "";
        pImg.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
        const imgUrl = entry.image || (typeof cache !== "undefined" && cache[name] && cache[name].image) || (typeof PLACEHOLDER !== "undefined" ? PLACEHOLDER : "");
        if (imgUrl) pImg.src = imgUrl;
        pBtn.appendChild(pImg);
        pBtn.addEventListener("click", async e => {
          e.stopPropagation();
          picker.remove();
          if (typeof selectSource === "function") {
            await selectSource(name, false);
          }
          const listEl = doc.getElementById("track-list");
          if (listEl) delete listEl.dataset.lastHtml;
          syncTrackListPip(true);
        });
        picker.appendChild(pBtn);
      }

      doc.body.appendChild(picker);
      const closePicker = closeEv => {
        if (!picker.contains(closeEv.target) && !pipTitleBadge.contains(closeEv.target)) {
          picker.remove();
          doc.removeEventListener("click", closePicker);
        }
      };
      setTimeout(() => doc.addEventListener("click", closePicker), 0);
    });

    pipTitleBar.append(pipTitleImg, pipTitleText, pipTitleBadge);
    wrap.insertBefore(pipTitleBar, wrap.firstChild);
  }

  const pipTitleImg = doc.getElementById("pip-track-title-img");
  if (pipTitleImg) {
    if (coverSrc) {
      pipTitleImg.src = coverSrc;
      pipTitleImg.style.display = "block";
    } else {
      pipTitleImg.style.display = "none";
    }
  }

  const pipTitleText = doc.getElementById("pip-track-title-text");
  if (pipTitleText) {
    pipTitleText.textContent = titleStr;
    pipTitleText.title = titleStr;
  }

  const activeListName = typeof sourceName === "function" ? sourceName() : "";
  const activeListEntry = (typeof PLAYLISTS !== "undefined" && PLAYLISTS[activeListName]) || (typeof cache !== "undefined" && cache[activeListName]) || null;
  const activeListCover = (activeListEntry && activeListEntry.image) || coverSrc || "";
  const pipPickerImg = doc.getElementById("pip-track-picker-img");
  if (pipPickerImg) {
    if (activeListCover) {
      pipPickerImg.src = activeListCover;
      pipPickerImg.style.display = "block";
    } else {
      pipPickerImg.style.display = "none";
    }
  }

  syncTrackListControls(doc);

  const sourceTrackList = document.getElementById("track-list");
  const pipTrackList = doc.getElementById("track-list");
  if (!sourceTrackList || !pipTrackList) return;

  const isQueueActive = Boolean(
    (typeof queueTabActive !== "undefined" && queueTabActive) ||
    document.querySelector(".queue-toolbar, #queue-toolbar") ||
    document.body.classList.contains("queue-mode") ||
    document.body.dataset.queueView === "1"
  );
  if (isQueueActive && pipTrackList.dataset.queueMode !== "1") {
    delete pipTrackList.dataset.lastHtml;
    forceSync = true;
  }

  const activeSrcName = typeof sourceName === "function" ? sourceName() : "";
  const displayedTracks = !isQueueActive && typeof displayTracks === "function" ? displayTracks(activeSrcName) : [];
  const upcoming = isQueueActive && typeof queueUpcoming === "function" ? queueUpcoming(50) : [];
  const manualList = Array.isArray(manualQueue) ? manualQueue.filter(t => t && t.uri) : [];
  const combinedQueueList = isQueueActive
    ? [
        ...manualList.map((t, idx) => ({ ...t, _queueKind: "manual", _manualIndex: idx })),
        ...upcoming.filter(t => t && t.uri && t._queueKind !== "manual").map(t => ({ ...t, _queueKind: t._queueKind || "auto" }))
      ]
    : [];

  const queueSig = isQueueActive
    ? combinedQueueList.map((t, i) => `${i}:${t.uri}:${t._queueKind || ""}:${t._manualIndex ?? ""}`).join("|")
    : "";
  const nextHtml = isQueueActive ? queueSig : sourceTrackList.innerHTML;
  const queueChanged = isQueueActive && pipTrackList.dataset.lastHtml !== nextHtml;
  const isMoving = Boolean(pipTrackList.querySelector(".moving"));
  const isHoveringBadge = Boolean(doc.querySelector(".queue-add-badge:hover, .queue-remove-badge:hover, .queue-card-badge:hover"));
  const isHovering = !queueChanged && !isHoveringBadge && Boolean(doc.querySelector("#track-list > *:hover"));
  const hasPointerDown = !forceSync && !queueChanged && !isHoveringBadge && Boolean(doc.querySelector("#track-list > *:active"));
  const hasOpenPipMenu = Boolean(doc.querySelector("#track-context-menu, #batch-context-menu, .pip-ctx-menu, .queue-context-menu, #queue-links-modal"));

  if ((forceSync || (!isMoving && !isHovering && !hasPointerDown && !hasOpenPipMenu)) && pipTrackList.dataset.lastHtml !== nextHtml) {
    const prevScrollTop = pipTrackList.scrollTop;
    const scroller = doc.getElementById("pip-track-scroll");
    const prevScrollerTop = scroller ? scroller.scrollTop : 0;
    pipTrackList.dataset.lastHtml = nextHtml;

    if (isQueueActive) {
      pipTrackList.innerHTML = "";
      combinedQueueList.forEach((t, i) => {
        const isManual = t._queueKind === "manual";
        const isCurrent = Boolean(
          (typeof currentTrack !== "undefined" && currentTrack && currentTrack.uri && t.uri === currentTrack.uri) ||
          (typeof currentTrack !== "undefined" && currentTrack && typeof sameRecording === "function" && sameRecording(t, currentTrack))
        );
        const item = doc.createElement("div");
        item.className = "track" + (isCurrent ? " current playing" : "") + (isManual ? " pinned manual-queued" : "");
        item.dataset.uri = t.uri || "";
        item.dataset.index = String(i);
        item.dataset.queueKind = isManual ? "manual" : "auto";
        if (typeof t._manualIndex === "number") {
          item.dataset.manualIndex = String(t._manualIndex);
        }
        item.innerHTML =
          (t.image ? `<img src="${t.image}" alt="" loading="lazy">` : "") +
          `<div class="track-meta"><div class="track-name">${t.name || ""}</div><div class="track-artists">${t.artists || ""}</div></div>`;
        pipTrackList.appendChild(item);
      });
    } else {
      pipTrackList.innerHTML = nextHtml;
      pipTrackList.querySelectorAll(".track-dur, .queue-toolbar").forEach(el => el.remove());
    }

    pipTrackList.scrollTop = prevScrollTop;
    if (scroller) scroller.scrollTop = prevScrollerTop;
  }
  pipTrackList.className = "np-grid-list";

  const getTrackForItem = (item, fallbackIdx) => {
    const uri = item.dataset ? item.dataset.uri : "";
    const idx = item.dataset && item.dataset.index !== undefined ? Number(item.dataset.index) : fallbackIdx;
    const kind = item.dataset ? item.dataset.queueKind : "";
    const manIdx = item.dataset && item.dataset.manualIndex !== undefined ? Number(item.dataset.manualIndex) : -1;
    if (isQueueActive) {
      if (kind === "manual" && Number.isInteger(manIdx) && manualList[manIdx]) {
        return { ...manualList[manIdx], _queueKind: "manual", _manualIndex: manIdx };
      }
      if (Number.isInteger(idx) && combinedQueueList[idx]) return combinedQueueList[idx];
      const fromCombined = combinedQueueList.find(t => t && t.uri === uri) || null;
      if (fromCombined) return fromCombined;
      const fromMan = manualList.find(t => t.uri === uri) || null;
      if (fromMan) return { ...fromMan, _queueKind: "manual" };
      const fromUp = upcoming.find(t => t && t.uri === uri) || null;
      if (fromUp) return fromUp;
    }
    if (!isQueueActive && Number.isInteger(idx) && displayedTracks[idx]) return displayedTracks[idx];
    if (typeof findTrackByUri === "function" && uri) {
      const found = findTrackByUri(uri);
      if (found) return found;
    }
    return uri ? {
      uri,
      name: (item.querySelector(".track-name")?.textContent) || uri,
      artists: (item.querySelector(".track-artists")?.textContent) || "",
      image: (item.querySelector("img")?.getAttribute("src")) || "",
      durationMs: 0
    } : null;
  };

  if (!pipTrackList.dataset.pipSelectBound) {
    pipTrackList.dataset.pipSelectBound = "1";
    let selBox = null;
    let startX = 0;
    let startY = 0;
    let selecting = false;
    let rangeAnchorIdx = null;
    let dismissBatch = null;
    const selectedCards = new Set();
    const selectedTracks = new Map();

    const paintSelected = (card, isSel) => {
      card.classList.toggle("batch-selected", isSel);
      card.classList.toggle("selected", isSel);
      card.style.outline = isSel ? "2px solid var(--prmry1)" : "";
      card.style.outlineOffset = isSel ? "-2px" : "";
      card.style.background = isSel ? "var(--surface-2)" : "";
    };

    const clearSelection = () => {
      for (const c of selectedCards) paintSelected(c, false);
      selectedCards.clear();
      selectedTracks.clear();
      doc.querySelectorAll("#batch-context-menu").forEach(m => m.remove());
      if (dismissBatch) {
        doc.removeEventListener("click", dismissBatch);
        doc.removeEventListener("contextmenu", dismissBatch);
        dismissBatch = null;
      }
    };

    const openBatchMenu = (x, y) => {
      doc.querySelectorAll("#batch-context-menu").forEach(m => m.remove());
      const items = [...selectedTracks.values()];
      if (!items.length) return;

      const menu = doc.createElement("div");
      menu.id = "batch-context-menu";
      menu.className = "track-context-menu";
      menu.style.cssText = "position:fixed;z-index:9999;display:flex;flex-direction:column;gap:2px;padding:6px;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-sm);color:var(--text);font-size:11px;";

      const header = doc.createElement("div");
      header.style.cssText = "padding:4px 8px;font-size:10px;font-weight:600;color:var(--muted);border-bottom:1px solid var(--line);";
      header.textContent = items.length + (items.length === 1 ? " song selected" : " songs selected");

      const addBtn = doc.createElement("button");
      addBtn.type = "button";
      addBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
      addBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        for (let i = items.length - 1; i >= 0; i--) {
          if (typeof enqueueNext === "function") enqueueNext(items[i]);
        }
        if (typeof setFeedback === "function") setFeedback("added " + items.length + " songs to queue", false);
        clearSelection();
        syncTrackListPip(true);
      });

      const hideBtn = doc.createElement("button");
      hideBtn.type = "button";
      hideBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i><span>Filter songs</span>';
      hideBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        for (const t of items) {
          if (typeof setHidden === "function") setHidden(activeSrcName, t.uri, true);
        }
        clearSelection();
        if (typeof renderTracks === "function") renderTracks();
        if (typeof renderGrid === "function") renderGrid();
        syncTrackListPip(true);
      });

      menu.append(header, addBtn, hideBtn);

      if (items.some(t => typeof isHidden === "function" && isHidden(activeSrcName, t.uri))) {
        const unhideBtn = doc.createElement("button");
        unhideBtn.type = "button";
        unhideBtn.innerHTML = '<i class="fa-solid fa-eye"></i><span>Unfilter songs</span>';
        unhideBtn.addEventListener("click", ev => {
          ev.stopPropagation();
          for (const t of items) {
            if (typeof setHidden === "function") setHidden(activeSrcName, t.uri, false);
          }
          clearSelection();
          if (typeof renderTracks === "function") renderTracks();
          if (typeof renderGrid === "function") renderGrid();
          syncTrackListPip(true);
        });
        menu.appendChild(unhideBtn);
      }

      doc.body.appendChild(menu);
      const rect = menu.getBoundingClientRect();
      const left = Math.min(x, (trackListPipWindow.innerWidth || 400) - rect.width - 8);
      const top = Math.min(y, (trackListPipWindow.innerHeight || 350) - rect.height - 8);
      menu.style.left = Math.max(8, left) + "px";
      menu.style.top = Math.max(8, top) + "px";

      dismissBatch = closeEv => {
        if (!menu.contains(closeEv.target)) clearSelection();
      };
      setTimeout(() => {
        if (!dismissBatch) return;
        doc.addEventListener("click", dismissBatch);
        doc.addEventListener("contextmenu", dismissBatch);
      }, 50);
    };

    pipTrackList.addEventListener("pointerdown", ev => {
      if (pipTrackList.dataset.queueMode === "1") return;
      if (ev.button !== 0 || ev.target.closest("button, [role='button']")) return;
      startX = ev.clientX;
      startY = ev.clientY;
      selecting = false;
      const visited = new Set();
      const hitCard = ev.target.closest("#track-list .track");

      const onMove = moveEv => {
        if (!selecting && Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY) < 8) return;
        if (!selecting) {
          clearSelection();
          selecting = true;
          pipTrackList.style.userSelect = "none";
          pipTrackList.style.touchAction = "none";
          const sel = trackListPipWindow.getSelection();
          if (sel) sel.removeAllRanges();
          if (hitCard) {
            const allCards = [...pipTrackList.querySelectorAll(".track")];
            const t = getTrackForItem(hitCard, allCards.indexOf(hitCard));
            if (t && t.uri) {
              paintSelected(hitCard, true);
              selectedCards.add(hitCard);
              selectedTracks.set(t.uri, t);
              visited.add(hitCard);
            }
          }
        }
        if (moveEv.cancelable) moveEv.preventDefault();
        if (!hitCard) {
          if (!selBox) {
            selBox = doc.createElement("div");
            selBox.style.cssText = "position:fixed;border:1px solid var(--prmry1);background:color-mix(in srgb, var(--prmry1) 18%, transparent);pointer-events:none;z-index:9998;";
            doc.body.appendChild(selBox);
          }
          const left = Math.min(startX, moveEv.clientX);
          const top = Math.min(startY, moveEv.clientY);
          const width = Math.abs(moveEv.clientX - startX);
          const height = Math.abs(moveEv.clientY - startY);
          selBox.style.left = left + "px";
          selBox.style.top = top + "px";
          selBox.style.width = width + "px";
          selBox.style.height = height + "px";
          const boxRect = { left, top, right: left + width, bottom: top + height };
          const allCards = [...pipTrackList.querySelectorAll(".track")];
          allCards.forEach((item, i) => {
            const r = item.getBoundingClientRect();
            const inside = !(r.right < boxRect.left || r.left > boxRect.right || r.bottom < boxRect.top || r.top > boxRect.bottom);
            const t = getTrackForItem(item, i);
            if (inside && t && t.uri) {
              paintSelected(item, true);
              selectedCards.add(item);
              selectedTracks.set(t.uri, t);
            }
          });
        } else {
          const under = doc.elementFromPoint(moveEv.clientX, moveEv.clientY);
          const targetCard = under && under.closest("#track-list .track");
          if (targetCard && !visited.has(targetCard)) {
            const allCards = [...pipTrackList.querySelectorAll(".track")];
            const t = getTrackForItem(targetCard, allCards.indexOf(targetCard));
            if (t && t.uri) {
              visited.add(targetCard);
              paintSelected(targetCard, true);
              selectedCards.add(targetCard);
              selectedTracks.set(t.uri, t);
            }
          }
        }
      };

      const onUp = upEv => {
        doc.removeEventListener("pointermove", onMove);
        doc.removeEventListener("pointerup", onUp);
        doc.removeEventListener("pointercancel", onUp);
        pipTrackList.style.userSelect = "";
        pipTrackList.style.touchAction = "";
        if (selBox) {
          selBox.remove();
          selBox = null;
        }
        if (selecting) {
          selecting = false;
          if (hitCard) hitCard.dataset.justDragged = "1";
          setTimeout(() => {
            if (hitCard) delete hitCard.dataset.justDragged;
          }, 150);
          if (selectedTracks.size > 0) {
            openBatchMenu(upEv.clientX || startX, upEv.clientY || startY);
          }
        }
      };

      doc.addEventListener("pointermove", onMove, { passive: false });
      doc.addEventListener("pointerup", onUp);
      doc.addEventListener("pointercancel", onUp);
    });

    pipTrackList.addEventListener("dblclick", ev => {
      if (pipTrackList.dataset.queueMode === "1") return;
      const card = ev.target.closest("#track-list .track");
      if (!card || ev.target.closest("button, [role='button']")) return;
      ev.preventDefault();
      ev.stopPropagation();
      const allCards = [...pipTrackList.querySelectorAll(".track")];
      const cardIdx = allCards.indexOf(card);
      const track = getTrackForItem(card, cardIdx);
      if (cardIdx === -1 || !track || !track.uri) return;

      if (rangeAnchorIdx === null) {
        rangeAnchorIdx = cardIdx;
        clearSelection();
        paintSelected(card, true);
        selectedCards.add(card);
        selectedTracks.set(track.uri, track);
        if (typeof setFeedback === "function") setFeedback("Range start set at #" + (cardIdx + 1) + " — double-tap another song", false);
      } else {
        const from = Math.max(0, Math.min(rangeAnchorIdx, cardIdx));
        const to = Math.min(allCards.length - 1, Math.max(rangeAnchorIdx, cardIdx));
        rangeAnchorIdx = null;
        clearSelection();
        for (let i = from; i <= to; i++) {
          const c = allCards[i];
          const t = getTrackForItem(c, i);
          if (c && t && t.uri) {
            paintSelected(c, true);
            selectedCards.add(c);
            selectedTracks.set(t.uri, t);
          }
        }
        openBatchMenu(ev.clientX, ev.clientY);
      }
    });
  }

  pipTrackList.dataset.queueMode = isQueueActive ? "1" : "0";

  const allPipCards = [...pipTrackList.children];
  const activeUri = (typeof currentTrack !== "undefined" && currentTrack && currentTrack.uri) || "";
  const activeName = ((typeof currentTrack !== "undefined" && currentTrack && currentTrack.name) || "").trim().toLowerCase();
  const activeSrcCard = activeUri ? sourceTrackList.querySelector(`[data-uri="${activeUri}"]`) : null;
  const activeSrcIdx = activeSrcCard ? [...sourceTrackList.children].indexOf(activeSrcCard) : -1;

  for (let i = 0; i < allPipCards.length; i++) {
    const child = allPipCards[i];
    if (!child.classList.contains("track")) {
      child.classList.add("track");
    }
    child.style.width = "60px";
    child.style.minWidth = "60px";
    child.style.maxWidth = "60px";
    child.style.height = "92px";

    const metaEl = child.querySelector(".track-meta, div:not(:has(img))");
    if (metaEl) {
      metaEl.style.minWidth = "0";
      metaEl.style.maxWidth = "100%";
      metaEl.style.overflow = "hidden";
    }
    const nameEl = child.querySelector(".track-name");
    if (nameEl) {
      nameEl.style.whiteSpace = "nowrap";
      nameEl.style.overflow = "hidden";
      nameEl.style.textOverflow = "ellipsis";
      nameEl.style.lineHeight = "1.2";
    }
    const artistsEl = child.querySelector(".track-artists");
    if (artistsEl) {
      artistsEl.style.whiteSpace = "nowrap";
      artistsEl.style.overflow = "hidden";
      artistsEl.style.textOverflow = "ellipsis";
      artistsEl.style.lineHeight = "1.2";
    }

    const uri = child.dataset ? child.dataset.uri : "";
    const idx = child.dataset && child.dataset.index !== undefined ? Number(child.dataset.index) : i;
    const sourceCard = sourceTrackList.querySelector(`[data-uri="${uri}"]`) || sourceTrackList.children[idx];
    if (sourceCard && !child.classList.contains("batch-selected")) {
      child.classList.toggle("selected", sourceCard.classList.contains("selected"));
    }

    const trackMatch = getTrackForItem(child, idx);
    const slotKind = child.dataset ? child.dataset.queueKind : "";
    const slotManIdx = child.dataset && child.dataset.manualIndex !== undefined ? Number(child.dataset.manualIndex) : -1;
    const fromCombined = (Number.isInteger(idx) && combinedQueueList[idx]) || combinedQueueList.find(t => t && t.uri === uri) || null;
    const fromManual = (Number.isInteger(slotManIdx) && manualList[slotManIdx]) || manualList.find(t => t.uri === uri) || null;

    if (isQueueActive) {
      const isManual = slotKind === "manual" || (fromCombined && fromCombined._queueKind === "manual" && Number.isInteger(fromCombined._manualIndex));
      const isCurrent = Boolean(
        (activeUri && uri === activeUri) ||
        (activeUri && typeof sameRecording === "function" && uri && sameRecording({ uri }, currentTrack)) ||
        (activeName && ((child.querySelector(".track-name")?.textContent) || "").trim().toLowerCase() === activeName)
      );
      const slotTrack = trackMatch
        ? { ...trackMatch, _queueKind: isManual ? "manual" : "auto", ...(isManual && Number.isInteger(slotManIdx) && slotManIdx >= 0 ? { _manualIndex: slotManIdx } : {}) }
        : null;
      child.dataset.queueKind = isManual ? "manual" : "auto";
      child.classList.toggle("current", isCurrent);
      child.classList.toggle("playing", isCurrent);
      child.classList.toggle("pinned", isManual);
      child.classList.toggle("manual-queued", isManual);
      if (slotTrack && typeof attachQueueCardHandlers === "function") {
        attachQueueCardHandlers(child, slotTrack, pipTrackList, doc, trackListPipWindow);
      }
      continue;
    }

    child.dataset.queueKind = "auto";
    child.classList.remove("pinned", "manual-queued");
    const badge = child.querySelector(".queue-card-badge");
    if (badge) badge.style.display = "none";
    const addBadge = child.querySelector(".queue-add-badge");
    if (addBadge) addBadge.style.display = "none";
    const remBadge = child.querySelector(".queue-remove-badge");
    if (remBadge) remBadge.style.display = "none";

    const cardName = ((child.querySelector(".track-name")?.textContent) || (trackMatch && trackMatch.name) || "").trim().toLowerCase();
    const isCurrentTrack = Boolean(
      (activeUri && uri === activeUri) ||
      (!activeUri && activeSrcIdx >= 0 && idx === activeSrcIdx) ||
      (activeUri && typeof sameRecording === "function" && uri && sameRecording({ uri }, currentTrack)) ||
      (activeName && cardName && cardName === activeName)
    );
    child.classList.toggle("current", isCurrentTrack);
    child.classList.toggle("playing", isCurrentTrack);

    if (trackMatch && !child.dataset.pipContextBound) {
      child.dataset.pipContextBound = "1";
      child.addEventListener("contextmenu", ev => {
        if (pipTrackList.dataset.queueMode === "1") return;
        ev.preventDefault();
        ev.stopPropagation();
        doc.querySelectorAll(".pip-ctx-menu, #track-context-menu").forEach(m => m.remove());
        const menu = doc.createElement("div");
        menu.id = "track-context-menu";
        menu.className = "pip-ctx-menu track-context-menu";
        menu.style.cssText = `position:fixed;left:${ev.clientX}px;top:${ev.clientY}px;z-index:9999;display:flex;flex-direction:column;gap:4px;padding:6px;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-sm);color:var(--text);font-size:11px;`;

        const addQueueItem = doc.createElement("button");
        addQueueItem.type = "button";
        addQueueItem.className = "outline-btn";
        addQueueItem.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
        addQueueItem.addEventListener("click", e => {
          e.stopPropagation();
          menu.remove();
          if (typeof enqueueNext === "function") {
            enqueueNext(trackMatch);
          } else if (typeof manualQueue !== "undefined" && Array.isArray(manualQueue)) {
            manualQueue.unshift({ ...trackMatch });
            if (typeof saveManualQueue === "function") saveManualQueue();
            if (typeof syncQueueViews === "function") syncQueueViews();
          }
          syncTrackListPip(true);
        });

        const src = (typeof getPlaybackSource === "function" && getPlaybackSource()) || activeSrcName;
        const hiddenNow = typeof isHidden === "function" ? isHidden(src, trackMatch.uri) : child.classList.contains("dimmed");
        const filterItem = doc.createElement("button");
        filterItem.type = "button";
        filterItem.className = "outline-btn";
        filterItem.innerHTML = hiddenNow
          ? '<i class="fa-solid fa-eye"></i><span>Unfilter song</span>'
          : '<i class="fa-solid fa-eye-slash"></i><span>Filter song</span>';
        filterItem.addEventListener("click", e => {
          e.stopPropagation();
          menu.remove();
          if (src && typeof setHidden === "function") {
            setHidden(src, trackMatch.uri, !hiddenNow);
          } else if (src && typeof toggleHidden === "function") {
            toggleHidden(src, trackMatch.uri);
          }
          if (typeof renderTracks === "function") renderTracks();
          if (typeof renderGrid === "function") renderGrid();
          syncTrackListPip(true);
        });

        menu.append(addQueueItem, filterItem);
        doc.body.appendChild(menu);

        const rect = menu.getBoundingClientRect();
        const maxW = trackListPipWindow.innerWidth || 400;
        const maxH = trackListPipWindow.innerHeight || 350;
        menu.style.left = Math.max(8, Math.min(ev.clientX, maxW - rect.width - 8)) + "px";
        menu.style.top = Math.max(8, Math.min(ev.clientY, maxH - rect.height - 8)) + "px";

        const closeMenu = closeEv => {
          if (!menu.contains(closeEv.target)) {
            menu.remove();
            doc.removeEventListener("pointerdown", closeMenu);
            doc.removeEventListener("contextmenu", closeMenu);
          }
        };
        setTimeout(() => {
          doc.addEventListener("pointerdown", closeMenu);
          doc.addEventListener("contextmenu", closeMenu);
        }, 0);
      });
    }

    if (trackMatch && !child.dataset.pipDragBound) {
      child.dataset.pipDragBound = "1";
      child.addEventListener("pointerdown", ev => {
        if (child.dataset.skipNextCardClick === "1") {
          delete child.dataset.skipNextCardClick;
          return;
        }
        if (pipTrackList.dataset.queueMode === "1") return;
        if (ev.button !== 0 || ev.target.closest("button, [role='button']")) return;
        const startX = ev.clientX;
        const startY = ev.clientY;
        let moved = false;
        const onMove = moveEv => {
          if (!moved && Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY) >= 8) {
            moved = true;
            child.dataset.justDragged = "1";
          }
        };
        const onUp = () => {
          doc.removeEventListener("pointermove", onMove);
          doc.removeEventListener("pointerup", onUp);
          doc.removeEventListener("pointercancel", onUp);
          if (moved) {
            setTimeout(() => { delete child.dataset.justDragged; }, 150);
          } else if (sourceCard) {
            sourceCard.click();
          } else if (typeof playFromGesture === "function") {
            if (typeof setPlaybackSource === "function" && activeSrcName) setPlaybackSource(activeSrcName);
            if (typeof resetShuffleQueue === "function" && activeSrcName) resetShuffleQueue(activeSrcName, trackMatch.uri);
            if (typeof changedPlayingNow === "function") changedPlayingNow();
            Promise.resolve(!OFFLINE && typeof getToken === "function" ? getToken() : "").then(async token => {
              currentTrack = trackMatch;
              await playFromGesture(trackMatch, token);
              if (typeof updatePlayerBar === "function") updatePlayerBar(trackMatch);
              if (typeof highlightTracks === "function") highlightTracks();
            }).catch(err => {
              if (typeof setFeedback === "function") setFeedback(err.message, true);
            });
          }
        };
        doc.addEventListener("pointermove", onMove);
        doc.addEventListener("pointerup", onUp);
        doc.addEventListener("pointercancel", onUp);
      });
    }
  }

  const pipSearch = doc.getElementById("pip-track-search");
  const query = (pipSearch ? pipSearch.value : "").trim().toLowerCase();

  for (const child of pipTrackList.children) {
    const textMatch = !query || (child.textContent || "").toLowerCase().includes(query);
    child.style.display = textMatch ? "" : "none";
  }
}

function applyResponsiveTrackListMetrics(win, doc) {
  if (!win || win.closed || !doc) return;
  const wrap = doc.querySelector(".pip-track-list-wrap");
  const scroller = doc.getElementById("pip-track-scroll");
  const list = doc.getElementById("track-list");
  if (!wrap || !scroller || !list) return;

  const pad = 6;
  const gap = 6;
  const minCol = 60;
  const cardH = 92;
  const imgSize = 48;
  const titlePx = 10;
  const artistPx = 9;

  wrap.style.padding = pad + "px";
  wrap.style.gap = gap + "px";

  list.style.setProperty("grid-template-columns", `repeat(auto-fill, minmax(${minCol}px, 1fr))`, "important");
  list.style.setProperty("gap", gap + "px", "important");
  scroller.style.setProperty("--pip-card-h", cardH + "px");
  scroller.style.setProperty("--pip-img-size", imgSize + "px");
  scroller.style.setProperty("--pip-title-px", titlePx + "px");
  scroller.style.setProperty("--pip-artist-px", artistPx + "px");
}

let _lastTrackListPipToggleAt = 0;

async function toggleTrackListPip(forcePip = false) {
  const now = Date.now();
  if (now - _lastTrackListPipToggleAt < 350) {
    return;
  }
  _lastTrackListPipToggleAt = now;

  if (trackListPipWindow && !trackListPipWindow.closed) {
    trackListPipWindow.close();
    return;
  }
  if (!("documentPictureInPicture" in window)) {
    setFeedback("ERROR Document Picture-in-Picture not supported", true);
    return;
  }

  clearInterval(trackListPipSyncTimer);
  trackListPipSyncTimer = null;

  try {
    const hasPip = Boolean(pipWindow && !pipWindow.closed);
    const pipW = hasPip
      ? (pipWindow.outerWidth || pipWindow.innerWidth || PIP_DEFAULT_SIZE.width)
      : PIP_DEFAULT_SIZE.width;
    const winW = Math.round(pipW);
    const winH = 350;
    const pipLeft = hasPip
      ? (pipWindow.screenLeft ?? pipWindow.screenX ?? window.screenLeft ?? window.screenX ?? 0)
      : (window.screenLeft ?? window.screenX ?? 0);
    const pipTop = hasPip
      ? (pipWindow.screenTop ?? pipWindow.screenY ?? window.screenTop ?? window.screenY ?? 0)
      : (window.screenTop ?? window.screenY ?? 0);
    const offsetX = 0;
    const offsetY = -345;
    const targetLeft = Math.max(0, Math.round(pipLeft + offsetX));
    const targetTop = Math.max(0, Math.round(pipTop + offsetY));

    const targetWin = !forcePip && typeof window.open === "function"
      ? window.open("", "spotifylterTrackList", `popup=yes,width=${winW},height=${winH},left=${targetLeft},top=${targetTop}`)
      : null;

    if (targetWin) {
      trackListPipWindow = targetWin;
      const placeWindow = () => {
        if (!targetWin || targetWin.closed) return;
        try {
          targetWin.moveTo(targetLeft, targetTop);
          targetWin.resizeTo(winW, winH);
        } catch (_) {}
      };
      placeWindow();
      setTimeout(placeWindow, 50);
      setTimeout(placeWindow, 200);
    } else {
      trackListPipWindow = await documentPictureInPicture.requestWindow({
        width: winW,
        height: winH
      });
    }

    const doc = trackListPipWindow.document;
    doc.open();
    doc.write("<!DOCTYPE html><html><head><title>Track List</title></head><body></body></html>");
    doc.close();

    copyStylesToWindow(trackListPipWindow);

    doc.body.className = document.body.className;
    doc.body.innerHTML = "";

    const pipStyle = doc.createElement("style");
    pipStyle.textContent = `
      :root {
        --bg: #080808;
        --surface: #070708;
        --surface-2: #0f1013;
        --line: rgb(24, 44, 30);
        --text: #e8ecf2;
        --muted: rgb(72, 173, 86);
        --white: #ffffff;
        --grey: #777c8b;
        --prmry1: rgb(29, 185, 84);
        --prmry2: rgb(26, 145, 67);
        --prmry3: rgb(22, 102, 50);
        --prmry4: rgb(14, 39, 27);
        --yellow: #d29922;
        --red: #da3633;
        --r-sm: 6px;
        --r-md: 10px;
        --r-lg: 14px;
        --np-art: 340px;
        --fast: .12s ease;
        --scndry1: rgb(155, 165, 175);
        --scndry2: rgb(110, 120, 130);
        --scndry3: rgb(70, 78, 86);
        --scndry4: rgb(22, 26, 30);
        --prmry3rad: linear-gradient(135deg, var(--surface-2), var(--bg));
        --prmry3rad2: linear-gradient(135deg, var(--bg), var(--surface-2));
        --primaryGrad: linear-gradient(135deg, var(--prmry1), var(--prmry2));
        --secondaryGrad: linear-gradient(135deg, var(--scndry1), var(--scndry2));
        --backgroundGrad: linear-gradient(90deg, var(--surface), color-mix(in srgb, var(--scndry4) 50%, transparent), var(--surface)),
          var(--surface);
        --backgroundGrad2: linear-gradient(90deg, var(--scndry4), color-mix(in srgb, var(--surface) 50%, transparent), var(--scndry4)),
          var(--surface);
        --backgroundGrad3: linear-gradient(90deg, var(--prmry3), color-mix(in srgb, var(--surface) 50%, transparent), var(--prmry3)),
          var(--surface);
      }
      *, *::before, *::after {
        box-sizing: border-box;
      }
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: var(--backgroundGrad);
        color: var(--text);
      }
      .pip-track-list-wrap {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
        height: 100%;
        padding: 6px;
        overflow: hidden;
        background: var(--backgroundGrad);
      }
      .pip-track-list-wrap .songs-filters {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .pip-track-list-wrap .songs-filter-wrap {
        position: relative;
        display: flex;
        align-items: center;
        flex: 1;
        min-width: 0;
      }
      .pip-track-list-wrap .songs-filter-input {
        width: 100%;
        padding: 5px 24px 5px 8px;
        min-height: 35px;
        border-radius: var(--r-sm);
        border: 1px solid var(--line);
        background: var(--surface-2);
        color: var(--text);
        font-size: 11px;
      }
      .pip-track-list-wrap .songs-filter-clear {
        position: absolute;
        right: 5px;
        background: none;
        border: none;
        color: var(--text);
        cursor: pointer;
        padding: 2px 4px;
        font-size: 11px;
      }
      .pip-track-list-wrap .pip-track-filter {
        padding: 5px 6px;
        border-radius: var(--r-sm);
        border: 1px solid var(--line);
        background: var(--surface-2);
        color: var(--text);
        font-size: 11px;
      }
      .pip-track-scroll {
        flex: 1 1 0;
        min-height: 0;
        width: 100%;
        overflow-y: auto;
        overflow-x: hidden;
      }
      .pip-track-scroll .np-grid-list,
      .pip-track-scroll #track-list {
        display: grid !important;
        grid-template-columns: repeat(auto-fill, minmax(80px, 1fr)) !important;
        gap: 6px !important;
        max-height: none !important;
        overflow: visible !important;
        align-content: start;
        width: 100%;
        padding-bottom: 12px;
      }
      .pip-track-scroll .np-grid-list .track,
      .pip-track-scroll #track-list > * {
        position: relative;
        display: flex !important;
        flex-direction: column !important;
        gap: 4px !important;
        padding: 5px !important;
        height: var(--pip-card-h, 110px) !important;
        border-radius: var(--r-md);
        background: var(--prmry3rad);
        border: 1px solid var(--surface-2);
        cursor: pointer;
        overflow: hidden;
        min-width: 0;
        max-width: 100%;
        width: auto !important;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
      }
      .pip-track-scroll .np-grid-list .track.current,
      .pip-track-scroll #track-list > *.current,
      .pip-track-scroll .np-grid-list .track.active,
      .pip-track-scroll #track-list > *.active,
      .pip-track-scroll .np-grid-list .track.is-active,
      .pip-track-scroll #track-list > *.is-active,
      .pip-track-scroll .np-grid-list .track[aria-current="true"],
      .pip-track-scroll #track-list > *[aria-current="true"] {
        background: var(--primaryGrad);
        border-color: var(--prmry1);
      }
      .pip-track-scroll .np-grid-list .track:hover,
      .pip-track-scroll #track-list > *:hover {
        border-color: var(--prmry1);
      }
      .pip-track-scroll .np-grid-list .track img,
      .pip-track-scroll #track-list img {
        width: var(--pip-img-size, 64px) !important;
        height: var(--pip-img-size, 64px) !important;
        max-width: none !important;
        max-height: none !important;
        flex-shrink: 0;
        object-fit: cover;
        border-radius: var(--r-sm);
        display: block;
      }
      .pip-track-scroll .np-grid-list .track p,
      .pip-track-scroll #track-list p {
        margin: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        line-height: 1.2;
      }
      .pip-track-scroll .np-grid-list .track-name,
      .pip-track-scroll #track-list .track-name {
        font-size: var(--pip-title-px, 11px) !important;
        font-weight: 600;
      }
      .pip-track-scroll .np-grid-list .track-artists,
      .pip-track-scroll #track-list .track-artists {
        font-size: var(--pip-artist-px, 10px) !important;
        color: var(--scndry1);
      }
      .pip-track-scroll .np-grid-list .recent-empty,
      .pip-track-scroll #track-list .recent-empty {
        grid-column: 1 / -1;
        text-align: center;
        color: var(--muted);
        font-size: 12px;
        padding: 20px;
      }
    `;
    doc.head.appendChild(pipStyle);

    const wrap = doc.createElement("div");
    wrap.className = "pip-track-list-wrap";

    const toolbar = buildTrackListToolbar(doc);

    const scroller = doc.createElement("div");
    scroller.id = "pip-track-scroll";
    scroller.className = "pip-track-scroll";

    const list = doc.createElement("div");
    list.id = "track-list";
    list.className = "np-grid-list";

    scroller.appendChild(list);
    wrap.append(toolbar, scroller);
    doc.body.appendChild(wrap);

    applyResponsiveTrackListMetrics(trackListPipWindow, doc);
    trackListPipWindow.addEventListener("resize", () => applyResponsiveTrackListMetrics(trackListPipWindow, doc));

    syncTrackListPip();
    trackListPipSyncTimer = setInterval(() => {
      applyResponsiveTrackListMetrics(trackListPipWindow, doc);
      syncTrackListPip();
    }, 250);

    const onClose = () => {
      clearInterval(trackListPipSyncTimer);
      trackListPipSyncTimer = null;
      trackListPipWindow = null;
      const btn = pipWindow && !pipWindow.closed ? pipWindow.document.getElementById("pip-track-list-btn") : null;
      if (btn) btn.classList.remove("active");
    };

    trackListPipWindow.addEventListener("pagehide", onClose, { once: true });
    trackListPipWindow.addEventListener("beforeunload", onClose, { once: true });

    const btn = pipWindow && !pipWindow.closed ? pipWindow.document.getElementById("pip-track-list-btn") : null;
    if (btn) btn.classList.add("active");
  } catch (err) {
    trackListPipWindow = null;
    setFeedback("ERROR Track list PiP: " + err.message, true);
  }
}

function scrollTrackListPipToCurrent(doc) {
  if (!doc || !currentTrack) return;
  const pipTrackList = doc.getElementById("track-list");
  if (!pipTrackList) return;

  const targetUri = currentTrack.uri || "";
  const targetName = (currentTrack.name || "").trim().toLowerCase();
  let matchEl = null;

  for (const child of pipTrackList.children) {
    if (child.style.display === "none") continue;
    if (targetUri && child.dataset && child.dataset.uri === targetUri) {
      matchEl = child;
      break;
    }
    if (!matchEl && typeof sameRecording === "function" && child.dataset && child.dataset.uri) {
      if (sameRecording({ uri: child.dataset.uri }, currentTrack)) {
        matchEl = child;
        break;
      }
    }
    if (!matchEl && targetName) {
      const nameEl = child.querySelector(".track-name");
      if (nameEl && (nameEl.textContent || "").trim().toLowerCase() === targetName) {
        matchEl = child;
        break;
      }
    }
  }

  if (matchEl) {
    matchEl.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
  }
}

async function openTrackListPipToCurrent() {
  if (!trackListPipWindow || trackListPipWindow.closed) {
    await toggleTrackListPip();
  }
  if (trackListPipWindow && !trackListPipWindow.closed) {
    try {
      trackListPipWindow.focus();
    } catch (_) {}
    syncTrackListPip();
    setTimeout(() => {
      if (trackListPipWindow && !trackListPipWindow.closed) {
        try {
          trackListPipWindow.focus();
        } catch (_) {}
        scrollTrackListPipToCurrent(trackListPipWindow.document);
      }
    }, 120);
  }
}

async function openPlayingSourcePlaylist() {
  const playSrc = typeof getPlaybackSource === "function" ? getPlaybackSource() : "";
  if (playSrc && typeof sourceName === "function" && typeof selectSource === "function" && sourceName() !== playSrc) {
    await selectSource(playSrc, false);
  }
  if (document.documentElement.classList.contains("pc-play-mode") && typeof openPlayerModeQueueModal === "function") {
    openPlayerModeQueueModal();
    return;
  }
  queueTabActive = true;
  if (typeof renderQueueInTrackList === "function") {
    renderQueueInTrackList();
  }
  await openTrackListPipToCurrent();
}

function bindTrackListCoverTriggers(doc) {
  const pipArtWrap = doc && doc.querySelector(".pip-art-wrap");
  if (pipArtWrap && !pipArtWrap.dataset.trackListBound) {
    pipArtWrap.dataset.trackListBound = "1";
    pipArtWrap.style.cursor = "pointer";
    pipArtWrap.addEventListener("click", () => {
      openPlayingSourcePlaylist();
    });
  }
}

function paintRatingPill() {
  const docs = [document];
  if (typeof pipWindow !== "undefined" && pipWindow && !pipWindow.closed && pipWindow.document) {
    docs.push(pipWindow.document);
  }
  const activeScore = currentTrack ? getSongRating(currentTrack.uri) : 1;
  for (const doc of docs) {
    const pill = doc.getElementById("np-rating-pill");
    const view = doc.getElementById("player-view");
    if (!pill) continue;
    pill.style.display = ratingOn ? "inline-flex" : "none";
    if (view) {
      view.classList.toggle("has-rating-bar", ratingOn);
    }
    if (!ratingOn) continue;
    pill.dataset.score = String(activeScore);
    for (const btn of pill.querySelectorAll("button[data-rating]")) {
      const stage = Number(btn.dataset.rating);
      const active = activeScore >= 2 && stage <= activeScore;
      btn.classList.toggle("active", active);
      btn.classList.toggle("rating-2", active && activeScore === 2);
      btn.classList.toggle("rating-3", active && activeScore === 3);
    }
  }
}

function buildPipLayout(doc) {
  doc.body.className = "pip-body";
  doc.body.innerHTML = "";

  const root = doc.createElement("div");
  root.className = "pip-container";

  const left = doc.createElement("div");
  left.className = "pip-left";

  const statusBar = doc.createElement("div");
  statusBar.id = "pip-status-line";
  statusBar.className = "pip-status-line";

  const cardGroup = doc.createElement("div");
  cardGroup.className = "pip-card-group";

  const artWrap = doc.createElement("div");
  artWrap.className = "np-art-wrap pip-art-wrap";
  artWrap.style.position = "relative";
  const art = doc.createElement("img");
  art.id = "pip-art";
  art.className = "np-art";
  art.alt = "";
  artWrap.appendChild(art);

  const ratingPill = doc.createElement("div");
  ratingPill.id = "np-rating-pill";
  ratingPill.className = "np-rating-pill";
  ratingPill.style.position = "absolute";
  ratingPill.style.left = "50%";
  ratingPill.style.transform = "translateX(-50%)";
  ratingPill.addEventListener("click", ev => ev.stopPropagation());
  ratingPill.addEventListener("dblclick", ev => ev.stopPropagation());
  for (const n of [1, 2, 3]) {
    const rb = doc.createElement("button");
    rb.type = "button";
    rb.className = "np-rating-dot";
    rb.dataset.rating = String(n);
    rb.title = `${n} rating`;
    rb.addEventListener("click", ev => {
      ev.stopPropagation();
      if (!currentTrack) return;
      setSongRating(currentTrack.uri, n);
    });
    ratingPill.appendChild(rb);
    if (n < 3) {
      const slash = doc.createElement("span");
      slash.className = "np-rating-slash";
      slash.textContent = "/";
      ratingPill.appendChild(slash);
    }
  }
  artWrap.appendChild(ratingPill);

  const meta = doc.createElement("div");
  meta.id = "pip-meta";
  meta.className = "pip-meta";
  const title = doc.createElement("p");
  title.id = "pip-title";
  title.className = "np-title pip-title";
  const artists = doc.createElement("p");
  artists.id = "pip-artists";
  artists.className = "np-artists pip-artists";
  meta.append(title, artists);

  cardGroup.append(artWrap, meta);

  const playlistProgress = doc.createElement("div");
  playlistProgress.id = "pip-songs-progress";
  playlistProgress.className = "pip-songs-progress";

  left.append(statusBar, cardGroup, playlistProgress);

  const right = doc.createElement("div");
  right.className = "pip-right";

  const topSection = doc.createElement("div");
  topSection.id = "player-view";
  topSection.className = "pip-top-section";

  const controls = doc.createElement("div");
  controls.className = "np-controls pip-controls";

  const prev = doc.createElement("button");
  prev.type = "button";
  prev.className = "np-toggle pip-ctrl-btn pip-prev-btn";
  prev.innerHTML = '<i class="fa-solid fa-backward-step"></i>';
  prev.title = "Previous";
  prev.addEventListener("click", () => playAdjacent(-1));

  const toggle = doc.createElement("button");
  toggle.type = "button";
  toggle.id = "pip-toggle-btn";
  toggle.className = "np-toggle pip-ctrl-btn";
  toggle.innerHTML = '<i class="fa-solid fa-play"></i>';
  toggle.title = "Play / Pause";
  toggle.addEventListener("click", () => {
    const mainToggle = document.querySelector("#player-view .np-toggle");
    if (mainToggle) mainToggle.click();
    setTimeout(syncPipState, 80);
  });

  const next = doc.createElement("button");
  next.type = "button";
  next.className = "np-toggle pip-ctrl-btn pip-next-btn";
  next.innerHTML = '<i class="fa-solid fa-forward-step"></i>';
  next.title = "Skip";
  next.addEventListener("click", () => playAdjacent(1, hideOnSkip));

  const shuffleBtn = doc.createElement("button");
  shuffleBtn.type = "button";
  shuffleBtn.id = "pip-shuffle-btn";
  shuffleBtn.className = "np-shuffle pip-ctrl-btn";
  shuffleBtn.innerHTML = '<i class="fa-solid fa-shuffle"></i>';
  shuffleBtn.title = "Shuffle";
  shuffleBtn.addEventListener("click", () => {
    shuffleOn = !shuffleOn;
    localStorage.setItem("sp_shuffle", shuffleOn ? "1" : "0");
    if (shuffleOn) resetShuffleQueue(sourceName(), currentTrack && currentTrack.uri);
    const mainRnd = document.querySelector("#player-view .np-shuffle .fa-shuffle")?.closest("button");
    if (mainRnd) mainRnd.classList.toggle("active", shuffleOn);
    syncPipState();
  });

  const filterBtn = doc.createElement("button");
  filterBtn.type = "button";
  filterBtn.id = "pip-filter-btn";
  filterBtn.className = "np-shuffle pip-ctrl-btn";
  filterBtn.innerHTML = '<i class="fa-solid fa-filter"></i>';
  filterBtn.title = "Filter mode";
  filterBtn.addEventListener("click", () => {
    hideOnSkip = !hideOnSkip;
    localStorage.setItem("sp_hide_on_skip", hideOnSkip ? "1" : "0");
    if (window.syncAllFilterButtons) window.syncAllFilterButtons();
    syncPipState();
  });

  const previewBtn = doc.createElement("button");
  previewBtn.type = "button";
  previewBtn.id = "pip-preview-btn";
  previewBtn.className = "np-shuffle pip-ctrl-btn";
  previewBtn.innerHTML = '<i class="fa-solid fa-stopwatch"></i>';
  previewBtn.title = "Preview mode";
  previewBtn.addEventListener("click", () => {
    togglePreviewMode();
    syncPipState();
  });

  const ratingBtn = doc.createElement("button");
  ratingBtn.type = "button";
  ratingBtn.id = "pip-rating-btn";
  ratingBtn.className = "np-shuffle pip-ctrl-btn pip-trtry-btn";
  ratingBtn.textContent = "●/●";
  ratingBtn.title = "Rating lists";
  ratingBtn.addEventListener("click", () => {
    if (typeof ratingOn !== "undefined") {
      ratingOn = !ratingOn;
      if (typeof RATING_ON_KEY !== "undefined") {
        localStorage.setItem(RATING_ON_KEY, ratingOn ? "1" : "0");
      }
      if (typeof paintRatingPill === "function") paintRatingPill();
      if (typeof applyRatingGridVisibility === "function") applyRatingGridVisibility();
    }
    syncPipState();
  });

  const trackListBtn = doc.createElement("button");
  trackListBtn.type = "button";
  trackListBtn.id = "pip-track-list-btn";
  trackListBtn.className = "np-shuffle pip-ctrl-btn pip-trtry-btn" + (trackListPipWindow && !trackListPipWindow.closed ? " active" : "");
  trackListBtn.innerHTML = '<i class="fa-solid fa-bars"></i>';
  trackListBtn.title = "Open playing playlist";
  trackListBtn.addEventListener("click", () => {
    openPlayingSourcePlaylist();
  });

  const volumeBtn = doc.createElement("button");
  volumeBtn.type = "button";
  volumeBtn.id = "pip-volume-btn";
  volumeBtn.className = "np-shuffle pip-ctrl-btn pip-trtry-btn";
  volumeBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
  volumeBtn.title = volumeShown ? "Hide volume" : "Show volume";

  const progressRow = buildPipProgressRow();
  const progressWrap = progressRow.querySelector("#pip-progress-wrap");

  const volOverlay = doc.createElement("div");
  volOverlay.id = "pip-volume-overlay";
  volOverlay.className = "pip-volume-overlay";
  volOverlay.style.display = volumeShown ? "flex" : "none";

  const volMuteBtn = doc.createElement("button");
  volMuteBtn.type = "button";
  volMuteBtn.id = "pip-volume-mute-btn";
  volMuteBtn.className = "pip-volume-icon-btn";
  volMuteBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
  volMuteBtn.title = "Mute / Unmute";

  const volRange = doc.createElement("input");
  volRange.type = "range";
  volRange.id = "pip-volume-range";
  volRange.className = "pip-volume-slider";
  volRange.min = "0";
  volRange.max = "1";
  volRange.step = "0.05";
  volRange.value = localStorage.getItem("sp_volume") || "0.8";

  const syncVolUi = () => {
    const curVal = Number(localStorage.getItem("sp_volume") || volRange.value || "0.8");
    const muted = curVal <= 0;
    volRange.value = String(curVal);
    volMuteBtn.innerHTML = muted
      ? '<i class="fa-solid fa-volume-xmark"></i>'
      : '<i class="fa-solid fa-volume-high"></i>';
    volumeBtn.classList.toggle("active", volumeShown);
    volumeBtn.title = volumeShown ? "Hide volume" : "Show volume";
    volOverlay.style.display = volumeShown ? "flex" : "none";
  };

  volRange.addEventListener("input", () => {
    const v = Number(volRange.value);
    localStorage.setItem("sp_volume", String(v));
    if (player) player.setVolume(v);
    syncVolUi();
  });

  volMuteBtn.addEventListener("click", e => {
    e.stopPropagation();
    const curVal = Number(localStorage.getItem("sp_volume") || volRange.value || "0.8");
    if (curVal > 0) {
      localStorage.setItem("sp_prev_volume", String(curVal));
      localStorage.setItem("sp_volume", "0");
      if (player) player.setVolume(0);
    } else {
      const restored = Math.max(0.05, Number(localStorage.getItem("sp_prev_volume") || "0.8"));
      localStorage.setItem("sp_volume", String(restored));
      if (player) player.setVolume(restored);
    }
    syncVolUi();
  });

  volumeBtn.addEventListener("click", () => {
    volumeShown = !volumeShown;
    syncVolUi();
  });

  volOverlay.append(volMuteBtn, volRange);
  if (progressWrap) progressWrap.appendChild(volOverlay);

  controls.append(prev, toggle, next, shuffleBtn, filterBtn, previewBtn, ratingBtn, trackListBtn, volumeBtn);
  topSection.append(controls, progressRow);
  syncVolUi();

  const gridSection = doc.createElement("div");
  gridSection.id = "target-grid";
  gridSection.className = "pip-target-grid";

  right.append(topSection, gridSection);
  root.append(left, right);
  doc.body.appendChild(root);

  bindTrackListCoverTriggers(doc);
  if (typeof paintRatingPill === "function") paintRatingPill();
}

function syncPipState() {
  if (!pipWindow || pipWindow.closed) return;
  const doc = pipWindow.document;
  if (!doc.body) return;

  bindTrackListCoverTriggers(doc);

  const cfg = getPipConfig();

  const mainRootStyle = document.documentElement.style;
  for (let i = 0; i < mainRootStyle.length; i++) {
    const prop = mainRootStyle[i];
    if (prop.startsWith("--")) {
      doc.documentElement.style.setProperty(prop, mainRootStyle.getPropertyValue(prop));
    }
  }

  const pipStatus = doc.getElementById("pip-status-line");
  if (pipStatus && el && el.status) {
    pipStatus.textContent = el.status.textContent || "";
    pipStatus.classList.toggle("error", el.status.classList.contains("error"));
  }

  const art = doc.getElementById("pip-art");
  if (art) {
    const targetSrc = (currentTrack && currentTrack.image) || PLACEHOLDER;
    if (art.src !== targetSrc) bindImg(art, targetSrc);
  }

  const pipMeta = doc.getElementById("pip-meta");
  if (pipMeta) {
    pipMeta.style.display = cfg.showMeta ? "flex" : "none";
  }

  const pipTitle = doc.getElementById("pip-title");
  if (pipTitle) {
    pipTitle.textContent = (currentTrack && currentTrack.name) || "No track";
  }

  const pipArtists = doc.getElementById("pip-artists");
  if (pipArtists) {
    pipArtists.textContent = (currentTrack && currentTrack.artists) || "";
  }

  const pipSongsProgress = doc.getElementById("pip-songs-progress");
  if (pipSongsProgress && typeof cache !== "undefined" && typeof isHidden === "function") {
    const src = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");
    const all = (cache[src] && cache[src].tracks) || [];
    let hidden = 0;
    for (const t of all) if (isHidden(src, t.uri)) hidden++;
    const total = all.length;
    const pct = total ? Math.round((hidden / total) * 100) : 0;
    const isComplete = total > 0 && hidden >= total;
    const wasComplete = pipSongsProgress.dataset.fullFiltered === "1";
    pipSongsProgress.dataset.fullFiltered = isComplete ? "1" : "0";
    pipSongsProgress.textContent = hidden + "/" + total + " (" + pct + "%)";
    pipSongsProgress.classList.toggle("is-complete", isComplete);
    if (isComplete && !wasComplete && typeof pipSongsProgress.animate === "function") {
      pipSongsProgress.animate(
        [
          { transform: "scale(1)", filter: "brightness(1)" },
          { transform: "scale(1.08)", filter: "brightness(1.4)" },
          { transform: "scale(1)", filter: "brightness(1)" }
        ],
        { duration: 500, easing: "ease-out" }
      );
    }
  }

  const mainArtWrap = document.querySelector("#player-view .np-art-wrap");
  const pipArtWrap = doc.querySelector(".pip-art-wrap");
  if (mainArtWrap && pipArtWrap) {
    pipArtWrap.classList.toggle("playing", mainArtWrap.classList.contains("playing"));
  }

  const mainToggleIcon = document.querySelector("#player-view .np-toggle i");
  const pipToggleIcon = doc.querySelector("#pip-toggle-btn i");
  if (mainToggleIcon && pipToggleIcon) {
    pipToggleIcon.className = mainToggleIcon.className;
  }

  const pipShuffle = doc.getElementById("pip-shuffle-btn");
  if (pipShuffle) {
    pipShuffle.classList.toggle("active", shuffleOn);
  }
  const mainRnd = document.querySelector("#player-view .np-shuffle .fa-shuffle")?.closest("button");
  if (mainRnd) {
    mainRnd.classList.toggle("active", shuffleOn);
  }

  const pipFilter = doc.getElementById("pip-filter-btn");
  if (pipFilter) {
    pipFilter.classList.toggle("active", hideOnSkip);
    pipFilter.classList.toggle("on", hideOnSkip);
  }

  const pipPreview = doc.getElementById("pip-preview-btn");
  if (pipPreview) {
    pipPreview.classList.toggle("active", previewMode);
  }

  const pipRatingBtn = doc.getElementById("pip-rating-btn");
  if (pipRatingBtn && typeof ratingOn !== "undefined") {
    pipRatingBtn.classList.toggle("active", ratingOn);
    pipRatingBtn.classList.toggle("on", ratingOn);
  }

  if (typeof paintRatingPill === "function") paintRatingPill();

  const pipTrackListBtn = doc.getElementById("pip-track-list-btn");
  if (pipTrackListBtn) {
    pipTrackListBtn.classList.toggle("active", Boolean(trackListPipWindow && !trackListPipWindow.closed));
  }

  const pipVolBtn = doc.getElementById("pip-volume-btn");
  const pipVolOverlay = doc.getElementById("pip-volume-overlay");
  const pipProgressWrap = doc.getElementById("pip-progress-wrap");
  const pipVolRange = doc.getElementById("pip-volume-range");
  const pipVolMuteBtn = doc.getElementById("pip-volume-mute-btn");
  if (pipVolBtn) pipVolBtn.classList.toggle("active", volumeShown);
  if (pipVolOverlay) {
    pipVolOverlay.style.display = volumeShown ? "flex" : "none";
    if (volumeShown && pipProgressWrap) {
      const r = pipProgressWrap.getBoundingClientRect();
      pipVolOverlay.style.top = r.top + "px";
      pipVolOverlay.style.left = r.left + "px";
      pipVolOverlay.style.width = r.width + "px";
      pipVolOverlay.style.height = r.height + "px";
    }
  }
  if (pipVolRange && pipVolMuteBtn) {
    const curVal = Number(localStorage.getItem("sp_volume") || pipVolRange.value || "0.8");
    pipVolRange.value = String(curVal);
    pipVolMuteBtn.innerHTML = curVal <= 0
      ? '<i class="fa-solid fa-volume-xmark"></i>'
      : '<i class="fa-solid fa-volume-high"></i>';
  }

  syncPipProgress(doc, cfg);
  syncTrackListPip();

  const gridEl = doc.getElementById("target-grid");
  if (!gridEl) return;

  const hidden = hiddenGrid("target");
  const visibleNames = gridOrder("target").filter(name => {
    const entry = PLAYLISTS[name] || cache[name];
    return entry && PLAYLISTS[name] && !entry.extra && !hidden.includes(name);
  });

  const curUri = currentTrack ? currentTrack.uri : "";
  const signature = visibleNames.join("|") + "::" + curUri;

  if (signature !== _lastPipGridSignature || gridEl.children.length !== visibleNames.length) {
    _lastPipGridSignature = signature;
    gridEl.innerHTML = "";
    for (const name of visibleNames) {
      const entry = PLAYLISTS[name] || cache[name];
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.dataset.name = name;

      const has = curUri && cache[name] && cache[name].tracks && cache[name].tracks.some(t => sameRecording(t, currentTrack));
      if (has) btn.classList.add("has-track");

      const img = doc.createElement("img");
      img.alt = "";
      img.draggable = false;
      bindImg(img, entry.image || (cache[name] && cache[name].image));

      const label = doc.createElement("span");
      label.textContent = entry.label || name;

      btn.append(img, label);
      btn.addEventListener("click", async () => {
        await onAdd(name, btn);
        _lastPipGridSignature = "";
        syncPipState();
      });
      gridEl.appendChild(btn);
    }
  } else {
    for (const btn of gridEl.children) {
      const name = btn.dataset.name;
      const has = curUri && cache[name] && cache[name].tracks && cache[name].tracks.some(t => sameRecording(t, currentTrack));
      btn.classList.toggle("has-track", Boolean(has));
    }
  }
}

let automaticVisibility = false;

function handleVisibilityChange() {
  if (pipWindow && !pipWindow.closed) {
    if (!document.hidden && automaticVisibility) {
      togglePipMode();
    }
    return;
  }
  const isPlaying = Boolean(
    typeof currentTrack !== "undefined" &&
    currentTrack &&
    typeof lastState !== "undefined" &&
    lastState &&
    !lastState.paused &&
    (!lastState.offlineSim || (typeof offlineSimTimer !== "undefined" && offlineSimTimer))
  );
  if (isPlaying) {
    togglePipMode(true);
  }
}

document.addEventListener("visibilitychange", handleVisibilityChange);