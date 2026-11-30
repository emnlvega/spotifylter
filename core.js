function createSongsPanelDock() {
  return;
}

function createSongsPanelDockd() {
  const panel = document.querySelector(".songs-panel");
  if (!panel || document.getElementById("songs-panel-dock")) return;

  const anchor = document.createElement("div");
  anchor.id = "songs-panel-anchor";
  panel.parentElement.insertBefore(anchor, panel);

  const dock = document.createElement("div");
  dock.id = "songs-panel-dock";
  dock.style.display = "none";
  anchor.parentElement.insertBefore(dock, anchor.nextSibling);

  let pinned = false;
  let lastHeight = 0;

  const updateDockState = () => {
    const rect = pinned
      ? dock.getBoundingClientRect()
      : panel.getBoundingClientRect();

    if (!pinned && (rect.bottom < 0 || rect.top > window.innerHeight)) {
      if (npPanel) toggleNpPanel();
      lastHeight = panel.offsetHeight || lastHeight;
      dock.style.width = rect.width + "px";
      dock.style.height = lastHeight + "px";
      dock.style.display = "block";
      panel.classList.add("pinned");
      pinned = true;
    } else if (pinned && rect.top <= window.innerHeight && rect.bottom >= 0) {
      panel.classList.remove("pinned");
      dock.style.display = "none";
      pinned = false;
    }
  };

  window.addEventListener("scroll", updateDockState, { passive: true });
  window.addEventListener("resize", updateDockState, { passive: true });
}

function formatMs(ms) {
  const num = Number(ms);
  const safeMs = Number.isFinite(num) && num > 0 ? num : 0;
  const s = Math.max(0, Math.floor(safeMs / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function bindImg(node, url) {
  node.src = url || PLACEHOLDER;
  node.onerror = () => {
    node.onerror = null;
    node.src = PLACEHOLDER;
  };
}

function readMeCache() {
  const raw = localStorage.getItem(ME_KEY);
  if (!raw) return null;
  try {
    const c = JSON.parse(raw);
    if (!c || Date.now() > c.expiresAt) return null;
    return c;
  } catch (_) {
    return null;
  }
}

function writeMeCache(me) {
  localStorage.setItem(ME_KEY, JSON.stringify({
    id: me.id,
    display_name: me.display_name,
    expiresAt: Date.now() + ME_TTL
  }));
}

function readPlaylistsCache() {
  const raw = localStorage.getItem(PLAYLISTS_CACHE_KEY);
  if (!raw) return null;
  try {
    const c = JSON.parse(raw);
    if (!c || Date.now() > c.expiresAt || !Array.isArray(c.items)) return null;
    return c.items;
  } catch (_) {
    return null;
  }
}

function writePlaylistsCache(items) {
  localStorage.setItem(PLAYLISTS_CACHE_KEY, JSON.stringify({
    items,
    expiresAt: Date.now() + PLAYLISTS_TTL
  }));
}

function clearPlaylistsCache() {
  localStorage.removeItem(PLAYLISTS_CACHE_KEY);
}

function readCache() {
  const raw = localStorage.getItem(CACHE_KEY);
  cache = raw ? JSON.parse(raw) : {};
  return cache;
}

function writeCache() {
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
}

async function spFetch(url, token, attempt = 1) {
  const res = await fetch(url, {
    cache: "no-store",
    headers: { Authorization: "Bearer " + token }
  });
  if (res.status === 429) {
    let body = null;
    try {
      body = await res.clone().json();
    } catch (_) { /* not json */ }
    if (body && body.error && body.error.reason === "QUOTA_EXCEEDED") {
      setStatus("ERROR quota exceeded — stop and wait");
      return res;
    }
    if (attempt > 4) return res;
    const retryAfter = Number(res.headers.get("Retry-After"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0
      ? retryAfter * 1000
      : 1000 * Math.pow(2, attempt - 1);
    await new Promise(r => setTimeout(r, wait));
    return spFetch(url, token, attempt + 1);
  }
  if (res.status >= 500 && attempt <= 4) {
    await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1)));
    return spFetch(url, token, attempt + 1);
  }
  return res;
}

function resolveTargets(selected) {
  const targets = new Set([selected]);
  const stack = [selected];
  while (stack.length) {
    const node = stack.pop();
    for (const next of (RULES[node] || [])) {
      if (!targets.has(next)) {
        targets.add(next);
        stack.push(next);
      }
    }
  }
  return [...targets];
}

async function saveToLibrary(track, token, attempt = 1) {
  const params = new URLSearchParams({ uris: track.uri });
  const res = await fetch("https://api.spotify.com/v1/me/library?" + params.toString(), {
    method: "PUT",
    headers: { Authorization: "Bearer " + token }
  });
  if (!res.ok) {
    if (attempt < 2 && (res.status >= 500 || res.status === 429)) {
      await new Promise(r => setTimeout(r, 800 * attempt));
      return saveToLibrary(track, token, attempt + 1);
    }
    throw new Error("ERROR library " + res.status);
  }
}

async function addTrack(track, selectedName, token) {
  const entry = cache[selectedName];
  if (entry && entry.tracks && entry.tracks.some(t => sameRecording(t, track))) return 0;
  const playlistId = PLAYLISTS[selectedName].id;

  if (apiHoldUntil() > Date.now()) {
    await queuePending({ playlistId, trackUri: track.uri, action: "add", track }, token);
    applyPendingLocally(selectedName, track, "add");
    return 1;
  }

  const res = await fetch("https://api.spotify.com/v1/playlists/" + playlistId + "/items", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ uris: [track.uri] })
  });

  if (res.status === 429) {
    const ra = Number(res.headers.get("Retry-After"));
    if (Number.isFinite(ra) && ra > 0) apiHoldSet(ra);
    await queuePending({ playlistId, trackUri: track.uri, action: "add", track }, token);
    applyPendingLocally(selectedName, track, "add");
    return 1;
  }

  if (!res.ok) throw new Error("ERROR add " + selectedName + " " + res.status);

  if (!cache[selectedName]) {
    cache[selectedName] = {
      id: playlistId,
      label: selectedName,
      image: PLAYLISTS[selectedName].image || null,
      loadedAt: Date.now(),
      tracks: [],
      partial: true
    };
  }
  if (!cache[selectedName].tracks) cache[selectedName].tracks = [];
  cache[selectedName].tracks.push(track);
  cache[selectedName].loadedAt = Date.now();
  writeCache();
  pushOp({ playlistId, trackUri: track.uri, action: "add", track }).catch(err => setFeedback(err.message, true));
  return 1;
}

