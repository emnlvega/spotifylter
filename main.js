function handleEnd() {
  const uri = currentPlayingUri();
  if (!uri || endHandledFor === uri) return;
  endHandledFor = uri;

  if (repeatMode === "all") {
    playAdjacent(1, false);
  } else {
    playAdjacent(1, hideOnSkip);
  }
}

function syncTouchHoverState() {
  const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
  const update = () => {
    document.documentElement.classList.toggle("no-touch-hover", !mq.matches);
  };
  update();
  if (mq.addEventListener) {
    mq.addEventListener("change", update);
  }
  window.addEventListener("touchstart", () => {
    document.documentElement.classList.add("no-touch-hover");
  }, { passive: true });
}

async function onPlayerState(state) {
  const prev = lastState;
  lastState = state;
  if (!state) return;
  const sdkTrack = state.track_window.current_track;
  if (pendingTrackUri) {
    if (sdkTrack && sdkTrack.uri === pendingTrackUri) {
      pendingTrackUri = null;
      pendingTrackUriAt = 0;
    } else if (Date.now() - pendingTrackUriAt > 3000) {
      if (sdkTrack) sdkStaleUri = sdkTrack.uri;
      pendingTrackUri = null;
      pendingTrackUriAt = 0;
      const toggleIcon = document.querySelector("#player-view .np-toggle i");
      if (toggleIcon) toggleIcon.className = state.paused ? "fa-solid fa-play" : "fa-solid fa-pause";
      syncArtAuraPlaying(!state.paused);
      return;
    } else {
      return;
    }
  }
  if (sdkStaleUri) {
    if (sdkTrack && sdkTrack.uri === sdkStaleUri) {
      const toggleIcon = document.querySelector("#player-view .np-toggle i");
      if (toggleIcon) toggleIcon.className = state.paused ? "fa-solid fa-play" : "fa-solid fa-pause";
      syncArtAuraPlaying(!state.paused);
      return;
    }
    sdkStaleUri = null;
  }
  const prevUri = prev && prev.track_window && prev.track_window.current_track
    ? prev.track_window.current_track.uri
    : null;
  const trackChanged = Boolean(sdkTrack && sdkTrack.uri !== prevUri);
  if (trackChanged) {
    previewAbort = true;
    previewRunning = false;
    closeVersionsPanel();
    resetPresets();
    endHandledFor = null;
    if (previewMode) {
      const targetUri = sdkTrack.uri;
      setTimeout(() => {
        if (!previewMode || previewRunning) return;
        if (!currentTrack || currentTrack.uri !== targetUri) return;
        previewAbort = false;
        runPreviewForCurrent();
      }, 700);
    }
  }
  if (sdkTrack) {
    const cachedHit = findCachedTrack(sdkTrack.uri);
    const sdkRef = {
      uri: sdkTrack.uri,
      name: sdkTrack.name,
      artists: (sdkTrack.artists || []).map(a => a.name).join(", "),
      durationMs: sdkTrack.duration_ms,
      isrc: cachedHit && cachedHit.isrc ? cachedHit.isrc : null
    };
    if (!currentTrack || !sameRecording(currentTrack, sdkRef)) {
      const src = sourceName();
      const srcCache = cache[src];
      const srcMatch = srcCache && srcCache.tracks && srcCache.tracks.find(t => sameRecording(t, sdkRef) || t.uri === sdkTrack.uri);
      if (srcMatch) {
        currentTrack = srcMatch;
      } else if (!currentTrack) {
        currentTrack = { ...sdkRef, image: sdkTrack.album && sdkTrack.album.images && sdkTrack.album.images.length ? sdkTrack.album.images[0].url : null };
      }
    }
    el.title.textContent = currentTrack.name;
    el.artists.textContent = currentTrack.artists;
    bindImg(el.art, currentTrack.image);
    if (trackChanged) {
      const seq = ++_adaptiveColorSeq;
      const cachedOverride = findWixAlbumColorOverride(currentTrack);
      if (cachedOverride) {
        applyAdaptiveColor(currentTrack, seq);
      }
      if (typeof syncAlbumColorForTrack === "function") {
        await syncAlbumColorForTrack(currentTrack);
      } else {
        applyAdaptiveColor(currentTrack, seq);
      }
    }
    highlightTracks();
    markGridHasTrack();
    if (pendingSeek && currentTrack) {
      const part = pendingSeek;
      pendingSeek = null;
      seekPreview(currentTrack.durationMs, part).catch(err => setFeedback(err.message, true));
    }
  }
  const toggleIcon = document.querySelector("#player-view .np-toggle i");
  if (toggleIcon) toggleIcon.className = state.paused ? "fa-solid fa-play" : "fa-solid fa-pause";
  syncArtAuraPlaying(!state.paused);
  highlightTracks();
  startProgress(state);
  markGridHasTrack();
  paintVersionsButton();
  refreshNpPanel();
  if (trackChanged) {
    evictInactiveCacheTracks();
  }
}

