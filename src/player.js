function currentPlayingUri() {
  if (pendingTrackUri) return pendingTrackUri;
  const sdkUri = lastState && lastState.track_window && lastState.track_window.current_track
    ? lastState.track_window.current_track.uri
    : null;
  if (sdkUri && sdkUri === sdkStaleUri) {
    return currentTrack && currentTrack.uri;
  }
  return sdkUri || (currentTrack && currentTrack.uri);
}

function createManualQueueEntry(track) {
  if (!track || !track.uri) return null;
  return {
    ...track,
    _isManualQueueItem: true,
    _queueKind: "manual",
    _manualEntryId: Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8)
  };
}

function setRealQueueAnchor(track) {
  if (!track || !track.uri) return;
  if (track._isManualQueueItem || track._queueKind === "manual") return;
  window._realQueueAnchorTrack = { ...track };
  window._realQueueAnchorUri = track.uri;
}

function getRealQueueAnchorTrack() {
  if (currentTrack && !currentTrack._isManualQueueItem && currentTrack._queueKind !== "manual") {
    return currentTrack;
  }
  return window._realQueueAnchorTrack || null;
}

function enqueueNext(track) {
  const entry = createManualQueueEntry(track);
  if (!entry) return;
  if (window._removedQueueUris instanceof Set) {
    window._removedQueueUris.delete(entry.uri);
  }
  manualQueue.push(entry);
  saveManualQueue();
  syncQueueViews();
  setFeedback("added to queue: " + entry.name, false);
}

const MANUAL_QUEUE_KEY = "sp_manual_queue";
let queueTabActive = false;

function saveManualQueue() {
  try {
    localStorage.setItem(MANUAL_QUEUE_KEY, JSON.stringify(Array.isArray(manualQueue) ? manualQueue : []));
  } catch (_) {}
}

function loadManualQueue() {
  const raw = localStorage.getItem(MANUAL_QUEUE_KEY);
  if (!raw) {
    manualQueue = [];
    return manualQueue;
  }
  try {
    const parsed = JSON.parse(raw);
    manualQueue = Array.isArray(parsed)
      ? parsed.filter(t => t && t.uri).map(t => createManualQueueEntry(t))
      : [];
  } catch (_) {
    manualQueue = [];
  }
  return manualQueue;
}

function isPinnedQueueTrack(track) {
  if (!track || !track.uri || !Array.isArray(manualQueue)) return false;
  return manualQueue.some(t => t.uri === track.uri || (typeof sameRecording === "function" && sameRecording(t, track)));
}

function consumePinnedQueueTrack(track) {
  if (!track || !Array.isArray(manualQueue) || !manualQueue.length) return;
  const before = manualQueue.length;
  manualQueue = manualQueue.filter(t => t.uri !== track.uri && !(typeof sameRecording === "function" && sameRecording(t, track)));
  if (manualQueue.length !== before) {
    saveManualQueue();
  }
}

function clearManualQueue() {
  manualQueue = [];
  saveManualQueue();
  syncQueueViews();
  setFeedback("cleared pinned queue", false);
}

function syncQueueViews() {
  refreshNpPanel();
  if (queueTabActive) {
    renderQueueInTrackList();
  }
  if (typeof syncTrackListPip === "function") {
    syncTrackListPip();
  }
}

function applyQueueTrackHighlight(card, track, index, listEl) {
  const isQueueList = !!(listEl && listEl.id === "track-list");
  const isPlayingCard = !isQueueList && !!(currentTrack && track && sameRecording(track, currentTrack));
  const pinned = isPinnedQueueTrack(track);
  card.classList.toggle("current", isPlayingCard || pinned);
  card.classList.toggle("pinned", pinned);
  card.classList.toggle("manual-queued", pinned);
  card.dataset.index = String(index);
}

function buildQueueCardElement(track, index, listEl, options = {}) {
  const { includeDuration = false, showPinBadge = true, onPlay = null } = options;
  const pinned = track && track._queueKind === "manual" ? true : isPinnedQueueTrack(track);
  const isQueueList = !!(listEl && listEl.id === "track-list");
  const card = document.createElement("div");
  card.className = "track" + (pinned ? " pinned manual-queued current playing" : "");
  card.dataset.uri = track.uri;
  card.dataset.index = String(index);
  card.dataset.queueKind = track && track._queueKind === "manual" ? "manual" : "auto";
  if (track && typeof track._manualIndex === "number") {
    card.dataset.manualIndex = String(track._manualIndex);
  }
  card.setAttribute("role", isQueueList ? "listitem" : "button");

  const img = document.createElement("img");
  img.alt = "";
  img.draggable = false;
  bindImg(img, track.image);

  const meta = document.createElement("div");
  meta.innerHTML = includeDuration
    ? `<p class="track-name"></p><p class="track-artists"></p><p class="track-dur"></p>`
    : `<p class="track-name"></p><p class="track-artists"></p>`;
  meta.querySelector(".track-name").textContent = track.name || track.uri;
  meta.querySelector(".track-artists").textContent = track.artists || "";
  if (includeDuration) {
    meta.querySelector(".track-dur").textContent = formatMs(track.durationMs || 0);
  }

  if (index === 0) {
    const badge = document.createElement("span");
    badge.className = "np-next-badge";
    badge.textContent = "next";
    card.appendChild(badge);
  } else if (showPinBadge && pinned) {
    const pinBadge = document.createElement("span");
    pinBadge.className = "np-next-badge";
    pinBadge.textContent = "manual";
    card.appendChild(pinBadge);
  }

  const actionBtn = document.createElement("span");
  actionBtn.className = "np-tile-btn";
  actionBtn.setAttribute("role", "button");
  actionBtn.textContent = "-";
  actionBtn.title = pinned ? "Remove from pinned queue" : "Remove from queue";
  actionBtn.addEventListener("click", ev => {
    ev.stopPropagation();
    removeFromQueue(track);
  });

  if (listEl) {
    attachQueueDrag(card, track, listEl);
  }
  attachQueueContextMenu(card, track, document);

  card.append(img, meta, actionBtn);
  card.addEventListener("click", async () => {
    if (card.dataset.justDragged) return;
    try {
      const wasManual = card.dataset.queueKind === "manual";
      if (!wasManual && track && track.uri) {
        const currentAutoList = queueUpcoming(Infinity).filter(t => t && t._queueKind !== "manual");
        const pickedIdx = currentAutoList.findIndex(t => t.uri === track.uri);
        const remainingAuto = pickedIdx >= 0 ? currentAutoList.slice(pickedIdx + 1).map(t => t.uri) : [];
        const skippedAuto = pickedIdx >= 0 ? currentAutoList.slice(0, pickedIdx).map(t => t.uri) : [];
        setRealQueueAnchor(track);
        if (!window._removedQueueUris) window._removedQueueUris = new Set();
        for (const u of skippedAuto) window._removedQueueUris.add(u);
        window._removedQueueUris.delete(track.uri);
        if (shuffleOn) {
          shuffleHistory = (Array.isArray(shuffleHistory) ? shuffleHistory : []).filter(u => u !== track.uri && !skippedAuto.includes(u));
          shuffleHistory.push(track.uri);
          shufflePos = shuffleHistory.length - 1;
          shuffleQueue = remainingAuto.filter(u => u !== track.uri);
        }
      }
      consumePinnedQueueTrack(track);
      const token = !OFFLINE ? await getToken() : "";
      currentTrack = track;
      updatePlayerBar(track);
      changedPlayingNow();
      previewRunning = false;
      previewAbort = false;
      await playFromGesture(track, token);
      renderTracks();
      highlightTracks();
      markGridHasTrack();
      paintVersionsButton();
      syncQueueViews();
      if (typeof onPlay === "function") onPlay(track);
      if (previewMode) {
        const scheduledUri = track.uri;
        const expectedSeq = _playingChangeSeq;
        setTimeout(() => {
          if (!previewMode || _playingChangeSeq !== expectedSeq) return;
          if (!currentTrack || currentTrack.uri !== scheduledUri) return;
          previewRunning = false;
          previewAbort = false;
          if (OFFLINE) runOfflinePreview();
          else runPreviewForCurrent();
        }, 700);
      }
    } catch (err) {
      setFeedback(err.message, true);
    }
  });

  return card;
}

function findQueueTrackByUri(uri) {
  if (!uri) return null;
  if (Array.isArray(manualQueue)) {
    const m = manualQueue.find(t => t && t.uri === uri);
    if (m) return m;
  }
  const upcoming = typeof queueUpcoming === "function" ? queueUpcoming(50) : [];
  const u = upcoming.find(t => t && t.uri === uri);
  if (u) return u;
  return typeof findTrackByUri === "function" ? findTrackByUri(uri) : null;
}

function syncQueueCardIndices(list) {
  const cards = [...list.querySelectorAll(".track")];
  cards.forEach((c, i) => {
    c.dataset.index = String(i);
    c.querySelectorAll(".np-next-badge:not(.queue-remove-badge)").forEach(b => b.remove());
    if (i === 0) {
      const nextBadge = c.ownerDocument.createElement("span");
      nextBadge.className = "np-next-badge";
      nextBadge.style.cssText = "position:absolute;top:6px;left:6px;right:auto;";
      nextBadge.textContent = "next";
      c.appendChild(nextBadge);
    }
  });
}

function renderQueueToolbar(container, doc = document, pagination = null) {
  const bar = doc.createElement("div");
  bar.className = "queue-toolbar tools-bar";
  bar.style.cssText = "display:flex;flex-direction:column;gap:6px;width:100%;grid-column:1 / -1;margin-bottom:8px;";

  const mainRow = doc.createElement("div");
  mainRow.style.cssText = "display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:6px;width:100%;min-width:0;";

  const pagerSlot = doc.createElement("div");
  pagerSlot.className = "queue-pagination-slot";
  pagerSlot.style.cssText = "display:flex;align-items:center;gap:6px;flex:0 0 auto;";

  const mobilePageRow = doc.createElement("div");
  mobilePageRow.className = "queue-pagination-row";
  mobilePageRow.style.cssText = "display:none;align-items:center;justify-content:center;gap:8px;width:100%;";

  const input = doc.createElement("input");
  input.type = "text";
  input.className = "queue-quick-input";
  input.placeholder = "Paste Spotify track link or URI...";
  input.style.cssText = "flex:1 1 auto;min-width:0;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:var(--r-sm);padding:6px 10px;font-size:12px;outline:none;";

  const hasIds = () => (typeof parseTrackIds === "function" ? parseTrackIds(input.value).length > 0 : Boolean(input.value.trim()));
  const hasQueueItems = () => Array.isArray(manualQueue) && manualQueue.length > 0;
  const hasPagedItems = () => Boolean(pagination && pagination.totalPages > 1);

  const addBtn = doc.createElement("button");
  addBtn.type = "button";
  addBtn.className = "outline-btn-scndry";
  addBtn.style.cssText = "flex:0 0 auto;white-space:nowrap;";
  addBtn.textContent = "Add";

  const bulkBtn = doc.createElement("button");
  bulkBtn.type = "button";
  bulkBtn.className = "outline-btn-scndry";
  bulkBtn.style.cssText = "flex:0 0 auto;white-space:nowrap;";
  bulkBtn.innerHTML = '<i class="fa-solid fa-up-right-from-square"></i><span>Bulk</span>';
  bulkBtn.title = "Bulk links modal";
  bulkBtn.addEventListener("click", ev => {
    ev.stopPropagation();
    openAddToQueuePanel(doc);
  });

  const clearBtn = doc.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "outline-btn-scndry";
  clearBtn.style.cssText = "flex:0 0 auto;white-space:nowrap;";
  clearBtn.textContent = "Clear";
  clearBtn.addEventListener("click", ev => {
    ev.stopPropagation();
    clearManualQueue();
    syncActionStates();
  });

  const syncActionStates = () => {
    const canAdd = hasIds();
    const canClear = hasQueueItems();
    const canBulk = hasPagedItems() || canClear;
    addBtn.classList.toggle("on", canAdd);
    addBtn.classList.toggle("active", canAdd);
    bulkBtn.classList.toggle("on", canBulk);
    bulkBtn.classList.toggle("active", canBulk);
    clearBtn.classList.toggle("on", canClear);
    clearBtn.classList.toggle("active", canClear);
  };

  const submitValue = async () => {
    const ids = parseTrackIds(input.value);
    if (!ids.length) {
      setFeedback("ERROR no tracks", true);
      return;
    }
    addBtn.disabled = true;
    try {
      const token = !OFFLINE ? await getToken() : "";
      const resolved = await resolveTracksByIds(ids, token);
      manualQueue = [...manualQueue, ...resolved];
      saveManualQueue();
      syncQueueViews();
      input.value = "";
      syncActionStates();
      setFeedback("added " + resolved.length + " to queue", false);
    } catch (err) {
      setFeedback(err.message, true);
    } finally {
      addBtn.disabled = false;
      syncActionStates();
    }
  };

  input.addEventListener("input", syncActionStates);
  input.addEventListener("keydown", ev => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      submitValue();
    }
  });
  addBtn.addEventListener("click", submitValue);
  syncActionStates();

  mainRow.append(pagerSlot, input, addBtn, bulkBtn, clearBtn);
  bar.append(mainRow, mobilePageRow);

  if (pagination && pagination.totalPages > 1) {
    const canPrev = pagination.page > 0;
    const canNext = pagination.page < pagination.totalPages - 1;

    const makePrev = wide => {
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "outline-btn-scndry" + (canPrev ? " on active" : "");
      btn.style.cssText = wide
        ? "flex:0 0 auto;min-width:44px;padding:6px 12px;white-space:nowrap;"
        : "flex:0 0 auto;min-width:54px;padding:6px 14px;white-space:nowrap;";
      btn.disabled = !canPrev;
      btn.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
      btn.title = "Previous page";
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        pagination.onPageChange(Math.max(0, pagination.page - 1));
      });
      return btn;
    };

    const makeNext = wide => {
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "outline-btn-scndry" + (canNext ? " on active" : "");
      btn.style.cssText = wide
        ? "flex:0 0 auto;min-width:44px;padding:6px 12px;white-space:nowrap;"
        : "flex:0 0 auto;min-width:54px;padding:6px 14px;white-space:nowrap;";
      btn.disabled = !canNext;
      btn.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
      btn.title = "Next page";
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        pagination.onPageChange(Math.min(pagination.totalPages - 1, pagination.page + 1));
      });
      return btn;
    };

    const desktopInfo = doc.createElement("span");
    desktopInfo.style.cssText = "font-size:12px;font-family:monospace;color:var(--muted);white-space:nowrap;padding:0 4px;";
    desktopInfo.textContent = `${pagination.page + 1}/${pagination.totalPages} (${pagination.totalItems})`;
    pagerSlot.append(makePrev(true), desktopInfo, makeNext(true));

    const mobileInfo = doc.createElement("span");
    mobileInfo.style.cssText = "font-size:12px;font-family:monospace;color:var(--muted);white-space:nowrap;";
    mobileInfo.textContent = `${pagination.page + 1} / ${pagination.totalPages} (${pagination.totalItems})`;
    mobilePageRow.append(makePrev(false), mobileInfo, makeNext(false));

    const syncPagerLayout = () => {
      const isMobile = (doc.defaultView || window).innerWidth <= 640;
      pagerSlot.style.display = isMobile ? "none" : "flex";
      mobilePageRow.style.display = isMobile ? "flex" : "none";
    };
    syncPagerLayout();
    const winRef = doc.defaultView || window;
    winRef.addEventListener("resize", syncPagerLayout, { passive: true });
  }

  container.prepend(bar);
}

function removeUriFromUpcoming(src, uri) {
  if (!uri) return;
  if (Array.isArray(shuffleQueue)) {
    shuffleQueue = shuffleQueue.filter(u => u !== uri);
  }
  if (Array.isArray(shuffleHistory)) {
    shuffleHistory = shuffleHistory.filter((u, i) => i <= shufflePos || u !== uri);
  }
  if (Array.isArray(window._upcomingAutoOrder)) {
    window._upcomingAutoOrder = window._upcomingAutoOrder.filter(u => u !== uri);
  }
  _trackIndexCache = { name: "", uri: "", index: -1 };
}

function applyManualQueueCardStyle(card, isManual) {
  if (!card) return;
  card.style.position = "relative";
  card.style.display = "flex";
  card.style.flexDirection = "column";
  card.style.gap = "6px";
  card.style.padding = "8px";
  card.style.borderRadius = "var(--r-md)";
  card.style.overflow = "hidden";
  card.style.minWidth = "0";
  card.style.cursor = "pointer";
  if (isManual) {
    card.style.background = "var(--btnGradprimaryON)";
    card.style.border = "1px solid transparent";
    card.style.borderColor = "transparent";
  } else {
    card.style.background = "var(--surface)";
    card.style.border = "1px solid var(--line)";
    card.style.borderColor = "var(--line)";
  }
}

function advanceShuffleQueueFromAnchor(name, anchorUri) {
  const tracks = typeof playableTracks === "function" ? playableTracks(name) : [];
  if (!tracks.length) return;
  const valid = new Set(tracks.map(t => t.uri));
  shuffleQueue = (Array.isArray(shuffleQueue) ? shuffleQueue : []).filter(u => valid.has(u) && u !== anchorUri);
  shuffleHistory = Array.isArray(shuffleHistory) ? shuffleHistory.filter(u => valid.has(u)) : [];
  if (anchorUri && valid.has(anchorUri)) {
    const idx = shuffleHistory.lastIndexOf(anchorUri);
    if (idx !== -1) {
      shufflePos = idx;
    } else {
      shuffleHistory.push(anchorUri);
      shufflePos = shuffleHistory.length - 1;
    }
  }
}

