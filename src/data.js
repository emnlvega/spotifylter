async function ensureIdentity(token) {
  const cached = readMeCache();
  if (cached) return cached;
  const me = await validateToken(token);
  writeMeCache(me);
  return me;
}

async function resolveTracksByIds(ids, token) {
  const out = [];
  for (const id of ids) {
    const uri = "spotify:track:" + id;
    const cached = lookupTrack(uri);
    if (cached && cached.name && !String(cached.name).startsWith("Track ") && cached.artists && cached.artists !== "Unknown") {
      out.push({
        uri: cached.uri || uri,
        name: cached.name,
        artists: cached.artists,
        durationMs: cached.durationMs || 0,
        image: cached.image || null,
        isrc: cached.isrc || null
      });
      continue;
    }
    let resolved = null;
    if (!OFFLINE && token) {
      const res = await fetch(`https://api.spotify.com/v1/tracks/${id}`, {
        headers: { Authorization: "Bearer " + token }
      });
      if (res.ok) {
        const t = await res.json();
        if (t && t.name) {
          resolved = {
            uri: t.uri || uri,
            name: t.name,
            artists: (t.artists || []).map(a => a.name).filter(Boolean).join(", ") || "Unknown",
            durationMs: t.duration_ms || 0,
            image: t.album && t.album.images && t.album.images.length ? t.album.images[0].url : null,
            isrc: t.external_ids && t.external_ids.isrc ? t.external_ids.isrc : null
          };
        }
      }
    }
    out.push(resolved || {
      uri,
      name: "Track " + id,
      artists: "Unknown",
      durationMs: 0,
      image: null,
      isrc: null
    });
  }
  return out;
}

async function ensurePlaylists(token, forceRefresh = false) {
  const ttl = 7 * 24 * 60 * 60 * 1000;
  if (!forceRefresh) {
    const raw = localStorage.getItem(PLAYLIST_INDEX_CACHE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() < parsed.expiresAt && Array.isArray(parsed.items)) {
          return parsed.items;
        }
      } catch (_) {}
    }
  }
  const found = await discoverPlaylists(token);
  localStorage.setItem(PLAYLIST_INDEX_CACHE_KEY, JSON.stringify({
    items: found,
    expiresAt: Date.now() + ttl
  }));
  return found;
}

async function syncAllPlaylistsFromWix(token) {
  const res = await fetch(PLAYLIST_DATA_INDEX_URL + "?accessToken=" + encodeURIComponent(token));
  if (!res.ok) return 0;
  const json = await res.json();
  if (json.error) return 0;
  const items = json.items || [];
  if (!items.length) return 0;

  window.wixSnapshotMap = window.wixSnapshotMap || {};
  for (const item of items) {
    if (item.playlistId && item.snapshotId) {
      window.wixSnapshotMap[item.playlistId] = item.snapshotId;
    }
  }

  const byId = {};
  for (const [name, entry] of Object.entries(PLAYLISTS)) byId[entry.id] = name;
  let applied = 0;
  for (const item of items) {
    const name = byId[item.playlistId];
    if (!name) continue;
    const local = cache[name];
    const localAt = local && !local.partial ? Number(local.loadedAt) || 0 : 0;
    const wixAt = Number(item.loadedAt) || 0;
    if (wixAt <= localAt) continue;
    if (await applyPlaylistFromWix(name, token)) applied++;
  }
  return applied;
}

async function loadPlaylist(name, token, prefetchedMeta) {
  const entry = PLAYLISTS[name] || cache[name];
  if (entry && entry.local) return cache[name];
  const raw = String(PLAYLISTS[name].id || "").trim();
  const match = raw.match(/([0-9A-Za-z]{22})(?:[?/]|$)/);
  const id = match ? match[1] : raw;
  let meta = prefetchedMeta || null;
  if (!meta) {
    const metaRes = await fetch(`https://api.spotify.com/v1/playlists/${id}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!metaRes.ok) throw new Error("ERROR meta " + name + " " + metaRes.status);
    meta = await metaRes.json();
  }
  const tracks = [];
  let url = `https://api.spotify.com/v1/playlists/${id}/items?limit=100`;
  while (url) {
    const res = await fetch(url, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error("ERROR load " + name + " " + res.status);
    const data = await res.json();
    for (const row of data.items) {
      const t = row.item || row.track;
      if (!t || typeof t !== "object" || !t.uri) continue;
      tracks.push({
        uri: t.uri,
        name: t.name,
        artists: t.artists.map(a => a.name).join(", "),
        durationMs: t.duration_ms,
        image: t.album && t.album.images && t.album.images.length ? t.album.images[0].url : null,
        isrc: t.external_ids && t.external_ids.isrc ? t.external_ids.isrc : null
      });
    }
    url = data.next;
  }
  cache[name] = {
    id,
    label: meta.name,
    image: meta.images && meta.images.length ? meta.images[0].url : null,
    loadedAt: Date.now(),
    total: meta.tracks && typeof meta.tracks.total === "number" ? meta.tracks.total : tracks.length,
    snapshot_id: meta.snapshot_id || null,
    tracks
  };
  scheduleWriteCache();
  return cache[name];
}

async function discoverPlaylists(token) {
  const list = [];
  let url = "https://api.spotify.com/v1/me/playlists?limit=50";
  while (url) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error("ERROR discover " + res.status);
    const data = await res.json();
    for (const p of data.items) {
      if (!p || !p.id) continue;
      list.push({
        id: p.id,
        label: p.name,
        image: p.images && p.images.length ? p.images[0].url : null,
        owner: p.owner && p.owner.display_name ? p.owner.display_name : null,
        total: p.tracks && typeof p.tracks.total === "number" ? p.tracks.total : null
      });
    }
    url = data.next;
  }
  return list;
}

async function loadAll(token) {
  const names = Object.keys(PLAYLISTS);
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    setStatus("Loading " + (i + 1) + "/" + names.length + ": " + name);
    await loadPlaylist(name, token);
  }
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
    throw new Error("ERROR library " + res.status);
  }
}

function genOpId() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

function playlistNameById(id) {
  for (const name of Object.keys(PLAYLISTS)) {
    if (PLAYLISTS[name].id === id) return name;
  }
  return null;
}