function syncHierarchyUI() {
  const on = hierarchyOn();
  const statusText = document.getElementById("hierarchy-status-text");
  if (statusText) statusText.textContent = on ? "Hierarchy: ON" : "";
  const tile = document.querySelector('#tools-grid .tool-tile [data-hierarchy-tile], #tools-grid .tool-tile');
  if (tile && tile.parentElement && tile.parentElement.querySelector('[title*="cascade"]')) {
    tile.parentElement.querySelector('[title*="cascade"]').classList.toggle("cascade-on", on);
  }
  const hierarchyTile = [...document.querySelectorAll("#tools-grid .tool-tile")].find(el => el.querySelector(".fa-sitemap"));
  if (hierarchyTile) hierarchyTile.classList.toggle("cascade-on", on);
  paintToolsBadge();
}

async function boot() {
  installApiCounter();
  renderGrid();
  buildPlayer();
  loadManualQueue();
  buildHeader();
  buildAuthBox();
  syncTouchHoverState()
  if (typeof setBootPlaylistProgress === "function") setBootPlaylistProgress(0, 23);
  el.redirect.textContent = redirectUri();
  el.clientId.value = getClientId();
  if (!document.getElementById("fa-css")) {
    const fa = document.createElement("link");
    fa.id = "fa-css";
    fa.rel = "stylesheet";
    fa.href = "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.3.1/css/all.min.css";
    document.head.appendChild(fa);
  }
  el.refresh.style.display = "none";

  const songsRow = document.createElement("div");
  songsRow.className = "songs-row";

  const songsToggle = document.createElement("button");
  songsToggle.type = "button";
  songsToggle.className = "fill-btn";
  songsToggle.innerHTML = '<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1;"><span style="display:inline-flex;align-items:center;gap:2px;"><i class="fa-solid fa-list"></i><i class="fa-solid fa-chevron-down"></i></span><span style="font-size:8px;line-height:1;text-align:center;">Songs</span></span>';

  const skipToggle = document.createElement("button");
  skipToggle.type = "button";
  skipToggle.className = "outline-btn-scndry";
  skipToggle.innerHTML = '<i class="fa-solid fa-filter"></i><span>Filter</span>';

  const paintSkip = () => {
    skipToggle.classList.toggle("on", hideOnSkip);
    if (window.paintPlayerFilter) window.paintPlayerFilter();
  };

  paintSkip();

  skipToggle.addEventListener("click", () => {
    hideOnSkip = !hideOnSkip;
    localStorage.setItem("sp_hide_on_skip", hideOnSkip ? "1" : "0");
    paintSkip();
  });

  window.syncAllFilterButtons = () => {
    skipToggle.classList.toggle("on", hideOnSkip);
    if (window.paintPlayerFilter) window.paintPlayerFilter();
  };

  window.paintPlayerFilter();

  const pKey = "sp_player_scale";
  const sKey = "sp_songs_scale";
  const isSongsOpen = () => el.list.style.display !== "none";

  const applyZoom = () => {
    const v = Number(localStorage.getItem(sKey) || 1);
    const colMin = Math.round(160 * v);
    el.list.style.gridTemplateColumns = `repeat(auto-fill, minmax(${colMin}px, 1fr))`;
    const hideDur = colMin <= 56;
    el.list.classList.toggle("hide-track-dur", hideDur);
    for (const durEl of el.list.querySelectorAll(".track-dur")) {
      durEl.style.display = hideDur ? "none" : "";
    }
  };

  const syncPlayerNavInset = () => {
    const scale = Number(localStorage.getItem(pKey) || 1);
    const delta = Math.max(-180, Math.min(260, Math.round((1 - scale) * 320)));
    const playerView = document.getElementById("player-view");
    const art = playerView && playerView.querySelector(".np-art-wrap");
    const prevBtn = playerView && playerView.querySelector(".np-nav-prev");
    const nextBtn = playerView && playerView.querySelector(".np-nav-next");
    let inset = delta;
    if (art && prevBtn && nextBtn) {
      const prevBaseX = parseFloat(getComputedStyle(prevBtn).translate) || 0;
      const nextBaseX = parseFloat(getComputedStyle(nextBtn).translate) || 0;
      const artRect = art.getBoundingClientRect();
      const prevRect = prevBtn.getBoundingClientRect();
      const nextRect = nextBtn.getBoundingClientRect();
      const prevZeroRight = prevRect.right - prevBaseX;
      const nextZeroLeft = nextRect.left - nextBaseX;
      const minGap = 5;
      const maxGap = 20;
      const maxPrev = Math.max(0, Math.floor(artRect.left - minGap - prevZeroRight));
      const maxNext = Math.max(0, Math.floor(nextZeroLeft - (artRect.right + minGap)));
      const minPrev = Math.floor(artRect.left - maxGap - prevZeroRight);
      const minNext = Math.floor(nextZeroLeft - (artRect.right + maxGap));
      inset = Math.max(minPrev, minNext, Math.min(delta, maxPrev, maxNext));
    }
    if (playerView) playerView.style.setProperty("--np-nav-inset", `${inset}px`);
  };

  const playerZoom = document.createElement("div");
  playerZoom.className = "zoom-group";
  const playerZoomIcon = document.createElement("i");
  playerZoomIcon.className = "fa-solid fa-music";
  const syncZoomMode = () => {
    const songsActive = isSongsOpen();
    playerZoomIcon.className = songsActive ? "fa-solid fa-list-ul" : "fa-solid fa-music";
    playerZoomIcon.title = songsActive ? "Track list zoom" : "Player size";
  };
  const pDown = document.createElement("button");
  pDown.type = "button";
  pDown.className = "outline-btn-trtry";
  pDown.textContent = "-";
  const pUp = document.createElement("button");
  pUp.type = "button";
  pUp.className = "outline-btn-trtry";
  pUp.textContent = "+";
  for (const btn of [pDown, pUp]) {
    btn.style.fontWeight = "800";
    btn.style.fontSize = "15px";
  }
  pDown.addEventListener("click", () => {
    if (isSongsOpen()) {
      localStorage.setItem(sKey, String(Math.max(0.25, Number((Number(localStorage.getItem(sKey) || 1) - 0.1).toFixed(2)))));
      applyZoom();
    } else {
      const v = Math.max(0.6, Number(localStorage.getItem(pKey) || 1) - 0.1);
      localStorage.setItem(pKey, String(v));
      applyPlayerScale(v);
      syncPlayerNavInset();
    }
  });
  pUp.addEventListener("click", () => {
    if (isSongsOpen()) {
      localStorage.setItem(sKey, String(Math.min(2, Number((Number(localStorage.getItem(sKey) || 1) + 0.1).toFixed(2)))));
      applyZoom();
    } else {
      const v = Math.min(2, Number(localStorage.getItem(pKey) || 1) + 0.1);
      localStorage.setItem(pKey, String(v));
      applyPlayerScale(v);
      syncPlayerNavInset();
    }
  });
  playerZoom.append(playerZoomIcon, pDown, pUp);
  applyPlayerScale(localStorage.getItem(pKey) || 1);
  syncPlayerNavInset();
  applyZoom();
  syncZoomMode();

  const ratingToggle = document.createElement("button");
  ratingToggle.type = "button";
  ratingToggle.className = "outline-btn";
  ratingToggle.textContent = RATING_LIST_3_NAME;
  const paintRatingToggle = () => {
    ratingToggle.classList.toggle("on", ratingOn);
    paintRatingPill();
    applyRatingGridVisibility();
  };
  paintRatingToggle();
  ratingToggle.addEventListener("click", () => {
    ratingOn = !ratingOn;
    localStorage.setItem(RATING_ON_KEY, ratingOn ? "1" : "0");
    paintRatingToggle();
  });

  songsRow.append(songsToggle, skipToggle, ratingToggle, playerZoom);

  const songsTools = document.createElement("div");
  songsTools.className = "songs-tools";

  const playSourceBtn = document.createElement("button");
  playSourceBtn.type = "button";
  playSourceBtn.className = "playBtn";
  playSourceBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
  playSourceBtn.title = "Play first song in playlist";
  playSourceBtn.addEventListener("click", () => playFirstInSource());

  const unhideBtn = document.createElement("button");
  unhideBtn.type = "button";
  unhideBtn.className = "outline-btn-scndry";
  unhideBtn.innerHTML = '<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1;"><span style="display:inline-flex;align-items:center;gap:2px;"><i class="fa-solid fa-eye"></i><span>/</span><i class="fa-solid fa-filter"></i></span><span style="font-size:8px;line-height:1;text-align:center;">Unfilter All</span></span>';
  unhideBtn.title = "Unfilter all";
  unhideBtn.addEventListener("click", () => unhideAll());

  const undoBtn = document.createElement("button");
  undoBtn.type = "button";
  undoBtn.className = "outline-btn-trtry";
  undoBtn.innerHTML = '<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1;"><i class="fa-solid fa-rotate-left"></i><span style="font-size:8px;line-height:1;text-align:center;">Undo</span></span>';
  undoBtn.title = "Undo last hidden song (Ctrl+Z)";
  undoBtn.addEventListener("click", () => undoLastHide());

  const trackListWinBtn = document.createElement("button");
  trackListWinBtn.type = "button";
  trackListWinBtn.id = "track-list-pip-btn";
  trackListWinBtn.className = "outline-btn-trtry";
  trackListWinBtn.innerHTML = '<i class="fa-solid fa-picture-in-picture"></i>';
  trackListWinBtn.title = "Track list PiP";
  trackListWinBtn.addEventListener("click", () => toggleTrackListPip(false));

  const reverseBtn = document.createElement("button");
  reverseBtn.type = "button";
  reverseBtn.className = "outline-btn-trtry";
  const paintReverse = () => {
    reverseBtn.classList.toggle("on", reverseOrder);
    reverseBtn.innerHTML = '<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1;"><i class="fa-solid fa-arrow-down-wide-short"></i><span style="font-size:8px;line-height:1;text-align:center;">Reverse</span></span>';
  };
  paintReverse();
  reverseBtn.addEventListener("click", () => {
    reverseOrder = !reverseOrder;
    localStorage.setItem("sp_reverse", reverseOrder ? "1" : "0");
    paintReverse();
    renderTracks();
    highlightTracks();
    resetShuffleQueue(sourceName(), currentTrack && currentTrack.uri);
  });

  const twoDotsBtn = document.createElement("button");
  twoDotsBtn.type = "button";
  twoDotsBtn.className = "outline-btn";
  twoDotsBtn.style.display = "none";

  const threeDotsBtn = document.createElement("button");
  threeDotsBtn.type = "button";
  threeDotsBtn.className = "outline-btn";
  threeDotsBtn.style.display = "none";

  const cycleDotsBtn = document.createElement("button");
  cycleDotsBtn.type = "button";
  cycleDotsBtn.className = "outline-btn";
  cycleDotsBtn.style.width = "64px";
  cycleDotsBtn.style.minWidth = "64px";
  cycleDotsBtn.style.maxWidth = "64px";
  cycleDotsBtn.style.padding = "6px 0";
  const paintCycleDots = () => {
    if (ratingDot3Filter) {
      cycleDotsBtn.textContent = RATING_LIST_3_NAME;
      cycleDotsBtn.classList.add("on");
    } else if (ratingDot2Filter) {
      cycleDotsBtn.textContent = RATING_LIST_2_NAME;
      cycleDotsBtn.classList.add("on");
    } else {
      cycleDotsBtn.textContent = RATING_LIST_2_NAME;
      cycleDotsBtn.classList.remove("on");
    }
  };
  paintCycleDots();
  cycleDotsBtn.addEventListener("click", () => {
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
    paintCycleDots();
    syncRatingDotFilterState();
  });

  const spacer = document.createElement("span");
  spacer.className = "songs-tools-spacer";

  const songsFilters = document.createElement("div");
  songsFilters.className = "songs-filters";

  const filterWrap = document.createElement("div");
  filterWrap.className = "songs-filter-wrap";
  const filterInput = document.createElement("input");
  filterInput.type = "text";
  filterInput.placeholder = "Search name or artist";
  filterInput.className = "songs-filter-input";
  filterInput.value = songFilter;
  let filterTimer = null;
  filterInput.addEventListener("input", () => {
    songFilter = filterInput.value;
    clearTimeout(filterTimer);
    filterTimer = setTimeout(renderTracks, 150);
  });
  const filterClear = document.createElement("button");
  filterClear.type = "button";
  filterClear.className = "songs-filter-clear";
  filterClear.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  filterClear.title = "Clear filter";
  filterClear.addEventListener("click", () => {
    filterInput.value = "";
    songFilter = "";
    renderTracks();
    paintQueue();
    setFeedback("filter cleared", false);
  });
  filterWrap.append(filterInput, filterClear);

  const hiddenSelect = document.createElement("select");
  hiddenSelect.className = "songs-filter-select";
  hiddenSelect.style.display = "none";
  hiddenSelect.append(new Option("All", "all"), new Option("Unfiltered", "unhidden"), new Option("Filtered", "hidden"));
  hiddenSelect.value = songHiddenFilter;

  const hiddenStages = [
    { value: "all", html: '<i class="fa-solid fa-layer-group"></i>', title: "All songs" },
    { value: "unhidden", html: '<i class="fa-solid fa-eye"></i>', title: "Unfiltered" },
    { value: "hidden", html: '<i class="fa-solid fa-eye-slash"></i>', title: "Filtered" }
  ];
  const hiddenStageGroup = document.createElement("div");
  hiddenStageGroup.className = "stage-toggle-group";
  const hiddenStageBtns = [];
  const paintHiddenStages = val => {
    for (const btn of hiddenStageBtns) {
      btn.classList.toggle("active", btn.dataset.value === val);
    }
  };
  for (const st of hiddenStages) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "stage-toggle-btn";
    btn.dataset.value = st.value;
    btn.title = st.title;
    btn.innerHTML = st.html;
    btn.addEventListener("click", () => {
      hiddenSelect.value = st.value;
      songHiddenFilter = st.value;
      _lastDisplayKey = "";
      paintHiddenStages(st.value);
      renderTracks();
    });
    hiddenStageBtns.push(btn);
    hiddenStageGroup.appendChild(btn);
  }
  paintHiddenStages(songHiddenFilter);

  const sortSelect = document.createElement("select");
  sortSelect.className = "songs-filter-select";
  sortSelect.style.display = "none";
  for (const [v, label] of [["default", "Playlist order"], ["name", "Name"], ["artist", "Artist"], ["durationAsc", "Shortest"], ["durationDesc", "Longest"]]) {
    sortSelect.append(new Option(label, v));
  }
  sortSelect.value = songSort;

  const queueToggle = document.createElement("button");
  queueToggle.type = "button";
  queueToggle.className = "outline-btn-scndry";
  const paintQueue = () => {
    queueToggle.classList.toggle("on", filterQueue);
    queueToggle.innerHTML = '<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1;"><span style="display:inline-flex;align-items:center;gap:2px;"><i class="fa-solid fa-bars"></i><span>/</span><i class="fa-solid fa-filter"></i></span><span style="font-size:8px;line-height:1;text-align:center;">Filter Queue</span></span>';
    queueToggle.title = filterQueue ? "Queue filter: Next/prev walk only filtered songs" : "Queue filter: Next/prev walk the full playlist";
  };
  paintQueue();
  queueToggle.addEventListener("click", () => {
    filterQueue = !filterQueue;
    localStorage.setItem("sp_filter_queue", filterQueue ? "1" : "0");
    paintQueue();
    if (shuffleOn) {
      resetShuffleQueue(getPlaybackSource(), currentTrack && currentTrack.uri);
      refreshNpPanel();
    }
  });

  const playAllBtn = document.createElement("button");
  playAllBtn.type = "button";
  playAllBtn.className = "outline-btn-scndry";
  const paintPlayAll = () => {
    playAllBtn.classList.toggle("on", playAll);
    playAllBtn.innerHTML = '<i class="fa-solid fa-eye"></i><span>Play filtered</span>';
    playAllBtn.title = playAll ? "Playing all tracks (hidden included)" : "Skipping filtered tracks";
  };
  paintPlayAll();
  playAllBtn.addEventListener("click", () => {
    playAll = !playAll;
    localStorage.setItem("sp_play_all", playAll ? "1" : "0");
    paintPlayAll();
    renderTracks();
  });

  const queueTabBtn = document.createElement("button");
  queueTabBtn.type = "button";
  queueTabBtn.id = "songs-queue-tab-btn";
  queueTabBtn.className = "outline-btn";
  queueTabBtn.innerHTML = '<i class="fa-solid fa-bars"></i><span>Queue</span>';
  queueTabBtn.title = "View queue in track list";
  queueTabBtn.addEventListener("click", queueTabButtonClick);
  songsFilters.append(queueTabBtn, hiddenStageGroup, filterWrap, hiddenSelect, sortSelect);
  wireShuffleQueueSync();

  songsTools.append(playSourceBtn, twoDotsBtn, threeDotsBtn, cycleDotsBtn, trackListWinBtn, reverseBtn, unhideBtn, queueToggle,undoBtn, spacer);

  const closeSongsBtn = document.createElement("button");
  closeSongsBtn.type = "button";
  closeSongsBtn.className = "preview-close-btn modalButtonTertiary";
  closeSongsBtn.style.cssText = "width:100%;display:none;align-items:center;justify-content:center;gap:6px;margin:5px 0;align-self:center;";
  closeSongsBtn.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';

  const songsHeader = document.createElement("div");
  songsHeader.className = "songs-header";
  songsHeader.append(songsRow, songsTools, songsFilters, closeSongsBtn);

  el.list.style.display = "none";
  songsTools.style.display = "none";
  songsFilters.style.display = "none";
  const paintSongsToggle = open => {
    songsToggle.classList.toggle("active", open);
    songsToggle.innerHTML = `<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1;"><span style="display:inline-flex;align-items:center;gap:2px;"><i class="fa-solid fa-list"></i><i class="fa-solid fa-chevron-${open ? "up" : "down"}"></i></span><span style="font-size:8px;line-height:1;text-align:center;">Songs</span></span>`;
  };
  paintSongsToggle(false);
  const toggleSongsPanel = () => {
    const open = el.list.style.display === "none";
    setTracksOpen(open);
    el.list.style.display = open ? "grid" : "none";
    songsTools.style.display = open ? "flex" : "none";
    songsFilters.style.display = open ? "flex" : "none";
    paintSongsToggle(open);
    syncZoomMode();
    closeSongsBtn.style.display = open ? "inline-flex" : "none";
  };
  songsToggle.addEventListener("click", toggleSongsPanel);
  closeSongsBtn.addEventListener("click", toggleSongsPanel);

  const songsPanel = document.createElement("div");
  songsPanel.className = "songs-panel";
  el.list.parentElement.insertBefore(songsPanel, el.list);

  songsPanel.append(songsHeader, el.list);

  const toolbar = document.createElement("div");
  toolbar.className = "ui-toolbar";
  el.refresh.parentElement.appendChild(toolbar);

  el.login.addEventListener("click", async () => {
    try {
      await beginLogin(el.clientId.value.trim());
    } catch (err) {
      showAuth(err.message);
    }
  });
  el.tokenBtn.addEventListener("click", async () => {
    try {
      await usePastedToken(el.token.value);
    } catch (err) {
      localStorage.removeItem("sp_token");
      showAuth(err.message);
    }
  });

  const toolsHost = document.createElement("div");
  toolsHost.id = "tools-host";
  const toolsGrid = document.createElement("div");
  toolsGrid.id = "tools-grid";
  const panelHost = document.createElement("div");
  panelHost.id = "tool-panel-host";
  toolsHost.append(toolsGrid, panelHost);
  songsPanel.parentElement.insertBefore(toolsHost, songsPanel);
  createSongsPanelDock();
  renderToolsGrid();

  if (!OFFLINE && typeof getToken === "function") {
    Promise.resolve(getToken()).then(async token => {
      if (!token) return;
      try {
        const localNames = [];
        if (typeof LOCAL_PLAYLISTS_URL === "string" && LOCAL_PLAYLISTS_URL) {
          const lpRes = await fetch(LOCAL_PLAYLISTS_URL + "?accessToken=" + encodeURIComponent(token));
          if (lpRes.ok) {
            const lpJson = await lpRes.json().catch(() => ({}));
            const items = Array.isArray(lpJson.items) ? lpJson.items : [];
            for (const it of items) {
              if (!it || !it.playlistId) continue;
              const name = it.label || it.playlistId;
              const tracks = Array.isArray(it.tracks) ? it.tracks : [];
              PLAYLISTS[name] = { id: it.playlistId, label: name, image: it.image || null, local: true };
              if (!SOURCE_CANDIDATES.includes(name)) SOURCE_CANDIDATES.push(name);
              cache[name] = {
                id: it.playlistId,
                label: name,
                image: it.image || null,
                loadedAt: Number(it.loadedAt) || Date.now(),
                total: tracks.length,
                tracks,
                local: true
              };
              localNames.push(name);
            }
            console.log("[boot] local playlists:", localNames.length);
          }
        }
        for (const [name, entry] of Object.entries(PLAYLISTS)) {
          if (!entry || !entry.local || entry.ratingList) continue;
          if (cache[name] && Array.isArray(cache[name].tracks) && cache[name].tracks.length) continue;
          if (typeof syncPlaylist === "function") {
            await syncPlaylist(name, token, { force: true, override: true });
          }
        }
        const cmsIndexUrl = typeof PLAYLIST_DATA_INDEX_URL === "string" && PLAYLIST_DATA_INDEX_URL
          ? PLAYLIST_DATA_INDEX_URL
          : (typeof PLAYLIST_DATA_URL === "string" ? PLAYLIST_DATA_URL : "");
        if (cmsIndexUrl) {
          const idxRes = await fetch(cmsIndexUrl + "?accessToken=" + encodeURIComponent(token));
          if (idxRes.ok) {
            const idxJson = await idxRes.json().catch(() => ({}));
            const items = Array.isArray(idxJson.items) ? idxJson.items : [];
            window.wixSnapshotMap = window.wixSnapshotMap || {};
            const byId = {};
            for (const [name, entry] of Object.entries(PLAYLISTS)) {
              if (entry && entry.id && !entry.local && !entry.ratingList) byId[entry.id] = name;
            }
            let hydrated = 0;
            const bootTotal = Math.max(items.length, 23);
            if (typeof setBootPlaylistProgress === "function") setBootPlaylistProgress(0, bootTotal);
            for (const item of items) {
              if (!item || !item.playlistId) continue;
              if (item.snapshotId) window.wixSnapshotMap[item.playlistId] = item.snapshotId;
              const name = byId[item.playlistId];
              if (!name) continue;
              if (Array.isArray(item.tracks)) {
                cache[name] = {
                  ...(cache[name] || {}),
                  id: item.playlistId,
                  label: item.label || cache[name]?.label || name,
                  image: item.image || cache[name]?.image || null,
                  snapshot_id: item.snapshotId || cache[name]?.snapshot_id,
                  loadedAt: Number(item.loadedAt) || Date.now(),
                  total: item.tracks.length,
                  tracks: item.tracks
                };
                hydrated++;
                if (typeof setBootPlaylistProgress === "function") setBootPlaylistProgress(hydrated, bootTotal);
              } else if (typeof applyPlaylistFromWix === "function") {
                if (await applyPlaylistFromWix(name, token)) {
                  hydrated++;
                  if (typeof setBootPlaylistProgress === "function") setBootPlaylistProgress(hydrated, bootTotal);
                }
              }
            }
            if (typeof setBootPlaylistProgress === "function") setBootPlaylistProgress(hydrated, hydrated || bootTotal);
            console.log("[boot] cms playlists:", hydrated);
          }
        }
        if (typeof RATINGS_URL === "string" && RATINGS_URL) {
          const rRes = await fetch(RATINGS_URL + "?accessToken=" + encodeURIComponent(token));
          if (rRes.ok) {
            const rJson = await rRes.json().catch(() => ({}));
            const rItems = Array.isArray(rJson.items) ? rJson.items : [];
            if (typeof applyRatingsFromWix === "function") {
              applyRatingsFromWix(rItems);
            } else if (typeof ratingsMap === "object" && ratingsMap) {
              for (const it of rItems) {
                if (it && it.trackUri) ratingsMap[it.trackUri] = Number(it.rating) || 1;
              }
            }
            if (typeof hydrateRatingListsState === "function") hydrateRatingListsState();
          }
        }
        if (typeof writeCache === "function") writeCache();
        try {
          localStorage.setItem(PLAYLIST_INDEX_CACHE_KEY, JSON.stringify({
            items: Object.entries(PLAYLISTS).map(([name, entry]) => ({
              id: entry.id,
              label: (cache[name] && cache[name].label) || entry.label || name,
              image: (cache[name] && cache[name].image) || entry.image || null,
              owner: entry.owner || null,
              total: (cache[name] && Array.isArray(cache[name].tracks)) ? cache[name].tracks.length : (entry.total ?? null)
            })),
            expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000
          }));
        } catch (_) {}
        if (typeof renderSourceGrid === "function") renderSourceGrid();
        if (typeof renderGrid === "function") renderGrid("target");
        if (typeof renderTracks === "function") renderTracks();
        if (typeof highlightTracks === "function") highlightTracks();
        if (typeof markGridHasTrack === "function") markGridHasTrack();
      } catch (err) {
        if (typeof setBootPlaylistProgress === "function") setBootPlaylistProgress(23, 23);
        console.warn("[boot] sync error:", err.message);
      }
    }).catch(() => {});
  }

  const toolsBtn = document.createElement("button");
  toolsBtn.type = "button";
  toolsBtn.className = "outline-btn-trtry";
  toolsBtn.style.position = "relative";
  toolsBtn.style.paddingRight = "24px";
  toolsBtn.innerHTML = '<i class="fa-solid fa-toolbox"></i><span> Tools</span>';
  toolsBtn.dataset.tool = "tools";

  const hierarchyBadge = document.createElement("span");
  hierarchyBadge.className = "tools-hierarchy-badge";
  hierarchyBadge.setAttribute("role", "button");
  hierarchyBadge.title = "Toggle hierarchy cascade";
  hierarchyBadge.innerHTML = '<i class="fa-solid fa-sitemap"></i>';
  hierarchyBadge.addEventListener("pointerdown", ev => {
    ev.stopPropagation();
  });
  hierarchyBadge.addEventListener("pointerup", ev => {
    ev.stopPropagation();
  });
  hierarchyBadge.addEventListener("click", ev => {
    ev.stopPropagation();
    setHierarchyOn(!hierarchyOn());
    syncHierarchyUI();
    setFeedback(hierarchyOn() ? "cascade ON" : "cascade OFF", false);
  });
  toolsBtn.appendChild(hierarchyBadge);

  const paintTools = () => toolsBtn.classList.toggle("active", !toolsCollapsed);
  paintTools();
  toolsBtn.addEventListener("click", () => {
    toolsCollapsed = !toolsCollapsed;
    localStorage.setItem("sp_tools_collapsed", toolsCollapsed ? "1" : "0");
    renderToolsGrid();
    paintTools();
  });
  songsRow.appendChild(toolsBtn);
  renderToolsGrid();
  paintToolsBadge();

  const pipBtn = document.createElement("button");
  pipBtn.type = "button";
  pipBtn.id = "pip-mode-btn";
  pipBtn.className = "outline-btn";
  pipBtn.innerHTML = '<i class="fa-solid fa-picture-in-picture"></i><span>PiP</span>';

  pipBtn.addEventListener("click", () => {
    if (typeof togglePipMode === "function") togglePipMode();
  });
  songsRow.appendChild(pipBtn);

  const playModeBtn = document.createElement("button");
  playModeBtn.type = "button";
  playModeBtn.id = "play-mode-btn";
  playModeBtn.className = "outline-btn-scndry pc-only-play-mode";
  playModeBtn.innerHTML = '<i class="fa-solid fa-desktop"></i><span>Player Mode</span>';
  playModeBtn.title = "Player Mode";
  playModeBtn.style.display = window.matchMedia("(min-width: 641px)").matches ? "" : "none";
  playModeBtn.addEventListener("click", () => {
    if (typeof setPlayModeState === "function") setPlayModeState(true);
  });
  songsRow.appendChild(playModeBtn);

  window.addEventListener("resize", () => {
    const isDesktop = window.matchMedia("(min-width: 641px)").matches;
    playModeBtn.style.display = isDesktop ? "" : "none";
    if (!isDesktop && document.documentElement.classList.contains("pc-play-mode") && typeof setPlayModeState === "function") {
      setPlayModeState(false);
    }
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.documentElement.classList.contains("pc-play-mode") && typeof setPlayModeState === "function") {
      setPlayModeState(false);
    }
  });

  toolbar.remove();

  const sourceContainer = document.createElement("div");
  sourceContainer.id = "source-container";
  sourceContainer.style.display = "none";
  sourceContainer.appendChild(buildSourcesBar());
  el.source.parentElement.insertBefore(sourceContainer, el.source);

  paintTargetBar = buildTargetBar();
  paintTargetBar();
  for (const node of document.querySelectorAll("label, h2, h3, h4, p")) {
    if (node.closest("#app-header")) continue;
    if (node.textContent.trim() === "Source" || node.textContent.trim() === "Add current track") node.style.display = "none";
  }

  const bar = el.progress.parentElement || el.progress;
  bar.style.cursor = "pointer";
  bar.addEventListener("click", async e => {
    if (!currentTrack) return;
    const rect = bar.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const duration = currentTrack.durationMs || (lastState && lastState.duration) || 1;
    const targetMs = Math.floor(fraction * duration);
    if (OFFLINE) {
      applyOfflineSimulatedState(lastState ? lastState.paused : false, targetMs);
      return;
    }
    if (!player) return;
    await player.seek(targetMs);
  });
  try {
    readCache();
    hydrateRatingListsState();

    const savedHue = localStorage.getItem("sp_theme_hue");
    if (savedHue !== null) {
      applyHue(Number(savedHue));
    }

    if (OFFLINE) {
      await startOfflineSession();
      const container = document.getElementById("source-container");
      if (container) container.style.display = "block";
      return;
    }
    document.addEventListener("visibilitychange", async () => {
      if (document.visibilityState !== "visible") return;
      if (pendingQueue.length && apiHoldUntil() <= Date.now()) {
        replayPending();
      } else {
        schedulePendingReplay();
      }
      try {
        await reconcileDevice();
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    document.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        undoLastHide();
      }
    });
    document.addEventListener("click", e => {
      const panel = document.getElementById("versions-panel");
      if (!panel) return;
      if (panel.contains(e.target)) return;
      if (e.target.closest("#np-versions-btn")) return;
      closeVersionsPanel();
    });
    let token = null;
    try {
      token = await handleCallback();
    } catch (err) {
      showAuth(err.message);
      return;
    }
    if (!token) token = await getToken();
    if (!token) {
      showAuth("Log in with your Client ID");
      return;
    }
    await startSession(token);
    syncAlbumColorsFromWix(token);
    hydrateRatingListsState();
    const savedPlaySrc = localStorage.getItem("sp_playback_source") || "";
    if (savedPlaySrc && (PLAYLISTS[savedPlaySrc] || cache[savedPlaySrc] || getRatingListEntry(savedPlaySrc))) {
      localStorage.setItem("sp_source", savedPlaySrc);
      if (typeof selectSource === "function") {
        selectSource(savedPlaySrc, false, false);
      } else if (typeof loadSource === "function") {
        loadSource(savedPlaySrc);
      }
      setPlaybackSource(savedPlaySrc);
    }
    const savedUri = localStorage.getItem("sp_last_track_uri") || "";
    if (savedUri) {
      const orderedLists = savedPlaySrc ? [savedPlaySrc, ...Object.keys(cache)] : Object.keys(cache);
      for (const listName of orderedLists) {
        const entry = getRatingListEntry(listName) || cache[listName];
        const hit = entry && Array.isArray(entry.tracks) ? entry.tracks.find(t => t && t.uri === savedUri) : null;
        if (hit) {
          currentTrack = hit;
          updatePlayerBar(currentTrack);
          if (shuffleOn && typeof resetShuffleQueue === "function") {
            resetShuffleQueue(getPlaybackSource(), currentTrack.uri);
          }
          renderTracks();
          highlightTracks();
          syncQueueViews();
          break;
        }
      }
    }
  } catch (err) {
    localStorage.removeItem("sp_token");
    showAuth(err.message);
  }
}

boot();
