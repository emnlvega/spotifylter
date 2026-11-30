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

function enqueueNext(track) {
  if (!track || !track.uri) return;
  manualQueue = manualQueue.filter(t => t.uri !== track.uri);
  manualQueue.unshift(track);
  refreshNpPanel();
  setFeedback("added to queue: " + track.name, false);
}

async function playFromManualQueue(hide) {
  const name = sourceName();
  const original = currentTrack;
  if (hide !== false && original && !playAll) {
    setHidden(name, original.uri, true);
    lastAutoHidden = { playlistName: name, track: original };
  }
  const token = !OFFLINE ? await getToken() : "";
  while (manualQueue.length) {
    const candidate = manualQueue.shift();
    try {
      currentTrack = candidate;
      updatePlayerBar(candidate);
      await playFromGesture(candidate, token);
      renderTracks();
      highlightTracks();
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
      currentTrack = original;
      updatePlayerBar(original);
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
    if (attempt < 3 && (res.status >= 500 || res.status === 429)) {
      await new Promise(r => setTimeout(r, 500 * attempt));
      return playTrack(trackUri, token, positionMs, attempt + 1);
    }
    throw new Error("ERROR play " + res.status);
  }
}

function previewPosition(durationMs, part) {
  const positions = {
    A: durationMs * 0.20,
    B: durationMs * 0.35,
    C: durationMs * 0.50,
    D: durationMs * 0.65,
    E: durationMs * 0.80
  };
  return Math.floor(positions[part] || 0);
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

function updatePlayerBar(track) {
  if (!track) return;
  el.title.textContent = track.name;
  el.artists.textContent = track.artists || "";
  bindImg(el.art, track.image);
  el.time.textContent = "0:00 / " + formatMs(track.durationMs);
  paintPlayingFromLabel();
  paintVersionsButton();
  paintRatingPill();
  resetPresets();
  if (typeof syncPipState === "function") syncPipState();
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
  shuffleQueue = playableTracks(name)
    .filter(t => t.uri !== exclude)
    .map(t => t.uri)
    .sort(() => Math.random() - 0.5);
  shuffleHistory = exclude ? [exclude] : [];
  shufflePos = shuffleHistory.length - 1;
}

async function playNextShuffled(hide) {
  if (manualQueue.length) return playFromManualQueue(hide);
  const name = getPlaybackSource();
  const tracks = playableTracks(name);
  if (!tracks.length) return;
  const original = currentTrack;
  if (hide !== false && original && !playAll) {
    setHidden(name, original.uri, true);
    lastAutoHidden = { playlistName: name, track: original };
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
        updatePlayerBar(track);
        await playFromGesture(track, token);
        renderTracks();
        highlightTracks();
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
      const pool = playableTracks(name).filter(t => !original || t.uri !== original.uri);
      shuffleQueue = pool.map(t => t.uri).sort(() => Math.random() - 0.5);
    }
    if (!shuffleQueue.length) break;
    const uri = shuffleQueue.shift();
    if (tried.has(uri)) continue;
    tried.add(uri);
    const track = tracks.find(t => t.uri === uri);
    if (!track) continue;
    try {
      currentTrack = track;
      if (shuffleHistory[shufflePos] !== track.uri) {
        shuffleHistory = shuffleHistory.slice(0, shufflePos + 1);
        shuffleHistory.push(track.uri);
        shufflePos = shuffleHistory.length - 1;
      }
      updatePlayerBar(track);
      await playFromGesture(track, token);
      renderTracks();
      highlightTracks();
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
  if (hide !== false && original && !playAll) setHidden(name, original.uri, false);
  updatePlayerBar(original);
  renderTracks();
  setFeedback("ERROR no playable track", true);
}

function isUnplayable(err) {
  return /ERROR play (400|403|404)/.test(String(err && err.message || ""));
}

async function playAdjacent(dir, hide) {
  const now = Date.now();
  if (now - _lastPlayAdjacentTime < 400) return;
  _lastPlayAdjacentTime = now;

  changedPlayingNow();
  if (dir === 1 && manualQueue.length) return playFromManualQueue(hide);
  if (shuffleOn && dir === 1) return playNextShuffled(hide);
  if (shuffleOn && dir === -1 && shufflePos > 0) {
    const name = getPlaybackSource();
    const tracks = playableTracks(name);
    const original = currentTrack;
    const token = !OFFLINE ? await getToken() : "";
    while (shufflePos > 0) {
      shufflePos--;
      const prevUri = shuffleHistory[shufflePos];
      const prevTrack = tracks.find(t => t.uri === prevUri);
      if (!prevTrack) continue;
      try {
        currentTrack = prevTrack;
        updatePlayerBar(prevTrack);
        await playFromGesture(prevTrack, token);
        renderTracks();
        highlightTracks();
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
  const shouldHide = dir === 1 && hide !== false && !playAll && !isSpotifyLocalTrack(original.uri);
  const playableList = allTracks.filter(t => isPlayableTrack(name, t) || sameRecording(t, original));
  if (!playableList.length) {
    currentTrack = original;
    updatePlayerBar(original);
    renderTracks();
    setFeedback("ERROR no playable track", true);
    return;
  }

  let idx = playableList.findIndex(t => sameRecording(t, original));
  if (idx === -1) idx = 0;

  let candidate = null;
  for (let step = 1; step <= playableList.length; step++) {
    const nextIdx = (idx + dir * step + playableList.length * 2) % playableList.length;
    const nextTrack = playableList[nextIdx];
    if (nextTrack && isPlayableTrack(name, nextTrack) && !sameRecording(nextTrack, original)) {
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
    updatePlayerBar(candidate);
    await playFromGesture(candidate, token);
    renderTracks();
    highlightTracks();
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
}

function activePresetAt(ms, durationMs) {
  if (!durationMs || durationMs <= 0) return "A";
  const p = ms / durationMs;
  if (p >= 0.80) return "E";
  if (p >= 0.65) return "D";
  if (p >= 0.50) return "C";
  if (p >= 0.35) return "B";
  return "A";
}

function paintPresetsFromPosition(ms, durationMs) {
  if (!presetTracking) return;
  const active = activePresetAt(ms, durationMs);
  if (active === lastPaintedPreset) return;
  lastPaintedPreset = active;
  document.querySelectorAll("#player-view .np-preset").forEach(b => {
    b.classList.toggle("active", b.dataset.preset === active);
  });
}

function resetPresets() {
  presetTracking = false;
  lastPaintedPreset = null;
  document.querySelectorAll("#player-view .np-preset").forEach(b => b.classList.remove("active"));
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

function queueUpcoming(count) {
  count = count || 8;
  const out = [];
  const name = getPlaybackSource();

  for (const t of manualQueue) {
    if (!isPlayableTrack(name, t)) continue;
    if (!out.some(o => o.uri === t.uri)) out.push(t);
    if (out.length >= count) return out;
  }

  if (shuffleOn) {
    const tracks = playableTracks(name);
    const byUri = new Map(tracks.map(t => [t.uri, t]));
    for (let i = shufflePos + 1; i < shuffleHistory.length && out.length < count; i++) {
      const t = byUri.get(shuffleHistory[i]);
      if (t && isPlayableTrack(name, t) && !out.some(o => o.uri === t.uri)) out.push(t);
    }
    for (const uri of shuffleQueue) {
      const t = byUri.get(uri);
      if (t && isPlayableTrack(name, t) && !out.some(o => o.uri === t.uri)) out.push(t);
      if (out.length >= count) break;
    }
    return out;
  }

  const tracks = queueTracks(name).filter(t => isPlayableTrack(name, t));
  if (!tracks.length) return out;

  const curUri = currentTrack ? currentTrack.uri : "";
  let idx = -1;
  if (_trackIndexCache.name === name && _trackIndexCache.uri === curUri && _trackIndexCache.index !== -1) {
    idx = tracks.findIndex(t => sameRecording(t, currentTrack));
    if (idx === -1) idx = 0;
  } else {
    idx = currentTrack ? tracks.findIndex(t => sameRecording(t, currentTrack)) : 0;
    if (idx === -1) idx = 0;
    _trackIndexCache = { name, uri: curUri, index: idx };
  }

  for (let i = 1; out.length < count && i <= tracks.length; i++) {
    const next = tracks[(idx + i) % tracks.length];
    if (next && !out.some(o => o.uri === next.uri)) out.push(next);
  }
  return out;
}

function removeFromQueue(track) {
  if (!track || !track.uri) return;
  const idx = manualQueue.findIndex(t => t.uri === track.uri);
  if (idx !== -1) {
    manualQueue.splice(idx, 1);
  } else if (shuffleOn) {
    shuffleQueue = shuffleQueue.filter(u => u !== track.uri);
  } else {
    const upcoming = queueUpcoming(8);
    const qIdx = upcoming.findIndex(t => t.uri === track.uri);
    if (qIdx !== -1) {
      manualQueue = upcoming.slice(qIdx + 1);
    }
  }
  refreshNpPanel();
  setFeedback("removed from queue: " + track.name, false);
}

function attachTrackTouchHold(card, track) {
  return;
}

function attachQueueDrag(card, track, list) {
  card.addEventListener("pointerdown", ev => {
    if (ev.button !== 0 || ev.target.closest(".np-tile-btn")) return;
    ev.preventDefault();
    const startX = ev.clientX;
    const startY = ev.clientY;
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

      const orderedUris = [...list.querySelectorAll(".track")].map(el => el.dataset.uri).filter(Boolean);
      const byUri = new Map(queueUpcoming(8).map(t => [t.uri, t]));
      const nextManual = orderedUris.map(u => byUri.get(u)).filter(Boolean);
      const remainder = manualQueue.filter(t => !orderedUris.includes(t.uri));
      manualQueue = [...nextManual, ...remainder];
      refreshNpPanel();
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  });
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
  const getPresetRanges = () => {
    const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
    return [
      { key: "A", preset: "A", start: 0.0, end: 0.20, seekMs: typeof previewPosition === "function" ? previewPosition(dur, "A") : Math.floor(dur * 0.20) },
      { key: "A", preset: "B", start: 0.20, end: 0.35, seekMs: typeof previewPosition === "function" ? previewPosition(dur, "B") : Math.floor(dur * 0.20) },
      { key: "B", preset: "C", start: 0.35, end: 0.50, seekMs: typeof previewPosition === "function" ? previewPosition(dur, "C") : Math.floor(dur * 0.35) },
      { key: "C", preset: "D", start: 0.50, end: 0.65, seekMs: typeof previewPosition === "function" ? previewPosition(dur, "D") : Math.floor(dur * 0.50) },
      { key: "D", preset: "E", start: 0.65, end: 0.80, seekMs: typeof previewPosition === "function" ? previewPosition(dur, "E") : Math.floor(dur * 0.65) },
      { key: "E", preset: "E", start: 0.80, end: 1, seekMs: typeof previewPosition === "function" ? previewPosition(dur, "E") : Math.floor(dur * 0.80) }
    ];
  };
  const findSplitIdxAt = (clientX, ranges) => {
    const rect = splitsLayer.getBoundingClientRect();
    if (!rect.width) return -1;
    let bestIdx = -1;
    let bestDist = 11;
    for (let i = 0; i < ranges.length - 1; i++) {
      const boundaryX = rect.left + rect.width * ranges[i].end;
      const dist = Math.abs(clientX - boundaryX);
      if (dist <= 10 && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  };
  const syncMainProgressSplits = () => {
    const ranges = getPresetRanges();
    const count = ranges.length;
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
    if (splitsLayer.children.length !== count) {
      splitsLayer.innerHTML = "";
      for (let idx = 0; idx < count; idx++) {
        const seg = document.createElement("span");
        seg.className = "pip-preset-seg";
        seg.dataset.idx = String(idx);
        seg.style.position = "relative";
        seg.style.width = ((ranges[idx].end - ranges[idx].start) * 100) + "%";
        splitsLayer.appendChild(seg);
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
    for (let idx = 0; idx < count; idx++) {
      const seg = splitsLayer.children[idx];
      if (!seg) continue;
      const r = ranges[idx];
      seg.style.width = ((r.end - r.start) * 100) + "%";
      const isSegActive = hasTrack && ratio >= r.start + 1 / Math.max(1, progressWrap.clientWidth) && ratio <= r.end;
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
    let hoverActive = false;
    progressWrap._hoverTimeText = null;
    const restoreTimeDisplay = () => {
      hoverActive = false;
      progressWrap._hoverTimeText = null;
      const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 1);
      const pos = lastState
        ? (lastState.paused ? lastState.position : lastState.position + (Date.now() - lastState.timestamp))
        : 0;
      const clamped = Math.min(dur, Math.max(0, pos));
      el.time.textContent = formatMs(clamped) + " / " + formatMs(dur);
    };
    progressWrap.addEventListener("pointermove", ev => {
      const ranges = getPresetRanges();
      const hitIdx = findSplitIdxAt(ev.clientX, ranges);
      progressWrap.style.cursor = hitIdx >= 0 ? "pointer" : "";
      for (let i = 0; i < splitsLayer.children.length; i++) {
        splitsLayer.children[i].classList.toggle("is-hover", i === hitIdx);
      }
      const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 1);
      if (hitIdx >= 0 && ranges[hitIdx]) {
        hoverActive = true;
        const hoverMs = Math.min(dur, Math.max(0, ranges[hitIdx].seekMs));
        const txt = formatMs(hoverMs) + " / " + formatMs(dur);
        progressWrap._hoverTimeText = txt;
        el.time.textContent = txt;
      } else {
        const rect = progressWrap.getBoundingClientRect();
        if (rect.width > 0) {
          hoverActive = true;
          const fraction = Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width));
          const txt = formatMs(Math.floor(fraction * dur)) + " / " + formatMs(dur);
          progressWrap._hoverTimeText = txt;
          el.time.textContent = txt;
        }
      }
    });
    progressWrap.addEventListener("pointerleave", () => {
      progressWrap.style.cursor = "";
      for (let i = 0; i < splitsLayer.children.length; i++) {
        splitsLayer.children[i].classList.remove("is-hover");
      }
      if (hoverActive) restoreTimeDisplay();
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
        const activeDur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 1);
        const targetMs = typeof previewPosition === "function" ? previewPosition(activeDur, item.preset) : item.seekMs;
        presetTracking = true;
        lastPaintedPreset = null;
        if (lastState) {
          lastState.position = targetMs;
          lastState.timestamp = Date.now();
        }
        if (OFFLINE && typeof applyOfflineSimulatedState === "function") {
          paintPresets(item.key);
          applyOfflineSimulatedState(lastState ? lastState.paused : false, targetMs);
        } else if (player && currentTrack) {
          await player.seek(targetMs);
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
      if (lastState) {
        lastState.position = seekMs;
        lastState.timestamp = Date.now();
      }
      await player.seek(seekMs);
      syncMainProgressSplits();
      requestAnimationFrame(syncMainProgressSplits);
      if (typeof syncPipState === "function") syncPipState();
    }, true);
  }
  syncMainProgressSplits();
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
  let artClickTimer = null;
  artWrap.addEventListener("click", ev => {
    if (ev.target.closest("#np-rating-pill")) return;
    clearTimeout(artClickTimer);
    artClickTimer = setTimeout(async () => {
      const playSrc = getPlaybackSource();
      if (playSrc && sourceName() !== playSrc) {
        await selectSource(playSrc, false);
      }
      scrollMainTrackListToCurrent();
    }, 200);
  });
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
  playingFrom.style.cssText = "display:block;flex:0 0 14px;flex-shrink:0;width:100%;height:14px;min-height:14px;line-height:14px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--scndry2);text-align:center;margin:0 0 6px;";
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
  queueBtn.className = "np-shuffle";
  queueBtn.innerHTML = '<i class="fa-solid fa-list-ol"></i>';
  queueBtn.title = "Queue / Recent";
  queueBtn.addEventListener("click", toggleNpPanel);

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

  previewBadge.addEventListener("pointerdown", ev => {
    ev.stopPropagation();
  });
  previewBadge.addEventListener("pointerup", ev => {
    ev.stopPropagation();
  });
  previewBadge.addEventListener("click", ev => {
    ev.stopPropagation();
    showPreviewSettings();
  });
  previewBtn.appendChild(previewBadge);

  let previewClickTimer = null;

  const triggerPreviewWithSettings = () => {
    clearTimeout(previewClickTimer);
    if (previewHoldTimer) {
      clearTimeout(previewHoldTimer);
      previewHoldTimer = null;
    }
    previewLongPressed = false;
    showPreviewSettings();
    if (!previewMode) {
      togglePreviewMode();
    }
  };

  previewBtn.addEventListener("pointerdown", ev => {
    if (ev.target.closest(".np-preview-badge")) return;
  });

  previewBtn.addEventListener("pointerup", ev => {
    if (ev.target.closest(".np-preview-badge")) return;
    clearTimeout(previewClickTimer);
    previewClickTimer = setTimeout(() => {
      togglePreviewMode();
    }, 200);
  });

  previewBtn.addEventListener("pointercancel", () => {
    clearTimeout(previewClickTimer);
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
  volumeBtn.className = "np-shuffle";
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
  const presets = [["A", "1"], ["B", "2"], ["C", "3"], ["D", "4"], ["E", "5"]];
  const presetBtns = {};
  const paintPresets = mode => {
    for (const [p, btn] of Object.entries(presetBtns)) {
      btn.classList.toggle("active", mode ? p === mode : false);
    }
  };
  for (const [part] of presets) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "np-preset";
    b.dataset.preset = part;
    b.textContent = "";
    presetBtns[part] = b;
    b.addEventListener("click", () => {
      if (OFFLINE) {
        presetTracking = false;
        lastPaintedPreset = null;
        paintPresets(part);
        return;
      }
      presetTracking = true;
      lastPaintedPreset = null;
      seekCurrent(part);
    });
    presetPill.appendChild(b);
  }
  paintPresets(null);

  const fwd10 = document.createElement("button");
  fwd10.type = "button";
  fwd10.className = "np-preset-adj np-preset-fwd";
  fwd10.title = "+10 seconds";
  fwd10.addEventListener("click", () => seekRelative(10000));

  seeks.append(back10, presetPill, fwd10);
  paintPresets(null);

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
  controls.append(prev, toggle, filterBtn, rnd, queueBtn, previewBtn, volumeBtn, next);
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
  if (!document.body.dataset.presetHotkeysBound) {
    document.body.dataset.presetHotkeysBound = "1";
    const hotkeyMap = { "1": "A", "2": "B", "3": "C", "4": "D", "5": "E" };
    document.addEventListener("keydown", async ev => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (ev.target && ev.target.isContentEditable)) return;
      const key = ev.key.toLowerCase();
      if (ev.code === "Space" || ev.key === " ") {
        ev.preventDefault();
        toggle.click();
        return;
      }
      if (key === "f") {
        filterBtn.click();
        return;
      }
      if (key === "s") {
        rnd.click();
        return;
      }
      if (key === "q") {
        queueBtn.click();
        return;
      }
      if (key === "p") {
        if (typeof togglePreviewMode === "function") togglePreviewMode();
        return;
      }
      if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
        ev.preventDefault();
        const delta = ev.key === "ArrowUp" ? 0.05 : -0.05;
        const currentVol = Number(localStorage.getItem("sp_volume") ?? vRange.value ?? 0.8);
        const nextVol = Math.min(1, Math.max(0, Number((currentVol + delta).toFixed(2))));
        localStorage.setItem("sp_volume", String(nextVol));
        vRange.value = String(nextVol);
        if (player) player.setVolume(nextVol);
        return;
      }
      if (ev.key === "0" || ev.key === "`" || ev.code === "Backquote") {
        presetTracking = true;
        lastPaintedPreset = null;
        if (lastState) {
          lastState.position = 0;
          lastState.timestamp = Date.now();
        }
        if (OFFLINE && typeof applyOfflineSimulatedState === "function") {
          paintPresets(null);
          applyOfflineSimulatedState(lastState ? lastState.paused : false, 0);
        } else if (player && currentTrack) {
          await player.seek(0);
        }
        syncMainProgressSplits();
        if (typeof syncPipState === "function") syncPipState();
        return;
      }
      const part = hotkeyMap[ev.key];
      if (!part) return;
      presetTracking = true;
      lastPaintedPreset = null;
      if (OFFLINE) {
        paintPresets(part);
        const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
        const targetMs = typeof previewPosition === "function" ? previewPosition(dur, part) : 0;
        if (lastState) {
          lastState.position = targetMs;
          lastState.timestamp = Date.now();
        }
        if (typeof applyOfflineSimulatedState === "function") {
          applyOfflineSimulatedState(lastState ? lastState.paused : false, targetMs);
        }
      } else if (typeof seekCurrent === "function") {
        seekCurrent(part);
      }
      syncMainProgressSplits();
      if (typeof syncPipState === "function") syncPipState();
    });
  }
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
    const hoverText = el && el.progress && el.progress.parentElement && el.progress.parentElement._hoverTimeText;
    el.time.textContent = hoverText || (curStr + " / " + totStr);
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
  const defaultSource = SOURCE_CANDIDATES.includes(sourceName()) ? sourceName() : SOURCE_CANDIDATES[0];
  localStorage.setItem(SOURCE_KEY, defaultSource);
  if (!playbackSourceName) {
    setPlaybackSource(defaultSource);
  }
  const activeEntry = getRatingListEntry(defaultSource) || cache[defaultSource];
  if (!currentTrack && activeEntry && activeEntry.tracks && activeEntry.tracks.length) {
    const firstPlayable = activeEntry.tracks.find(t =>
      !isSpotifyLocalTrack(t) && (playAll || !isHidden(defaultSource, t.uri))
    );
    if (firstPlayable) {
      currentTrack = firstPlayable;
      updatePlayerBar(currentTrack);
      applyAdaptiveColor(currentTrack);
    }
  }
  ensureOfflineSimState();
  startOfflineSimLoop();
  tickOfflineSimulation();
  renderGrid();
  renderSourceGrid();
  renderTracks();
  highlightTracks();
  paintVersionsButton();
  const sourcesLabel = document.getElementById("sources-label");
  if (sourcesLabel) sourcesLabel.textContent = sourceName();
  setStatus("OFFLINE - Ready");
}

async function playFirstInSource() {
  const name = sourceName();
  setPlaybackSource(name);
  changedPlayingNow();
  const tracks = queueTracks(name);
  const candidate = playAll
    ? tracks[0]
    : (tracks.find(t => !isHidden(name, t.uri)) || tracks[0]);
  if (!candidate) {
    setFeedback("ERROR no tracks", true);
    return;
  }
  try {
    const token = !OFFLINE ? await getToken() : "";
    currentTrack = candidate;
    await playFromGesture(candidate, token);
    updatePlayerBar(candidate);
    renderTracks();
    highlightTracks();
    markGridHasTrack();
  } catch (err) {
    setFeedback(err.message, true);
  }
}