async function pushOp(op) {
  const token = await getToken();
  if (!token) return;
  const payload = {
    accessToken: token,
    op: {
      opId: genOpId(),
      playlistId: op.playlistId,
      trackUri: op.trackUri,
      action: op.action,
      trackJson: op.track ? JSON.stringify(op.track) : "",
      createdAt: new Date().toISOString()
    }
  };
  const res = await fetch(OPS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("ERROR ops push " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR ops push " + data.error);
}

function applyOp(op) {
  if (!op || !op.playlistId) return false;
  const name = playlistNameById(op.playlistId);
  if (!name) return false;
  const opTime = Date.parse(op.createdAt);
  if (!Number.isFinite(opTime)) return false;
  let entry = cache[name];
  if (!entry) {
    entry = {
      id: op.playlistId,
      label: name,
      image: PLAYLISTS[name] ? PLAYLISTS[name].image || null : null,
      loadedAt: 0,
      tracks: [],
      partial: true
    };
    cache[name] = entry;
  }
  if (!entry.tracks) entry.tracks = [];
  if (entry.loadedAt && opTime <= entry.loadedAt) return true;
  if (op.action === "remove") {
    entry.tracks = entry.tracks.filter(t => t.uri !== op.trackUri);
    entry.loadedAt = Math.max(Number(entry.loadedAt) || 0, opTime);
    return true;
  }
  if (op.action === "add") {
    let track = null;
    if (op.trackJson) {
      try { track = JSON.parse(op.trackJson); } catch (_) { track = null; }
    }
    if (!track) track = lookupTrack(op.trackUri);
    if (!track) track = { uri: op.trackUri, name: op.trackUri, artists: "", durationMs: 0, image: null };
    if (!entry.tracks.some(t => sameRecording(t, track))) entry.tracks.push(track);
    entry.loadedAt = Math.max(Number(entry.loadedAt) || 0, opTime);
    return true;
  }
  return false;
}

async function syncOps(token) {
  const since = localStorage.getItem(OPS_CURSOR_KEY) || new Date(0).toISOString();
  const res = await fetch(OPS_URL + "?accessToken=" + encodeURIComponent(token) + "&since=" + encodeURIComponent(since));
  if (!res.ok) throw new Error("ERROR ops pull " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR ops pull " + data.error);
  const items = data.items || [];
  if (!items.length) return 0;
  let applied = 0;
  let handled = 0;
  let changed = false;
  let newest = since;
  const seen = new Set();
  for (const op of items) {
    if (op.opId) {
      if (seen.has(op.opId)) continue;
      seen.add(op.opId);
    }
    const before = JSON.stringify(cache[playlistNameById(op.playlistId)]?.tracks?.length);
    if (applyOp(op)) {
      handled++;
      const after = JSON.stringify(cache[playlistNameById(op.playlistId)]?.tracks?.length);
      if (before !== after) changed = true;
      if (op.createdAt && op.createdAt > newest) newest = op.createdAt;
    }
  }
  if (handled) localStorage.setItem(OPS_CURSOR_KEY, newest);
  if (changed) {
    writeCache();
    renderTracks();
    renderGrid();
    highlightTracks();
    markGridHasTrack();
  }
  return handled;
}

function paintPendingButton() {
  const btn = document.getElementById("pending-btn");
  if (!btn) return;
  if (!pendingQueue.length) {
    btn.style.display = "none";
    return;
  }
  btn.style.display = "inline-flex";
  btn.innerHTML = '<i class="fa-solid fa-clock"></i><span>Replay ' + pendingQueue.length + '</span>';
  btn.classList.add("on");
}

async function replayPending() {
  if (apiHoldUntil() > Date.now()) {
    setFeedback("ERROR hold still active", true);
    return;
  }
  if (!pendingQueue.length) return;
  const token = await getToken();
  const snapshot = [...pendingQueue];
  const touched = new Set();

  for (let i = 0; i < snapshot.length; i++) {
    const item = snapshot[i];
    const name = playlistNameById(item.playlistId);
    setStatus("Replaying " + (i + 1) + "/" + snapshot.length + "...");
    try {
      let res;
      if (item.action === "add") {
        res = await fetch("https://api.spotify.com/v1/playlists/" + item.playlistId + "/items", {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({ uris: [item.trackUri] })
        });
      } else {
        res = await fetch("https://api.spotify.com/v1/playlists/" + item.playlistId + "/items", {
          method: "DELETE",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({ items: [{ uri: item.trackUri }] })
        });
      }
      if (!res.ok && res.status !== 200 && res.status !== 204 && res.status !== 404) {
        throw new Error("HTTP " + res.status);
      }
      await deletePendingFromWix(item.opId, token);
      if (name) {
        touched.add(name);
        let t = null;
        if (item.trackJson) {
          try { t = JSON.parse(item.trackJson); } catch (_) { t = null; }
        }
        if (!t) t = { uri: item.trackUri };
        applyPendingLocally(name, t, item.action);
      }
      console.log("[data] replayed", item.action, item.playlistId, item.trackUri);
    } catch (err) {
      console.warn("[data] replay failed", item.opId, err.message);
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  for (const name of touched) {
    try {
      if (cache[name] && !hasPending(cache[name].id)) {
        cache[name].loadedAt = Date.now();
        writeCache();
        await commitPlaylist(name, token);
      }
    } catch (err) {
      console.warn("[data] post-replay commit failed", name, err.message);
    }
    await new Promise(r => setTimeout(r, 1500));
  }

  setStatus("");
  setFeedback("replayed " + touched.size + " playlists", false);
  renderGrid();
  renderTracks();
  highlightTracks();
  markGridHasTrack();
}

function hasPending(playlistId) {
  return pendingQueue.some(p => p.playlistId === playlistId);
}

async function queuePending(op, token) {
  const opId = genOpId();
  const record = {
    opId,
    playlistId: op.playlistId,
    trackUri: op.trackUri,
    action: op.action,
    trackJson: op.track ? JSON.stringify(op.track) : "",
    createdAt: new Date().toISOString()
  };
  pendingQueue.push(record);
  paintPendingButton();
  schedulePendingReplay();
  try {
    await fetch(PENDING_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: token, op: record })
    });
    console.log("[data] queued", op.action, op.playlistId, op.trackUri);
  } catch (err) {
    console.warn("[data] queue push failed", err.message);
  }
}

async function loadPendingFromWix(token) {
  try {
    const res = await fetch(PENDING_URL + "?accessToken=" + encodeURIComponent(token));
    if (!res.ok) return;
    const json = await res.json();
    if (json.error) return;
    pendingQueue = json.items || [];
    paintPendingButton();
    schedulePendingReplay();
    console.log("[data] pending loaded", pendingQueue.length);
  } catch (err) {
    console.warn("[data] pending pull failed", err.message);
  }
}

async function deletePendingFromWix(opId, token) {
  pendingQueue = pendingQueue.filter(p => p.opId !== opId);
  paintPendingButton();
  try {
    await fetch(PENDING_DELETE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: token, opId })
    });
  } catch (err) {
    console.warn("[data] pending delete failed", err.message);
  }
}

function applyPendingLocally(name, track, action) {
  if (action === "add") {
    if (!cache[name]) {
      cache[name] = {
        id: PLAYLISTS[name].id,
        label: name,
        image: PLAYLISTS[name].image || null,
        loadedAt: 0,
        tracks: [],
        partial: true
      };
    }
    if (!cache[name].tracks) cache[name].tracks = [];
    if (!cache[name].tracks.some(t => sameRecording(t, track))) {
      cache[name].tracks.push(track);
    }
  } else if (action === "remove") {
    if (cache[name] && cache[name].tracks) {
      cache[name].tracks = cache[name].tracks.filter(t => !sameRecording(t, track));
    }
  }
  scheduleWriteCache();
}

async function syncPlaylistEntity(name, token, mode = "push") {
  if (!name || !token) return false;
  const key = `${mode}:${name}`;
  if (wixSyncInFlight.has(key)) return wixSyncInFlight.get(key);
  const task = (async () => {
    if (mode === "pull") {
      return applyPlaylistFromWix(name, token);
    }
    await syncPlaylistToWix(name, token);
    return true;
  })().finally(() => {
    wixSyncInFlight.delete(key);
  });
  wixSyncInFlight.set(key, task);
  return task;
}

const wixSyncTimers = new Map();
const wixSyncInFlight = new Map();

async function getPlaylistData(name, token, options = {}) {
  const { forceWix = false } = options;
  const localEntry = cache[name] || null;
  const canQueryWix = Boolean(token) && (typeof apiHoldUntil !== "function" || apiHoldUntil() <= Date.now());

  if (canQueryWix && typeof pullPlaylistFromWix === "function") {
    try {
      const remoteEntry = await pullPlaylistFromWix(name, token);
      if (remoteEntry) {
        cache[name] = remoteEntry;
        scheduleWriteCache();
        return remoteEntry;
      }
    } catch (err) {
      if (!localEntry && !forceWix) throw err;
      setFeedback(err.message, true);
    }
  }

  if (localEntry) return localEntry;
  return null;
}


function getSyncOptionsFromGrid() {
  const overrideEl = document.querySelector("[data-sync-override], #syncOverride");
  const override = Boolean(overrideEl?.checked);
  return { force: override, override };
}

function scheduleWixSync(name, token, mode = "push", delay = 400) {
  if (!name || !token) return;
  const key = `${mode}:${name}`;
  clearTimeout(wixSyncTimers.get(key));
  const timer = setTimeout(() => {
    wixSyncTimers.delete(key);
    syncPlaylistEntity(name, token, mode).catch(err => setFeedback(err.message, true));
  }, delay);
  wixSyncTimers.set(key, timer);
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
  pushOp({ playlistId, trackUri: track.uri, action: "add", track }).catch(err => setFeedback(err.message, true));
  scheduleWixSync(selectedName, token, "push");
  scheduleWriteCache();
  return 1;
}

function sourceName() {
  const saved = localStorage.getItem(SOURCE_KEY);
  if (saved && (SOURCE_CANDIDATES.includes(saved) || (typeof PLAYLISTS !== 'undefined' && PLAYLISTS[saved]))) {
    return saved;
  }
  return SOURCE_CANDIDATES[0];
}