function attachQueueCardHandlers(card, track, listEl, doc = document, win = window) {
  if (!track || !track.uri) return;

  const isManualSlot = () => {
    if (track._isManualQueueItem || track._queueKind === "manual") return true;
    if (track._queueKind === "auto") return false;
    return card.dataset.queueKind === "manual";
  };

  const removeSingleCardFromQueue = () => {
    const manual = isManualSlot();
    const src = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");

    if (!window._removedQueueUris) window._removedQueueUris = new Set();

    if (manual && Array.isArray(manualQueue)) {
      const explicitIdx = Number(card.dataset.manualIndex);
      if (Number.isInteger(explicitIdx) && explicitIdx >= 0 && explicitIdx < manualQueue.length) {
        manualQueue.splice(explicitIdx, 1);
      } else {
        const foundIdx = manualQueue.findIndex(t => t && t.uri === track.uri);
        if (foundIdx !== -1) manualQueue.splice(foundIdx, 1);
      }
      saveManualQueue();
    } else {
      window._removedQueueUris.add(track.uri);
      if (Array.isArray(shuffleQueue)) {
        shuffleQueue = shuffleQueue.filter(u => u !== track.uri);
      }
      if (typeof removeUriFromUpcoming === "function") {
        removeUriFromUpcoming(src, track.uri);
      }
    }

    syncQueueViews();
    if (typeof syncTrackListPip === "function") syncTrackListPip(true);
    setFeedback("removed from queue: " + track.name, false);
  };

  const consumeManualSlot = () => {
    if (!Array.isArray(manualQueue) || !manualQueue.length) return;
    const explicitIdx = Number(card.dataset.manualIndex);
    if (Number.isInteger(explicitIdx) && explicitIdx >= 0 && explicitIdx < manualQueue.length) {
      manualQueue.splice(explicitIdx, 1);
    } else {
      const foundIdx = manualQueue.findIndex(t => t && t.uri === track.uri);
      if (foundIdx !== -1) manualQueue.splice(foundIdx, 1);
    }
    saveManualQueue();
  };

  card.querySelectorAll(".np-tile-btn, .np-next-badge, .queue-remove-btn, .queue-list-badge, [data-queue-badge]").forEach(el => el.remove());

  let queuedBadge = card.querySelector(".queue-card-badge");
  if (!queuedBadge) {
    queuedBadge = doc.createElement("span");
    card.appendChild(queuedBadge);
  }
  queuedBadge.className = "np-badge np-badge-left queue-card-badge";
  queuedBadge.innerHTML = '<i class="fa-solid fa-bars"></i>';
  queuedBadge.style.cssText = "left:0;right:auto;border-radius:0 0 5px 0;pointer-events:none;";

  let addBadge = card.querySelector(".queue-add-badge");
  if (!addBadge) {
    addBadge = doc.createElement("button");
    addBadge.type = "button";
    addBadge.title = "Add to queue";
    addBadge.innerHTML = '<i class="fa-solid fa-plus"></i>';
    addBadge.className = "np-badge np-badge-left queue-add-badge";
    card.appendChild(addBadge);
  }
  addBadge.style.cssText = "left:0;right:auto;border-radius:0 0 5px 0;";
  if (!addBadge.dataset.pipAddBound) {
    addBadge.dataset.pipAddBound = "1";
    addBadge.addEventListener("pointerdown", ev => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      card.dataset.skipNextCardClick = "1";
      enqueueNext(track);
      if (typeof syncTrackListPip === "function") syncTrackListPip(true);
    });
    addBadge.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
    });
  }

  let removeBadge = card.querySelector(".queue-remove-badge");
  if (!removeBadge) {
    removeBadge = doc.createElement("button");
    removeBadge.type = "button";
    removeBadge.title = "Remove from queue";
    removeBadge.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    removeBadge.className = "np-badge queue-remove-badge";
    card.appendChild(removeBadge);
  }
  removeBadge.style.cssText = "left:;right:0;border-radius:0 0 0 5px;";
  if (!removeBadge.dataset.pipRemoveBound) {
    removeBadge.dataset.pipRemoveBound = "1";
    removeBadge.addEventListener("pointerdown", ev => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      card.dataset.skipNextCardClick = "1";
      removeSingleCardFromQueue();
    });
    removeBadge.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
    });
  }

  const manualNow = isManualSlot();
  card.dataset.queueKind = manualNow ? "manual" : "auto";
  card.classList.toggle("manual-queued", manualNow);
  card.classList.toggle("pinned", manualNow);
  card.classList.toggle("current", manualNow);
  card.classList.toggle("playing", manualNow);
  if (listEl && listEl.closest && listEl.closest("#np-grid")) {
    applyManualQueueCardStyle(card, manualNow);
  }
  queuedBadge.style.display = manualNow ? "" : "none";
  addBadge.style.display = manualNow ? "none" : "";
  removeBadge.style.display = "";

  if (!card.dataset.pipQueueClickBound) {
    card.dataset.pipQueueClickBound = "1";
    const useCapture = doc !== document || listEl.id === "track-list";
    card.addEventListener("click", ev => {
      if (card.dataset.skipNextCardClick === "1") {
        delete card.dataset.skipNextCardClick;
        ev.stopImmediatePropagation();
        return;
      }
      if (card.dataset.justDragged === "1") {
        delete card.dataset.justDragged;
        ev.stopImmediatePropagation();
        return;
      }
      if (ev.target.closest("button, [role='button'], .queue-card-badge, .queue-add-badge, .queue-remove-badge")) {
        ev.stopImmediatePropagation();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      const manualPlay = isManualSlot();
      const playObj = manualPlay ? createManualQueueEntry(track) : { ...track, _isManualQueueItem: false, _queueKind: "auto" };

      if (manualPlay) {
        if (currentTrack && !currentTrack._isManualQueueItem && currentTrack._queueKind !== "manual") {
          setRealQueueAnchor(currentTrack);
        }
        consumeManualSlot();
      } else {
        const currentAutoList = queueUpcoming(Infinity).filter(t => t && t._queueKind !== "manual");
        const pickedIdx = currentAutoList.findIndex(t => t.uri === playObj.uri);
        const remainingAuto = pickedIdx >= 0 ? currentAutoList.slice(pickedIdx + 1).map(t => t.uri) : [];
        const skippedAuto = pickedIdx >= 0 ? currentAutoList.slice(0, pickedIdx).map(t => t.uri) : [];

        setRealQueueAnchor(playObj);
        if (!window._removedQueueUris) window._removedQueueUris = new Set();
        for (const u of skippedAuto) window._removedQueueUris.add(u);
        window._removedQueueUris.delete(playObj.uri);

        if (shuffleOn) {
          shuffleHistory = (Array.isArray(shuffleHistory) ? shuffleHistory : []).filter(u => u !== playObj.uri && !skippedAuto.includes(u));
          shuffleHistory.push(playObj.uri);
          shufflePos = shuffleHistory.length - 1;
          shuffleQueue = remainingAuto.filter(u => u !== playObj.uri);
        }
      }

      currentTrack = playObj;
      changedPlayingNow();
      Promise.resolve(!OFFLINE ? getToken() : "").then(async token => {
        await playFromGesture(playObj, token);
        updatePlayerBar(playObj);
        renderTracks();
        highlightTracks();
        syncQueueViews();
        if (typeof schedulePreviewAfterPlay === "function") schedulePreviewAfterPlay(playObj);
      }).catch(err => setFeedback(err.message, true));
    }, useCapture);
  }
}

function wireShuffleQueueSync() {
  const bindBtn = btn => {
    if (!btn || btn.dataset.queueSyncBound) return;
    btn.dataset.queueSyncBound = "1";
    btn.addEventListener("click", () => {
      [0, 50, 150, 300].forEach(ms => {
        setTimeout(() => {
          const playSrc = typeof getPlaybackSource === "function" ? getPlaybackSource() : sourceName();
          if (shuffleOn && currentTrack && typeof resetShuffleQueue === "function") {
            resetShuffleQueue(playSrc, currentTrack.uri);
          }
          syncQueueViews();
        }, ms);
      });
    });
  };
  document.querySelectorAll("button").forEach(btn => {
    if (btn.id === "np-preview-btn" || btn.id === "np-repeat-btn") return;
    const id = (btn.id || "").toLowerCase();
    const title = (btn.title || "").toLowerCase();
    const hasShuffleIcon = Boolean(btn.querySelector(".fa-shuffle"));
    if (id.includes("shuffle") || title.includes("shuffle") || hasShuffleIcon) {
      bindBtn(btn);
    }
  });
}

function renderQueueInTrackList() {
  if (!el || !el.list) return;
  el.list.innerHTML = "";
  const tracks = typeof queueUpcoming === "function" ? queueUpcoming(Infinity) : [];
  const pageSize = 50;
  const totalPages = Math.max(1, Math.ceil(tracks.length / pageSize));
  const currentPage = Math.max(0, Math.min(Number(window._queueListPage || 0), totalPages - 1));
  window._queueListPage = currentPage;

  renderQueueToolbar(el.list, document, {
    page: currentPage,
    totalPages,
    totalItems: tracks.length,
    onPageChange: nextPage => {
      window._queueListPage = nextPage;
      renderQueueInTrackList();
    }
  });

  if (!tracks.length) {
    const empty = document.createElement("p");
    empty.className = "recent-empty";
    empty.textContent = "Nothing queued";
    el.list.appendChild(empty);
    if (typeof syncTrackListPip === "function") syncTrackListPip();
    return;
  }

  const start = currentPage * pageSize;
  const slice = tracks.slice(start, start + pageSize);
  for (let i = 0; i < slice.length; i++) {
    const globalIdx = start + i;
    const track = slice[i];
    const isManualSlot = track && track._queueKind === "manual";
    const card = buildQueueCardElement(track, globalIdx, el.list, { includeDuration: true, showPinBadge: isManualSlot });
    card.classList.toggle("pinned", isManualSlot);
    card.classList.toggle("manual-queued", isManualSlot);
    card.style.position = "relative";
    attachQueueCardHandlers(card, track, el.list, document, window);
    card.classList.toggle("pinned", isManualSlot);
    card.classList.toggle("manual-queued", isManualSlot);
    el.list.appendChild(card);
  }
  if (typeof syncTrackListPip === "function") syncTrackListPip();
}

function queueTabButtonClick(skipAutoOpen = false) {
  queueTabActive = !queueTabActive;
  const btn = document.getElementById("songs-queue-tab-btn");
  if (btn) btn.classList.toggle("active", queueTabActive);
  if (queueTabActive) {
    if (!skipAutoOpen && typeof setTracksOpen === "function") setTracksOpen(true);
    renderQueueInTrackList();
  } else if (typeof renderTracks === "function") {
    _lastDisplayKey = "";
    renderTracks();
    if (typeof highlightTracks === "function") highlightTracks();
  }
}

function attachTrackListQueueDrag(card, track, list) {
  card.addEventListener("pointerdown", ev => {
    if (ev.button !== 0 || ev.target.closest(".np-next-badge, .queue-remove-badge")) return;
    ev.preventDefault();
    const startX = ev.clientX;
    const startY = ev.clientY;
    const initialManualCount = Array.isArray(manualQueue) ? manualQueue.length : 0;
    let dragging = false;
    const onMove = moveEv => {
      moveEv.preventDefault();
      if (!dragging) {
        if (Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY) < 8) return;
        dragging = true;
        card.classList.add("moving");
        list.classList.add("has-moving");
        const sel = window.getSelection();
        if (sel) sel.removeAllRanges();
      }
      const under = document.elementFromPoint(moveEv.clientX, moveEv.clientY);
      const target = under && under.closest("#track-list .track");
      if (!target || target === card) return;
      const rect = target.getBoundingClientRect();
      const before = moveEv.clientX < rect.left + rect.width / 2;
      if (before) {
        if (target.previousElementSibling !== card) list.insertBefore(card, target);
      } else {
        if (target.nextElementSibling !== card) list.insertBefore(card, target.nextSibling);
      }
    };
    const onUp = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
      if (!dragging) return;
      card.classList.remove("moving");
      list.classList.remove("has-moving");
      card.dataset.justDragged = "1";
      setTimeout(() => { delete card.dataset.justDragged; }, 150);

      const cards = [...list.querySelectorAll(".track")];
      const dropPos = cards.indexOf(card);
      const wasManual = card.dataset.queueKind === "manual";
      const droppedIntoManual = !wasManual && dropPos !== -1 && dropPos <= initialManualCount;
      const src = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");

      const nextManual = [];
      const nextAutoUris = [];
      const promotedUris = [];

      for (const node of cards) {
        const uri = node.dataset.uri;
        if (!uri) continue;
        if (node === card && droppedIntoManual) {
          const resolved = findQueueTrackByUri(uri) || { ...track };
          nextManual.push({ ...resolved, _queueKind: "manual" });
          promotedUris.push(uri);
          continue;
        }
        if (node.dataset.queueKind === "manual") {
          const mIdx = Number(node.dataset.manualIndex);
          const sourceItem = Number.isInteger(mIdx) && manualQueue[mIdx]
            ? manualQueue[mIdx]
            : manualQueue.find(t => t && t.uri === uri);
          if (sourceItem) nextManual.push({ ...sourceItem, _queueKind: "manual" });
        } else {
          if (!nextAutoUris.includes(uri)) nextAutoUris.push(uri);
        }
      }

      if (Array.isArray(manualQueue) && manualQueue.length > nextManual.length) {
        const usedIndices = new Set(cards.filter(n => n.dataset.queueKind === "manual").map(n => Number(n.dataset.manualIndex)));
        manualQueue.forEach((t, idx) => {
          if (!usedIndices.has(idx) && t) nextManual.push({ ...t, _queueKind: "manual" });
        });
      }

      manualQueue = nextManual;
      saveManualQueue();

      if (promotedUris.length) {
        for (const pUri of promotedUris) {
          if (src && typeof removeUriFromUpcoming === "function") {
            removeUriFromUpcoming(src, pUri);
          }
          if (typeof cache !== "undefined" && cache && src && cache[src] && Array.isArray(cache[src].tracks)) {
            const cIdx = cache[src].tracks.findIndex(t => t && t.uri === pUri && (!currentTrack || t.uri !== currentTrack.uri));
            if (cIdx !== -1) cache[src].tracks.splice(cIdx, 1);
          }
        }
        if (Array.isArray(window._upcomingAutoOrder)) {
          window._upcomingAutoOrder = window._upcomingAutoOrder.filter(u => !promotedUris.includes(u));
        }
        if (Array.isArray(shuffleQueue)) {
          shuffleQueue = shuffleQueue.filter(u => !promotedUris.includes(u));
        }
        if (typeof renderTracks === "function") renderTracks();
        if (typeof renderGrid === "function") renderGrid();
      }

      if (nextAutoUris.length) {
        window._upcomingAutoOrder = [...nextAutoUris];
        if (Array.isArray(shuffleQueue)) {
          const remainingShuffle = shuffleQueue.filter(u => !nextAutoUris.includes(u));
          shuffleQueue = [...nextAutoUris, ...remainingShuffle];
        }
      }
      syncQueueViews();
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  });
}

function renderQueueQuickAddBar(container) {
  const bar = document.createElement("div");
  bar.className = "queue-quick-add";
  bar.style.cssText = "display:flex;gap:6px;align-items:center;margin-bottom:10px;width:100%;";

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Paste Spotify track link or URI and press Enter...";
  input.style.cssText = "flex:1;min-width:0;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:var(--r-sm);padding:6px 10px;font-size:12px;outline:none;";

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "outline-btn-scndry";
  addBtn.textContent = "Add";

  const modalBtn = document.createElement("button");
  modalBtn.type = "button";
  modalBtn.className = "outline-btn-scndry";
  modalBtn.innerHTML = '<i class="fa-solid fa-up-right-from-square"></i><span>Bulk</span>';
  modalBtn.title = "Open bulk queue modal";
  modalBtn.addEventListener("click", () => openAddToQueuePanel());

  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "outline-btn-scndry";
  clearBtn.textContent = "Clear";
  clearBtn.addEventListener("click", () => {
    clearManualQueue();
    syncQuickStates();
  });

  const syncQuickStates = () => {
    const canAdd = typeof parseTrackIds === "function" ? parseTrackIds(input.value).length > 0 : Boolean(input.value.trim());
    const canClear = Array.isArray(manualQueue) && manualQueue.length > 0;
    addBtn.classList.toggle("on", canAdd);
    addBtn.classList.toggle("active", canAdd);
    modalBtn.classList.toggle("on", canClear);
    modalBtn.classList.toggle("active", canClear);
    clearBtn.classList.toggle("on", canClear);
    clearBtn.classList.toggle("active", canClear);
  };

  const submitValue = async () => {
    const ids = parseTrackIds(input.value);
    if (!ids.length) {
      setFeedback("ERROR no tracks", true);
      return;
    }
    addBtn.disabled = true;
    try {
      const token = !OFFLINE ? await getToken() : "";
      const resolved = await resolveTracksByIds(ids, token);
      const existing = manualQueue.filter(t => !resolved.some(r => r.uri === t.uri));
      manualQueue = [...existing, ...resolved];
      saveManualQueue();
      syncQueueViews();
      input.value = "";
      syncQuickStates();
      setFeedback("added " + resolved.length + " to queue", false);
    } catch (err) {
      setFeedback(err.message, true);
    } finally {
      addBtn.disabled = false;
      syncQuickStates();
    }
  };

  input.addEventListener("input", syncQuickStates);
  input.addEventListener("keydown", ev => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      submitValue();
    }
  });
  addBtn.addEventListener("click", submitValue);
  syncQuickStates();

  bar.append(input, addBtn, modalBtn, clearBtn);
  container.appendChild(bar);
}