function isSpotifyLocalTrack(trackOrUri) {
  const uri = typeof trackOrUri === "string"
    ? trackOrUri
    : (trackOrUri && trackOrUri.uri) || "";
  return uri.startsWith("spotify:local:") || uri.includes("/local/");
}

async function removeTrack(track, name, token) {
  const id = PLAYLISTS[name] && PLAYLISTS[name].id;
  if (!id) throw new Error("ERROR no playlist id");
  const entry = cache[name];
  const stored = entry && entry.tracks ? entry.tracks.find(t => sameRecording(t, track)) : null;
  const uri = stored ? stored.uri : track.uri;

  if (apiHoldUntil() > Date.now()) {
    await queuePending({ playlistId: id, trackUri: uri, action: "remove", track }, token);
    applyPendingLocally(name, track, "remove");
    return;
  }

  const res = await fetch("https://api.spotify.com/v1/playlists/" + id + "/items", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ uri }] })
  });

  if (res.status === 429) {
    const ra = Number(res.headers.get("Retry-After"));
    if (Number.isFinite(ra) && ra > 0) apiHoldSet(ra);
    await queuePending({ playlistId: id, trackUri: uri, action: "remove", track }, token);
    applyPendingLocally(name, track, "remove");
    return;
  }

  if (!res.ok && res.status !== 200 && res.status !== 404) {
    throw new Error("ERROR remove " + name + " " + res.status);
  }

  if (entry && entry.tracks) {
    entry.tracks = entry.tracks.filter(t => !sameRecording(t, track));
    entry.loadedAt = Date.now();
    writeCache();
  }
  pushOp({ playlistId: id, trackUri: uri, action: "remove" }).catch(err => setFeedback(err.message, true));
}