async function syncPlaylistToWix(name, token) {
  const entry = cache[name];
  if (!entry || !entry.id || entry.ratingList) return;
  if (entry.partial) return;
  if (!entry.tracks || !entry.tracks.length) return;
  if (entry._evictedUris && entry._evictedUris.length > entry.tracks.length) return;
  if (hasPending(entry.id)) {
    console.log("[data] push skip", name, "has pending queue");
    return;
  }
  const payload = JSON.stringify({
    label: entry.label,
    image: entry.image,
    total: entry.total,
    loadedAt: entry.loadedAt,
    tracks: entry.tracks,
    snapshot_id: entry.snapshot_id || null
  });
  console.log("[data] push start", name, entry.tracks.length + " tracks", payload.length + " bytes");
  try {
    const res = await fetch(PLAYLIST_DATA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: token,
        playlistId: entry.id,
        data: payload
      })
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.warn("[data] push failed", name, res.status, json.error || "");
      return;
    }
    if (json.error) {
      console.warn("[data] push error", name, json.error);
      return;
    }
    console.log("[data] push ok", name, entry.tracks.length + " tracks");
  } catch (err) {
    console.warn("[data] push network error", name, err.message);
  }
}

async function commitPlaylist(name, token) {
  const entry = cache[name];
  if (!entry || !entry.id || entry.ratingList || entry.partial || !entry.tracks || !entry.tracks.length) {
    console.log("[data] commit skip", name, "nothing to commit");
    return;
  }
  try {
    await syncPlaylistToWix(name, token);
  } catch (_) {
    console.log("[data] commit skip", name, "push failed, keeping ops");
    return;
  }
  await clearOpsForPlaylist(name, token);
}

async function clearOpsForPlaylist(name, token) {
  const entry = cache[name];
  if (!entry || !entry.id) return;
  try {
    const res = await fetch(CLEAROPS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: token, playlistId: entry.id })
    });
    const json = await res.json().catch(() => ({}));
    console.log("[data] clear ops", name, res.ok && !json.error ? ("cleared " + (json.cleared || 0)) : ("failed " + (json.error || res.status)));
  } catch (err) {
    console.warn("[data] clear ops error", name, err.message);
  }
}

async function applyPlaylistFromWix(name, token) {
  const entry = PLAYLISTS[name];
  if (!entry || !entry.id) return false;
  try {
    const res = await fetch(
      PLAYLIST_DATA_URL
        + "?accessToken=" + encodeURIComponent(token)
        + "&playlistId=" + encodeURIComponent(entry.id)
    );
    if (!res.ok) return false;
    const json = await res.json();
    if (json.error || !json.data) return false;
    const parsed = JSON.parse(json.data);
    if (!parsed || !Array.isArray(parsed.tracks) || !parsed.tracks.length) return false;
    cache[name] = {
      id: entry.id,
      label: parsed.label || entry.label,
      image: parsed.image || null,
      loadedAt: Number(parsed.loadedAt) || Date.now(),
      total: parsed.total || parsed.tracks.length,
      snapshot_id: parsed.snapshot_id || null,
      tracks: parsed.tracks
    };
    writeCache();
    return true;
  } catch (_) {
    return false;
  }
}