async function startPlayingFromQueue() {
  if (!Array.isArray(manualQueue) || !manualQueue.length) {
    setFeedback("ERROR queue empty", true);
    return;
  }
  const firstTrack = manualQueue[0];
  if (!firstTrack || !firstTrack.uri) {
    setFeedback("ERROR invalid queue track", true);
    return;
  }
  if (typeof playTrack === "function") {
    await playTrack(firstTrack.uri, firstTrack);
    return;
  }
  if (OFFLINE && typeof applyOfflineTrack === "function") {
    applyOfflineTrack(firstTrack);
    return;
  }
  if (typeof player !== "undefined" && player && typeof player.playUri === "function") {
    await player.playUri(firstTrack.uri);
  }
}

async function appendToManualQueue(rawText, resolvedList = []) {
  const ids = typeof parseTrackIds === "function" ? parseTrackIds(rawText) : [];
  if (!ids.length) {
    throw new Error("ERROR no tracks");
  }
  const token = !OFFLINE && typeof getToken === "function" ? await getToken() : "";
  const resolved = resolvedList.length === ids.length
    ? resolvedList
    : await resolveTracksByIds(ids, token);
  const existing = manualQueue.filter(t => !resolved.some(r => r.uri === t.uri));
  manualQueue = [...existing, ...resolved];
  saveManualQueue();
  syncQueueViews();
  return resolved;
}

function openAddToQueuePanel(targetDoc = document) {
  const doc = targetDoc && targetDoc.body ? targetDoc : document;
  const isPip = doc !== document;
  const isMobile = !isPip && typeof window !== "undefined" && window.matchMedia && window.matchMedia("(max-width: 720px)").matches;
  const old = doc.getElementById("queue-links-modal");
  if (old) {
    old.remove();
    return;
  }

  const toolBg = "background-color:var(--bg);background-image:radial-gradient(circle at var(--x-0) var(--y-0),var(--bg) var(--s-start-0),transparent var(--s-end-0)),radial-gradient(circle at var(--x-1) var(--y-1),var(--bg) var(--s-start-1),transparent var(--s-end-1)),radial-gradient(circle at var(--x-2) var(--y-2),var(--prmry3) var(--s-start-2),transparent var(--s-end-2)),radial-gradient(circle at var(--x-3) var(--y-3),var(--prmry3) var(--s-start-3),transparent var(--s-end-3)),radial-gradient(circle at var(--x-4) var(--y-4),var(--scndry2) var(--s-start-4),transparent var(--s-end-4)),radial-gradient(circle at var(--x-5) var(--y-5),var(--prmry3) var(--s-start-5),transparent var(--s-end-5)),radial-gradient(circle at var(--x-6) var(--y-6),var(--trtry2) var(--s-start-6),transparent var(--s-end-6)),radial-gradient(circle at var(--x-7) var(--y-7),var(--scndry2) var(--s-start-7),transparent var(--s-end-7)),radial-gradient(circle at var(--x-8) var(--y-8),var(--prmry3) var(--s-start-8),transparent var(--s-end-8)),radial-gradient(circle at var(--x-9) var(--y-9),var(--prmry4) var(--s-start-9),transparent var(--s-end-9));background-blend-mode:normal;background-attachment:fixed;contain:none;";

  const backdrop = doc.createElement("div");
  backdrop.id = "queue-links-modal";
  backdrop.style.cssText = isPip
    ? "position:fixed;inset:0;z-index:9999;background:transparent;display:flex;align-items:stretch;justify-content:stretch;padding:4px;box-sizing:border-box;"
    : isMobile
      ? "position:fixed;inset:0;z-index:9999;background:transparent;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box;"
      : "position:fixed;inset:0;z-index:9999;background:transparent;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;";
  backdrop.addEventListener("click", () => backdrop.remove());

  const panel = doc.createElement("div");
  panel.id = "queue-links-panel";
  panel.className = "tool-panel";
  panel.style.cssText = isPip
    ? `position:relative;z-index:10000;width:100%;height:100%;max-width:100%;max-height:100%;margin:0;${toolBg}border:0px solid color-mix(in srgb,var(--prmry1) 55%,var(--line));box-shadow:0 16px 40px rgba(0,0,0,0.65);border-radius:var(--r-sm);padding:6px;display:flex;flex-direction:column;gap:4px;box-sizing:border-box;color:var(--text);overflow:hidden;`
    : isMobile
      ? `position:relative;z-index:10000;max-width:100%;width:100%;max-height:92vh;margin:0;${toolBg}border:0px solid color-mix(in srgb,var(--prmry1) 55%,var(--line));box-shadow:0 16px 40px rgba(0,0,0,0.65);border-radius:var(--r-md);padding:10px;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;color:var(--text);overflow:hidden;`
      : `position:relative;z-index:10000;max-width:720px;width:94%;max-height:90vh;margin:0;${toolBg}border:0px solid color-mix(in srgb,var(--prmry1) 55%,var(--line));box-shadow:0 16px 40px rgba(0,0,0,0.65);border-radius:var(--r-md);padding:16px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box;color:var(--text);overflow:hidden;`;
  panel.addEventListener("click", ev => ev.stopPropagation());

  const head = doc.createElement("div");
  head.className = "tool-head";
  head.style.cssText = isPip
    ? "display:flex;align-items:center;justify-content:space-between;gap:4px;padding-bottom:4px;border-bottom:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));flex-shrink:0;"
    : "display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:8px;border-bottom:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));flex-shrink:0;";
  const h3 = doc.createElement("h3");
  h3.textContent = "Queue Links";
  h3.style.cssText = isPip
    ? "margin:0;font-size:11px;font-weight:800;letter-spacing:0.03em;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
    : "margin:0;font-size:15px;font-weight:800;letter-spacing:0.03em;color:var(--text);";
  const close = doc.createElement("button");
  close.type = "button";
  close.className = "tool-close modalButtonTertiary";
  close.style.cssText = isPip
    ? "display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;min-width:20px;padding:0;flex-shrink:0;font-size:10px;"
    : "display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;min-width:28px;padding:0;flex-shrink:0;";
  close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  close.addEventListener("click", () => backdrop.remove());
  head.append(h3, close);

  const hint = doc.createElement("p");
  hint.className = "tool-hint";
  hint.style.cssText = isPip
    ? "margin:0;font-size:9px;line-height:1.25;color:var(--scndry1);flex-shrink:0;"
    : isMobile
      ? "margin:0;font-size:11px;line-height:1.3;color:var(--scndry1);flex-shrink:0;"
      : "margin:0;font-size:12px;line-height:1.4;color:var(--scndry1);flex-shrink:0;";
  hint.textContent = "Paste Spotify track links or URIs to pin them to your queue across songs and playlists.";

  const area = doc.createElement("textarea");
  area.rows = isPip ? 2 : isMobile ? 3 : 4;
  area.style.cssText = isPip
    ? "width:100%;min-height:36px;max-height:58px;resize:vertical;background:var(--prmry3rad);color:var(--text);border:0px solid color-mix(in srgb,var(--scndry1) 35%,var(--line));border-radius:var(--r-sm);padding:4px 6px;font-family:monospace;font-size:10px;line-height:1.3;outline:none;box-sizing:border-box;flex-shrink:0;"
    : isMobile
      ? "width:100%;min-height:56px;max-height:110px;resize:vertical;background:var(--prmry3rad);color:var(--text);border:0px solid color-mix(in srgb,var(--scndry1) 35%,var(--line));border-radius:var(--r-sm);padding:8px;font-family:monospace;font-size:11px;line-height:1.35;outline:none;box-sizing:border-box;flex-shrink:0;"
      : "width:100%;min-height:72px;resize:vertical;background:var(--prmry3rad);color:var(--text);border:0px solid color-mix(in srgb,var(--scndry1) 35%,var(--line));border-radius:var(--r-sm);padding:10px;font-family:monospace;font-size:12px;line-height:1.45;outline:none;box-sizing:border-box;flex-shrink:0;";
  area.placeholder = "https://open.spotify.com/track/...";

  const previewGrid = doc.createElement("div");
  previewGrid.id = "queue-links-preview-grid";
  previewGrid.className = "np-grid-list";
  previewGrid.style.cssText = isPip
    ? "display:none;grid-template-columns:repeat(auto-fill,minmax(72px,1fr));grid-auto-rows:max-content;align-content:start;gap:4px;flex:1 1 auto;min-height:0;overflow:auto;padding:3px;background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));border-radius:var(--r-sm);box-sizing:border-box;"
    : isMobile
      ? "display:none;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));grid-auto-rows:max-content;align-content:start;gap:6px;flex:1 1 auto;min-height:88px;max-height:200px;overflow:auto;padding:6px;background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));border-radius:var(--r-sm);box-sizing:border-box;"
      : "display:none;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));grid-auto-rows:max-content;align-content:start;gap:8px;flex:1 1 auto;min-height:120px;max-height:260px;overflow:auto;padding:8px;background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));border-radius:var(--r-sm);box-sizing:border-box;";

  let previewToken = 0;
  let resolvedPreviewTracks = [];
  let addToStart = false;

  const formatArtists = t => {
    if (!t) return "";
    if (typeof t.artists === "string" && t.artists.trim()) return t.artists.trim();
    if (Array.isArray(t.artists)) {
      return t.artists.map(a => (typeof a === "string" ? a : (a && a.name) || "")).filter(Boolean).join(", ");
    }
    if (t.artist) return String(t.artist);
    return "";
  };

  const findTrackFallback = uri => {
    if (typeof findTrackByUri === "function") {
      const hit = findTrackByUri(uri);
      if (hit && hit.uri) return hit;
    }
    if (typeof cache !== "undefined" && cache && typeof cache === "object") {
      for (const entry of Object.values(cache)) {
        const list = entry && Array.isArray(entry.tracks) ? entry.tracks : [];
        const match = list.find(t => t && t.uri === uri);
        if (match) return match;
      }
    }
    return null;
  };

  const removeLinkForId = targetId => {
    const escaped = targetId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const lines = area.value.split(/\r?\n/);
    const filteredLines = lines.filter(line => {
      const idsInLine = typeof parseTrackIds === "function" ? parseTrackIds(line) : [];
      if (idsInLine.includes(targetId)) {
        const cleaned = line
          .replace(new RegExp("https?://open\\.spotify\\.com/(?:intl-[a-z-]+/)?track/" + escaped + "(?:\\?[^\\s]*)?", "gi"), "")
          .replace(new RegExp("spotify:track:" + escaped, "gi"), "")
          .replace(/[,;\s]+/g, " ")
          .trim();
        return Boolean(cleaned);
      }
      return true;
    });
    area.value = filteredLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    renderPreviewGrid();
  };

  const renderPreviewGrid = async () => {
    const seq = ++previewToken;
    const ids = typeof parseTrackIds === "function" ? parseTrackIds(area.value) : [];
    if (!ids.length) {
      resolvedPreviewTracks = [];
      previewGrid.innerHTML = "";
      previewGrid.style.display = "none";
      return;
    }

    previewGrid.style.display = "grid";
    let tracks = ids.map(id => findTrackFallback("spotify:track:" + id));

    const missingIds = ids.filter((_, idx) => !tracks[idx]);
    if (missingIds.length && typeof resolveTracksByIds === "function") {
      try {
        const token = !OFFLINE && typeof getToken === "function" ? await getToken() : "";
        if (seq !== previewToken) return;
        const resolved = await resolveTracksByIds(missingIds, token);
        if (seq !== previewToken) return;
        const byId = new Map();
        for (const r of (Array.isArray(resolved) ? resolved : [])) {
          if (!r || !r.uri) continue;
          const parts = r.uri.split(":");
          const rid = parts[parts.length - 1];
          byId.set(rid, r);
          byId.set(r.uri, r);
        }
        tracks = ids.map((id, idx) => tracks[idx] || byId.get(id) || byId.get("spotify:track:" + id) || null);
      } catch (_) {}
    }

    if (seq !== previewToken) return;
    resolvedPreviewTracks = tracks.filter(t => t && t.uri);
    previewGrid.innerHTML = "";

    const buildCard = (id, uri, imageSrc, titleText, artistText) => {
      const card = doc.createElement("div");
      card.className = "track";
      card.dataset.uri = uri;
      card.style.cssText = isPip
        ? "position:relative;display:block;width:100%;min-width:0;max-width:none;height:auto;min-height:0;align-self:start;margin:0;padding:1px;box-sizing:border-box;overflow:hidden;background:var(--surface);"
        : "position:relative;display:flex;flex-direction:column;width:100%;min-width:0;max-width:none;height:auto;min-height:0;align-self:start;margin:0;padding:4px;box-sizing:border-box;overflow:hidden;background:var(--surface);";

      const delBadge = doc.createElement("button");
      delBadge.type = "button";
      delBadge.className = "np-badge queue-remove-badge modalButtonTertiary";
      delBadge.title = "Remove link";
      delBadge.style.cssText = "position:absolute;top:0;right:0;left:auto;z-index:3;min-width:0;padding:2px 5px;border-radius:0 0 0 5px;cursor:pointer;";
      delBadge.innerHTML = '<i class="fa-solid fa-xmark"></i>';
      delBadge.addEventListener("pointerdown", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
      });
      delBadge.addEventListener("click", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        removeLinkForId(id);
      });

      const img = doc.createElement("img");
      img.src = imageSrc;
      img.alt = "";
      img.loading = "lazy";
      img.style.cssText = isPip
        ? "width:100%;aspect-ratio:1/1;object-fit:cover;display:block;"
        : "width:100%;aspect-ratio:1/1;object-fit:cover;display:block;flex-shrink:0;";

      const nameEl = doc.createElement("div");
      nameEl.className = "track-name";
      nameEl.textContent = titleText;
      nameEl.title = titleText;
      nameEl.style.cssText = isPip
        ? "margin:1px 0 0;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15;font-size:9px;font-weight:600;color:var(--text);"
        : "margin:0;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25;font-size:11px;font-weight:600;color:var(--text);";

      if (isPip) {
        card.append(delBadge, img, nameEl);
        return card;
      }

      const meta = doc.createElement("div");
      meta.className = "track-meta";
      meta.style.cssText = "display:flex;flex-direction:column;gap:1px;min-width:0;max-width:100%;width:100%;overflow:hidden;padding-top:3px;";

      const artEl = doc.createElement("div");
      artEl.className = "track-artists";
      artEl.textContent = artistText;
      artEl.title = artistText;
      artEl.style.cssText = "margin:0;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25;font-size:10px;color:var(--muted);";

      meta.append(nameEl, artEl);
      card.append(delBadge, img, meta);
      return card;
    };

    const placeholderSrc = typeof PLACEHOLDER !== "undefined" ? PLACEHOLDER : "";
    ids.forEach((id, idx) => {
      const t = tracks[idx];
      if (t && t.uri) {
        previewGrid.appendChild(
          buildCard(id, t.uri, t.image || placeholderSrc, t.name || id, formatArtists(t))
        );
      } else {
        previewGrid.appendChild(
          buildCard(id, "spotify:track:" + id, placeholderSrc, id, "")
        );
      }
    });
  };

  area.addEventListener("input", renderPreviewGrid);
  area.addEventListener("paste", () => setTimeout(renderPreviewGrid, 0));

  const actions = doc.createElement("div");
  actions.className = "tool-actions";
  actions.style.cssText = isPip
    ? "display:flex;align-items:center;justify-content:space-between;gap:4px;padding-top:2px;flex-shrink:0;flex-wrap:wrap;"
    : isMobile
      ? "display:grid;grid-template-columns:1fr 1fr;gap:6px;padding-top:2px;flex-shrink:0;width:100%;"
      : "display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:4px;flex-shrink:0;flex-wrap:wrap;";

  const clearBtn = doc.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "modalButtonTertiary";
  clearBtn.style.cssText = isPip
    ? "display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:0;padding:5px 7px;font-size:9px;cursor:pointer;flex-shrink:0;"
    : isMobile
      ? "display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:0;width:100%;height:34px;padding:6px 8px;font-size:11px;cursor:pointer;box-sizing:border-box;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
      : "display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:0;padding:8px 12px;font-size:12px;cursor:pointer;flex-shrink:0;";
  clearBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i><span>Clear queue</span>';
  clearBtn.addEventListener("click", () => clearManualQueue());

  const playQueueBtn = doc.createElement("button");
  playQueueBtn.type = "button";
  playQueueBtn.className = "modalButtonSecondary";
  playQueueBtn.style.cssText = isPip
    ? "display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:0;padding:5px 7px;font-size:9px;cursor:pointer;flex-shrink:0;"
    : isMobile
      ? "display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:0;width:100%;height:34px;padding:6px 8px;font-size:11px;cursor:pointer;box-sizing:border-box;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
      : "display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:0;padding:8px 12px;font-size:12px;cursor:pointer;flex-shrink:0;";
  playQueueBtn.innerHTML = '<i class="fa-solid fa-play"></i><span>Play queue</span>';
  playQueueBtn.addEventListener("click", async () => {
    const ids = typeof parseTrackIds === "function" ? parseTrackIds(area.value) : [];
    playQueueBtn.disabled = true;
    try {
      if (ids.length) {
        let resolved = ids.map(id => {
          const hit = resolvedPreviewTracks.find(t => t && t.uri === "spotify:track:" + id);
          return hit && hit.uri ? hit : null;
        });
        const missingIds = ids.filter((_, idx) => !resolved[idx]);
        if (missingIds.length && typeof resolveTracksByIds === "function") {
          const token = !OFFLINE && typeof getToken === "function" ? await getToken() : "";
          const fetched = await resolveTracksByIds(missingIds, token);
          const byUri = new Map((Array.isArray(fetched) ? fetched : []).filter(r => r && r.uri).map(r => [r.uri, r]));
          resolved = ids.map((id, idx) => resolved[idx] || byUri.get("spotify:track:" + id) || { uri: "spotify:track:" + id, name: id });
        }
        resolved = resolved.map(t => ({ ...t, _queueKind: "manual" }));
        const existing = manualQueue.filter(t => !resolved.some(r => r.uri === t.uri));
        manualQueue = addToStart ? [...resolved, ...existing] : [...existing, ...resolved];
        saveManualQueue();
        syncQueueViews();
        area.value = "";
        previewGrid.innerHTML = "";
        previewGrid.style.display = "none";
      }
      backdrop.remove();
      if (typeof playAdjacent === "function") {
        playAdjacent(1, typeof hideOnSkip !== "undefined" ? hideOnSkip : false);
      }
    } finally {
      playQueueBtn.disabled = false;
    }
  });

  const toggleWrap = doc.createElement("label");
  toggleWrap.className = isPip ? "toggle toggle-pip" : isMobile ? "toggle toggle-mobile" : "toggle";
  toggleWrap.style.cssText = "background:var(--backgroundGrad3);border:0px solid color-mix(in srgb,var(--prmry1) 40%,var(--line));border-radius:var(--r-sm);padding:4px 8px;";

  const togglePrefix = doc.createElement("span");
  togglePrefix.textContent = "Add at the:";

  const toggleInput = doc.createElement("input");
  toggleInput.type = "checkbox";
  toggleInput.checked = addToStart;

  const pillTrack = doc.createElement("span");
  pillTrack.className = "toggle-track";

  const pillThumb = doc.createElement("span");
  pillThumb.className = "toggle-thumb";
  pillTrack.append(pillThumb);

  const toggleText = doc.createElement("span");
  const syncToggleVisual = () => {
    addToStart = toggleInput.checked;
    toggleText.textContent = addToStart ? "Start" : "End";
  };
  syncToggleVisual();
  toggleInput.addEventListener("change", syncToggleVisual);
  toggleWrap.append(togglePrefix, toggleInput, pillTrack, toggleText);

  const addBtn = doc.createElement("button");
  addBtn.type = "button";
  addBtn.className = "tool-create modalButtonPrimary modalButtonPrimaryactive";
  addBtn.style.cssText = isPip
    ? "flex:1;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:0;padding:6px 10px;font-size:10px;cursor:pointer;"
    : isMobile
      ? "display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:0;width:100%;height:36px;padding:6px 10px;font-size:12px;cursor:pointer;box-sizing:border-box;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
      : "flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:0;padding:10px 18px;font-size:13px;cursor:pointer;";
  addBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
  addBtn.addEventListener("click", async () => {
    const ids = typeof parseTrackIds === "function" ? parseTrackIds(area.value) : [];
    if (!ids.length) {
      setFeedback("ERROR no tracks", true);
      return;
    }
    addBtn.disabled = true;
    addBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>...</span>';
    try {
      let resolved = resolvedPreviewTracks.length === ids.length ? resolvedPreviewTracks : [];
      if (resolved.length !== ids.length) {
        try {
          const token = !OFFLINE && typeof getToken === "function" ? await getToken() : "";
          resolved = await resolveTracksByIds(ids, token);
        } catch (_) {
          resolved = ids.map(id => {
            const found = findTrackFallback("spotify:track:" + id);
            return found && found.uri ? found : { uri: "spotify:track:" + id, name: id };
          });
        }
      }
      resolved = resolved.map(t => ({ ...t, _queueKind: "manual" }));
      const existing = manualQueue.filter(t => !resolved.some(r => r.uri === t.uri));
      manualQueue = addToStart ? [...resolved, ...existing] : [...existing, ...resolved];
      saveManualQueue();
      syncQueueViews();
      area.value = "";
      previewGrid.innerHTML = "";
      previewGrid.style.display = "none";
      backdrop.remove();
      setFeedback("added " + resolved.length + " to queue", false);
    } catch (err) {
      setFeedback(err.message, true);
    } finally {
      addBtn.disabled = false;
      addBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
    }
  });

  actions.append(clearBtn, playQueueBtn, toggleWrap, addBtn);
  panel.append(head, hint, area, previewGrid, actions);
  backdrop.appendChild(panel);
  doc.body.appendChild(backdrop);
}