async function onAdd(name, btn) {
  if (!currentTrack) {
    setFeedback("ERROR no current track", true);
    return;
  }

  const track = currentTrack;
  const cascading = hierarchyOn();
  const targets = cascading ? [name, ...resolveHierarchy(name)] : [name];
  const entry = cache[name];
  const already = entry && entry.tracks && entry.tracks.some(t => sameRecording(t, track));
  let resumeAfter = false;
  let playback = null;

  btn.classList.add("pending");

  try {
    const token = await getToken();

    const stateFresh = lastState && lastState.timestamp && (Date.now() - lastState.timestamp < 15000);
    if (cascading && !already) {
      playback = stateFresh && lastState.device
        ? { paused: Boolean(lastState.paused), device: lastState.device }
        : await fetchPlaybackState(token);

      if (playback && !playback.paused && playback.device && playback.device.id) {
        const pauseRes = await fetch(
          "https://api.spotify.com/v1/me/player/pause?device_id=" + encodeURIComponent(playback.device.id),
          {
            method: "PUT",
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        resumeAfter = pauseRes.ok || pauseRes.status === 204;
      }
    }

    btn.classList.remove("pending");

    if (already) {
      await removeTrack(track, name, token);
      setFeedback("removed from " + name, false);
      renderTracks();
      highlightTracks();
    } else {
      let totalAdded = 0;
      const errors = [];

      for (const target of targets) {
        try {
          totalAdded += await addTrack(track, target, token);
        } catch (err) {
          errors.push(target + ": " + err.message);
        }
      }

      if (errors.length) {
        setFeedback("partial " + errors.join(" · "), true);
      } else if (targets.length === 1) {
        setFeedback(totalAdded ? "added to " + name : "already in " + name, false);
      } else {
        setFeedback("added to " + totalAdded + " of " + targets.length + " playlists", false);
      }

      if (totalAdded && apiHoldUntil() <= Date.now()) {
        try {
          await saveToLibrary(track, token);
        } catch (_) {}
      }

      btn.classList.add("ok");
      setTimeout(() => btn.classList.remove("ok"), 1200);
    }

    renderGrid();
  } catch (err) {
    btn.classList.remove("pending");
    btn.classList.add("err");
    setFeedback(err.message, true);
  } finally {
    if (resumeAfter && playback && playback.device && playback.device.id) {
      try {
        await fetch(
          "https://api.spotify.com/v1/me/player/play?device_id=" + encodeURIComponent(playback.device.id),
          {
            method: "PUT",
            headers: { Authorization: `Bearer ${await getToken()}` }
          }
        );
      } catch (_) {}
    }
  }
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
    const hoverText = el.progress && el.progress.parentElement && el.progress.parentElement._hoverTimeText;
    el.time.textContent = hoverText || (formatMs(clamped) + " / " + formatMs(dur));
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

function parseTrackIds(text) {
  const ids = [];
  for (const line of text.split(/\s+/)) {
    const m = line.match(/(?:track[/:])([0-9A-Za-z]{22})/) || line.match(/^([0-9A-Za-z]{22})$/);
    if (m) ids.push(m[1]);
  }
  return [...new Set(ids)];
}

async function openManualPlaylist(token) {
  const overlay = document.createElement("div");
  overlay.style.cssText = "position:fixed;inset:0;background:rgba(10,13,18,0.8);display:flex;align-items:center;justify-content:center;z-index:1000;";
  const box = document.createElement("div");
  box.style.cssText = "background:var(--surface);padding:20px;border-radius:var(--r-md);width:min(520px,90vw);display:flex;flex-direction:column;gap:12px;border:1px solid var(--line);box-shadow:0 8px 24px rgba(0,0,0,0.5);color:var(--text);";
  const title = document.createElement("p");
  title.textContent = "Paste Spotify track links";
  title.style.cssText = "margin:0;font-weight:600;color:var(--text);font-size:16px;";
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = "Playlist name";
  nameInput.value = "Manual " + new Date().toISOString().slice(0, 10);
  nameInput.style.cssText = "width:100%;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:var(--r-sm);padding:8px;font-size:13px;outline:none;box-sizing:border-box;";
  const localRow = document.createElement("label");
  localRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--bg);border:1px solid var(--line);border-radius:var(--r-sm);font-size:13px;font-weight:600;cursor:pointer;";
  const localText = document.createElement("span");
  localText.textContent = "Local playlist";
  let isLocal = false;
  const localToggle = document.createElement("button");
  localToggle.type = "button";
  localToggle.className = "skip-toggle";
  const paintLocalToggle = () => {
    localToggle.classList.toggle("on", isLocal);
    localToggle.innerHTML = isLocal
      ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>'
      : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';
  };
  paintLocalToggle();
  localToggle.addEventListener("click", ev => {
    ev.preventDefault();
    isLocal = !isLocal;
    paintLocalToggle();
  });
  localRow.append(localText, localToggle);
  const area = document.createElement("textarea");
  area.rows = 10;
  area.style.cssText = "width:100%;resize:vertical;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:var(--r-sm);padding:8px;font-family:monospace;font-size:12px;outline:none;box-sizing:border-box;";
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:10px;justify-content:flex-end;";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  cancel.style.cssText = "background:var(--surface-2);color:var(--text);border:1px solid var(--line);padding:8px 16px;border-radius:var(--r-sm);font-size:13px;font-weight:500;cursor:pointer;";
  const create = document.createElement("button");
  create.type = "button";
  create.textContent = "Create";
  create.style.cssText = "background:var(--accent);color:var(--blackG);border:none;padding:8px 16px;border-radius:var(--r-sm);font-size:13px;font-weight:700;cursor:pointer;";
  row.append(cancel, create);
  box.append(title, nameInput, localRow, area, row);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  cancel.addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", e => { if (e.target === overlay) overlay.remove(); });
  create.addEventListener("click", async () => {
    const ids = parseTrackIds(area.value);
    if (!ids.length) {
      setFeedback("ERROR no tracks", true);
      return;
    }
    create.disabled = true;
    create.textContent = "…";
    const withTimeout = (promise, ms, label) => Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("ERROR timeout " + label)), ms))
    ]);
    try {
      const baseName = nameInput.value.trim() || ("Manual " + new Date().toISOString().slice(0, 10));
      const activeToken = token || (typeof getToken === "function" ? await withTimeout(getToken(), 8000, "getToken") : "");
      if (isLocal) {
        const name = "local: " + baseName;
        const playlistId = "local_" + Date.now();
        const tracks = await withTimeout(resolveTracksByIds(ids, activeToken), 15000, "resolveTracksByIds");
        const trackIds = [];
        for (const t of tracks) {
          if (!t) continue;
          const sid = typeof ensureTrackSpotifylterId === "function"
            ? await withTimeout(ensureTrackSpotifylterId(t, activeToken), 15000, "ensureTrackSpotifylterId")
            : t.spotifylterId;
          const numId = Number(sid || t.spotifylterId || 0);
          if (numId > 0) {
            t.spotifylterId = numId;
            trackIds.push(numId);
          }
        }
        if (activeToken && typeof pushTracksMetadataToWix === "function" && (!metaSyncJob || !metaSyncJob.running)) {
          await withTimeout(pushTracksMetadataToWix(activeToken), 30000, "pushTracksMetadataToWix");
        }
        const image = (tracks.find(t => t.image) || {}).image || null;
        PLAYLISTS[name] = { id: playlistId, label: name, image, local: true };
        if (!SOURCE_CANDIDATES.includes(name)) SOURCE_CANDIDATES.push(name);
        cache[name] = {
          id: playlistId,
          label: name,
          image,
          loadedAt: Date.now(),
          total: tracks.length,
          tracks,
          trackIds,
          local: true
        };
        writeCache();
        if (activeToken) {
          const wixRes = await withTimeout(fetch(SPOT_PLAYLISTS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accessToken: activeToken,
              playlistId,
              label: name,
              image,
              isLocal: true,
              trackIds
            })
          }), 15000, "SPOT_PLAYLISTS_URL");
          if (!wixRes.ok) throw new Error("ERROR wix save " + wixRes.status);
          const wixJson = await wixRes.json().catch(() => ({}));
          if (wixJson.error) throw new Error("ERROR wix save " + wixJson.error);
        }
        clearPlaylistsCache();
        localStorage.setItem(SOURCE_KEY, name);
        renderSourceGrid();
        renderTracks();
        overlay.remove();
        setFeedback("created " + name, false);
        return;
      }
      const plRes = await fetch("https://api.spotify.com/v1/me/playlists", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: baseName, public: false, description: "Pasted track links" })
      });
      if (!plRes.ok) throw new Error("ERROR create " + plRes.status);
      const pl = await plRes.json();
      const uris = ids.map(id => "spotify:track:" + id);
      for (let i = 0; i < uris.length; i += 100) {
        const addRes = await fetch(`https://api.spotify.com/v1/playlists/${pl.id}/items`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ uris: uris.slice(i, i + 100) })
        });
        if (!addRes.ok) throw new Error("ERROR add " + addRes.status);
      }
      PLAYLISTS[baseName] = { id: pl.id, label: baseName, image: null };
      SOURCE_CANDIDATES.push(baseName);
      await loadPlaylist(baseName, token);
      const loadedTracks = (cache[baseName] && cache[baseName].tracks) || [];
      for (const t of loadedTracks) {
        if (!t) continue;
        const sid = typeof ensureTrackSpotifylterId === "function"
          ? await ensureTrackSpotifylterId(t, activeToken)
          : t.spotifylterId;
        if (sid) t.spotifylterId = sid;
      }
      try { await syncPlaylistToWix(baseName, token); } catch (_) {}
      clearPlaylistsCache();
      localStorage.setItem(SOURCE_KEY, baseName);
      renderSourceGrid();
      renderTracks();
      overlay.remove();
      setFeedback("created " + baseName, false);
    } catch (err) {
      create.disabled = false;
      create.textContent = "Create";
      setFeedback(err.message, true);
    }
  });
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