async function resolvePlaylistData(name, token) {
  const entry = PLAYLISTS[name];
  if (!entry || !entry.id) return "none";
  const local = cache[name];
  const localComplete = Boolean(local && local.tracks && local.tracks.length && !local.partial);
  if (local && local.id && hasPending(local.id)) return "local";

  if (typeof OFFLINE !== "undefined" && OFFLINE) {
    if (localComplete) return "local";
    if (typeof readCache === "function") {
      const disk = readCache();
      const diskEntry = disk && disk[name];
      if (diskEntry && Array.isArray(diskEntry.tracks) && diskEntry.tracks.length) {
        cache[name] = { ...local, ...diskEntry, partial: false };
        return "local";
      }
    }
    return "none";
  }

  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const checkKey = "sp_snap_check_" + entry.id;
  const lastCheck = Number(localStorage.getItem(checkKey) || 0);
  const wixSnap = (typeof window !== "undefined" && window.wixSnapshotMap) ? window.wixSnapshotMap[entry.id] : null;
  const snapMatchesWix = Boolean(local && local.snapshot_id && wixSnap && local.snapshot_id === wixSnap);
  const shouldCheckSnap = Boolean(local && local.snapshot_id) && !snapMatchesWix && (Date.now() - lastCheck >= weekMs);

  let liveSnapshot = null;
  if (shouldCheckSnap && token) {
    try {
      const metaRes = await fetch(`https://api.spotify.com/v1/playlists/${entry.id}?fields=snapshot_id`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (metaRes.ok) {
        const liveMeta = await metaRes.json();
        liveSnapshot = liveMeta ? liveMeta.snapshot_id : null;
        localStorage.setItem(checkKey, String(Date.now()));
      }
    } catch (_) {}
  }

  if (localComplete && (!liveSnapshot || local.snapshot_id === liveSnapshot)) {
    return "local";
  }

  let wix = null;
  let wixAt = 0;
  try {
    const res = await fetch(
      PLAYLIST_DATA_URL
        + "?accessToken=" + encodeURIComponent(token)
        + "&playlistId=" + encodeURIComponent(entry.id)
    );
    if (res.ok) {
      const json = await res.json();
      if (!json.error && json.data) {
        await new Promise(r => setTimeout(r, 10));
        const parsed = JSON.parse(json.data);
        if (parsed && Array.isArray(parsed.tracks) && parsed.tracks.length) {
          wix = parsed;
          wixAt = Number(parsed.loadedAt) || 0;
        }
      }
    }
  } catch (_) {}

  if (wix) {
    const localAt = Number(local && local.loadedAt) || 0;
    const sameLocalSnap = Boolean(local && local.snapshot_id && wix.snapshot_id && local.snapshot_id === wix.snapshot_id);
    if (localComplete && localAt > wixAt && (!wix.snapshot_id || sameLocalSnap)) {
      return "local";
    }
    cache[name] = {
      id: entry.id,
      label: wix.label || entry.label,
      image: wix.image || null,
      loadedAt: wixAt,
      total: wix.total || wix.tracks.length,
      tracks: wix.tracks,
      snapshot_id: wix.snapshot_id || null,
      partial: false
    };
    localStorage.setItem(checkKey, String(Date.now()));
    writeCache();
    return "wix";
  }

  if (localComplete) {
    return "local";
  }

  return "none";
}

function getWixSnapshot(playlistId) {
  if (!playlistId) return null;
  if (window.wixSnapshotMap && window.wixSnapshotMap[playlistId]) {
    return window.wixSnapshotMap[playlistId];
  }
  for (const entry of Object.values(cache || {})) {
    if (entry && entry.id === playlistId) {
      return entry.snapshotId || entry.snapshot_id || null;
    }
  }
  return null;
}

function applyRatingsFromWix(items) {
  if (!Array.isArray(items)) return {};
  const pending = readPendingRatings();
  const map = {};
  for (const row of items) {
    if (!row || !row.trackUri) continue;
    const val = Number(row.rating);
    if (val === 2 || val === 3) map[row.trackUri] = val;
  }
  for (const [uri, r] of Object.entries(pending)) {
    if (r === "delete" || Number(r) === 1) delete map[uri];
    else if (Number(r) === 2 || Number(r) === 3) map[uri] = Number(r);
  }
  localStorage.setItem(RATINGS_KEY, JSON.stringify(map));
  paintRatingPill();
  return map;
}

async function syncPlaylist(name, token, options = {}) {
  const force = Boolean(options && (options.force || options.override));
  const entry = cache[name] || PLAYLISTS[name];
  if (entry && entry.local) {
    if (typeof OFFLINE !== "undefined" && OFFLINE) return false;
    const authToken = token || (typeof getToken === "function" ? await getToken() : "");
    if (!authToken || typeof LOCAL_PLAYLISTS_URL !== "string" || !LOCAL_PLAYLISTS_URL) return false;
    const res = await fetch(LOCAL_PLAYLISTS_URL + "?accessToken=" + encodeURIComponent(authToken));
    if (!res.ok) return false;
    const json = await res.json().catch(() => ({}));
    const items = Array.isArray(json.items) ? json.items : [];
    const match = items.find(it => it && (it.playlistId === entry.id || it.label === name || it.label === entry.label));
    if (!match) return false;
    const tracks = Array.isArray(match.tracks) ? match.tracks : [];
    const label = match.label || entry.label || name;
    const image = match.image || entry.image || null;
    PLAYLISTS[name] = { ...entry, id: match.playlistId || entry.id, label, image, local: true };
    cache[name] = {
      id: match.playlistId || entry.id,
      label,
      image,
      loadedAt: Number(match.loadedAt) || Date.now(),
      total: tracks.length,
      tracks,
      local: true
    };
    if (typeof writeCache === "function") writeCache();
    return true;
  }
  if (typeof OFFLINE !== "undefined" && OFFLINE) return false;
  if (force) {
    const playlistId = cache[name]?.id || entry?.id;
    const endpoint = typeof SPOT_PLAYLISTS_URL !== "undefined" ? SPOT_PLAYLISTS_URL : PLAYLIST_DATA_URL;
    if (playlistId && token && endpoint) {
      await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: token,
          playlistId,
          action: "delete"
        })
      }).catch(() => {});
    }
    delete cache[name];
    if (typeof window !== "undefined" && window.wixSnapshotMap && playlistId) {
      delete window.wixSnapshotMap[playlistId];
    }
    if (playlistId) {
      localStorage.removeItem("sp_snap_check_" + playlistId);
    }
    if (typeof writeCache === "function") writeCache();
    await loadPlaylist(name, token);
    return true;
  }
  const currentEntry = cache[name];
  if (!currentEntry || !currentEntry.id || !Array.isArray(currentEntry.tracks) || !currentEntry.tracks.length || currentEntry.partial) {
    await loadPlaylist(name, token);
    return true;
  }
  if (hasPending(currentEntry.id)) {
    return false;
  }
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const checkKey = "sp_snap_check_" + currentEntry.id;
  const lastCheck = Number(localStorage.getItem(checkKey) || 0);
  if (currentEntry.snapshot_id && (Date.now() - lastCheck < weekMs)) {
    return false;
  }
  const metaRes = await fetch(`https://api.spotify.com/v1/playlists/${currentEntry.id}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!metaRes.ok) throw new Error("ERROR meta " + name + " " + metaRes.status);
  const meta = await metaRes.json();
  localStorage.setItem(checkKey, String(Date.now()));
  const remoteTotal = meta && meta.tracks && typeof meta.tracks.total === "number" ? meta.tracks.total : null;
  const sameTotal = remoteTotal === null || currentEntry.tracks.length === remoteTotal;
  if (currentEntry.snapshot_id && meta.snapshot_id === currentEntry.snapshot_id && sameTotal) {
    currentEntry.loadedAt = Date.now();
    if (typeof writeCache === "function") writeCache();
    return false;
  }
  await loadPlaylist(name, token, meta);
  return true;
}

function getPlaybackSource() {
  const saved = playbackSourceName || localStorage.getItem("sp_playback_source") || "";
  if (saved && (PLAYLISTS[saved] || cache[saved])) {
    return saved;
  }
  const cur = typeof sourceName === "function" ? sourceName() : "";
  if (cur && (PLAYLISTS[cur] || cache[cur])) {
    return cur;
  }
  if (Array.isArray(SOURCE_CANDIDATES) && SOURCE_CANDIDATES.length) {
    return SOURCE_CANDIDATES[0];
  }
  return "";
}

function setPlaybackSource(name) {
  if (!name || !(PLAYLISTS[name] || cache[name])) return;
  playbackSourceName = name;
  localStorage.setItem("sp_playback_source", name);
  paintPlayingFromLabel();
  paintSongsProgress(name)
  renderGrid("source");
}

function isPlayableTrack(name, track) {
  if (!track || !track.uri) return false;
  if (isSpotifyLocalTrack(track.uri)) return false;
  return playAll || !isHidden(name, track.uri);
}

function matchesRatingDotFilter(track) {
  if (!ratingDot2Filter && !ratingDot3Filter) return true;
  if (!track || !track.uri) return false;
  const r = getSongRating(track.uri);
  if (ratingDot2Filter && ratingDot3Filter) return r === 2 || r === 3;
  if (ratingDot2Filter) return r === 2;
  if (ratingDot3Filter) return r === 3;
  return true;
}

function getFilteredPlaylistTracks(name) {
  const cacheEntry = cache && cache[name];
  const base = (cacheEntry && Array.isArray(cacheEntry.tracks)) ? cacheEntry.tracks : [];
  if (!ratingDot2Filter && !ratingDot3Filter) return base;
  return base.filter(t => matchesRatingDotFilter(t));
}

function syncRatingDotFilterState() {
  _lastDisplayKey = "";
  if (shuffleOn) {
    resetShuffleQueue(sourceName(), currentTrack && currentTrack.uri);
  }
  renderTracks();
  highlightTracks();
  refreshNpPanel();
}

function displayTracks(name) {
  const hiddenList = hiddenMap()[name] || [];
  const all = getTracksForSource(name);
  let hiddenSig = "";
  for (let i = 0; i < hiddenList.length; i++) {
    hiddenSig += hiddenList[i] + "|";
  }
  const cacheKey = `${name}:${songFilter}:${songHiddenFilter}:${songSort}:${reverseOrder}:${ratingDot2Filter}:${ratingDot3Filter}:${all.length}:${hiddenList.length}:${hiddenSig}`;
  if (cacheKey === _lastDisplayKey) return _lastDisplayResult;

  let list = all;

  if (songHiddenFilter !== "all") {
    list = list.filter(t => {
      const h = isHidden(name, t.uri);
      return songHiddenFilter === "hidden" ? h : !h;
    });
  }
  if (songFilter) {
    const q = songFilter.toLowerCase();
    list = list.filter(t => t.name.toLowerCase().includes(q) || t.artists.toLowerCase().includes(q));
  }
  if (songSort !== "default") {
    list = [...list];
    if (songSort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (songSort === "artist") list.sort((a, b) => a.artists.localeCompare(b.artists));
    else if (songSort === "durationAsc") list.sort((a, b) => a.durationMs - b.durationMs);
    else if (songSort === "durationDesc") list.sort((a, b) => b.durationMs - a.durationMs);
  }

  _lastDisplayKey = cacheKey;
  _lastDisplayResult = reverseOrder ? [...list].reverse() : list;
  return _lastDisplayResult;
}

function isSpotifyLocalTrack(trackOrUri) {
  const uri = typeof trackOrUri === "string"
    ? trackOrUri
    : (trackOrUri && trackOrUri.uri) || "";
  return uri.startsWith("spotify:local:") || uri.includes("/local/");
}

function getTracksForSource(name) {
  const ratingEntry = typeof getRatingListEntry === "function" ? getRatingListEntry(name) : null;
  if (ratingEntry && Array.isArray(ratingEntry.tracks)) {
    return ratingEntry.tracks;
  }
  return getFilteredPlaylistTracks(name);
}

function hiddenGrid(gridKey = "target") {
  const storageKey = gridKey === "source" ? "sp_source_hidden" : GRID_HIDE_KEY;
  const raw = localStorage.getItem(storageKey);
  return raw ? JSON.parse(raw) : [];
}

function hideGrid(name, value, gridKey = "target") {
  const storageKey = gridKey === "source" ? "sp_source_hidden" : GRID_HIDE_KEY;
  const list = hiddenGrid(gridKey);
  const idx = list.indexOf(name);
  if (value && idx === -1) list.push(name);
  if (!value && idx !== -1) list.splice(idx, 1);
  localStorage.setItem(storageKey, JSON.stringify(list));
}

function sameRecording(a, b) {
  if (!a || !b) return false;
  if (a.uri === b.uri) return true;
  if (a.isrc && b.isrc) return a.isrc === b.isrc;
  if (a._recKey && b._recKey) {
    if (a._recKey !== b._recKey) return false;
  }
  const norm = s => String(s || "")
    .toLowerCase()
    .replace(/\s*[\(\[\{][^\)\]\}]*[\)\]\}]/g, "")
    .replace(/\s*-\s*(remaster(ed)?|single|album|bonus|radio|extended|original|deluxe|version|mix|edit|live|acoustic|mono|stereo|explicit|clean)\b.*$/i, "")
    .replace(/[^a-z0-9]+/g, "");
  const na = norm(a.name);
  const nb = norm(b.name);
  if (!na || na !== nb) return false;
  const artNorm = s => String(s || "").split(",")[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (artNorm(a.artists) !== artNorm(b.artists)) return false;
  const da = Number(a.durationMs) || 0;
  const db = Number(b.durationMs) || 0;
  return Math.abs(da - db) <= 3000;
}

async function removeTrack(track, name, token) {
  const id = PLAYLISTS[name] && PLAYLISTS[name].id;
  if (!id) throw new Error("ERROR no playlist id");
  const entry = cache[name];
  const stored = entry && Array.isArray(entry.tracks)
    ? entry.tracks.find(t => sameRecording(t, track))
    : null;
  const uri = stored ? stored.uri : track.uri;

  const purgeFromEntry = targetEntry => {
    if (!targetEntry) return;
    if (Array.isArray(targetEntry.tracks)) {
      targetEntry.tracks = targetEntry.tracks.filter(
        t => t && t.uri !== uri && t.uri !== track.uri && !sameRecording(t, track)
      );
    }
    if (Array.isArray(targetEntry._evictedUris)) {
      targetEntry._evictedUris = targetEntry._evictedUris.filter(u => u !== uri && u !== track.uri);
    }
    delete targetEntry._uriSet;
    delete targetEntry._uriSetTimestamp;
  };

  if (apiHoldUntil() > Date.now()) {
    await queuePending({ playlistId: id, trackUri: uri, action: "remove", track }, token);
    applyPendingLocally(name, track, "remove");
    purgeFromEntry(entry);
    scheduleWriteCache(true);
    return;
  }

  const res = await fetch("https://api.spotify.com/v1/playlists/" + id + "/items", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ uri }] })
  });

  if (!res.ok && res.status !== 200 && res.status !== 404) {
    throw new Error("ERROR remove " + name + " " + res.status);
  }

  purgeFromEntry(cache[name]);
  if (cache[name]) {
    cache[name].loadedAt = Date.now();
  }

  pushOp({ playlistId: id, trackUri: uri, action: "remove" }).catch(err => setFeedback(err.message, true));
  scheduleWixSync(name, token, "push");
  scheduleWriteCache(true);
}

function hierarchyMap() {
  const raw = localStorage.getItem(HIERARCHY_KEY);
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (_) { return {}; }
}

async function syncHierarchyPull(token) {
  const res = await fetch(HIERARCHY_URL + "?accessToken=" + encodeURIComponent(token));
  if (!res.ok) throw new Error("ERROR hierarchy pull " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR hierarchy pull " + data.error);
  if (!data.data) return;
  let parsed;
  try { parsed = JSON.parse(data.data); } catch (_) { return; }
  if (parsed.map && typeof parsed.map === "object") {
    localStorage.setItem(HIERARCHY_KEY, JSON.stringify(parsed.map));
  }
  if (typeof parsed.on === "boolean") {
    localStorage.setItem(HIERARCHY_ON_KEY, parsed.on ? "1" : "0");
  }
}

async function syncHierarchyPush(token) {
  const payload = JSON.stringify({ map: hierarchyMap(), on: hierarchyOn() });
  const res = await fetch(HIERARCHY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: token, data: payload })
  });
  if (!res.ok) throw new Error("ERROR hierarchy push " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR hierarchy push " + data.error);
}

function setHierarchyMap(map) {
  localStorage.setItem(HIERARCHY_KEY, JSON.stringify(map));
  getToken()
    .then(token => syncHierarchyPush(token))
    .catch(err => setFeedback(err.message, true));
}

function hierarchyOn() {
  return localStorage.getItem(HIERARCHY_ON_KEY) === "1";
}

function setHierarchyOn(v) {
  localStorage.setItem(HIERARCHY_ON_KEY, v ? "1" : "0");
  getToken()
    .then(token => syncHierarchyPush(token))
    .catch(err => setFeedback(err.message, true));
}

function resolveHierarchy(name) {
  const map = hierarchyMap();
  const out = new Set();
  const stack = [name];
  while (stack.length) {
    const node = stack.pop();
    for (const next of (map[node] || [])) {
      if (next === name || out.has(next)) continue;
      out.add(next);
      stack.push(next);
    }
  }
  return [...out];
}

async function onAdd(name, btn) {
  if (!currentTrack) {
    setFeedback("ERROR no current track", true);
    return;
  }

  const track = currentTrack;
  const discoverOnly = typeof hierarchyDiscoverWeeklyOnly === "function"
    ? hierarchyDiscoverWeeklyOnly()
    : true;
  const matchesDiscover = typeof isNowPlayingLocalDiscoverWeekly === "function"
    ? isNowPlayingLocalDiscoverWeekly()
    : false;
  const cascading = hierarchyOn() && (!discoverOnly || matchesDiscover);
  const targets = cascading ? [name, ...resolveHierarchy(name)] : [name];

  const entry = cache[name];
  const inTracks = Boolean(entry && Array.isArray(entry.tracks) && entry.tracks.some(t => sameRecording(t, track)));
  const inEvicted = Boolean(entry && Array.isArray(entry._evictedUris) && entry._evictedUris.includes(track.uri));
  const inUriSet = Boolean(entry && entry._uriSet instanceof Set && entry._uriSet.has(track.uri));
  const markedInDom = Boolean(btn && btn.classList.contains("has-track"));
  const already = inTracks || inEvicted || inUriSet || markedInDom;

  let resumeAfter = false;
  let playback = null;

  if (btn) btn.classList.add("pending");

  try {
    const token = await getToken();

    if (!already && cascading) {
      const stateFresh = lastState && lastState.timestamp && (Date.now() - lastState.timestamp < 15000);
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

    if (btn) btn.classList.remove("pending");

    if (already) {
      if (typeof ensureSourceTracksInMemory === "function") {
        await ensureSourceTracksInMemory(name, token);
      }
      await removeTrack(track, name, token);

      const curEntry = cache[name];
      if (curEntry) {
        if (Array.isArray(curEntry.tracks)) {
          curEntry.tracks = curEntry.tracks.filter(t => !sameRecording(t, track) && t.uri !== track.uri);
        }
        curEntry._evictedUris = [];
        delete curEntry._uriSet;
        delete curEntry._uriSetTimestamp;
        curEntry.loadedAt = Date.now();
        if (curEntry.tracks && curEntry.tracks.length > 0 && !PLAYLISTS[name]?.local && !PLAYLISTS[name]?.ratingList) {
          curEntry.partial = false;
        }
        scheduleWriteCache(true);
      }

      if (btn) btn.classList.remove("has-track");
      setFeedback("removed from " + name, false);
      if (curEntry && !curEntry.partial) {
        scheduleWixSync(name, token, "push");
      }
      renderTracks();
      highlightTracks();
    } else {
      let totalAdded = 0;
      const errors = [];

      for (const target of targets) {
        try {
          if (typeof ensureSourceTracksInMemory === "function") {
            await ensureSourceTracksInMemory(target, token);
          }
          const added = await addTrack(track, target, token);
          totalAdded += added;
          const tEntry = cache[target];
          if (tEntry) {
            if (!Array.isArray(tEntry.tracks)) tEntry.tracks = [];
            if (!tEntry.tracks.some(t => sameRecording(t, track) || t.uri === track.uri)) {
              tEntry.tracks.push(track);
            }
            if (Array.isArray(tEntry._evictedUris) && !tEntry._evictedUris.includes(track.uri)) {
              tEntry._evictedUris.push(track.uri);
            }
            delete tEntry._uriSet;
            delete tEntry._uriSetTimestamp;
            tEntry.loadedAt = Date.now();
            tEntry.total = Math.max(Number(tEntry.total) || 0, tEntry.tracks.length);
            const hasUnevictedBase = !Array.isArray(tEntry._evictedUris) || tEntry._evictedUris.length <= 1;
            if (tEntry.tracks.length > 0 && hasUnevictedBase && !PLAYLISTS[target]?.local && !PLAYLISTS[target]?.ratingList) {
              tEntry.partial = false;
            }
          }
          if (!cache[target]?.partial) {
            scheduleWixSync(target, token, "push");
          }
        } catch (err) {
          errors.push(target + ": " + err.message);
        }
      }

      scheduleWriteCache(true);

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

      if (btn) {
        btn.classList.add("has-track", "ok");
        setTimeout(() => btn.classList.remove("ok"), 1200);
      }
    }

    renderGrid("target");
    if (typeof markGridHasTrack === "function") markGridHasTrack();
  } catch (err) {
    if (btn) {
      btn.classList.remove("pending");
      btn.classList.add("err");
    }
    setFeedback(err.message, true);
  } finally {
    if (resumeAfter && playback && playback.device && playback.device.id) {
      try {
        const freshToken = await getToken();
        await fetch(
          "https://api.spotify.com/v1/me/player/play?device_id=" + encodeURIComponent(playback.device.id),
          {
            method: "PUT",
            headers: { Authorization: `Bearer ${freshToken}` }
          }
        );
      } catch (_) {}
    }
  }
}

function versionsOf(track) {
  if (!track) return [];
  const out = [];
  const seen = new Set();
  const order = [sourceName(), ...Object.keys(cache).filter(n => n !== sourceName())];

  for (const name of order) {
    const list = (cache[name] && cache[name].tracks) || [];
    for (const t of list) {
      if (t.uri !== track.uri && (!track.isrc || t.isrc !== track.isrc) && !sameRecording(t, track)) continue;
      if (seen.has(t.uri)) continue;
      seen.add(t.uri);
      out.push({ ...t, sourcePlaylist: name });
    }
  }
  return out;
}

function findCachedTrack(uri) {
  if (!uri) return null;
  if (window._uriTrackMap && window._uriTrackMap.has(uri)) {
    return window._uriTrackMap.get(uri);
  }
  for (const name of Object.keys(cache)) {
    const hit = cache[name].tracks.find(t => t.uri === uri);
    if (hit) return hit;
  }
  return currentTrack && currentTrack.uri === uri ? currentTrack : null;
}

function applyRatingGridVisibility() {
  if (!ratingListsCache || !Object.keys(ratingListsCache).length) {
    ratingListsCache = readRatingListsCache();
  }
  const ratingNames = [RATING_LIST_2_NAME, RATING_LIST_3_NAME];
  for (const name of ratingNames) {
    if (ratingOn) {
      const stored = ratingListsCache[name];
      if (!PLAYLISTS[name]) {
        PLAYLISTS[name] = {
          id: (stored && stored.id) || ("rating_list_" + name),
          label: name,
          image: null,
          local: true,
          ratingList: true
        };
      } else {
        PLAYLISTS[name].local = true;
        PLAYLISTS[name].ratingList = true;
        PLAYLISTS[name].image = null;
      }
      if (!SOURCE_CANDIDATES.includes(name)) {
        SOURCE_CANDIDATES.push(name);
      }
    } else {
      delete PLAYLISTS[name];
      const idx = SOURCE_CANDIDATES.indexOf(name);
      if (idx >= 0) SOURCE_CANDIDATES.splice(idx, 1);
    }
  }
  if (!ratingOn) {
    const cur = typeof sourceName === "function" ? sourceName() : "";
    if (ratingNames.includes(cur)) {
      const fallback = SOURCE_CANDIDATES.find(n => !ratingNames.includes(n)) || "";
      localStorage.setItem("sp_source", fallback);
      const sourcesLabel = document.getElementById("sources-label");
      if (sourcesLabel) sourcesLabel.textContent = fallback;
      if (typeof renderTracks === "function") renderTracks();
    }
  }
  if (typeof renderGrid === "function") renderGrid("target");
  if (typeof renderSourceGrid === "function") renderSourceGrid();
  document.querySelectorAll("[data-playlist], [data-source]").forEach(el => {
    const val = el.dataset.playlist || el.dataset.source || "";
    if (ratingNames.includes(val)) {
      ensureRatingCardCoverSlot(el);
    }
  });
}

function readRatingListsCache() {
  const raw = localStorage.getItem(RATING_LISTS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeRatingListsCache() {
  localStorage.setItem(RATING_LISTS_KEY, JSON.stringify(ratingListsCache));
}

function migrateRatingListsToOwnStorage() {
  ratingListsCache = readRatingListsCache();
  let listsChanged = false;

  for (const [key, val] of Object.entries(ratingListsCache)) {
    if (key !== RATING_LIST_2_NAME && key !== RATING_LIST_3_NAME) {
      delete ratingListsCache[key];
      listsChanged = true;
    } else if (val && typeof val === "object") {
      val.local = true;
      val.ratingList = true;
      cache[key] = { ...val, local: true, ratingList: true };
    }
  }

  if (listsChanged) writeRatingListsCache();
  writeCache();
}

function rebuildRatingListsFromCache(sourceMap) {
  ratingListsCache = readRatingListsCache();
  migrateRatingListsToOwnStorage();
  const map = sourceMap && typeof sourceMap === "object" ? sourceMap : ratingsMap();
  const byUri = new Map();
  for (const entry of Object.values(cache)) {
    if (!entry || !Array.isArray(entry.tracks)) continue;
    for (const t of entry.tracks) {
      if (t && t.uri && !byUri.has(t.uri)) byUri.set(t.uri, t);
    }
  }
  const list2 = ensureRatingListEntry(RATING_LIST_2_NAME, null);
  const list3 = ensureRatingListEntry(RATING_LIST_3_NAME, null);
  list2.tracks = [];
  list3.tracks = [];
  for (const [uri, r] of Object.entries(map)) {
    const val = Number(r);
    if (val !== 2 && val !== 3) continue;
    const base = byUri.get(uri) || { uri, name: uri, artists: "", durationMs: 0 };
    if (val === 2) {
      const item2 = { ...base };
      list2.tracks.push(item2);
      if (!list2.image && item2.image) list2.image = item2.image;
    }
    if (val === 3) {
      const item3 = { ...base };
      list3.tracks.push(item3);
      if (!list3.image && item3.image) list3.image = item3.image;
    }
  }
  list2.total = list2.tracks.length;
  list3.total = list3.tracks.length;
  list2.loadedAt = Date.now();
  list3.loadedAt = Date.now();
  cache[RATING_LIST_2_NAME] = { ...list2, local: true, ratingList: true };
  cache[RATING_LIST_3_NAME] = { ...list3, local: true, ratingList: true };
  writeRatingListsCache();
  writeCache();
}

function ensureRatingListEntry(name, track) {
  if (!name) return null;
  if (!ratingListsCache[name]) {
    ratingListsCache[name] = {
      id: "rating_list_" + name,
      label: name,
      image: (track && track.image) || (currentTrack && currentTrack.image) || null,
      loadedAt: Date.now(),
      total: 0,
      tracks: [],
      local: true,
      ratingList: true
    };
  } else {
    ratingListsCache[name].local = true;
    ratingListsCache[name].ratingList = true;
    if (!Array.isArray(ratingListsCache[name].tracks)) {
      ratingListsCache[name].tracks = [];
    }
  }
  return ratingListsCache[name];
}

function syncRatedTrackLists(track, rating) {
  if (!track || !track.uri) return;
  const val = rating === 2 || rating === 3 ? rating : 1;
  const list2 = ensureRatingListEntry(RATING_LIST_2_NAME, track);
  const list3 = ensureRatingListEntry(RATING_LIST_3_NAME, track);

  const upsert = (entry, include) => {
    if (!entry) return;
    const idx = entry.tracks.findIndex(t => t && t.uri === track.uri);
    if (include) {
      const item = idx >= 0 ? { ...entry.tracks[idx], ...track } : { ...track };
      if (idx >= 0) entry.tracks[idx] = item;
      else entry.tracks.push(item);
      if (!entry.image && item.image) entry.image = item.image;
    } else if (idx >= 0) {
      entry.tracks.splice(idx, 1);
    }
    entry.total = entry.tracks.length;
    entry.loadedAt = Date.now();
  };

  upsert(list2, val === 2);
  upsert(list3, val === 3);
  writeRatingListsCache();
  applyRatingGridVisibility();
  const activeSrc = typeof sourceName === "function" ? sourceName() : "";
  if (activeSrc === RATING_LIST_2_NAME || activeSrc === RATING_LIST_3_NAME) {
    renderTracks();
  }
}

async function hydrateRatingListsState(token) {
  ratingListsCache = readRatingListsCache();
  migrateRatingListsToOwnStorage();
  if (typeof OFFLINE === "undefined" || !OFFLINE) {
    try {
      const map = await syncRatingsPull(token);
      rebuildRatingListsFromCache(map);
      applyRatingGridVisibility();
      return map;
    } catch (_) {}
  }
  rebuildRatingListsFromCache();
  applyRatingGridVisibility();
  return ratingsMap();
}

function getRatingListEntry(name) {
  if (name !== RATING_LIST_2_NAME && name !== RATING_LIST_3_NAME) return null;
  if (!ratingListsCache || !Object.keys(ratingListsCache).length) {
    ratingListsCache = readRatingListsCache();
  }
  return ratingListsCache[name] || null;
}

function ratingsMap() {
  const raw = localStorage.getItem(RATINGS_KEY);
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (_) { return {}; }
}

function getSongRating(uri) {
  if (!uri) return 1;
  const r = Number(ratingsMap()[uri]);
  return r === 2 || r === 3 ? r : 1;
}

function collectRatedTracks(minRating) {
  const map = ratingsMap();
  const seen = new Set();
  const out = [];
  const pushTrack = t => {
    if (!t || !t.uri || seen.has(t.uri)) return;
    const r = getSongRating(t.uri);
    if (r >= minRating) {
      seen.add(t.uri);
      out.push({ ...t, _rating: r });
    }
  };
  for (const entry of Object.values(cache)) {
    if (!entry || !Array.isArray(entry.tracks)) continue;
    for (const t of entry.tracks) pushTrack(t);
  }
  for (const [uri, r] of Object.entries(map)) {
    if (Number(r) >= minRating && !seen.has(uri)) {
      seen.add(uri);
      out.push({ uri, name: uri, artists: "", durationMs: 0, _rating: Number(r) });
    }
  }
  return out;
}

function readPendingRatings() {
  const raw = localStorage.getItem(RATINGS_PENDING_KEY);
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (_) { return {}; }
}

function writePendingRatings(pending) {
  localStorage.setItem(RATINGS_PENDING_KEY, JSON.stringify(pending));
}

async function flushPendingRatings(token) {
  const pending = readPendingRatings();
  const entries = Object.entries(pending);
  if (!entries.length) return;
  const authToken = token || (typeof getToken === "function" ? await getToken() : null);
  if (!authToken) return;
  const remaining = { ...pending };
  for (const [uri, rating] of entries) {
    const val = rating === 2 || rating === 3 ? rating : 1;
    try {
      const res = await fetch(RATINGS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: authToken, trackUri: uri, rating: val })
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (!data || data.error) continue;
      delete remaining[uri];
    } catch (_) {}
  }
  writePendingRatings(remaining);
}

async function createRatedPlaylist(minRating) {
  if (OFFLINE) {
    setFeedback("Offline mode: cannot create playlist", true);
    return;
  }
  const tracks = collectRatedTracks(minRating);
  const uris = tracks.map(t => t.uri).filter(u => typeof u === "string" && u.startsWith("spotify:track:"));
  if (!uris.length) {
    setFeedback("No rated tracks found", true);
    return;
  }
  try {
    setStatus("Creating playlist…");
    const token = await getToken();
    const userId = await ensureIdentity(token);
    const title = minRating === 3 ? "Rated 3★" : "Rated 2★ & 3★";
    const createRes = await fetch(`https://api.spotify.com/v1/users/${encodeURIComponent(userId)}/playlists`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: title, public: false, description: `${uris.length} tracks rated ${minRating}★+` })
    });
    if (!createRes.ok) throw new Error("ERROR create playlist " + createRes.status);
    const created = await createRes.json();
    for (let i = 0; i < uris.length; i += 100) {
      const chunk = uris.slice(i, i + 100);
      const addRes = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(created.id)}/tracks`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ uris: chunk })
      });
      if (!addRes.ok) throw new Error("ERROR add tracks " + addRes.status);
    }
    setStatus("");
    setFeedback(`Created "${title}" (${uris.length} tracks)`, false);
  } catch (err) {
    setStatus("");
    setFeedback(err.message, true);
  }
}

async function syncRatingsPull(token) {
  const authToken = token || (typeof getToken === "function" ? await getToken() : null);
  if (!authToken) return ratingsMap();
  await flushPendingRatings(authToken);
  const res = await fetch(RATINGS_URL + "?accessToken=" + encodeURIComponent(authToken), { cache: "no-store" });
  if (!res.ok) throw new Error("ERROR ratings pull " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR ratings pull " + data.error);
  const items = Array.isArray(data.items) ? data.items : [];
  const map = applyRatingsFromWix(items);
  rebuildRatingListsFromCache(map);
  applyRatingGridVisibility();
  return map;
}

async function setSongRating(uri, rating) {
  if (!uri) return;
  const val = rating === 2 || rating === 3 ? rating : 1;
  const map = ratingsMap();
  const prevVal = Number(map[uri] || 1);
  if (val === 1 && prevVal === 1) return;

  if (val === 1) {
    delete map[uri];
  } else {
    map[uri] = val;
  }
  localStorage.setItem(RATINGS_KEY, JSON.stringify(map));
  paintRatingPill();

  let trackObj = currentTrack && currentTrack.uri === uri ? currentTrack : { uri };
  for (const entry of Object.values(cache)) {
    if (!entry || !Array.isArray(entry.tracks)) continue;
    const found = entry.tracks.find(t => t && t.uri === uri);
    if (found) {
      trackObj = { ...found, ...trackObj };
      break;
    }
  }
  syncRatedTrackLists(trackObj, val);

  const pending = readPendingRatings();
  pending[uri] = val === 1 ? "delete" : val;
  writePendingRatings(pending);
  Promise.resolve(typeof getToken === "function" ? getToken() : null)
    .then(async token => {
      const authToken = token || localStorage.getItem("sp_access_token") || localStorage.getItem("sp_token") || "";
      if (!authToken) throw new Error("ERROR no access token");
      const action = val === 1 ? "delete" : "upsert";
      const cachedUserId = typeof readCachedVerifiedMe === "function" ? readCachedVerifiedMe(authToken) : null;
      const body = { accessToken: authToken, trackUri: uri, rating: val, action };
      if (cachedUserId) {
        body.userId = cachedUserId;
      }
      const res = await fetch(RATINGS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error("ERROR rating save " + res.status);
      const data = await res.json();
      if (data && data.error) throw new Error("ERROR wix rating: " + data.error);
      if (data && data.userId && typeof writeCachedVerifiedMe === "function") {
        writeCachedVerifiedMe(authToken, data.userId);
      }
      const nextPending = readPendingRatings();
      delete nextPending[uri];
      writePendingRatings(nextPending);
      setFeedback(val === 1 ? "Rating removed from Wix" : "Rating synced to Wix", false);
    })
    .catch(err => setFeedback(err.message, true));
}

function paintRatingPill() {
  const pill = document.getElementById("np-rating-pill");
  const view = document.getElementById("player-view");
  if (!pill) return;
  pill.style.display = ratingOn ? "inline-flex" : "none";
  if (view) {
    view.classList.toggle("has-rating-bar", ratingOn);
  }
  if (!ratingOn) return;
  const activeScore = currentTrack ? getSongRating(currentTrack.uri) : 1;
  pill.dataset.score = String(activeScore);
  for (const btn of pill.querySelectorAll("button[data-rating]")) {
    const stage = Number(btn.dataset.rating);
    const active = activeScore >= 2 && stage <= activeScore;
    btn.classList.toggle("active", active);
    btn.classList.toggle("rating-2", active && activeScore === 2);
    btn.classList.toggle("rating-3", active && activeScore === 3);
  }
}

function parseTrackIds(text) {
  const ids = [];
  for (const line of text.split(/\s+/)) {
    const m = line.match(/(?:track[/:])([0-9A-Za-z]{22})/) || line.match(/^([0-9A-Za-z]{22})$/);
    if (m) ids.push(m[1]);
  }
  return [...new Set(ids)];
}

async function syncPull(token) {
  const res = await fetch(SYNC_URL + "?accessToken=" + encodeURIComponent(token));
  if (!res.ok) throw new Error("ERROR sync pull " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR sync pull " + data.error);
  const items = data.items || [];
  const local = hiddenMap();
  const localCount = Object.values(local).reduce((n, l) => n + l.length, 0);
  if (!items.length && localCount > 0) return local;
  const byId = {};
  for (const [name, entry] of Object.entries(PLAYLISTS)) byId[entry.id] = name;
  const map = {};
  for (const row of items) {
    const name = byId[row.playlistId];
    if (!name) continue;
    if (!map[name]) map[name] = [];
    if (!map[name].includes(row.trackUri)) map[name].push(row.trackUri);
  }
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(map));
  return map;
}

async function syncPush(token, playlistId, trackUri, hidden) {
  const res = await fetch(SYNC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: token, playlistId, trackUri, hidden })
  });
  if (!res.ok) throw new Error("ERROR sync push " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR sync push " + data.error);
}

function hiddenMap() {
  const raw = localStorage.getItem(HIDDEN_KEY);
  return raw ? JSON.parse(raw) : {};
}

function refreshTrackIndexAndKeys() {
  if (!window._uriTrackMap) window._uriTrackMap = new Map();
  else window._uriTrackMap.clear();
  if (typeof currentTrack !== "undefined" && currentTrack && currentTrack.uri) {
    window._uriTrackMap.set(currentTrack.uri, currentTrack);
  }
  const normTitle = s => String(s || "")
    .toLowerCase()
    .replace(/\s*[\(\[\{][^\)\]\}]*[\)\]\}]/g, "")
    .replace(/\s*-\s*(remaster(ed)?|single|album|bonus|radio|extended|original|deluxe|version|mix|edit|live|acoustic|mono|stereo|explicit|clean)\b.*$/i, "")
    .replace(/[^a-z0-9]+/g, "");
  const normArtist = s => String(s || "").split(",")[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (typeof cache === "undefined" || !cache) return;
  for (const entry of Object.values(cache)) {
    if (!entry || !Array.isArray(entry.tracks)) continue;
    for (const t of entry.tracks) {
      if (!t || typeof t !== "object") continue;
      if (t.uri) window._uriTrackMap.set(t.uri, t);
      const nt = normTitle(t.name);
      const na = normArtist(t.artists);
      const durBucket = Math.round((Number(t.durationMs) || 0) / 3000);
      t._recKey = nt && na ? `${nt}|${na}|${durBucket}` : "";
    }
  }
}

function scheduleWriteCache(flushNow = false) {
  if (typeof writeCache !== "function") return;
  if (flushNow) {
    if (window._writeCacheTimer) {
      clearTimeout(window._writeCacheTimer);
      window._writeCacheTimer = null;
    }
    refreshTrackIndexAndKeys();
    writeCache();
    return;
  }
  refreshTrackIndexAndKeys();
  if (window._writeCacheTimer) clearTimeout(window._writeCacheTimer);
  window._writeCacheTimer = setTimeout(() => {
    window._writeCacheTimer = null;
    writeCache();
  }, 300);
}

function lookupTrack(uri) {
  if (!uri) return null;
  if (window._uriTrackMap && window._uriTrackMap.has(uri)) {
    return window._uriTrackMap.get(uri);
  }
  refreshTrackIndexAndKeys();
  if (window._uriTrackMap && window._uriTrackMap.has(uri)) {
    return window._uriTrackMap.get(uri);
  }
  for (const name of Object.keys(cache)) {
    const hit = cache[name].tracks.find(t => t.uri === uri);
    if (hit) return hit;
  }
  return null;
}

function isHidden(name, uri) {
  if (isSpotifyLocalTrack(uri)) return true;

  const map = hiddenMap();
  const list = map[name] || [];
  if (!list.length) return false;

  if (!window._hiddenSets) window._hiddenSets = {};
  if (!window._hiddenSets[name] || window._hiddenSets[name]._raw !== list) {
    window._hiddenSets[name] = new Set(list);
    window._hiddenSets[name]._raw = list;
  }

  if (window._hiddenSets[name].has(uri)) return true;

  const ref = lookupTrack(uri) || (currentTrack && currentTrack.uri === uri ? currentTrack : null);
  if (!ref) return false;

  return list.some(u => {
    const t = lookupTrack(u);
    return t ? sameRecording(t, ref) : false;
  });
}

function setHidden(name, uri, value) {
  const map = hiddenMap();
  const list = map[name] || [];
  const idx = list.indexOf(uri);
  if (value && idx === -1) list.push(uri);
  if (!value && idx !== -1) list.splice(idx, 1);
  map[name] = list;
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(map));
  paintSongsProgress();
  const entry = PLAYLISTS[name];
  if (entry && entry.id) {
    getToken()
      .then(token => syncPush(token, entry.id, uri, value))
      .catch(err => setFeedback(err.message, true));
  }
}

function playableTracks(name) {
  const targetName = name || getPlaybackSource();
  const all = filterQueue
    ? queueTracks(targetName)
    : (typeof getTracksForSource === "function"
      ? getTracksForSource(targetName)
      : ((cache[targetName] && cache[targetName].tracks) || []));
  return all.filter(t => !isHidden(targetName, t.uri) && !isSpotifyLocalTrack(t));
}

function exportHidden() {
  const blob = new Blob([JSON.stringify(hiddenMap(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "hidden-" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
}

function importHidden(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("ERROR invalid file");
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(data));
      renderTracks();
      renderGrid();
      setFeedback("hidden imported", false);
    } catch (err) {
      setFeedback(err.message, true);
    }
  };
  reader.readAsText(file);
}

async function unhideAll() {
  const name = sourceName();
  const map = hiddenMap();
  const list = (map[name] || []).slice();
  if (!list.length) return;

  showAppDialog({
    type: "change",
    isQuestion: true,
    title: "Unfilter All Songs",
    text: "Are you sure you want to unfilter all hidden songs in " + name + "?",
    onConfirm: async () => {
      map[name] = [];
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(map));
      renderTracks();
      renderGrid();
      setFeedback("unfiltered all in " + name, false);
      try {
        const token = await getToken();
        const id = PLAYLISTS[name] && PLAYLISTS[name].id;
        if (!id) return;
        await Promise.all(list.map(uri => syncPush(token, id, uri, false).catch(() => null)));
      } catch (err) {
        setFeedback(err.message, true);
      }
    }
  });
}

async function reloadGridPlaylists() {
  const token = await getToken();
  const hidden = hiddenGrid();
  const names = Object.keys(PLAYLISTS).filter(n => !PLAYLISTS[n].extra && !hidden.includes(n));
  for (let i = 0; i < names.length; i++) {
    setStatus("Reloading " + (i + 1) + "/" + names.length + ": " + names[i]);
    try {
      await loadPlaylist(names[i], token);
    } catch (err) {
      setFeedback(err.message, true);
    }
  }
  setStatus("");
  renderGrid();
  renderTracks();
  highlightTracks();
}

async function createPlaylistWithTracks(name, uris, token) {
  const plRes = await fetch("https://api.spotify.com/v1/me/playlists", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ name, public: false, description: "Created by spotifylter" })
  });
  if (!plRes.ok) throw new Error("ERROR create " + plRes.status);
  const pl = await plRes.json();
  const unique = [...new Set(uris)];
  for (let i = 0; i < unique.length; i += 100) {
    const batch = unique.slice(i, i + 100);
    let attempt = 0;
    while (true) {
      const addRes = await fetch("https://api.spotify.com/v1/playlists/" + pl.id + "/items", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ uris: batch })
      });
      if (addRes.ok) break;
      throw new Error("ERROR add " + addRes.status);
    }
  }
  return pl;
}

async function ensureLoaded(names, token) {
  for (const name of names) {
    const c = cache[name];
    if (c && c.tracks && c.tracks.length && !c.partial) continue;
    setStatus("Loading " + name);
    await loadPlaylist(name, token);
  }
}

function schedulePendingReplay() {
  clearTimeout(pendingReplayTimer);
  if (!pendingQueue.length) return;
  const remaining = apiHoldUntil() - Date.now();
  const delay = remaining > 0 ? remaining + 1000 : 1000;
  pendingReplayTimer = setTimeout(() => {
    if (pendingQueue.length && apiHoldUntil() <= Date.now()) {
      replayPending();
    }
  }, delay);
}

async function undoLastHide() {
  if (!lastAutoHidden) {
    setFeedback("Nothing to undo", false);
    return;
  }
  const { playlistName, track } = lastAutoHidden;
  lastAutoHidden = null;
  setHidden(playlistName, track.uri, false);
  if (sourceName() !== playlistName) {
    await selectSource(playlistName, false);
  }
  try {
    const token = await getToken();
    currentTrack = track;
    await playFromGesture(track, token);
    updatePlayerBar(track);
    renderTracks();
    highlightTracks();
    markGridHasTrack();
    paintVersionsButton();
    setFeedback("Restored " + track.name, false);
  } catch (err) {
    setFeedback(err.message, true);
  }
}