async function playFromManualQueue(hide) {
  const playbackSrc = getPlaybackSource();
  const previousTrack = currentTrack;
  const previousWasManual = Boolean(previousTrack && (previousTrack._isManualQueueItem || previousTrack._queueKind === "manual"));

  if (!previousWasManual && previousTrack) {
    setRealQueueAnchor(previousTrack);
    if (hide !== false && !playAll && !isSpotifyLocalTrack(previousTrack.uri)) {
      setHidden(playbackSrc, previousTrack.uri, true);
      lastAutoHidden = { playlistName: playbackSrc, track: previousTrack };
    }
  }

  const token = !OFFLINE ? await getToken() : "";
  while (manualQueue.length) {
    const rawCandidate = manualQueue.shift();
    const candidate = createManualQueueEntry(rawCandidate);
    saveManualQueue();
    syncQueueViews();
    if (!candidate) continue;
    if (window._removedQueueUris instanceof Set) {
      window._removedQueueUris.delete(candidate.uri);
    }
    try {
      currentTrack = candidate;
      updatePlayerBar(candidate);
      await playFromGesture(candidate, token);
      renderTracks();
      highlightTracks();
      syncQueueViews();
      if (previewMode) {
        previewAbort = true;
        previewRunning = false;
        const scheduledUri = candidate.uri;
        const expectedSeq = _playingChangeSeq;
        setTimeout(() => {
          if (!previewMode || previewRunning || _playingChangeSeq !== expectedSeq) return;
          if (!currentTrack || currentTrack.uri !== scheduledUri) return;
          previewAbort = false;
          if (OFFLINE) runOfflinePreview();
          else runPreviewForCurrent();
        }, 650);
      }
      return;
    } catch (err) {
      if (isUnplayable(err)) continue;
      currentTrack = previousTrack;
      updatePlayerBar(previousTrack);
      setFeedback(err.message, true);
      renderTracks();
      highlightTracks();
      return;
    }
  }
  return playAdjacent(1, false);
}

function initPlayer(onState) {
  return new Promise((resolve, reject) => {
    const attach = () => {
      player = new Spotify.Player({
        name: "spotifylter",
        getOAuthToken: async cb => cb(await getToken()),
        volume: Number(localStorage.getItem("sp_volume") || 0.8)
      });
      player.addListener("playback_error", ({ message }) => {
        if (message && message.includes("M_ID")) return;
        previewLog("sdk-playback-error", {
          message,
          previewMode,
          previewRunning,
          currentUri: currentTrack ? currentTrack.uri : null
        });
        if (previewMode && previewRunning && message && message.includes("The operation is not allowed")) {
          return;
        }
        setFeedback("player " + message, true);
      });
      player.addListener("ready", ({ device_id }) => {
        deviceId = device_id;
        resolve(device_id);
      });
      player.addListener("not_ready", ({ device_id }) => {
        setStatus("Player disconnected — reconnecting");
        setTimeout(() => {
          try { player.connect(); } catch (_) {}
        }, 1500);
      });
      player.addListener("player_state_changed", onState);
      player.addListener("initialization_error", e => reject(new Error("ERROR init " + e.message)));
      player.addListener("authentication_error", e => reject(new Error("ERROR auth " + e.message)));
      player.addListener("account_error", e => reject(new Error("ERROR account " + e.message)));
      player.connect();
    };
    window.onSpotifyWebPlaybackSDKReady = attach;
    if (window.Spotify) {
      attach();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.scdn.co/spotify-player.js";
    script.onerror = () => reject(new Error("ERROR sdk load"));
    document.head.appendChild(script);
  });
}

async function playTrack(trackUri, token, positionMs, attempt = 1) {
  const body = { uris: [trackUri], position_ms: typeof positionMs === "number" ? Math.floor(positionMs) : 0 };
  const res = await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok && res.status !== 204) {
    throw new Error("ERROR play " + res.status);
  }
}



function seekPreview(durationMs, part) {
  if (!player) return Promise.reject(new Error("ERROR no player"));
  return player.seek(previewPosition(durationMs, part));
}