function bindLongPressToggle(btn, states, onAction) {
  let index = 0;
  let timer = null;
  let longPressed = false;
  const delay = 500;
  const applyState = () => {
    const state = states[index];
    btn.innerHTML = state.html;
    btn.dataset.mode = state.mode;
  };
  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };
  applyState();
  btn.addEventListener("pointerdown", () => {
    longPressed = false;
    clearTimer();
    timer = setTimeout(() => {
      longPressed = true;
      index = (index + 1) % states.length;
      applyState();
    }, delay);
  });
  btn.addEventListener("pointerup", () => {
    clearTimer();
  });
  btn.addEventListener("pointerleave", () => {
    clearTimer();
  });
  btn.addEventListener("pointercancel", () => {
    clearTimer();
  });
  btn.addEventListener("click", () => {
    if (longPressed) {
      longPressed = false;
      return;
    }
    onAction(states[index].mode);
  });
}

function apiLog() {
  const raw = localStorage.getItem(API_LOG_KEY);
  if (!raw) return [];
  try { return JSON.parse(raw); } catch (_) { return []; }
}

function apiStats() {
  const now = Date.now();
  const log = apiLog().filter(t => t > now - 5 * 60 * 1000);
  return {
    s30: log.filter(t => t > now - 30 * 1000).length,
    m1: log.filter(t => t > now - 60 * 1000).length,
    m5: log.length
  };
}

function apiLogPush() {
  const now = Date.now();
  const log = apiLog().filter(t => t > now - 3 * 60 * 60 * 1000);
  log.push(now);
  localStorage.setItem(API_LOG_KEY, JSON.stringify(log));
  paintApiCounter();
}

function apiHoldUntil() {
  return Number(localStorage.getItem(API_HOLD_KEY) || 0);
}

function apiHoldSet(seconds) {
  const until = Date.now() + seconds * 1000;
  localStorage.setItem(API_HOLD_KEY, String(until));
  paintApiCounter();
  schedulePendingReplay();
  getToken()
    .then(token => fetch(HOLD_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: token, holdUntil: until })
    }))
    .catch(() => {});
}

function installApiCounter() {
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    const counted = url.indexOf("https://api.spotify.com/") === 0;
    if (counted && OFFLINE) {
      console.warn("[api] OFFLINE — blocked:", url);
      return new Response(JSON.stringify({ error: { status: 503, message: "OFFLINE" } }), {
        status: 503,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (counted) apiLogPush();
    const res = await original(input, init);
    if (counted && res.status === 429) {
      const ra = Number(res.headers.get("Retry-After"));
      if (Number.isFinite(ra) && ra > 0) apiHoldSet(ra);
    }
    return res;
  };
}

function buildApiCounter() {
  const wrap = document.createElement("div");
  wrap.className = "api-counter";
  const pill = document.createElement("span");
  pill.className = "api-pill";
  wrap.appendChild(pill);
  const paint = () => {
    const hold = apiHoldUntil() - Date.now();
    if (hold > 0) {
      pill.textContent = "HOLD " + Math.ceil(hold / 60000) + "m";
      pill.className = "api-pill hold";
      pill.title = "Spotify quota hold active. Another request can extend it.";
      return;
    }
    const s = apiStats();
    const pct = s.m15 / API_BUDGET_15M;
    pill.textContent = s.m15 + " / " + API_BUDGET_15M;
    pill.className = "api-pill" + (pct >= 0.8 ? " danger" : pct >= 0.5 ? " warn" : "");
    pill.title = "15m: " + s.m15 + " · 1h: " + s.h1 + " · 3h: " + s.h3;
  };
  paint();
  paintApiCounter = paint;
  setInterval(paint, 5000);
  return wrap;
}