async function fetchPlaybackState(token) {
  try {
    const res = await fetch("https://api.spotify.com/v1/me/player", {
      cache: "no-store",
      headers: { Authorization: "Bearer " + token }
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.item) return null;
    return {
      uri: data.item.uri,
      name: data.item.name,
      artists: (data.item.artists || []).map(a => a.name).join(", "),
      image: data.item.album && data.item.album.images.length ? data.item.album.images[0].url : null,
      durationMs: data.item.duration_ms,
      position: data.progress_ms || 0,
      paused: !data.is_playing,
      timestamp: Date.now(),
      device: data.device
    };
  } catch (_) {
    return null;
  }
}

async function playFromGesture(track, token, positionMs) {
  setRealQueueAnchor(track);
  if (OFFLINE) {
    currentTrack = track;
    updatePlayerBar(track);
    pushRecent(track);
    highlightTracks();
    markGridHasTrack();
    paintVersionsButton();
    applyAdaptiveColor(track);
    applyOfflineSimulatedState(false, typeof positionMs === "number" ? positionMs : 0);
    startOfflineSimLoop();
    setFeedback("Playing locally (offline)", false);
    return;
  }

  if (player) await player.activateElement();
  pendingTrackUri = track.uri;
  pendingTrackUriAt = Date.now();
  currentTrack = track;
  updatePlayerBar(track);
  highlightTracks();
  markGridHasTrack();
  pushRecent(track);
  applyAdaptiveColor(track);

  lastState = {
    paused: false,
    position: typeof positionMs === "number" ? positionMs : 0,
    duration: track.durationMs,
    timestamp: Date.now(),
    track_window: { current_track: { uri: track.uri, name: track.name, artists: [{ name: track.artists }], duration_ms: track.durationMs } }
  };
  startProgress(lastState);
  const toggleIcon = document.querySelector("#player-view .np-toggle i");
  if (toggleIcon) toggleIcon.className = "fa-solid fa-pause";
  syncArtAuraPlaying(true);

  playTrack(track.uri, token, positionMs).catch(err => {
    pendingTrackUri = null;
    pendingTrackUriAt = 0;
    syncArtAuraPlaying(false);
    setFeedback(err.message, true);
  });
}

function queueTracks(name) {
  const targetName = name || getPlaybackSource();
  if (filterQueue) return displayTracks(targetName);
  const all = getTracksForSource(targetName);
  return reverseOrder ? [...all].reverse() : all;
}

function paintPlayingFromLabel() {
  const node = document.getElementById("np-playing-from");
  if (!node) return;
  const src = getPlaybackSource();
  const entry = src ? (PLAYLISTS[src] || cache[src]) : null;
  const label = (entry && entry.label) || src || "";
  node.style.display = "block";
  node.style.height = "14px";
  node.style.minHeight = "14px";
  node.textContent = label ? "PLAYING FROM " + label : "\u00A0";
}

const LAST_TRACK_KEY = "sp_last_track_uri";

function saveLastTrackUri(track) {
  if (!track || !track.uri) return;
  try {
    localStorage.setItem(LAST_TRACK_KEY, track.uri);
  } catch (_) {}
}

function findSavedTrack(playlistName, savedUri) {
  if (!savedUri) return null;
  const entry = (typeof getRatingListEntry === "function" && getRatingListEntry(playlistName)) || (cache && cache[playlistName]);
  if (entry && Array.isArray(entry.tracks)) {
    const hit = entry.tracks.find(t => t && t.uri === savedUri);
    if (hit) return hit;
  }
  if (typeof findCachedTrack === "function") {
    const anyHit = findCachedTrack(savedUri);
    if (anyHit) return anyHit;
  }
  return null;
}

async function restoreLastSession(fallbackName) {
  const savedSource = localStorage.getItem(SOURCE_KEY) || fallbackName || "";
  let validName = savedSource && (PLAYLISTS[savedSource] || cache[savedSource] || (typeof getRatingListEntry === "function" && getRatingListEntry(savedSource)))
    ? savedSource
    : (fallbackName || (typeof SOURCE_CANDIDATES !== "undefined" && SOURCE_CANDIDATES[0]) || "");

  const savedUri = localStorage.getItem(LAST_TRACK_KEY) || "";
  const savedPlaySrc = localStorage.getItem("sp_playback_source") || "";
  const playSrc = (savedPlaySrc && (PLAYLISTS[savedPlaySrc] || cache[savedPlaySrc] || (typeof getRatingListEntry === "function" && getRatingListEntry(savedPlaySrc))))
    ? savedPlaySrc
    : validName;

  const restored = findSavedTrack(playSrc, savedUri) || findSavedTrack(validName, savedUri);
  if (restored && playSrc) {
    validName = playSrc;
  }

  if (validName) {
    localStorage.setItem(SOURCE_KEY, validName);
    if (typeof selectSource === "function" && sourceName() !== validName) {
      try {
        await selectSource(validName, false);
      } catch (_) {}
    }
    const sourcesLabel = document.getElementById("sources-label");
    if (sourcesLabel) sourcesLabel.textContent = validName;
  }

  if (restored) {
    currentTrack = restored;
    _trackIndexCache = { name: "", uri: "", index: -1 };
    updatePlayerBar(restored);
    if (typeof applyAdaptiveColor === "function") applyAdaptiveColor(restored);
  }

  if (playSrc && typeof setPlaybackSource === "function") {
    setPlaybackSource(playSrc);
  }

  if (shuffleOn && typeof resetShuffleQueue === "function") {
    resetShuffleQueue(getPlaybackSource(), currentTrack && currentTrack.uri);
  }

  if (typeof renderGrid === "function") renderGrid();
  if (typeof renderSourceGrid === "function") renderSourceGrid();
  if (typeof renderTracks === "function") renderTracks();
  if (typeof highlightTracks === "function") highlightTracks();
  if (typeof markGridHasTrack === "function") markGridHasTrack();
  if (typeof syncQueueViews === "function") syncQueueViews();
}

function updatePlayerBar(track) {
  if (!track) return;
  try {
    localStorage.setItem("sp_last_track_uri", track.uri || "");
  } catch (_) {}
  el.title.textContent = track.name;
  el.artists.textContent = track.artists || "";
  bindImg(el.art, track.image);
  el.time.textContent = "0:00 / " + formatMs(track.durationMs);
  if (typeof applyAdaptiveColor === "function") applyAdaptiveColor(track);
  paintPlayingFromLabel();
  paintVersionsButton();
  paintRatingPill();
  resetPresets();
  if (typeof syncPipState === "function") syncPipState();
}

function paintVersionsButton() {
  const btn = document.getElementById("np-versions-btn");
  if (!btn) return;
  const versions = versionsOf(currentTrack);
  if (versions.length < 2) {
    btn.style.display = "none";
    return;
  }
  btn.style.display = "inline-flex";
  const count = btn.querySelector("span");
  if (count) count.textContent = String(versions.length);
  btn.title = versions.length + " versions available";
}

function closeVersionsPanel() {
  const p = document.getElementById("versions-panel");
  if (p) p.remove();
}

function openVersionsPanel() {
  const existing = document.getElementById("versions-panel");
  if (existing) { existing.remove(); return; }
  const versions = versionsOf(currentTrack);
  if (versions.length < 2) return;
  const btn = document.getElementById("np-versions-btn");
  const container = btn ? btn.parentElement : document.querySelector("#player-view .np-center");
  if (!container) return;
  const panel = document.createElement("div");
  panel.id = "versions-panel";
  panel.className = "versions-panel";
  for (const v of versions) {
    const row = document.createElement("div");
    row.className = "version-row" + (v.uri === currentTrack.uri ? " active" : "");
    row.setAttribute("role", "button");
    const img = document.createElement("img");
    img.alt = "";
    bindImg(img, v.image);
    const meta = document.createElement("div");
    const name = document.createElement("p");
    name.className = "version-name";
    name.textContent = v.name;
    const sub = document.createElement("p");
    sub.className = "version-sub";
    sub.textContent = v.artists + " · " + formatMs(v.durationMs) + " · " + v.sourcePlaylist;
    meta.append(name, sub);
    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "version-play";
    playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
    playBtn.title = "Play this version";
    playBtn.addEventListener("click", async ev => {
      ev.stopPropagation();
      currentTrack = v;
      updatePlayerBar(v);
      highlightTracks();
      markGridHasTrack();
      paintVersionsButton();
      closeVersionsPanel();
      setStatus("Playing " + v.sourcePlaylist);
      try {
        await playFromGesture(v, await getToken());
        highlightTracks();
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    row.append(img, meta, playBtn);
    row.addEventListener("click", ev => {
      changedPlayingNow()
      if (ev.target.closest(".version-play")) return;
      currentTrack = v;
      updatePlayerBar(v);
      highlightTracks();
      markGridHasTrack();
      paintVersionsButton();
      closeVersionsPanel();
      setFeedback("using version from " + v.sourcePlaylist + " (press play to hear it)", false);
    });
    panel.appendChild(row);
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "versions-close";
  close.textContent = "Close";
  close.addEventListener("click", () => closeVersionsPanel());
  panel.appendChild(close);
  if (btn) {
    panel.style.position = "absolute";
    panel.style.top = "100%";
    panel.style.left = "50%";
    panel.style.transform = "translateX(-50%)";
    panel.style.marginTop = "4px";
    panel.style.zIndex = "30";
  }
  container.appendChild(panel);
}

function recentList() {
  const raw = localStorage.getItem("sp_recent");
  if (!raw) return [];
  try { return JSON.parse(raw); } catch (_) { return []; }
}

function pushRecent(track) {
  if (!track || !track.uri) return;
  const list = recentList().filter(t => t.uri !== track.uri);
  list.unshift({
    uri: track.uri,
    name: track.name,
    artists: track.artists,
    image: track.image,
    durationMs: track.durationMs
  });
  localStorage.setItem("sp_recent", JSON.stringify(list.slice(0, 9)));
  paintRecentGrid();
}

function paintRecentGrid() {
  const target = recentPanel || (npPanel && npView === "recent" ? npPanel : null);
  if (!target) return;
  target.innerHTML = "";

  const header = document.createElement("div");
  header.className = "np-grid-header";
  const qBtn = document.createElement("button");
  qBtn.type = "button";
  qBtn.textContent = "Queue";
  qBtn.addEventListener("click", () => { npView = "queue"; paintNpGrid(); });
  const rBtn = document.createElement("button");
  rBtn.type = "button";
  rBtn.textContent = "Recent";
  rBtn.classList.add("active");
  rBtn.addEventListener("click", () => { npView = "recent"; paintRecentGrid(); });
  header.append(qBtn, rBtn);
  target.appendChild(header);

  const list = document.createElement("div");
  list.className = "np-grid-list";
  target.appendChild(list);

  const curUri = currentPlayingUri();
  const rawItems = recentList();
  const items = rawItems.filter(t => {
    if (!t) return false;
    if (curUri && t.uri === curUri) return false;
    if (currentTrack && sameRecording(t, currentTrack)) return false;
    return true;
  });

  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "recent-empty";
    empty.textContent = "No recent songs";
    list.appendChild(empty);
    return;
  }

  for (let i = 0; i < items.length; i++) {
    const t = items[i];
    const card = document.createElement("div");
    card.dataset.uri = t.uri;
    card.className = "track";

    const img = document.createElement("img");
    img.alt = "";
    bindImg(img, t.image);

    const meta = document.createElement("div");
    meta.innerHTML = `<p class="track-name"></p><p class="track-artists"></p>`;
    meta.querySelector(".track-name").textContent = t.name;
    meta.querySelector(".track-artists").textContent = t.artists;

    if (i === 0 && npView === "recent") {
      const badge = document.createElement("span");
      badge.className = "np-next-badge";
      badge.textContent = "previous";
      card.appendChild(badge);
    }

    const actionBtn = document.createElement("span");
    actionBtn.className = "np-tile-btn";
    actionBtn.setAttribute("role", "button");
    actionBtn.textContent = "+";
    actionBtn.title = "Add to queue";
    actionBtn.addEventListener("click", ev => {
      ev.stopPropagation();
      enqueueNext(t);
    });

    card.append(img, meta, actionBtn);
    card.addEventListener("click", async () => {
      try {
        const token = !OFFLINE ? await getToken() : "";
        currentTrack = t;
        changedPlayingNow();
        await playFromGesture(t, token);
        updatePlayerBar(t);
        highlightTracks();
        markGridHasTrack();
        paintVersionsButton();
        paintRecentGrid();
        if (typeof schedulePreviewAfterPlay === "function") schedulePreviewAfterPlay(t);
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    list.appendChild(card);
  }
}

function refreshNpPanel() {
  if (!npPanel) return;
  if (npView === "queue" || npView === "recent") paintNpGrid();
}

function toggleRecentPanel() {
  const btn = document.getElementById("np-recent-btn");
  if (recentPanel) {
    recentPanel.remove();
    recentPanel = null;
    if (btn) btn.classList.remove("active");
    return;
  }
  const view = document.getElementById("player-view");
  if (!view) return;
  recentPanel = document.createElement("div");
  recentPanel.id = "recently-grid";
  view.appendChild(recentPanel);
  paintRecentGrid();
  if (btn) btn.classList.add("active");
}

function startProgress(state) {
  clearInterval(progressTimer);
  const duration = currentTrack ? currentTrack.durationMs : state.duration;
  const paint = () => {
    if (!lastState) return;
    const pos = lastState.paused
      ? lastState.position
      : lastState.position + (Date.now() - lastState.timestamp);
    const dur = duration || lastState.duration || 1;
    const clamped = Math.min(dur, Math.max(0, pos));
    el.progress.style.width = (clamped / dur * 100) + "%";
    el.time.textContent = formatMs(clamped) + " / " + formatMs(dur);
    paintPresetsFromPosition(clamped, dur);

    if (!lastState.paused && dur > 1000 && clamped >= dur - 300) {
      if (!isHandlingEnd && currentPlayingUri() && endHandledFor !== currentPlayingUri()) {
        isHandlingEnd = true;
        handleEnd();
        setTimeout(() => { isHandlingEnd = false; }, 2000);
      }
    }
  };
  paint();
  if (!state.paused) progressTimer = setInterval(paint, 250);
}

async function seekRelative(deltaMs) {
  if (!player) {
    setFeedback("ERROR no player", true);
    return;
  }
  try {
    const state = await player.getCurrentState();
    if (!state) {
      setFeedback("ERROR no state", true);
      return;
    }
    const max = state.duration || Infinity;
    const target = Math.min(max - 1000, Math.max(0, state.position + deltaMs));
    await player.seek(target);
  } catch (err) {
    setFeedback(err.message, true);
  }
}

async function seekCurrent(part) {
  if (!currentTrack) {
    setFeedback("ERROR no track", true);
    return;
  }
  try {
    await seekPreview(currentTrack.durationMs, part);
  } catch (err) {
    setFeedback(err.message, true);
  }
}

function resetShuffleQueue(name, exclude) {
  const seen = new Set();
  const pool = playableTracks(name)
    .filter(t => {
      if (!t || !t.uri || t.uri === exclude || seen.has(t.uri)) return false;
      seen.add(t.uri);
      return true;
    })
    .map(t => t.uri);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  shuffleQueue = pool;
  shuffleHistory = exclude ? [exclude] : [];
  shufflePos = shuffleHistory.length - 1;
}

async function playNextShuffled(hide) {
  if (manualQueue.length) return playFromManualQueue(hide);
  const name = getPlaybackSource();
  const tracks = playableTracks(name);
  if (!tracks.length) return;
  const original = currentTrack;
  const originalWasManual = Boolean(original && (original._isManualQueueItem || original._queueKind === "manual"));
  const anchor = getRealQueueAnchorTrack();

  if (!originalWasManual && original) {
    setRealQueueAnchor(original);
    if (hide !== false && !playAll) {
      setHidden(name, original.uri, true);
      lastAutoHidden = { playlistName: name, track: original };
    }
  }

  const token = !OFFLINE ? await getToken() : "";
  const valid = new Set(tracks.map(t => t.uri));
  shuffleQueue = shuffleQueue.filter(u => valid.has(u));
  if (shufflePos >= 0 && shufflePos < shuffleHistory.length - 1) {
    while (shufflePos < shuffleHistory.length - 1) {
      shufflePos++;
      const nextUri = shuffleHistory[shufflePos];
      if (!valid.has(nextUri)) continue;
      const track = tracks.find(t => t.uri === nextUri);
      if (!track) continue;
      try {
        currentTrack = track;
        setRealQueueAnchor(track);
        updatePlayerBar(track);
        await playFromGesture(track, token);
        renderTracks();
        highlightTracks();
        syncQueueViews();
        if (previewMode) {
          previewAbort = true;
          previewRunning = false;
          const scheduledUri = track.uri;
          const expectedSeq = _playingChangeSeq;
          setTimeout(() => {
            if (!previewMode || previewRunning || _playingChangeSeq !== expectedSeq) return;
            if (!currentTrack || currentTrack.uri !== scheduledUri) return;
            previewAbort = false;
            if (OFFLINE) runOfflinePreview();
            else runPreviewForCurrent();
          }, 650);
        }
        return;
      } catch (err) {
        if (isUnplayable(err)) continue;
        currentTrack = original;
        updatePlayerBar(original);
        setFeedback(err.message, true);
        renderTracks();
        return;
      }
    }
  }
  const tried = new Set();
  while (tried.size < tracks.length) {
    if (!shuffleQueue.length) {
      const seen = new Set();
      const excludeUri = anchor ? anchor.uri : null;
      const pool = playableTracks(name)
        .filter(t => {
          if (!t || !t.uri || (excludeUri && t.uri === excludeUri) || seen.has(t.uri)) return false;
          seen.add(t.uri);
          return true;
        })
        .map(t => t.uri);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      shuffleQueue = pool;
    }
    if (!shuffleQueue.length) break;
    const uri = shuffleQueue.shift();
    if (tried.has(uri)) continue;
    tried.add(uri);
    const track = tracks.find(t => t.uri === uri);
    if (!track) continue;
    try {
      currentTrack = track;
      setRealQueueAnchor(track);
      if (shuffleHistory[shufflePos] !== track.uri) {
        shuffleHistory = shuffleHistory.slice(0, shufflePos + 1);
        shuffleHistory.push(track.uri);
        shufflePos = shuffleHistory.length - 1;
      }
      updatePlayerBar(track);
      await playFromGesture(track, token);
      renderTracks();
      highlightTracks();
      syncQueueViews();
      if (previewMode) {
        previewAbort = true;
        previewRunning = false;
        const scheduledUri = track.uri;
        const expectedSeq = _playingChangeSeq;
        setTimeout(() => {
          if (!previewMode || previewRunning || _playingChangeSeq !== expectedSeq) return;
          if (!currentTrack || currentTrack.uri !== scheduledUri) return;
          previewAbort = false;
          if (OFFLINE) runOfflinePreview();
          else runPreviewForCurrent();
        }, 650);
      }
      return;
    } catch (err) {
      if (isUnplayable(err)) continue;
      currentTrack = original;
      updatePlayerBar(original);
      setFeedback(err.message, true);
      renderTracks();
      return;
    }
  }
  currentTrack = original;
  if (!originalWasManual && hide !== false && original && !playAll) setHidden(name, original.uri, false);
  updatePlayerBar(original);
  renderTracks();
  setFeedback("ERROR no playable track", true);
}

function isUnplayable(err) {
  return /ERROR play (400|403|404)/.test(String(err && err.message || ""));
}

async function playAdjacent(dir, hide) {
  const now = Date.now();
  if (now - _lastPlayAdjacentTime < 400 || window._playAdjacentInFlight) return;
  _lastPlayAdjacentTime = now;
  window._playAdjacentInFlight = true;

  try {
    changedPlayingNow();
    if (dir === 1 && manualQueue.length) return await playFromManualQueue(hide);
    if (shuffleOn && dir === 1) return await playNextShuffled(hide);
    if (shuffleOn && dir === -1) {
    const name = getPlaybackSource();
    const tracks = playableTracks(name);
    if (!tracks.length) return;
    const original = currentTrack;
    const token = !OFFLINE ? await getToken() : "";
    const valid = new Set(tracks.map(t => t.uri));
    shuffleHistory = (Array.isArray(shuffleHistory) ? shuffleHistory : []).filter(u => valid.has(u));
    if (shufflePos >= shuffleHistory.length) shufflePos = shuffleHistory.length - 1;

    const tried = new Set();
    while (tried.size < tracks.length * 2) {
      if (shufflePos <= 0) {
        const anchorUri = (shuffleHistory[0]) || (currentTrack && currentTrack.uri) || null;
        const seen = new Set();
        const pool = tracks
          .filter(t => {
            if (!t || !t.uri || seen.has(t.uri)) return false;
            seen.add(t.uri);
            return true;
          })
          .map(t => t.uri);
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        const cycle = pool.length > 1 && anchorUri ? pool.filter(u => u !== anchorUri) : pool;
        const prepend = cycle.length ? cycle : pool;
        shuffleHistory = [...prepend, ...shuffleHistory];
        shufflePos = prepend.length;
      }
      shufflePos--;
      const prevUri = shuffleHistory[shufflePos];
      if (!prevUri || tried.has(prevUri)) continue;
      tried.add(prevUri);
      const prevTrack = tracks.find(t => t.uri === prevUri);
      if (!prevTrack) continue;
      try {
        currentTrack = prevTrack;
        setRealQueueAnchor(prevTrack);
        updatePlayerBar(prevTrack);
        await playFromGesture(prevTrack, token);
        renderTracks();
        highlightTracks();
        syncQueueViews();
        if (previewMode) {
          previewAbort = true;
          previewRunning = false;
          const scheduledUri = prevTrack.uri;
          const expectedSeq = _playingChangeSeq;
          setTimeout(() => {
            if (!previewMode || previewRunning || _playingChangeSeq !== expectedSeq) return;
            if (!currentTrack || currentTrack.uri !== scheduledUri) return;
            previewAbort = false;
            if (OFFLINE) runOfflinePreview();
            else runPreviewForCurrent();
          }, 650);
        }
        return;
      } catch (err) {
        if (isUnplayable(err)) continue;
        currentTrack = original;
        updatePlayerBar(original);
        setFeedback(err.message, true);
        renderTracks();
        highlightTracks();
        return;
      }
    }
  }

  const name = getPlaybackSource();
  const allTracks = queueTracks(name);
  if (!allTracks.length || !currentTrack) return;

  const original = currentTrack;
  const originalWasManual = Boolean(original && (original._isManualQueueItem || original._queueKind === "manual"));
  const anchor = getRealQueueAnchorTrack() || original;
  const shouldHide = dir === 1 && !originalWasManual && hide !== false && !playAll && !isSpotifyLocalTrack(original.uri);
  const playableList = allTracks.filter(t => isPlayableTrack(name, t) || sameRecording(t, anchor));
  if (!playableList.length) {
    currentTrack = original;
    updatePlayerBar(original);
    renderTracks();
    setFeedback("ERROR no playable track", true);
    return;
  }

  let idx = playableList.findIndex(t => sameRecording(t, anchor));
  if (idx === -1) idx = 0;

  let candidate = null;
  for (let step = 1; step <= playableList.length; step++) {
    const nextIdx = (idx + dir * step + playableList.length * 2) % playableList.length;
    const nextTrack = playableList[nextIdx];
    if (nextTrack && isPlayableTrack(name, nextTrack) && !sameRecording(nextTrack, anchor)) {
      candidate = nextTrack;
      break;
    }
  }
  if (!candidate) candidate = playableList.find(t => isPlayableTrack(name, t));
  if (!candidate) {
    currentTrack = original;
    updatePlayerBar(original);
    renderTracks();
    setFeedback("ERROR no playable track", true);
    return;
  }

  if (shouldHide) {
      setHidden(name, original.uri, true);
      lastAutoHidden = { playlistName: name, track: original };
    }

    const token = !OFFLINE ? await getToken() : "";
    try {
      currentTrack = candidate;
      setRealQueueAnchor(candidate);
      updatePlayerBar(candidate);
      await playFromGesture(candidate, token);
      renderTracks();
      highlightTracks();
      syncQueueViews();
      if (previewMode) {
        previewAbort = true;
        previewRunning = false;
        const scheduledUri = candidate.uri;
        const expectedSeq = _playingChangeSeq;
        setTimeout(() => {
          if (!previewMode || previewRunning || _playingChangeSeq !== expectedSeq) return;
          if (!currentTrack || currentTrack.uri !== scheduledUri) return;
          previewAbort = false;
          if (OFFLINE) runOfflinePreview();
          else runPreviewForCurrent();
        }, 650);
      }
    } catch (err) {
      currentTrack = original;
      if (shouldHide) setHidden(name, original.uri, false);
      updatePlayerBar(original);
      renderTracks();
      highlightTracks();
      setFeedback(err.message, true);
    }
  } finally {
    window._playAdjacentInFlight = false;
  }
}



function paintRepeatButton() {
  const btn = document.getElementById("np-repeat-btn");
  if (!btn) return;
  btn.classList.toggle("active", repeatMode === "all");
  btn.innerHTML = '<i class="fa-solid fa-repeat"></i>';
  btn.title = repeatMode === "all" ? "Repeat all" : "Repeat off";
}

function cycleRepeat() {
  repeatMode = repeatMode === "all" ? "off" : "all";
  localStorage.setItem("sp_repeat", repeatMode);
  paintRepeatButton();
  setFeedback("repeat " + repeatMode, false);
}





function changedPlayingNow() {
  _playingChangeSeq++;
  previewAbort = true;
}


async function restoreLastSessionPlayback(savedPlaylistName, savedTrackUri) {
  if (!savedPlaylistName) return;
  const selectEl = document.getElementById("playlist-select") || document.querySelector("[data-playlist-select]");
  if (selectEl) {
    const match = [...selectEl.options].find(opt => opt.value === savedPlaylistName || opt.textContent.trim() === savedPlaylistName);
    if (match) {
      selectEl.value = match.value;
      selectEl.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  if (typeof setPlaybackSource === "function") {
    setPlaybackSource(savedPlaylistName);
  }
  if (typeof renderTracks === "function") renderTracks();
  if (typeof renderGrid === "function") renderGrid();

  const pool = typeof playableTracks === "function" ? playableTracks(savedPlaylistName) : [];
  if (!savedTrackUri || !Array.isArray(pool) || !pool.length) {
    if (typeof syncQueueViews === "function") syncQueueViews();
    return;
  }

  const target = pool.find(t => t && t.uri === savedTrackUri) || pool[0];
  if (!target) return;

  currentTrack = target;
  _trackIndexCache = { name: "", uri: "", index: -1 };
  if (shuffleOn && Array.isArray(shuffleHistory)) {
    shuffleHistory = shuffleHistory.slice(0, shufflePos + 1);
    if (shuffleHistory[shufflePos] !== target.uri) {
      shuffleHistory.push(target.uri);
      shufflePos = shuffleHistory.length - 1;
    }
  }
  if (typeof changedPlayingNow === "function") changedPlayingNow();
  if (typeof updatePlayerBar === "function") updatePlayerBar(target);
  if (typeof highlightTracks === "function") highlightTracks();
  if (typeof syncQueueViews === "function") syncQueueViews();
}

function queueUpcoming(count) {
  const unlimited = count === Infinity || count === "all";
  count = unlimited ? Number.MAX_SAFE_INTEGER : (count || 8);
  const out = [];
  const seenAutoUris = new Set();
  const name = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");
  const removedSet = window._removedQueueUris instanceof Set ? window._removedQueueUris : new Set();

  for (let i = 0; i < manualQueue.length; i++) {
    const t = manualQueue[i];
    if (!t || !t.uri) continue;
    out.push({ ...t, _isManualQueueItem: true, _queueKind: "manual", _manualIndex: i });
    if (out.length >= count) return out;
  }

  const anchor = getRealQueueAnchorTrack();
  const anchorUri = anchor && anchor.uri ? anchor.uri : "";
  let autoCandidates = [];
  const tracks = typeof playableTracks === "function" ? playableTracks(name) : [];
  const byUri = new Map(tracks.filter(t => t && t.uri).map(t => [t.uri, t]));

  if (shuffleOn) {
    if ((!Array.isArray(shuffleQueue) || !shuffleQueue.length) && tracks.length && typeof resetShuffleQueue === "function") {
      resetShuffleQueue(name, anchorUri);
    }
    for (const uri of shuffleQueue) {
      if (!uri || uri === anchorUri || removedSet.has(uri) || seenAutoUris.has(uri)) continue;
      const t = byUri.get(uri) || (typeof findTrackByUri === "function" ? findTrackByUri(uri) : null);
      if (t && (!isPlayableTrack || isPlayableTrack(name, t))) {
        autoCandidates.push(t);
      }
    }
    if (!autoCandidates.length && tracks.length) {
      for (const t of tracks) {
        if (!t || !t.uri || t.uri === anchorUri || removedSet.has(t.uri) || seenAutoUris.has(t.uri)) continue;
        autoCandidates.push(t);
      }
    }
  } else {
    const orderedTracks = (typeof queueTracks === "function" ? queueTracks(name) : tracks).filter(
      t => t && t.uri && (!isPlayableTrack || isPlayableTrack(name, t))
    );
    if (orderedTracks.length) {
      let idx = anchorUri ? orderedTracks.findIndex(t => t.uri === anchorUri) : 0;
      if (idx === -1) idx = 0;
      for (let i = 1; i <= orderedTracks.length; i++) {
        const next = orderedTracks[(idx + i) % orderedTracks.length];
        if (next && next.uri !== anchorUri && !removedSet.has(next.uri) && !seenAutoUris.has(next.uri)) {
          autoCandidates.push(next);
        }
      }
    }
  }

  for (const t of autoCandidates) {
    if (!t || !t.uri || seenAutoUris.has(t.uri)) continue;
    seenAutoUris.add(t.uri);
    out.push({ ...t, _isManualQueueItem: false, _queueKind: "auto" });
    if (out.length >= count) break;
  }
  return out;
}

function appendToRealQueue(track) {
  if (!track || !track.uri) return;
  if (window._removedQueueUris instanceof Set) {
    window._removedQueueUris.delete(track.uri);
  }
  const existingIdx = manualQueue.findIndex(t => t.uri === track.uri);
  if (existingIdx !== -1) {
    manualQueue.splice(existingIdx, 1);
  }
  manualQueue.push(track);
  saveManualQueue();
  syncQueueViews();
  setFeedback("added to queue: " + track.name, false);
}


function removeFromQueue(track) {
  if (!track || !track.uri) return;
  if (!window._removedQueueUris) window._removedQueueUris = new Set();
  window._removedQueueUris.add(track.uri);
  const idx = manualQueue.findIndex(t => t.uri === track.uri);
  if (idx !== -1) {
    manualQueue.splice(idx, 1);
    saveManualQueue();
  }
  if (Array.isArray(shuffleQueue)) {
    shuffleQueue = shuffleQueue.filter(u => u !== track.uri);
  }
  if (Array.isArray(shuffleHistory)) {
    shuffleHistory = shuffleHistory.filter((u, i) => i <= shufflePos || u !== track.uri);
  }
  syncQueueViews();
  setFeedback("removed from queue: " + track.name, false);
}

function attachQueueContextMenu(card, track, doc = document) {
  card.addEventListener("contextmenu", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    doc.querySelectorAll(".queue-context-menu, #track-context-menu, .pip-ctx-menu").forEach(m => m.remove());
    const menu = doc.createElement("div");
    menu.className = "queue-context-menu track-context-menu";
    menu.style.cssText = `position:fixed;top:${ev.clientY}px;left:${ev.clientX}px;z-index:9999;`;
    const addBtn = doc.createElement("button");
    addBtn.type = "button";
    addBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
    addBtn.addEventListener("click", e => {
      e.stopPropagation();
      enqueueNext({ ...track, _queueKind: "manual" });
      menu.remove();
    });
    const copyUrlBtn = doc.createElement("button");
    copyUrlBtn.type = "button";
    copyUrlBtn.innerHTML = '<i class="fa-solid fa-link"></i><span>Copy song URL</span>';
    copyUrlBtn.addEventListener("click", e => {
      e.stopPropagation();
      copyTrackUrl(track);
      menu.remove();
    });
    const removeBtn = doc.createElement("button");
    removeBtn.type = "button";
    removeBtn.innerHTML = '<i class="fa-solid fa-trash"></i><span>Remove from queue</span>';
    removeBtn.addEventListener("click", e => {
      e.stopPropagation();
      removeFromQueue(track);
      menu.remove();
    });
    menu.append(addBtn, copyUrlBtn, removeBtn);
    doc.body.appendChild(menu);
    const closeMenu = closeEv => {
      if (!menu.contains(closeEv.target)) {
        menu.remove();
        doc.removeEventListener("click", closeMenu);
      }
    };
    setTimeout(() => doc.addEventListener("click", closeMenu), 0);
  });
}

function addToQueue(track) {
  if (!track || !track.uri) return;
  if (window._removedQueueUris instanceof Set) {
    window._removedQueueUris.delete(track.uri);
  }
  manualQueue.push({ ...track });
  saveManualQueue();
  syncQueueViews();
  setFeedback("added to queue: " + track.name, false);
}

function attachTrackTouchHold(card, track) {
  return;
}

function applyQueueDropOrder(orderedUris, draggedUri, targetIndex) {
  const manualCount = Array.isArray(manualQueue) ? manualQueue.length : 0;
  const upcoming = typeof queueUpcoming === "function" ? queueUpcoming(50) : [];
  const nextManual = [];
  const nextAuto = [];

  for (let i = 0; i < orderedUris.length; i++) {
    const uri = orderedUris[i];
    const isDragged = uri === draggedUri;
    const wasManual = isDragged ? i < manualCount : i < manualCount;
    const match = upcoming.find(t => t && t.uri === uri) || (Array.isArray(manualQueue) ? manualQueue.find(t => t && t.uri === uri) : null);
    if (!match) continue;
    if (isDragged) {
      if (targetIndex < manualCount) nextManual.push({ ...match });
      else nextAuto.push(match.uri);
    } else if (wasManual) {
      nextManual.push({ ...match });
    } else {
      nextAuto.push(match.uri);
    }
  }

  manualQueue = nextManual;
  saveManualQueue();

  if (shuffleOn && Array.isArray(shuffleQueue)) {
    const keptShuffle = shuffleQueue.filter(u => !nextAuto.includes(u));
    shuffleQueue = [...nextAuto, ...keptShuffle];
  } else if (Array.isArray(shuffleQueue)) {
    const keptShuffle = shuffleQueue.filter(u => !nextAuto.includes(u));
    shuffleQueue = [...nextAuto, ...keptShuffle];
  }
  syncQueueViews();
}

function attachQueueDrag(card, track, list) {
  card.addEventListener("pointerdown", ev => {
    if (ev.button !== 0 || ev.target.closest(".np-tile-btn, .queue-remove-badge")) return;
    ev.preventDefault();
    const startX = ev.clientX;
    const startY = ev.clientY;
    const initialManualCount = Array.isArray(manualQueue) ? manualQueue.length : 0;
    let dragging = false;

    const onMove = moveEv => {
      moveEv.preventDefault();
      if (!dragging) {
        if (Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY) < 8) return;
        dragging = true;
        card.classList.add("moving");
        list.classList.add("has-moving");
        const sel = window.getSelection();
        if (sel) sel.removeAllRanges();
      }
      const under = document.elementFromPoint(moveEv.clientX, moveEv.clientY);
      const target = under && under.closest(".np-grid-list .track");
      if (!target || target === card || !list.contains(target)) return;
      const rect = target.getBoundingClientRect();
      const before = moveEv.clientX < rect.left + rect.width / 2;
      if (before) {
        if (target.previousElementSibling !== card) list.insertBefore(card, target);
      } else {
        if (target.nextElementSibling !== card) list.insertBefore(card, target.nextSibling);
      }
    };

    const onUp = () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
      if (!dragging) return;
      card.classList.remove("moving");
      list.classList.remove("has-moving");
      card.dataset.justDragged = "1";
      setTimeout(() => { delete card.dataset.justDragged; }, 150);

      const cards = [...list.querySelectorAll(".track")];
      const dropPos = cards.indexOf(card);
      const wasManual = card.dataset.queueKind === "manual";
      const droppedIntoManual = !wasManual && dropPos !== -1 && dropPos <= initialManualCount;
      const src = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");

      const nextManual = [];
      const nextAutoUris = [];
      const promotedUris = [];

      for (const node of cards) {
        const uri = node.dataset.uri;
        if (!uri) continue;
        if (node === card && droppedIntoManual) {
          const resolved = findQueueTrackByUri(uri) || { ...track };
          nextManual.push({ ...resolved, _queueKind: "manual" });
          promotedUris.push(uri);
          continue;
        }
        if (node.dataset.queueKind === "manual") {
          const mIdx = Number(node.dataset.manualIndex);
          const sourceItem = Number.isInteger(mIdx) && manualQueue[mIdx]
            ? manualQueue[mIdx]
            : manualQueue.find(t => t && t.uri === uri);
          if (sourceItem) nextManual.push({ ...sourceItem, _queueKind: "manual" });
        } else {
          if (!nextAutoUris.includes(uri)) nextAutoUris.push(uri);
        }
      }

      if (Array.isArray(manualQueue) && manualQueue.length > nextManual.length) {
        const usedIndices = new Set(cards.filter(n => n.dataset.queueKind === "manual").map(n => Number(n.dataset.manualIndex)));
        manualQueue.forEach((t, idx) => {
          if (!usedIndices.has(idx) && t) nextManual.push({ ...t, _queueKind: "manual" });
        });
      }

      manualQueue = nextManual;
      saveManualQueue();

      if (promotedUris.length) {
        for (const pUri of promotedUris) {
          if (src && typeof removeUriFromUpcoming === "function") {
            removeUriFromUpcoming(src, pUri);
          }
          if (typeof cache !== "undefined" && cache && src && cache[src] && Array.isArray(cache[src].tracks)) {
            const cIdx = cache[src].tracks.findIndex(t => t && t.uri === pUri && (!currentTrack || t.uri !== currentTrack.uri));
            if (cIdx !== -1) cache[src].tracks.splice(cIdx, 1);
          }
        }
        if (Array.isArray(window._upcomingAutoOrder)) {
          window._upcomingAutoOrder = window._upcomingAutoOrder.filter(u => !promotedUris.includes(u));
        }
        if (Array.isArray(shuffleQueue)) {
          shuffleQueue = shuffleQueue.filter(u => !promotedUris.includes(u));
        }
        if (typeof renderTracks === "function") renderTracks();
        if (typeof renderGrid === "function") renderGrid();
      }

      if (nextAutoUris.length) {
        window._upcomingAutoOrder = [...nextAutoUris];
        if (Array.isArray(shuffleQueue)) {
          const remainingShuffle = shuffleQueue.filter(u => !nextAutoUris.includes(u));
          shuffleQueue = [...nextAutoUris, ...remainingShuffle];
        }
      }
      syncQueueViews();
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  });
}

function paintNpGrid() {
  if (!npPanel) return;
  npPanel.innerHTML = "";

  const header = document.createElement("div");
  header.className = "np-grid-header";
  const qBtn = document.createElement("button");
  qBtn.type = "button";
  qBtn.textContent = "Queue";
  qBtn.classList.toggle("active", npView === "queue");
  qBtn.addEventListener("click", () => { npView = "queue"; paintNpGrid(); });
  const rBtn = document.createElement("button");
  rBtn.type = "button";
  rBtn.textContent = "Recent";
  rBtn.classList.toggle("active", npView === "recent");
  rBtn.addEventListener("click", () => { npView = "recent"; paintNpGrid(); });
  header.append(qBtn, rBtn);
  npPanel.appendChild(header);

  const list = document.createElement("div");
  list.className = "np-grid-list";
  npPanel.appendChild(list);

  const curUri = currentPlayingUri();
  const tracks = npView === "queue"
    ? queueUpcoming(8)
    : recentList().filter(t => {
        if (!t) return false;
        if (curUri && t.uri === curUri) return false;
        if (currentTrack && sameRecording(t, currentTrack)) return false;
        return true;
      }).slice(0, 8);
  if (!tracks.length) {
    const empty = document.createElement("p");
    empty.className = "recent-empty";
    empty.textContent = npView === "queue" ? "Nothing queued" : "No recent songs";
    list.appendChild(empty);
    return;
  }
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i];
    if (npView === "queue") {
      const isManualSlot = Boolean(t && (t._isManualQueueItem || t._queueKind === "manual"));
      const card = buildQueueCardElement(t, i, list, { includeDuration: false, showPinBadge: isManualSlot });
      card.classList.toggle("pinned", isManualSlot);
      card.classList.toggle("manual-queued", isManualSlot);
      applyManualQueueCardStyle(card, isManualSlot);
      attachQueueCardHandlers(card, t, list, document, window);
      card.classList.toggle("pinned", isManualSlot);
      card.classList.toggle("manual-queued", isManualSlot);
      applyManualQueueCardStyle(card, isManualSlot);
      list.appendChild(card);
      continue;
    }
    const card = document.createElement("div");
    card.className = "track";
    card.dataset.uri = t.uri;
    const img = document.createElement("img");
    img.alt = "";
    bindImg(img, t.image);
    const meta = document.createElement("div");
    meta.innerHTML = `<p class="track-name"></p><p class="track-artists"></p>`;
    meta.querySelector(".track-name").textContent = t.name;
    meta.querySelector(".track-artists").textContent = t.artists;
    if (i === 0) {
      const badge = document.createElement("span");
      badge.className = "np-next-badge";
      badge.textContent = "previous";
      card.appendChild(badge);
    }

    const actionBtn = document.createElement("span");
    actionBtn.className = "np-tile-btn";
    actionBtn.setAttribute("role", "button");
    actionBtn.textContent = "+";
    actionBtn.title = "Add to queue";
    actionBtn.addEventListener("click", ev => {
      ev.stopPropagation();
      enqueueNext(t);
    });

    card.append(img, meta, actionBtn);
    card.addEventListener("click", async () => {
      try {
        const token = !OFFLINE ? await getToken() : "";
        currentTrack = t;
        setRealQueueAnchor(t);
        updatePlayerBar(t);
        changedPlayingNow();
        await playFromGesture(t, token);
        renderTracks();
        highlightTracks();
        markGridHasTrack();
        paintVersionsButton();
        if (typeof schedulePreviewAfterPlay === "function") schedulePreviewAfterPlay(t);
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    list.appendChild(card);
  }
}

function toggleNpPanel() {
  const btn = document.getElementById("np-queue-btn");
  if (npPanel) {
    npPanel.remove();
    npPanel = null;
    if (btn) btn.classList.remove("active");
    return;
  }
  const view = document.getElementById("player-view");
  if (!view) return;
  npPanel = document.createElement("div");
  npPanel.id = "np-grid";
  view.appendChild(npPanel);
  paintNpGrid();
  if (btn) btn.classList.add("active");
}

function openCurrentTracklistPip() {
  if (typeof openTrackListPip === "function") {
    openTrackListPip();
  } else if (typeof toggleTrackListPip === "function") {
    toggleTrackListPip(true);
  } else if (typeof syncTrackListPip === "function") {
    syncTrackListPip(true);
  }
}

function bindArtWrapGesture(artWrap) {
  let clickTimer = null;
  let longPressTimer = null;
  let longPressTriggered = false;
  let skipNextClick = false;

  const clearTimers = () => {
    clearTimeout(clickTimer);
    clearTimeout(longPressTimer);
    clickTimer = null;
    longPressTimer = null;
  };

  artWrap.addEventListener("pointerdown", ev => {
    if (ev.button !== 0 || ev.target.closest("#np-rating-pill")) return;
    longPressTriggered = false;
    clearTimers();
    longPressTimer = setTimeout(async () => {
      longPressTriggered = true;
      skipNextClick = true;
      if (typeof openPlayingSourcePlaylist === "function") {
        await openPlayingSourcePlaylist();
      } else if (typeof openTrackListPipToCurrent === "function") {
        await openTrackListPipToCurrent();
      }
    }, 450);
  });

  artWrap.addEventListener("pointerup", () => {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  });

  artWrap.addEventListener("pointercancel", () => {
    clearTimers();
    longPressTriggered = false;
  });

  artWrap.addEventListener("pointerleave", () => {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  });

  artWrap.addEventListener("click", ev => {
    if (ev.target.closest("#np-rating-pill")) return;
    if (skipNextClick || longPressTriggered) {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      skipNextClick = false;
      longPressTriggered = false;
      return;
    }
    clearTimeout(clickTimer);
    clickTimer = setTimeout(async () => {
      const playSrc = typeof getPlaybackSource === "function" ? getPlaybackSource() : "";
      if (playSrc && typeof sourceName === "function" && sourceName() !== playSrc && typeof selectSource === "function") {
        await selectSource(playSrc, false, false);
      }
      if (document.documentElement.classList.contains("pc-play-mode") && typeof openPlayerModeQueueModal === "function") {
        openPlayerModeQueueModal("tracks");
        requestAnimationFrame(() => {
          const modal = document.getElementById("play-mode-queue-modal");
          const scroller = modal && modal.querySelector("#pip-track-scroll");
          const target = modal && (
            (currentTrack && currentTrack.uri && modal.querySelector(`.track[data-uri="${CSS.escape(currentTrack.uri)}"]`)) ||
            modal.querySelector(".track.current")
          );
          if (scroller && target) {
            scroller.scrollTop = Math.max(0, target.offsetTop - scroller.clientHeight / 2 + target.clientHeight / 2);
          }
        });
        return;
      }
      scrollMainTrackListToCurrent();
    }, 200);
  }, true);
}

function buildPlayer() {
  let progressWrap = el.progress.parentElement;
  if (!progressWrap || progressWrap === el.bar) {
    progressWrap = document.createElement("div");
    progressWrap.appendChild(el.progress);
  }
  el.bar.style.setProperty("display", "none", "important");
  el.play.style.setProperty("display", "none", "important");
  el.pause.style.setProperty("display", "none", "important");
  const oldView = document.getElementById("player-view");
  if (oldView) oldView.remove();
  const view = document.createElement("div");
  view.id = "player-view";
  const card = document.createElement("div");
  card.className = "np-card";
  const center = document.createElement("div");
  center.className = "np-center";
  el.art.className = "np-art";
  bindImg(el.art, null);
  el.title.className = "np-title";
  el.artists.className = "np-artists";
  progressWrap.classList.add("np-progress");
  progressWrap.style.position = "relative";
  progressWrap.style.overflow = "hidden";
  el.progress.style.position = "relative";
  el.progress.style.zIndex = "3";
  let splitsLayer = progressWrap.querySelector(".pip-preset-splits");
  if (!splitsLayer) {
    splitsLayer = document.createElement("div");
    splitsLayer.className = "pip-preset-splits";
    progressWrap.insertBefore(splitsLayer, el.progress);
  }
  splitsLayer.style.position = "absolute";
  splitsLayer.style.inset = "0";
  splitsLayer.style.zIndex = "10";
  splitsLayer.style.pointerEvents = "none";
  let activeRangeLayer = progressWrap.querySelector(".preset-time-range-highlight");
  if (!activeRangeLayer) {
    activeRangeLayer = document.createElement("div");
    activeRangeLayer.className = "preset-time-range-highlight";
    progressWrap.insertBefore(activeRangeLayer, splitsLayer);
  }
  activeRangeLayer.style.position = "absolute";
  activeRangeLayer.style.top = "0";
  activeRangeLayer.style.bottom = "0";
  activeRangeLayer.style.zIndex = "0";
  activeRangeLayer.style.pointerEvents = "none";
  activeRangeLayer.style.display = "none";

  let hoverEl = document.getElementById("np-progress-hover");
  if (!hoverEl) {
    hoverEl = document.createElement("div");
    hoverEl.id = "np-progress-hover";
    hoverEl.className = "pip-progress-hover";
    hoverEl.style.cssText = "position:fixed;display:none;pointer-events:none;z-index:10000;padding:2px 6px;border-radius:4px;font-size:10px;line-height:1.2;white-space:nowrap;background:var(--surface-2,#0f1013);color:var(--text,#e8ecf2);border:1px solid var(--line,#182c1e);transform:translate(-50%,-100%);";
    document.body.appendChild(hoverEl);
  }

  const getPresetRanges = () => {
    const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
    const slices = typeof getPreviewVisualSlices === "function"
      ? getPreviewVisualSlices(dur)
      : getPreviewRanges(dur);
    return slices.map(r => ({ ...r, preset: r.key }));
  };

  const findSplitIdxAt = (clientX, ranges) => {
    const rect = splitsLayer.getBoundingClientRect();
    if (!rect.width) return -1;
    const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 1);
    let bestIdx = -1;
    let bestDist = 11;
    for (let i = 0; i < ranges.length; i++) {
      const r = ranges[i];
      const seekRatio = typeof r.seekMs === "number"
        ? Math.max(0, Math.min(1, r.seekMs / dur))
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

  const syncMainProgressSplits = () => {
    syncPreviewSegmentUI();
    const ranges = getPresetRanges();
    const hasTrack = Boolean(currentTrack);
    const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
    let pos = 0;
    if (hasTrack && lastState) {
      pos = lastState.paused
        ? lastState.position
        : lastState.position + (Date.now() - lastState.timestamp);
      pos = Math.min(dur, Math.max(0, pos));
    }
    const ratio = dur > 0 ? pos / dur : 0;
    for (let idx = 0; idx < ranges.length; idx++) {
      const seg = splitsLayer.children[idx];
      if (!seg) continue;
      const r = ranges[idx];
      const isSegActive = hasTrack && ratio >= r.start && ratio <= r.end;
      seg.classList.toggle("is-active", isSegActive);
      seg.style.zIndex = isSegActive ? "1" : "2";
    }
  };

  if (window._npSplitWatchInterval) {
    clearInterval(window._npSplitWatchInterval);
  }
  window._npSplitWatchInterval = setInterval(() => {
    if (!document.getElementById("player-view")) {
      clearInterval(window._npSplitWatchInterval);
      window._npSplitWatchInterval = null;
      return;
    }
    syncMainProgressSplits();
  }, 150);

  if (!progressWrap.dataset.pipBound) {
    progressWrap.dataset.pipBound = "1";
    progressWrap.addEventListener("pointermove", ev => {
      const ranges = getPresetRanges();
      const hitIdx = findSplitIdxAt(ev.clientX, ranges);
      progressWrap.style.cursor = hitIdx >= 0 ? "pointer" : "";
      for (let i = 0; i < splitsLayer.children.length; i++) {
        splitsLayer.children[i].classList.toggle("is-hover", i === hitIdx);
      }
      const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 1);
      const rect = progressWrap.getBoundingClientRect();
      if (!rect.width || !currentTrack) {
        hoverEl.style.display = "none";
        return;
      }
      const snappedRange = hitIdx >= 0 ? ranges[hitIdx] : null;
      const targetMs = snappedRange && typeof snappedRange.seekMs === "number"
        ? snappedRange.seekMs
        : Math.floor(Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width)) * dur);
      const label = typeof formatMs === "function" ? formatMs(targetMs) : String(Math.floor(targetMs / 1000));
      hoverEl.textContent = snappedRange ? `${snappedRange.key || snappedRange.preset || ""} ${label}`.trim() : label;
      const anchorX = snappedRange && typeof snappedRange.seekMs === "number"
        ? rect.left + rect.width * Math.max(0, Math.min(1, snappedRange.seekMs / dur))
        : ev.clientX;
      const clampedX = Math.max(28, Math.min((window.innerWidth || 584) - 28, anchorX));
      const clampedY = Math.max(18, rect.top - 4);
      hoverEl.style.left = clampedX + "px";
      hoverEl.style.top = clampedY + "px";
      hoverEl.style.display = "block";
    });
    progressWrap.addEventListener("pointerleave", () => {
      progressWrap.style.cursor = "";
      hoverEl.style.display = "none";
      for (let i = 0; i < splitsLayer.children.length; i++) {
        splitsLayer.children[i].classList.remove("is-hover");
      }
    });
    progressWrap.addEventListener("click", async ev => {
      const ranges = getPresetRanges();
      const hitIdx = findSplitIdxAt(ev.clientX, ranges);
      if (hitIdx >= 0) {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        const item = ranges[hitIdx];
        if (!item) return;
        const targetMs = item.seekMs;
        presetTracking = true;
        lastPaintedPreset = null;
        window._previewActiveKey = item.key;
        window._previewManualKey = item.key;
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
        if (previewMode && typeof restartPreviewIfActive === "function") {
          restartPreviewIfActive(false);
        }
        syncMainProgressSplits();
        if (typeof syncPipState === "function") syncPipState();
        return;
      }
      if (!player || !currentTrack) return;
      const rect = progressWrap.getBoundingClientRect();
      const fraction = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
      const duration = currentTrack.durationMs || (lastState && lastState.duration) || 1;
      const seekMs = Math.floor(fraction * duration);
      window._previewManualKey = null;
      if (lastState) {
        lastState.position = seekMs;
        lastState.timestamp = Date.now();
      }
      await player.seek(seekMs);
      if (previewMode && typeof restartPreviewIfActive === "function") {
        restartPreviewIfActive(false);
      }
      syncMainProgressSplits();
      requestAnimationFrame(syncMainProgressSplits);
      if (typeof syncPipState === "function") syncPipState();
    }, true);
  }

  const versionsBtn = document.createElement("button");
  versionsBtn.type = "button";
  versionsBtn.id = "np-versions-btn";
  versionsBtn.className = "np-versions-btn";
  versionsBtn.innerHTML = '<i class="fa-solid fa-code-branch"></i><span>1</span>';
  versionsBtn.style.display = "none";
  versionsBtn.style.position = "absolute";
  versionsBtn.style.right = "100%";
  versionsBtn.style.marginRight = "6px";
  versionsBtn.title = "Switch version";
  versionsBtn.addEventListener("click", openVersionsPanel);
  const titleRow = document.createElement("div");
  titleRow.style.position = "relative";
  titleRow.style.display = "inline-flex";
  titleRow.style.alignItems = "center";
  titleRow.style.maxWidth = "100%";
  titleRow.append(versionsBtn, el.title);
  const artWrap = document.createElement("div");
  artWrap.className = "np-art-wrap";
  el.art.className = "np-art";
  bindImg(el.art, null);
  artWrap.style.cursor = "pointer";
  bindArtWrapGesture(artWrap);
  artWrap.appendChild(el.art);

  const ratingPill = document.createElement("div");
  ratingPill.id = "np-rating-pill";
  ratingPill.className = "np-rating-pill";
  ratingPill.addEventListener("click", ev => ev.stopPropagation());
  ratingPill.addEventListener("dblclick", ev => ev.stopPropagation());
  for (const n of [1, 2, 3]) {
    const rb = document.createElement("button");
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
      const slash = document.createElement("span");
      slash.className = "np-rating-slash";
      slash.textContent = "/";
      ratingPill.appendChild(slash);
    }
  }
  artWrap.appendChild(ratingPill);

  center.append(artWrap, titleRow, el.artists, progressWrap, el.time);
  const playingFrom = document.createElement("div");
  playingFrom.id = "np-playing-from";
  playingFrom.style.cssText = "display:block;flex:0 0 14px;flex-shrink:0;width:100%;height:14px;min-height:14px;line-height:14px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--scndry1);text-align:center;margin:0 0 6px;";
  paintPlayingFromLabel();
  center.append(playingFrom, artWrap, titleRow, el.artists, progressWrap, el.time);

  const controls = document.createElement("div");
  controls.className = "np-controls";
  const prev = document.createElement("button");
  prev.type = "button";
  prev.className = "np-nav np-nav-prev";
  prev.innerHTML = '<i class="fa-solid fa-backward-step"></i>';
  prev.addEventListener("click", () => playAdjacent(-1));
  const next = document.createElement("button");
  next.type = "button";
  next.className = "np-nav np-nav-next";
  next.innerHTML = '<i class="fa-solid fa-forward-step"></i>';
  next.addEventListener("click", () => playAdjacent(1, hideOnSkip));
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "np-toggle";
  toggle.innerHTML = '<i class="fa-solid fa-play"></i>';
  toggle.addEventListener("click", async () => {
    if (OFFLINE) {
      if (!currentTrack) {
        const src = sourceName();
        const tracks = (cache[src] && cache[src].tracks) || [];
        const first = tracks.find(t => !isHidden(src, t.uri)) || tracks[0];
        if (first) {
          currentTrack = first;
          updatePlayerBar(currentTrack);
          highlightTracks();
          markGridHasTrack();
          paintVersionsButton();
        }
      }
      toggleOfflinePlayback();
      setFeedback(lastState && !lastState.paused ? "Playing locally" : "Paused locally", false);
      return;
    }
    if (!player) return;
    try {
      await player.activateElement();
      const token = await getToken();
      const src = sourceName();
      const srcEntry = cache[src];
      const needsLoad = !srcEntry || !srcEntry.tracks || !srcEntry.tracks.length || srcEntry.partial;
      if (needsLoad) {
        setStatus("Loading " + src);
        const source = await resolvePlaylistData(src, token);
        if (source === "none") {
          await loadPlaylist(src, token);
          try { await commitPlaylist(src, token); } catch (_) {}
        }
        setStatus("");
        renderTracks();
      }
      if (!currentTrack) {
        const tracks = (cache[src] && cache[src].tracks) || [];
        const first = tracks.find(t => !isHidden(src, t.uri)) || tracks[0];
        if (first) {
          currentTrack = first;
          updatePlayerBar(first);
          highlightTracks();
          markGridHasTrack();
          paintVersionsButton();
        }
      }
      const toggleIcon = document.querySelector("#player-view .np-toggle i");
      const state = await player.getCurrentState();
      if (!state && currentTrack) {
        await playFromGesture(currentTrack, token);
        updatePlayerBar(currentTrack);
        highlightTracks();
        return;
      }
      if (state && !state.paused) {
        await player.pause();
        if (toggleIcon) toggleIcon.className = "fa-solid fa-play";
        syncArtAuraPlaying(false);
      } else {
        await player.resume();
        if (toggleIcon) toggleIcon.className = "fa-solid fa-pause";
        syncArtAuraPlaying(true);
      }
    } catch (err) {
      setFeedback(err.message, true);
    }
  });

  const queueBtn = document.createElement("button");
  queueBtn.type = "button";
  queueBtn.id = "np-queue-btn";
  queueBtn.className = "playerBtn3";
  queueBtn.innerHTML = '<i class="fa-solid fa-bars"></i>';
  queueBtn.title = "Queue / Recent";
  queueBtn.addEventListener("click", handleDequeueClick);

  const queuePlusBadge = document.createElement("span");
  queuePlusBadge.className = "np-badge";
  queuePlusBadge.setAttribute("role", "button");
  queuePlusBadge.title = "Add links to pinned queue";
  queuePlusBadge.innerHTML = '<i class="fa-solid fa-plus"></i>';
  queuePlusBadge.addEventListener("pointerdown", ev => ev.stopPropagation());
  queuePlusBadge.addEventListener("pointerup", ev => ev.stopPropagation());
  queuePlusBadge.addEventListener("click", ev => {
    ev.stopPropagation();
    openAddToQueuePanel();
  });
  queueBtn.appendChild(queuePlusBadge);

  const repeatBtn = document.createElement("button");
  repeatBtn.type = "button";
  repeatBtn.id = "np-repeat-btn";
  repeatBtn.className = "np-shuffle";
  repeatBtn.addEventListener("click", cycleRepeat);
  paintRepeatButton();

  const previewBtn = document.createElement("button");
  previewBtn.type = "button";
  previewBtn.id = "np-preview-btn";
  previewBtn.className = "np-shuffle";
  previewBtn.innerHTML = '<i class="fa-solid fa-stopwatch"></i>';
  previewBtn.title = "Preview";

  const previewBadge = document.createElement("span");
  previewBadge.className = "np-preview-badge";
  previewBadge.setAttribute("role", "button");
  previewBadge.title = "Preview settings";
  previewBadge.innerHTML = '<i class="fa-solid fa-gear"></i>';
  previewBadge.addEventListener("pointerdown", ev => ev.stopPropagation());
  previewBadge.addEventListener("pointerup", ev => ev.stopPropagation());
  previewBadge.addEventListener("click", ev => {
    ev.stopPropagation();
    showPreviewSettings();
  });
  previewBtn.appendChild(previewBadge);

  let previewClickTimer = null;
  previewBtn.addEventListener("pointerdown", ev => {
    if (ev.target.closest(".np-preview-badge")) return;
    ev.stopPropagation();
  });
  previewBtn.addEventListener("pointerup", ev => {
    if (ev.target.closest(".np-preview-badge")) return;
    ev.stopPropagation();
    clearTimeout(previewClickTimer);
    previewClickTimer = setTimeout(() => togglePreviewMode(), 200);
  });
  previewBtn.addEventListener("click", ev => {
    if (ev.target.closest(".np-preview-badge")) return;
    ev.stopPropagation();
  });
  previewBtn.addEventListener("contextmenu", ev => ev.preventDefault());

  const filterBtn = document.createElement("button");
  filterBtn.type = "button";
  filterBtn.className = "np-shuffle";
  window.paintPlayerFilter = () => {
    filterBtn.classList.toggle("active", hideOnSkip);
    filterBtn.classList.toggle("on", hideOnSkip);
    filterBtn.innerHTML = '<i class="fa-solid fa-filter"></i>';
    filterBtn.title = hideOnSkip ? "Filter mode: ON" : "Filter mode: OFF";
  };
  filterBtn.addEventListener("click", () => {
    hideOnSkip = !hideOnSkip;
    localStorage.setItem("sp_hide_on_skip", hideOnSkip ? "1" : "0");
    if (window.syncAllFilterButtons) window.syncAllFilterButtons();
    else window.paintPlayerFilter();
    setFeedback(hideOnSkip ? "filter mode on" : "filter mode off", false);
  });
  window.paintPlayerFilter();

  const volumeBtn = document.createElement("button");
  volumeBtn.type = "button";
  volumeBtn.className = "playerBtn3";
  const paintVolume = () => {
    volumeBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
    volumeBtn.classList.toggle("active", volumeShown);
    volumeBtn.title = volumeShown ? "Hide volume" : "Show volume";
  };
  paintVolume();
  volumeBtn.addEventListener("click", () => {
    volumeShown = !volumeShown;
    volume.style.display = volumeShown ? "flex" : "none";
    center.appendChild(volume);
    paintVolume();
  });

  center.appendChild(controls);
  const seeks = document.createElement("div");
  seeks.className = "np-seeks";
  seeks.style.marginBottom = "0";

  const back10 = document.createElement("button");
  back10.type = "button";
  back10.className = "np-preset-adj np-preset-back";
  back10.title = "-10 seconds";
  back10.addEventListener("click", () => seekRelative(-10000));

  const presetPill = document.createElement("div");
  presetPill.className = "np-preset-pill";

  const fwd10 = document.createElement("button");
  fwd10.type = "button";
  fwd10.className = "np-preset-adj np-preset-fwd";
  fwd10.title = "+10 seconds";
  fwd10.addEventListener("click", () => seekRelative(10000));

  seeks.append(back10, presetPill, fwd10);

  const rnd = document.createElement("button");
  rnd.type = "button";
  rnd.className = "np-shuffle";
  const paintRnd = () => {
    rnd.innerHTML = '<i class="fa-solid fa-shuffle"></i>';
    rnd.classList.toggle("active", shuffleOn);
  };
  paintRnd();
  rnd.addEventListener("click", () => {
    shuffleOn = !shuffleOn;
    localStorage.setItem("sp_shuffle", shuffleOn ? "1" : "0");
    if (shuffleOn) resetShuffleQueue(sourceName(), currentTrack && currentTrack.uri);
    paintRnd();
    refreshNpPanel();
  });
  controls.append(prev, toggle, rnd, filterBtn, previewBtn, queueBtn, volumeBtn, next);
  center.append(seeks);

  const volume = document.createElement("div");
  volume.className = "np-volume";
  const vIcon = document.createElement("i");
  vIcon.className = "fa-solid fa-volume-high";
  const vRange = document.createElement("input");
  vRange.type = "range";
  vRange.min = "0";
  vRange.max = "1";
  vRange.step = "0.05";
  vRange.value = localStorage.getItem("sp_volume") || "0.8";
  vRange.addEventListener("input", () => {
    const v = Number(vRange.value);
    localStorage.setItem("sp_volume", String(v));
    if (player) player.setVolume(v);
  });
  volume.append(vIcon, vRange);
  volume.style.display = "none";
  center.appendChild(volume);
  card.appendChild(center);
  view.appendChild(card);
  const gridParent = el.grid && el.grid.parentElement;
  if (gridParent) gridParent.insertBefore(view, el.grid);
  else document.body.appendChild(view);
  paintRatingPill();
  paintRepeatButton();
  refreshArtAuraColors();
  syncArtAuraPlaying(false);
  syncMainProgressSplits();
}

function applyPlayerScale(v) {
  const view = document.getElementById("player-view");
  if (view) view.style.zoom = String(v);
}

function applyGridScale(v) {
  el.grid.style.gridTemplateColumns = `repeat(auto-fill, minmax(${Math.round(140 * v)}px, 1fr))`;
}

async function playRandom() {
  const name = sourceName();
  setPlaybackSource(name);
  changedPlayingNow()
  const tracks = ((cache[name] && cache[name].tracks) || []).filter(t => !isHidden(name, t.uri));
  if (!tracks.length) {
    setFeedback("ERROR no visible tracks", true);
    return;
  }
  const track = tracks[Math.floor(Math.random() * tracks.length)];
  try {
    const token = await getToken();
    currentTrack = track;
    await playFromGesture(track, token);
    updatePlayerBar(track);
    renderTracks();
    highlightTracks();
  } catch (err) {
    setFeedback(err.message, true);
  }
}

async function reconcileDevice() {
  const last = Number(localStorage.getItem("sp_last_reconcile") || 0);
  if (Date.now() - last < 120000) return;
  if (player && deviceId && lastState && lastState.timestamp && (Date.now() - lastState.timestamp < 120000)) return;
  localStorage.setItem("sp_last_reconcile", String(Date.now()));
  const token = await getToken();
  const api = await fetchPlaybackState(token);
  if (!api) return;
  const activeId = api.device && api.device.id;
  if (activeId && activeId === deviceId) return;
  pendingTrackUri = null;
  pendingTrackUriAt = 0;
  sdkStaleUri = null;
  const cached = findCachedTrack(api.uri);
  const apiRef = {
    uri: api.uri,
    name: api.name,
    artists: api.artists,
    durationMs: api.durationMs
  };
  if (!currentTrack || !sameRecording(currentTrack, apiRef)) {
    currentTrack = cached || {
      uri: api.uri,
      name: api.name,
      artists: api.artists,
      durationMs: api.durationMs,
      image: api.image
    };
  }
  el.title.textContent = currentTrack.name;
  el.artists.textContent = currentTrack.artists;
  bindImg(el.art, currentTrack.image);
  applyAdaptiveColor(currentTrack);
  lastState = {
    paused: api.paused,
    position: api.position,
    duration: api.durationMs,
    timestamp: api.timestamp,
    device: api.device,
    track_window: { current_track: { uri: api.uri } }
  };
  startProgress(lastState);
  const toggleIcon = document.querySelector("#player-view .np-toggle i");
  if (toggleIcon) toggleIcon.className = api.paused ? "fa-solid fa-play" : "fa-solid fa-pause";
  syncArtAuraPlaying(!api.paused);
  highlightTracks();
  markGridHasTrack();
  paintVersionsButton();
  setStatus("Playing on " + (api.device && api.device.name || "another device"));
}

function ensureOfflineSimState() {
  const dur = (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 180000;
  if (!lastState || typeof lastState !== "object") {
    lastState = {
      paused: true,
      position: 0,
      duration: dur,
      timestamp: Date.now(),
      offlineSim: true
    };
  } else {
    lastState.duration = dur;
    if (typeof lastState.position !== "number") lastState.position = 0;
    if (typeof lastState.timestamp !== "number") lastState.timestamp = Date.now();
    lastState.offlineSim = true;
  }
  return lastState;
}

function getSimulatedPositionMs() {
  const st = ensureOfflineSimState();
  const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || st.duration || 1);
  if (st.paused) {
    return Math.min(dur, Math.max(0, st.position || 0));
  }
  const elapsed = Date.now() - (st.timestamp || Date.now());
  return Math.min(dur, Math.max(0, (st.position || 0) + elapsed));
}

function setSimulatedPositionMs(ms) {
  const st = ensureOfflineSimState();
  const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || st.duration || 1);
  st.duration = dur;
  st.position = Math.min(dur, Math.max(0, Number(ms) || 0));
  st.timestamp = Date.now();
  tickOfflineSimulation();
}

function applyOfflineSimulatedState(nextPaused, posOverride) {
  const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 180000);
  const pos = typeof posOverride === "number"
    ? Math.min(dur, Math.max(0, posOverride))
    : getSimulatedPositionMs();
  lastState = {
    paused: Boolean(nextPaused),
    position: pos,
    duration: dur,
    timestamp: Date.now(),
    offlineSim: true,
    track_window: {
      current_track: currentTrack
        ? {
            uri: currentTrack.uri,
            name: currentTrack.name,
            artists: [{ name: currentTrack.artists || "" }],
            duration_ms: dur
          }
        : null
    }
  };
  const toggleIcon = document.querySelector("#player-view .np-toggle i");
  if (toggleIcon) toggleIcon.className = lastState.paused ? "fa-solid fa-play" : "fa-solid fa-pause";
  syncArtAuraPlaying(!lastState.paused);
  startProgress(lastState);
  if (typeof syncPipState === "function") syncPipState();
}

function toggleOfflinePlayback() {
  const st = ensureOfflineSimState();
  const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || st.duration || 1);
  const curPos = getSimulatedPositionMs();
  if (st.paused) {
    const startPos = curPos >= dur ? 0 : curPos;
    applyOfflineSimulatedState(false, startPos);
    startOfflineSimLoop();
  } else {
    applyOfflineSimulatedState(true, curPos);
  }
}

function startOfflineSimLoop() {
  if (offlineSimTimer) return;
  offlineSimTimer = setInterval(tickOfflineSimulation, 100);
}

function stopOfflineSimLoop() {
  if (!offlineSimTimer) return;
  clearInterval(offlineSimTimer);
  offlineSimTimer = null;
}

function tickOfflineSimulation() {
  if (!lastState || !lastState.offlineSim) return;
  const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || lastState.duration || 1);
  lastState.duration = dur;
  let pos = getSimulatedPositionMs();

  if (!lastState.paused && typeof previewMode !== "undefined" && previewMode) {
    if (typeof checkOfflinePreviewStep === "function") {
      checkOfflinePreviewStep(pos, dur);
    }
    pos = getSimulatedPositionMs();
  }

  if (!lastState.paused && pos >= dur) {
    if (typeof playAdjacent === "function") {
      setSimulatedPositionMs(0);
      playAdjacent(1, typeof hideOnSkip !== "undefined" ? hideOnSkip : false);
      return;
    }
    lastState.position = dur;
    lastState.paused = true;
    lastState.timestamp = Date.now();
    pos = dur;
  }

  const bar = document.getElementById("progress-bar");
  if (bar) {
    bar.style.width = (pos / dur * 100) + "%";
  }
  if (el && el.time) {
    const curStr = typeof formatMs === "function" ? formatMs(pos) : "0:00";
    const totStr = typeof formatMs === "function" ? formatMs(dur) : "0:00";
    el.time.textContent = curStr + " / " + totStr;
  }
  if (typeof updateToggleButton === "function") {
    updateToggleButton(!lastState.paused);
  }
  if (typeof syncPipState === "function") {
    syncPipState();
  }
}

async function startOfflineSession() {
  showApp();
  setStatus("OFFLINE - Reading from cache & Wix...");
  readCache();
  hydrateRatingListsState();

  let token = null;
  try {
    const rawToken = localStorage.getItem("sp_token");
    if (rawToken) {
      const t = JSON.parse(rawToken);
      token = t.access;
    }
  } catch (_) {}

  if (token) {
    try {
      const localRes = await fetch(LOCAL_PLAYLISTS_URL + "?accessToken=" + encodeURIComponent(token));
      if (localRes.ok) {
        const data = await localRes.json();
        if (!data.error && data.items) {
          for (const item of data.items) {
            const label = item.label;
            PLAYLISTS[label] = { id: item.playlistId, label, image: item.image, local: true };
            if (!SOURCE_CANDIDATES.includes(label)) SOURCE_CANDIDATES.push(label);
            cache[label] = {
              id: item.playlistId,
              label,
              image: item.image,
              loadedAt: item.loadedAt,
              total: item.tracks.length,
              tracks: item.tracks,
              local: true
            };
          }
        }
      }
    } catch (e) {
      console.warn("[offline] Wix local playlists fetch failed, falling back to cache", e);
    }

    try {
      const indexRes = await fetch(PLAYLIST_DATA_INDEX_URL + "?accessToken=" + encodeURIComponent(token));
      if (indexRes.ok) {
        const indexJson = await indexRes.json();
        if (!indexJson.error && indexJson.items) {
          for (const item of indexJson.items) {
            const name = Object.keys(PLAYLISTS).find(n => PLAYLISTS[n].id === item.playlistId);
            if (name && (!cache[name] || Number(cache[name].loadedAt || 0) < Number(item.loadedAt || 0))) {
              const dataRes = await fetch(PLAYLIST_DATA_URL + "?accessToken=" + encodeURIComponent(token) + "&playlistId=" + encodeURIComponent(item.playlistId));
              if (dataRes.ok) {
                const dataJson = await dataRes.json();
                if (!dataJson.error && dataJson.data) {
                  const parsed = JSON.parse(dataJson.data);
                  if (parsed && Array.isArray(parsed.tracks)) {
                    cache[name] = {
                      id: item.playlistId,
                      label: parsed.label || name,
                      image: parsed.image || null,
                      loadedAt: Number(parsed.loadedAt) || Date.now(),
                      total: parsed.total || parsed.tracks.length,
                      snapshot_id: parsed.snapshot_id || null,
                      tracks: parsed.tracks,
                      local: false
                    };
                  }
                }
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn("[offline] Wix playlist data fetch failed, falling back to cache", e);
    }

    if (typeof syncAlbumColorsFromWix === "function") {
      syncAlbumColorsFromWix(token);
    }
  }

  writeCache();

  for (const [name, entry] of Object.entries(cache)) {
    if (!entry || typeof entry !== "object") continue;
    if (name === RATING_LIST_2_NAME || name === RATING_LIST_3_NAME) continue;
    const isLocal = Boolean(entry.local || String(name).startsWith("local:") || String(entry.id || "").startsWith("local_"));
    if (!PLAYLISTS[name]) {
      PLAYLISTS[name] = {
        id: entry.id || ("offline_" + name),
        label: entry.label || name,
        image: entry.image || null,
        local: isLocal
      };
    }
    if (!SOURCE_CANDIDATES.includes(name)) {
      SOURCE_CANDIDATES.push(name);
    }
  }

  hydrateRatingListsState();

  if (!SOURCE_CANDIDATES.length) {
    SOURCE_CANDIDATES.push("playlist");
  }
  const savedPlaySrc = localStorage.getItem("sp_playback_source") || "";
  const defaultSource = SOURCE_CANDIDATES.includes(savedPlaySrc) ? savedPlaySrc : SOURCE_CANDIDATES[0];
  try {
    localStorage.setItem(SOURCE_KEY, defaultSource);
  } catch (_) {}
  setPlaybackSource(defaultSource);

  const activeEntry = getRatingListEntry(defaultSource) || cache[defaultSource];
  const savedUri = localStorage.getItem("sp_last_track_uri") || "";
  let restoredTrack = null;
  if (savedUri) {
    for (const listName of [defaultSource, ...Object.keys(cache)]) {
      const e = getRatingListEntry(listName) || cache[listName];
      const hit = e && Array.isArray(e.tracks) ? e.tracks.find(t => t && t.uri === savedUri) : null;
      if (hit) {
        restoredTrack = hit;
        break;
      }
    }
  }
  if (!restoredTrack && activeEntry && activeEntry.tracks && activeEntry.tracks.length) {
    restoredTrack = activeEntry.tracks.find(t =>
      !isSpotifyLocalTrack(t) && (playAll || !isHidden(defaultSource, t.uri))
    ) || null;
  }
  if (restoredTrack) {
    currentTrack = restoredTrack;
    updatePlayerBar(currentTrack);
  }
  if (shuffleOn && typeof resetShuffleQueue === "function") {
    resetShuffleQueue(defaultSource, currentTrack && currentTrack.uri);
  }
  ensureOfflineSimState();
  startOfflineSimLoop();
  tickOfflineSimulation();
  renderGrid();
  renderSourceGrid();
  renderTracks();
  highlightTracks();
  paintVersionsButton();
  syncQueueViews();
  const sourcesLabel = document.getElementById("sources-label");
  if (sourcesLabel) sourcesLabel.textContent = sourceName();
  setStatus("OFFLINE - Ready");
}

async function playFirstInSource() {
  const name = sourceName();
  setPlaybackSource(name);
  changedPlayingNow();
  const tracks = queueTracks(name);
  const pool = playAll ? tracks : tracks.filter(t => !isHidden(name, t.uri));
  const candidates = pool.length ? pool : tracks;
  const candidate = shuffleOn && candidates.length
    ? candidates[Math.floor(Math.random() * candidates.length)]
    : candidates[0];
  if (!candidate) {
    setFeedback("ERROR no tracks", true);
    return;
  }
  try {
    const token = !OFFLINE ? await getToken() : "";
    currentTrack = candidate;
    if (shuffleOn && typeof resetShuffleQueue === "function") {
      resetShuffleQueue(name, candidate.uri);
    }
    await playFromGesture(candidate, token);
    updatePlayerBar(candidate);
    renderTracks();
    highlightTracks();
    markGridHasTrack();
    if (typeof schedulePreviewAfterPlay === "function") schedulePreviewAfterPlay(candidate);
  } catch (err) {
    setFeedback(err.message, true);
  }
}
