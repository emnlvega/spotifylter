function readTracksMetadataStore() {
  const raw = localStorage.getItem(TRACKS_METADATA_KEY);
  if (!raw) return { byId: {}, uriToId: {}, maxId: 0 };
  try {
    const parsed = JSON.parse(raw);
    const byId = parsed && parsed.byId && typeof parsed.byId === "object" ? parsed.byId : {};
    const uriToId = parsed && parsed.uriToId && typeof parsed.uriToId === "object" ? parsed.uriToId : {};
    let maxId = Number(parsed && parsed.maxId) || 0;
    for (const k of Object.keys(byId)) {
      const n = Number(k);
      if (Number.isFinite(n) && n > maxId) maxId = n;
    }
    return { byId, uriToId, maxId };
  } catch (_) {
    return { byId: {}, uriToId: {}, maxId: 0 };
  }
}

async function pushLocalNormalizedToWix(token) {
  const authToken = token || (typeof getToken === "function" ? await getToken() : "");
  if (!authToken) throw new Error("ERROR no token");

  const metaRes = await pushTracksMetadataToWix(authToken);
  const nextUriToId = metaRes.nextUriToId;

  let pushedPlaylists = 0;
  for (const [name, entry] of Object.entries(cache || {})) {
    if (!entry || entry.ratingList || !Array.isArray(entry.tracks) || !entry.tracks.length) continue;
    const playlistId = entry.id || (PLAYLISTS[name] && PLAYLISTS[name].id);
    if (!playlistId) continue;

    const trackIds = [];
    for (const t of entry.tracks) {
      const uri = t && (t.uri || t.trackUri);
      const id = uri ? nextUriToId[uri] : t && t.spotifylterId;
      if (id) trackIds.push(Number(id));
    }

    const plRes = await fetch(SPOT_PLAYLISTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: authToken,
        playlistId,
        label: entry.label || name,
        image: entry.image || "",
        isLocal: Boolean(entry.local || String(name).startsWith("local:")),
        snapshotId: entry.snapshot_id || "",
        loadedAt: Number(entry.loadedAt) || Date.now(),
        trackIds
      })
    });
    if (!plRes.ok) {
      throw new Error("ERROR spotplaylists HTTP " + plRes.status);
    }
    const plJson = await plRes.json().catch(() => ({}));
    if (plJson.error) {
      throw new Error("ERROR spotplaylists " + plJson.error);
    }
    pushedPlaylists++;
    await new Promise(r => setTimeout(r, 150));
  }

  const hMap = hiddenMap();
  let pushedHidden = 0;
  for (const [name, uris] of Object.entries(hMap || {})) {
    if (!Array.isArray(uris) || !uris.length) continue;
    const playlistId = (cache[name] && cache[name].id) || (PLAYLISTS[name] && PLAYLISTS[name].id);
    if (!playlistId) continue;
    const hiddenIds = uris
      .map(u => Number(nextUriToId[u]))
      .filter(n => Number.isFinite(n) && n > 0);

    const hRes = await fetch(SPOT_HIDDEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: authToken,
        playlistId,
        hiddenIds
      })
    });
    if (!hRes.ok) {
      throw new Error("ERROR hiddenplaylists HTTP " + hRes.status);
    }
    const hJson = await hRes.json().catch(() => ({}));
    if (hJson.error) {
      throw new Error("ERROR hiddenplaylists " + hJson.error);
    }
    pushedHidden++;
    await new Promise(r => setTimeout(r, 150));
  }

  return {
    pushedTracks: metaRes.pushedTracks,
    pushedPlaylists,
    pushedHidden
  };
}

function toSafeDurationMs(val) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function isPlaceholderTrackName(name, uriOrId) {
  const s = String(name || "").trim();
  if (!s) return true;
  if (s === "Unknown") return true;
  if (uriOrId && s === "Track " + String(uriOrId).replace(/^spotify:track:/, "")) return true;
  return false;
}

function mergeTrackMetaFields(base, incoming) {
  const cur = base || {};
  const next = incoming || {};
  const uri = next.uri || next.trackUri || cur.uri || cur.trackUri || "";
  const spotifyId = next.spotifyId || cur.spotifyId || uri.replace(/^spotify:track:/, "");

  const curName = cur.name;
  const nextName = next.name;
  const name = !isPlaceholderTrackName(nextName, spotifyId)
    ? String(nextName).trim()
    : (!isPlaceholderTrackName(curName, spotifyId)
        ? String(curName).trim()
        : ("Track " + spotifyId));

  const curArtists = String(cur.artists || "").trim();
  const nextArtists = String(next.artists || "").trim();
  const artists = (nextArtists && nextArtists !== "Unknown")
    ? nextArtists
    : ((curArtists && curArtists !== "Unknown") ? curArtists : "Unknown");

  const nextDur = toSafeDurationMs(next.durationMs);
  const curDur = toSafeDurationMs(cur.durationMs);
  const durationMs = nextDur > 0 ? nextDur : curDur;

  const image = String(next.image || "").trim() || String(cur.image || "").trim() || "";
  const isrc = String(next.isrc || "").trim() || String(cur.isrc || "").trim() || "";

  return { uri, spotifyId, name, artists, durationMs, image, isrc };
}

function writeTracksMetadataStore(store) {
  safeSetLocalStorage(TRACKS_METADATA_KEY, JSON.stringify({
    byId: store.byId || {},
    uriToId: store.uriToId || {},
    maxId: Number(store.maxId) || 0
  }));
}

function normalizeTrackMetaRecord(track, spotifylterId) {
  const idNum = Number(spotifylterId);
  const existingStore = typeof readTracksMetadataStore === "function" ? readTracksMetadataStore() : null;
  const uri = (track && (track.uri || track.trackUri)) || "";
  const existingId = existingStore && uri ? existingStore.uriToId[uri] : null;
  const existingRec = existingStore
    ? (existingStore.byId[String(idNum)] || (existingId ? existingStore.byId[String(existingId)] : null))
    : null;

  const merged = mergeTrackMetaFields(existingRec, track);
  return {
    spotifylterId: idNum,
    spotifyId: merged.spotifyId,
    trackUri: merged.uri,
    name: merged.name,
    artists: merged.artists,
    durationMs: merged.durationMs,
    image: merged.image,
    isrc: merged.isrc
  };
}

function toRuntimeTrackFromMeta(rec) {
  const dur = toSafeDurationMs(rec.durationMs);
  return {
    spotifylterId: Number(rec.spotifylterId),
    uri: rec.trackUri,
    name: rec.name || ("Track " + String(rec.trackUri || "").replace(/^spotify:track:/, "")),
    artists: rec.artists || "Unknown",
    durationMs: dur,
    image: rec.image || null,
    isrc: rec.isrc || null
  };
}

async function ensureTracksMetadata(tracks, token) {
  const store = readTracksMetadataStore();
  const ids = [];
  const toPush = [];
  for (const t of (tracks || [])) {
    if (!t || !t.uri) continue;
    let id = store.uriToId[t.uri];
    if (!id) {
      store.maxId = (Number(store.maxId) || 0) + 1;
      id = store.maxId;
      store.uriToId[t.uri] = id;
    }
    const rec = normalizeTrackMetaRecord(t, id);
    store.byId[String(id)] = rec;
    ids.push(id);
    toPush.push(rec);
  }
  writeTracksMetadataStore(store);

  if (!OFFLINE && token && toPush.length) {
    for (let i = 0; i < toPush.length; i += 500) {
      const batch = toPush.slice(i, i + 500);
      try {
        const res = await fetch(TRACKS_METADATA_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken: token, tracks: batch })
        });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.items)) {
            const latest = readTracksMetadataStore();
            for (const row of json.items) {
              if (row && row.trackUri && row.spotifylterId) {
                const srvId = Number(row.spotifylterId);
                const curRec = latest.byId[String(latest.uriToId[row.trackUri])] || latest.byId[String(srvId)];
                if (curRec) {
                  latest.byId[String(srvId)] = { ...curRec, spotifylterId: srvId };
                  latest.uriToId[row.trackUri] = srvId;
                  if (srvId > latest.maxId) latest.maxId = srvId;
                }
              }
            }
            writeTracksMetadataStore(latest);
          }
        }
      } catch (_) {}
      if (i + 500 < toPush.length) await new Promise(r => setTimeout(r, 200));
    }
  }
  return ids;
}

async function hydrateTrackIdsBatched(trackIds, token) {
  const store = readTracksMetadataStore();
  const missingIds = [];
  for (const rawId of (trackIds || [])) {
    const id = Number(rawId);
    if (!Number.isFinite(id) || id <= 0) continue;
    const existing = store.byId[String(id)];
    const incomplete = !existing || isPlaceholderTrackName(existing.name, existing.trackUri) || !existing.artists || existing.artists === "Unknown";
    if (!existing || incomplete) missingIds.push(id);
  }

  if (missingIds.length && !OFFLINE && token) {
    for (let i = 0; i < missingIds.length; i += 600) {
      const batch = missingIds.slice(i, i + 600);
      try {
        const res = await fetch(TRACKS_METADATA_URL + "?accessToken=" + encodeURIComponent(token) + "&ids=" + encodeURIComponent(batch.join(",")));
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.items)) {
            const cur = readTracksMetadataStore();
            for (const item of json.items) {
              if (!item || !item.spotifylterId || !item.trackUri) continue;
              const numId = Number(item.spotifylterId);
              cur.byId[String(numId)] = normalizeTrackMetaRecord(item, numId);
              cur.uriToId[item.trackUri] = numId;
              if (numId > cur.maxId) cur.maxId = numId;
            }
            writeTracksMetadataStore(cur);
          }
        }
      } catch (_) {}
      if (i + 600 < missingIds.length) await new Promise(r => setTimeout(r, 250));
    }
  }

  const afterStore = readTracksMetadataStore();
  const stillMissingIds = [];
  for (const rawId of (trackIds || [])) {
    const id = Number(rawId);
    if (!Number.isFinite(id) || id <= 0) continue;
    const existing = afterStore.byId[String(id)];
    const incomplete = !existing || isPlaceholderTrackName(existing.name, existing.trackUri) || !existing.artists || existing.artists === "Unknown";
    if (incomplete) stillMissingIds.push(id);
  }

  if (stillMissingIds.length && !OFFLINE && token && apiHoldUntil() <= Date.now()) {
    const spotifyIds = stillMissingIds
      .map(id => {
        const rec = afterStore.byId[String(id)];
        const uri = (rec && rec.trackUri) || Object.keys(afterStore.uriToId).find(u => Number(afterStore.uriToId[u]) === id) || "";
        return (rec && rec.spotifyId) || uri.replace(/^spotify:track:/, "");
      })
      .filter(sid => /^[0-9A-Za-z]{22}$/.test(sid));

    for (let i = 0; i < spotifyIds.length; i += 50) {
      if (apiHoldUntil() > Date.now()) break;
      const chunk = spotifyIds.slice(i, i + 50);
      try {
        const res = await fetch("https://api.spotify.com/v1/tracks?ids=" + encodeURIComponent(chunk.join(",")), {
          headers: { Authorization: "Bearer " + token }
        });
        if (res.ok) {
          const data = await res.json();
          const cur = readTracksMetadataStore();
          for (const t of (data.tracks || [])) {
            if (!t || !t.uri) continue;
            const id = cur.uriToId[t.uri];
            if (!id) continue;
            cur.byId[String(id)] = normalizeTrackMetaRecord({
              uri: t.uri,
              name: t.name,
              artists: (t.artists || []).map(a => a.name).filter(Boolean).join(", ") || "Unknown",
              durationMs: toSafeDurationMs(t.duration_ms),
              image: t.album && t.album.images && t.album.images.length ? t.album.images[0].url : "",
              isrc: t.external_ids && t.external_ids.isrc ? t.external_ids.isrc : ""
            }, id);
          }
          writeTracksMetadataStore(cur);
        }
      } catch (_) {}
      if (i + 50 < spotifyIds.length) await new Promise(r => setTimeout(r, 250));
    }
  }

  const finalStore = readTracksMetadataStore();
  return (trackIds || []).map(rawId => {
    const id = Number(rawId);
    const rec = finalStore.byId[String(id)];
    if (rec) return toRuntimeTrackFromMeta(rec);
    const matchedUri = Object.keys(finalStore.uriToId).find(u => Number(finalStore.uriToId[u]) === id);
    const uri = matchedUri || ("spotify:track:" + id);
    const shortId = uri.replace(/^spotify:track:/, "");
    return {
      spotifylterId: id,
      uri,
      name: "Track " + shortId,
      artists: "Unknown",
      durationMs: 0,
      image: null,
      isrc: null
    };
  });
}

async function migrateLegacyDataToNormalized(token) {
  const authToken = token || (typeof getToken === "function" ? await getToken() : "");
  if (!authToken) throw new Error("ERROR no token");
  setStatus("Migrating legacy data to normalized collections...");
  let migratedPlaylists = 0;
  let migratedHidden = 0;

  try {
    const idxRes = await fetch(PLAYLIST_DATA_INDEX_URL + "?accessToken=" + encodeURIComponent(authToken));
    const idxJson = idxRes.ok ? await idxRes.json() : {};
    const indexItems = Array.isArray(idxJson.items) ? idxJson.items : [];
    for (const item of indexItems) {
      if (!item || !item.playlistId) continue;
      const dRes = await fetch(PLAYLIST_DATA_URL + "?accessToken=" + encodeURIComponent(authToken) + "&playlistId=" + encodeURIComponent(item.playlistId));
      const dJson = dRes.ok ? await dRes.json() : {};
      if (!dJson.data) continue;
      const parsed = JSON.parse(dJson.data);
      const tracks = Array.isArray(parsed && parsed.tracks) ? parsed.tracks : [];
      const trackIds = await ensureTracksMetadata(tracks, authToken);
      await fetch(SPOT_PLAYLISTS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: authToken,
          playlistId: item.playlistId,
          label: (parsed && parsed.label) || item.playlistId,
          image: (parsed && parsed.image) || "",
          isLocal: false,
          snapshotId: (parsed && parsed.snapshot_id) || item.snapshotId || "",
          loadedAt: Number(parsed && parsed.loadedAt) || Number(item.loadedAt) || Date.now(),
          trackIds
        })
      });
      migratedPlaylists++;
      await new Promise(r => setTimeout(r, 150));
    }
  } catch (_) {}

  try {
    const locRes = await fetch(LOCAL_PLAYLISTS_URL + "?accessToken=" + encodeURIComponent(authToken));
    const locJson = locRes.ok ? await locRes.json() : {};
    for (const item of (Array.isArray(locJson.items) ? locJson.items : [])) {
      if (!item || !item.playlistId) continue;
      const tracks = Array.isArray(item.tracks) ? item.tracks : [];
      const trackIds = await ensureTracksMetadata(tracks, authToken);
      await fetch(SPOT_PLAYLISTS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: authToken,
          playlistId: item.playlistId,
          label: item.label || item.playlistId,
          image: item.image || "",
          isLocal: true,
          snapshotId: "",
          loadedAt: Number(item.loadedAt) || Date.now(),
          trackIds
        })
      });
      migratedPlaylists++;
      await new Promise(r => setTimeout(r, 150));
    }
  } catch (_) {}

  for (const [name, entry] of Object.entries(cache || {})) {
    if (!entry || entry.ratingList || !Array.isArray(entry.tracks) || !entry.tracks.length || !entry.id) continue;
    const trackIds = await ensureTracksMetadata(entry.tracks, authToken);
    if (!OFFLINE) {
      await fetch(SPOT_PLAYLISTS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: authToken,
          playlistId: entry.id,
          label: entry.label || name,
          image: entry.image || "",
          isLocal: Boolean(entry.local),
          snapshotId: entry.snapshot_id || "",
          loadedAt: Number(entry.loadedAt) || Date.now(),
          trackIds
        })
      }).catch(() => {});
    }
  }

  try {
    const hRes = await fetch(SYNC_URL + "?accessToken=" + encodeURIComponent(authToken));
    const hJson = hRes.ok ? await hRes.json() : {};
    const rows = Array.isArray(hJson.items) ? hJson.items : [];
    const store = readTracksMetadataStore();
    const byPlaylist = new Map();
    for (const r of rows) {
      if (!r || !r.playlistId || !r.trackUri) continue;
      let id = store.uriToId[r.trackUri];
      if (!id) {
        store.maxId = (Number(store.maxId) || 0) + 1;
        id = store.maxId;
        store.uriToId[r.trackUri] = id;
        store.byId[String(id)] = normalizeTrackMetaRecord({ uri: r.trackUri }, id);
      }
      if (!byPlaylist.has(r.playlistId)) byPlaylist.set(r.playlistId, new Set());
      byPlaylist.get(r.playlistId).add(Number(id));
    }
    writeTracksMetadataStore(store);
    for (const [playlistId, idSet] of byPlaylist.entries()) {
      await fetch(SPOT_HIDDEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: authToken,
          playlistId,
          hiddenIds: [...idSet]
        })
      });
      migratedHidden++;
      await new Promise(r => setTimeout(r, 150));
    }
  } catch (_) {}

  setStatus("");
  setFeedback("Migrated " + migratedPlaylists + " playlists and " + migratedHidden + " hidden lists", false);
  return { migratedPlaylists, migratedHidden };
}

function readLegacyCacheForMigration() {
  const candidateKeys = ["sp_cache_v3", "sp_cache_v2", "sp_cache_v1", CACHE_KEY];
  const merged = {};
  for (const key of candidateKeys) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") continue;
      for (const [name, entry] of Object.entries(parsed)) {
        if (!entry || typeof entry !== "object") continue;
        const prev = merged[name];
        const prevCount = prev && Array.isArray(prev.tracks) ? prev.tracks.length : 0;
        const nextCount = Array.isArray(entry.tracks) ? entry.tracks.length : 0;
        if (!prev || nextCount >= prevCount) {
          merged[name] = entry;
        }
      }
    } catch (_) {}
  }
  return merged;
}

function safeSetLocalStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    if (err && (err.name === "QuotaExceededError" || err.code === 22 || err.code === 1014)) {
      const disposableKeys = ["sp_cache_v3", "sp_cache_v2", "sp_cache_v1", "sp_api_log_v1"];
      for (const k of disposableKeys) {
        if (k !== key && localStorage.getItem(k) !== null) {
          localStorage.removeItem(k);
          try {
            localStorage.setItem(key, value);
            return true;
          } catch (_) {}
        }
      }
    }
    throw err;
  }
}

function slimTrackRef(track) {
  if (!track || typeof track !== "object") return track;
  const uri = track.uri || track.trackUri || (track.spotifyId ? "spotify:track:" + track.spotifyId : "");
  const store = typeof readTracksMetadataStore === "function" ? readTracksMetadataStore() : null;
  const idVal = Number(track.spotifylterId);
  const id = Number.isFinite(idVal) && idVal > 0
    ? idVal
    : (store && uri ? Number(store.uriToId[uri] || 0) : 0);
  return id > 0 ? { spotifylterId: id, uri } : { uri };
}

function resolveFullTrackRef(refOrUri) {
  const isObj = refOrUri && typeof refOrUri === "object";
  const uri = isObj
    ? (refOrUri.uri || refOrUri.trackUri || (refOrUri.spotifyId ? "spotify:track:" + refOrUri.spotifyId : ""))
    : String(refOrUri || "");
  const idVal = isObj ? Number(refOrUri.spotifylterId) : NaN;
  const store = typeof readTracksMetadataStore === "function" ? readTracksMetadataStore() : null;

  if (store) {
    const id = Number.isFinite(idVal) && idVal > 0
      ? idVal
      : (uri ? Number(store.uriToId[uri] || 0) : 0);
    const rec = id > 0 ? store.byId[String(id)] : null;
    if (rec && typeof toRuntimeTrackFromMeta === "function") {
      return toRuntimeTrackFromMeta(rec);
    }
  }

  if (isObj) {
    const hasFull = Boolean(refOrUri.name || refOrUri.artists || refOrUri.durationMs || refOrUri.image);
    if (hasFull) return refOrUri;
  }
  return uri ? { uri, name: "Track " + uri.replace(/^spotify:track:/, ""), artists: "Unknown", durationMs: 0, image: null, isrc: null } : null;
}

function migrateLocalCacheToV4() {
  const sourceCache = readLegacyCacheForMigration();
  const store = readTracksMetadataStore();
  const nextCache = {};
  let migratedPlaylists = 0;
  let catalogedTracks = 0;

  for (const [name, entry] of Object.entries(sourceCache)) {
    if (!entry || typeof entry !== "object") continue;
    if (entry.ratingList || name === RATING_LIST_2_NAME || name === RATING_LIST_3_NAME) {
      nextCache[name] = entry;
      continue;
    }

    const rawTracks = Array.isArray(entry.tracks) ? entry.tracks : [];
    const slimTracks = [];

    for (const t of rawTracks) {
      if (!t || typeof t !== "object") continue;
      const uri = t.uri || t.trackUri || (t.spotifyId ? "spotify:track:" + t.spotifyId : "");
      if (!uri) continue;

      let id = Number(store.uriToId[uri]);
      if (!Number.isFinite(id) || id <= 0) {
        store.maxId = (Number(store.maxId) || 0) + 1;
        id = store.maxId;
        store.uriToId[uri] = id;
        catalogedTracks++;
      }

      const rec = normalizeTrackMetaRecord({ ...t, uri }, id);
      store.byId[String(id)] = rec;
      slimTracks.push({
        spotifylterId: id,
        uri: rec.trackUri
      });
    }

    const isLocal = Boolean(
      entry.local ||
      String(name).startsWith("local:") ||
      String(entry.id || "").startsWith("local_")
    );
    const playlistId = entry.id || ("local_" + name);

    nextCache[name] = {
      id: playlistId,
      label: entry.label || name,
      image: entry.image || null,
      loadedAt: Number(entry.loadedAt) || Date.now(),
      total: slimTracks.length,
      tracks: slimTracks,
      snapshot_id: entry.snapshot_id || null,
      local: isLocal
    };

    if (slimTracks.length) migratedPlaylists++;
  }

  writeTracksMetadataStore(store);
  cache = nextCache;
  writeCache();
  hydrateRatingListsState();

  return {
    migratedPlaylists,
    catalogedTracks,
    totalMetaTracks: Object.keys(store.byId).length
  };
}

async function pushLocalNormalizedToWix(token) {
  const authToken = token || (typeof getToken === "function" ? await getToken() : "");
  if (!authToken) throw new Error("ERROR no token");

  const store = readTracksMetadataStore();
  const allMeta = Object.values(store.byId || {});
  for (let i = 0; i < allMeta.length; i += 500) {
    const batch = allMeta.slice(i, i + 500);
    const res = await fetch(TRACKS_METADATA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: authToken, tracks: batch })
    });
    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      if (Array.isArray(json.items)) {
        const cur = readTracksMetadataStore();
        for (const row of json.items) {
          if (row && row.trackUri && row.spotifylterId) {
            const srvId = Number(row.spotifylterId);
            const prevId = cur.uriToId[row.trackUri];
            const rec = cur.byId[String(prevId)] || cur.byId[String(srvId)];
            if (rec) {
              cur.byId[String(srvId)] = { ...rec, spotifylterId: srvId };
              cur.uriToId[row.trackUri] = srvId;
              if (srvId > cur.maxId) cur.maxId = srvId;
            }
          }
        }
        writeTracksMetadataStore(cur);
      }
    }
    if (i + 500 < allMeta.length) await new Promise(r => setTimeout(r, 200));
  }

  const latestStore = readTracksMetadataStore();
  let pushedPlaylists = 0;
  for (const [name, entry] of Object.entries(cache || {})) {
    if (!entry || entry.ratingList || !Array.isArray(entry.tracks) || !entry.tracks.length) continue;
    const playlistId = entry.id || (PLAYLISTS[name] && PLAYLISTS[name].id);
    if (!playlistId) continue;

    const trackIds = [];
    for (const t of entry.tracks) {
      const uri = t && (t.uri || t.trackUri);
      const id = uri ? latestStore.uriToId[uri] : t && t.spotifylterId;
      if (id) trackIds.push(Number(id));
    }

    await fetch(SPOT_PLAYLISTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: authToken,
        playlistId,
        label: entry.label || name,
        image: entry.image || "",
        isLocal: Boolean(entry.local || String(name).startsWith("local:")),
        snapshotId: entry.snapshot_id || "",
        loadedAt: Number(entry.loadedAt) || Date.now(),
        trackIds
      })
    });
    pushedPlaylists++;
    await new Promise(r => setTimeout(r, 150));
  }

  const hMap = hiddenMap();
  let pushedHidden = 0;
  for (const [name, uris] of Object.entries(hMap || {})) {
    if (!Array.isArray(uris) || !uris.length) continue;
    const playlistId = (cache[name] && cache[name].id) || (PLAYLISTS[name] && PLAYLISTS[name].id);
    if (!playlistId) continue;
    const hiddenIds = uris
      .map(u => Number(latestStore.uriToId[u]))
      .filter(n => Number.isFinite(n) && n > 0);

    await fetch(SPOT_HIDDEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: authToken,
        playlistId,
        hiddenIds
      })
    });
    pushedHidden++;
    await new Promise(r => setTimeout(r, 150));
  }

  return { pushedPlaylists, pushedHidden };
}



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
  const res = await fetch(SPOT_PLAYLISTS_URL + "?accessToken=" + encodeURIComponent(token));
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
    const expectedIds = Array.isArray(item.trackIds) ? item.trackIds : [];
    const incompleteLocal = !local || local.partial || (Array.isArray(local.tracks) && local.tracks.length < expectedIds.length);
    if (wixAt <= localAt && !incompleteLocal) continue;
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
  writeCache();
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
      if (res.status === 429) {
        const ra = Number(res.headers.get("Retry-After"));
        if (Number.isFinite(ra) && ra > 0) apiHoldSet(ra);
        setStatus("");
        setFeedback("ERROR hold again — stopped after " + i + " items", true);
        return;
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
  writeCache();
}

function sourceName() {
  const saved = localStorage.getItem(SOURCE_KEY);
  if (saved && (SOURCE_CANDIDATES.includes(saved) || (typeof PLAYLISTS !== 'undefined' && PLAYLISTS[saved]))) {
    return saved;
  }
  return SOURCE_CANDIDATES[0];
}

async function syncPlaylist(name, token) {
  const entry = cache[name] || PLAYLISTS[name];
  if (entry && entry.local) return false;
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

  if (currentEntry.snapshot_id && meta.snapshot_id === currentEntry.snapshot_id) {
    currentEntry.loadedAt = Date.now();
    writeCache();
    return false;
  }

  await loadPlaylist(name, token, meta);
  return true;
}

async function syncPlaylistToWix(name, token) {
  const entry = cache[name];
  if (!entry || !entry.id || entry.ratingList) return;
  if (entry.partial) return;
  if (!entry.tracks || !entry.tracks.length) return;
  if (hasPending(entry.id)) {
    console.log("[data] push skip", name, "has pending queue");
    return;
  }
  const trackIds = await ensureTracksMetadata(entry.tracks, token);
  const payload = {
    accessToken: token,
    playlistId: entry.id,
    label: entry.label || name,
    image: entry.image || "",
    isLocal: Boolean(entry.local),
    snapshotId: entry.snapshot_id || "",
    loadedAt: Number(entry.loadedAt) || Date.now(),
    trackIds
  };
  console.log("[data] push start", name, trackIds.length + " trackIds");
  try {
    const res = await fetch(SPOT_PLAYLISTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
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
    console.log("[data] push ok", name, trackIds.length + " tracks");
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
      SPOT_PLAYLISTS_URL
        + "?accessToken=" + encodeURIComponent(token)
        + "&playlistId=" + encodeURIComponent(entry.id)
    );
    if (!res.ok) return false;
    const json = await res.json();
    const item = json && Array.isArray(json.items) ? json.items[0] : null;
    if (json.error || !item || !Array.isArray(item.trackIds) || !item.trackIds.length) return false;
    const tracks = await hydrateTrackIdsBatched(item.trackIds, token);
    cache[name] = {
      id: entry.id,
      label: item.label || entry.label,
      image: item.image || null,
      loadedAt: Number(item.loadedAt) || Date.now(),
      total: item.trackIds.length,
      snapshot_id: item.snapshotId || null,
      tracks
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

  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const checkKey = "sp_snap_check_" + entry.id;
  const lastCheck = Number(localStorage.getItem(checkKey) || 0);
  const shouldCheckSnap = !localComplete || !local.snapshot_id || (Date.now() - lastCheck >= weekMs);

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
      SPOT_PLAYLISTS_URL
        + "?accessToken=" + encodeURIComponent(token)
        + "&playlistId=" + encodeURIComponent(entry.id)
    );
    if (res.ok) {
      const json = await res.json();
      const item = json && Array.isArray(json.items) ? json.items[0] : null;
      if (!json.error && item && Array.isArray(item.trackIds) && item.trackIds.length) {
        await new Promise(r => setTimeout(r, 10));
        const tracks = await hydrateTrackIdsBatched(item.trackIds, token);
        wix = {
          label: item.label,
          image: item.image,
          total: item.trackIds.length,
          tracks,
          snapshot_id: item.snapshotId || null
        };
        wixAt = Number(item.loadedAt) || 0;
      }
    }
  } catch (_) {}

  if (wix && (!liveSnapshot || wix.snapshot_id === liveSnapshot)) {
    cache[name] = {
      id: entry.id,
      label: wix.label || entry.label,
      image: wix.image || null,
      loadedAt: wixAt,
      total: wix.total || wix.tracks.length,
      tracks: wix.tracks,
      snapshot_id: wix.snapshot_id || null,
    };
    writeCache();
    return "wix";
  }

  if (localComplete && Number(local.loadedAt || 0) >= wixAt) {
    return "local";
  }

  if (wix) {
    cache[name] = {
      id: entry.id,
      label: wix.label || entry.label,
      image: wix.image || null,
      loadedAt: wixAt,
      total: wix.total || wix.tracks.length,
      tracks: wix.tracks,
      snapshot_id: wix.snapshot_id || null,
    };
    writeCache();
    return "wix";
  }

  return "none";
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

function isHydratedTrackMeta(rec) {
  if (!rec || typeof rec !== "object") return false;
  const name = String(rec.name || "").trim();
  const artists = String(rec.artists || "").trim();
  const durationMs = Number(rec.durationMs) || 0;
  if (!name || !artists) return false;
  if (artists.toLowerCase() === "unknown") return false;
  if (typeof isPlaceholderTrackName === "function" && isPlaceholderTrackName(name)) return false;
  if (/^Track\s+[A-Za-z0-9]{15,}$/i.test(name)) return false;
  return durationMs > 0;
}

const SYNCED_META_KEY = "sp_synced_meta_v1";

let metaSyncJob = {
  running: false,
  done: 0,
  total: 0,
  skippedUnchanged: 0,
  skippedPlaceholders: 0,
  statusText: "",
  lastError: "",
  listeners: new Set()
};

function trackMetaSignature(rec) {
  if (!rec || typeof rec !== "object") return "";
  return JSON.stringify([
    String(rec.trackUri || ""),
    String(rec.spotifyId || ""),
    String(rec.name || ""),
    String(rec.artists || ""),
    Number(rec.durationMs) || 0,
    String(rec.image || ""),
    String(rec.isrc || "")
  ]);
}

function readSyncedMetaMap() {
  try {
    const raw = localStorage.getItem(SYNCED_META_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeSyncedMetaMap(mapObj) {
  try {
    localStorage.setItem(SYNCED_META_KEY, JSON.stringify(mapObj || {}));
  } catch (_) {}
}

function notifyMetaSyncListeners() {
  const snapshot = { ...metaSyncJob, listeners: undefined };
  for (const fn of metaSyncJob.listeners) {
    try {
      fn(snapshot);
    } catch (_) {}
  }
}

function getMetaSyncState() {
  return { ...metaSyncJob, listeners: undefined };
}

function subscribeMetaSync(listener) {
  if (typeof listener !== "function") return () => {};
  metaSyncJob.listeners.add(listener);
  listener(getMetaSyncState());
  return () => {
    metaSyncJob.listeners.delete(listener);
  };
}

async function pushTracksMetadataToWix(token, onProgress) {
  if (metaSyncJob.running) {
    throw new Error("ERROR metadata sync already running");
  }

  const authToken = token || (typeof getToken === "function" ? await getToken() : "");
  if (!authToken) throw new Error("ERROR no token");

  metaSyncJob.running = true;
  metaSyncJob.done = 0;
  metaSyncJob.total = 0;
  metaSyncJob.skippedUnchanged = 0;
  metaSyncJob.skippedPlaceholders = 0;
  metaSyncJob.pushedSongs = [];
  metaSyncJob.lastError = "";
  metaSyncJob.statusText = "Reading SpotPlaylistData...";
  notifyMetaSyncListeners();
  if (typeof onProgress === "function") onProgress(getMetaSyncState());

  try {
    const store = readTracksMetadataStore();
    const byId = { ...(store.byId || {}) };
    const uriToId = { ...(store.uriToId || {}) };
    let maxId = Number(store.maxId) || 0;

    const idxSep = PLAYLIST_DATA_INDEX_URL.includes("?") ? "&" : "?";
    const idxRes = await fetch(`${PLAYLIST_DATA_INDEX_URL}${idxSep}accessToken=${encodeURIComponent(authToken)}`);
    if (!idxRes.ok) {
      throw new Error("ERROR playlistdata_index HTTP " + idxRes.status);
    }
    const idxJson = await idxRes.json().catch(() => ({}));
    if (idxJson.error) {
      throw new Error("ERROR playlistdata_index " + idxJson.error);
    }

    const indexItems = Array.isArray(idxJson.items) ? idxJson.items : [];
    const dataSep = PLAYLIST_DATA_URL.includes("?") ? "&" : "?";
    for (let i = 0; i < indexItems.length; i++) {
      const pid = indexItems[i] && indexItems[i].playlistId;
      if (!pid) continue;
      const rowRes = await fetch(
        `${PLAYLIST_DATA_URL}${dataSep}accessToken=${encodeURIComponent(authToken)}&playlistId=${encodeURIComponent(pid)}`
      );
      if (!rowRes.ok) {
        throw new Error("ERROR playlistdata HTTP " + rowRes.status);
      }
      const rowJson = await rowRes.json().catch(() => ({}));
      if (rowJson.error) {
        throw new Error("ERROR playlistdata " + rowJson.error);
      }
      let raw = rowJson.data ?? rowJson;
      if (typeof raw === "string" && raw.trim()) {
        try {
          raw = JSON.parse(raw);
        } catch (_) {
          raw = null;
        }
      }
      const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.tracks) ? raw.tracks : [];
      for (const t of list) {
        if (!t || typeof t !== "object") continue;
        const uri = String(t.uri || t.trackUri || "").trim();
        const idMatch = uri.match(/track:([A-Za-z0-9]+)/);
        const spotifyId = String(t.id || t.spotifyId || (idMatch ? idMatch[1] : "")).trim();
        const fullUri = uri || (spotifyId ? `spotify:track:${spotifyId}` : "");
        if (!fullUri) continue;
        const name = String(t.name || t.title || "").trim();
        const artists = Array.isArray(t.artists)
          ? t.artists.map(a => (typeof a === "string" ? a : a && a.name)).filter(Boolean).join(", ")
          : String(t.artists || t.artist || "").trim();
        const durationMs = Number(t.durationMs ?? t.duration_ms ?? t.duration ?? 0) || 0;
        const image = String(
          t.image ||
          (t.album && t.album.images && t.album.images[0] && t.album.images[0].url) ||
          ""
        ).trim();
        const isrc = String(t.isrc || (t.external_ids && t.external_ids.isrc) || "").trim();
        const rec = { trackUri: fullUri, spotifyId, name, artists, durationMs, image, isrc };
        if (!isHydratedTrackMeta(rec)) continue;
        let assignedId = uriToId[fullUri];
        if (!assignedId) {
          maxId += 1;
          assignedId = maxId;
          uriToId[fullUri] = assignedId;
        }
        byId[String(assignedId)] = { ...(byId[String(assignedId)] || {}), ...rec, spotifylterId: assignedId };
      }
      if (i + 1 < indexItems.length) {
        await new Promise(r => setTimeout(r, 200));
      }
    }

    writeTracksMetadataStore({ byId, uriToId, maxId });

    const dedupedByUri = new Map();
    let totalEntries = 0;
    for (const rec of Object.values(byId)) {
      if (!rec || !rec.trackUri) continue;
      totalEntries++;
      if (isHydratedTrackMeta(rec)) {
        dedupedByUri.set(rec.trackUri, rec);
      }
    }

    const syncedMap = readSyncedMetaMap();
    const pendingMeta = [];
    let unchangedCount = 0;

    for (const rec of dedupedByUri.values()) {
      const sig = trackMetaSignature(rec);
      const prev = syncedMap[rec.trackUri];
      if (prev && prev.sig === sig && Number(prev.spotifylterId) > 0) {
        unchangedCount++;
      } else {
        pendingMeta.push({ rec, sig });
      }
    }

    const skippedPlaceholders = Math.max(0, totalEntries - dedupedByUri.size);
    metaSyncJob.total = pendingMeta.length;
    metaSyncJob.skippedUnchanged = unchangedCount;
    metaSyncJob.skippedPlaceholders = skippedPlaceholders;
    metaSyncJob.statusText = pendingMeta.length
      ? `Syncing ${pendingMeta.length} tracks (${unchangedCount} verified synced)...`
      : `All ${unchangedCount} hydrated tracks verified synced.`;
    notifyMetaSyncListeners();
    if (typeof onProgress === "function") onProgress(getMetaSyncState());

    let batches = 0;
    const BATCH_SIZE = 25;
    const BATCH_DELAY_MS = 3500;
    const MAX_QUOTA_RETRIES = 4;

    const persistCheckpoint = () => {
      const cleanById = {};
      const cleanUriToId = {};
      let cleanMaxId = 0;
      for (const rec of Object.values(byId)) {
        if (!rec || !rec.trackUri) continue;
        const sid = Number(rec.spotifylterId || uriToId[rec.trackUri] || 0);
        if (!Number.isFinite(sid) || sid <= 0) continue;
        cleanById[String(sid)] = { ...rec, spotifylterId: sid };
        cleanUriToId[rec.trackUri] = sid;
        if (sid > cleanMaxId) cleanMaxId = sid;
      }
      writeTracksMetadataStore({ byId: cleanById, uriToId: cleanUriToId, maxId: cleanMaxId });

      for (const entry of Object.values(cache || {})) {
        if (!entry || !Array.isArray(entry.tracks)) continue;
        entry.tracks = entry.tracks.map(t => {
          if (!t || typeof t !== "object") return t;
          const uri = t.uri || t.trackUri || "";
          const mappedId = uri ? cleanUriToId[uri] : t.spotifylterId;
          const meta = mappedId ? cleanById[String(mappedId)] : null;
          if (!meta || !isHydratedTrackMeta(meta)) {
            return mappedId ? { ...t, spotifylterId: Number(mappedId) } : t;
          }
          return {
            ...t,
            spotifylterId: Number(mappedId),
            name: meta.name,
            artists: meta.artists,
            durationMs: meta.durationMs,
            image: meta.image || t.image || "",
            isrc: meta.isrc || t.isrc || ""
          };
        });
      }
      writeCache();
      return { cleanById, cleanUriToId };
    };

    for (let i = 0; i < pendingMeta.length; i += BATCH_SIZE) {
      const chunk = pendingMeta.slice(i, i + BATCH_SIZE);
      const batch = chunk.map(item => item.rec);
      batches++;

      let quotaRetries = 0;
      while (true) {
        const res = await fetch(TRACKS_METADATA_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessToken: authToken, tracks: batch })
        });
        if (!res.ok) {
          persistCheckpoint();
          throw new Error("ERROR tracksmetadata HTTP " + res.status);
        }
        const json = await res.json().catch(() => ({}));
        const errMsg = String(json && json.error || "");
        if (errMsg.includes("WDE0014") && quotaRetries < MAX_QUOTA_RETRIES) {
          quotaRetries++;
          metaSyncJob.statusText = `WDE0014 quota hit (retry ${quotaRetries}/${MAX_QUOTA_RETRIES}), waiting 70s...`;
          notifyMetaSyncListeners();
          if (typeof onProgress === "function") onProgress(getMetaSyncState());
          await new Promise(r => setTimeout(r, 70000));
          continue;
        }
        if (errMsg) {
          persistCheckpoint();
          throw new Error("ERROR tracksmetadata " + errMsg);
        }

        const returnedMap = new Map();
        if (Array.isArray(json.items)) {
          for (const row of json.items) {
            if (row && row.trackUri && row.spotifylterId) {
              returnedMap.set(row.trackUri, Number(row.spotifylterId));
            }
          }
        }

        for (const { rec, sig } of chunk) {
          const serverId = returnedMap.get(rec.trackUri) || Number(rec.spotifylterId || uriToId[rec.trackUri] || 0);
          const localId = uriToId[rec.trackUri];
          const finalId = serverId > 0 ? serverId : Number(localId || 0) || 0;
          if (serverId > 0) {
            if (localId && String(localId) !== String(serverId)) {
              delete byId[String(localId)];
            }
            uriToId[rec.trackUri] = serverId;
            byId[String(serverId)] = { ...rec, spotifylterId: serverId };
            if (serverId > maxId) maxId = serverId;
          }
          if (serverId > 0) {
            syncedMap[rec.trackUri] = {
              sig,
              spotifylterId: serverId,
              syncedAt: Date.now()
            };
          }
          metaSyncJob.pushedSongs.push({
            id: finalId,
            name: rec.name,
            artists: rec.artists,
            trackUri: rec.trackUri
          });
        }

        writeSyncedMetaMap(syncedMap);
        metaSyncJob.done = Math.min(pendingMeta.length, metaSyncJob.done + chunk.length);
        metaSyncJob.statusText = `Synced ${metaSyncJob.done}/${pendingMeta.length} tracks (${unchangedCount} verified synced)...`;
        persistCheckpoint();
        notifyMetaSyncListeners();
        if (typeof onProgress === "function") onProgress(getMetaSyncState());
        break;
      }

      if (i + BATCH_SIZE < pendingMeta.length) {
        await new Promise(r => setTimeout(r, BATCH_DELAY_MS));
      }
    }

    const finalState = persistCheckpoint();
    metaSyncJob.running = false;
    metaSyncJob.statusText = `Done: ${metaSyncJob.done} synced, ${unchangedCount} verified synced, ${skippedPlaceholders} placeholders skipped.`;
    notifyMetaSyncListeners();
    if (typeof onProgress === "function") onProgress(getMetaSyncState());

    return {
      pushedTracks: metaSyncJob.done,
      skippedUnchanged: unchangedCount,
      mappedTracks: Object.keys(finalState.cleanById).length,
      skippedPlaceholders,
      batches
    };
  } catch (err) {
    metaSyncJob.running = false;
    metaSyncJob.lastError = err.message;
    metaSyncJob.statusText = "ERROR " + err.message;
    notifyMetaSyncListeners();
    throw err;
  }
}

function displayTracks(name) {
  const hiddenList = hiddenMap()[name] || [];
  const all = getTracksForSource(name);
  const cacheKey = `${name}:${songFilter}:${songHiddenFilter}:${songSort}:${reverseOrder}:${ratingDot2Filter}:${ratingDot3Filter}:${all.length}:${hiddenList.length}`;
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
    list = list.filter(t => String(t.name || "").toLowerCase().includes(q) || String(t.artists || "").toLowerCase().includes(q));
  }
  if (songSort !== "default") {
    list = [...list];
    if (songSort === "name") list.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
    else if (songSort === "artist") list.sort((a, b) => String(a.artists || "").localeCompare(String(b.artists || "")));
    else if (songSort === "durationAsc") list.sort((a, b) => toSafeDurationMs(a.durationMs) - toSafeDurationMs(b.durationMs));
    else if (songSort === "durationDesc") list.sort((a, b) => toSafeDurationMs(b.durationMs) - toSafeDurationMs(a.durationMs));
  }

  _lastDisplayKey = cacheKey;
  _lastDisplayResult = reverseOrder ? [...list].reverse() : list;
  return _lastDisplayResult;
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

function rebuildRatingListsFromCache() {
  ratingListsCache = readRatingListsCache();
  migrateRatingListsToOwnStorage();
  const map = ratingsMap();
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

function hydrateRatingListsState() {
  ratingListsCache = readRatingListsCache();
  migrateRatingListsToOwnStorage();
  rebuildRatingListsFromCache();
  applyRatingGridVisibility();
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
  const res = await fetch(RATINGS_URL + "?accessToken=" + encodeURIComponent(authToken));
  if (!res.ok) throw new Error("ERROR ratings pull " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR ratings pull " + data.error);
  const items = data.items || [];
  const local = ratingsMap();
  const pending = readPendingRatings();
  if (!items.length && Object.keys(local).length) return local;
  const map = {};
  for (const row of items) {
    if (!row || !row.trackUri) continue;
    const val = Number(row.rating);
    map[row.trackUri] = val === 2 || val === 3 ? val : 1;
  }
  for (const [uri, r] of Object.entries(pending)) {
    const val = Number(r);
    map[uri] = val === 2 || val === 3 ? val : 1;
  }
  localStorage.setItem(RATINGS_KEY, JSON.stringify(map));
  paintRatingPill();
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
      const res = await fetch(RATINGS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: authToken, trackUri: uri, rating: val, action })
      });
      if (!res.ok) throw new Error("ERROR rating save " + res.status);
      const data = await res.json();
      if (data && data.error) throw new Error("ERROR wix rating: " + data.error);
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

async function syncPull(token) {
  const res = await fetch(SPOT_HIDDEN_URL + "?accessToken=" + encodeURIComponent(token));
  if (!res.ok) throw new Error("ERROR sync pull " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR sync pull " + data.error);
  const items = data.items || [];
  const local = hiddenMap();
  const localCount = Object.values(local).reduce((n, l) => n + l.length, 0);
  if (!items.length && localCount > 0) return local;
  const byId = {};
  for (const [name, entry] of Object.entries(PLAYLISTS)) byId[entry.id] = name;
  const allHiddenIds = [];
  for (const row of items) {
    if (Array.isArray(row && row.hiddenIds)) allHiddenIds.push(...row.hiddenIds);
  }
  if (allHiddenIds.length) {
    await hydrateTrackIdsBatched([...new Set(allHiddenIds)], token);
  }
  const store = readTracksMetadataStore();
  const map = {};
  for (const row of items) {
    const name = byId[row.playlistId];
    if (!name) continue;
    if (!map[name]) map[name] = [];
    for (const hid of (row.hiddenIds || [])) {
      const rec = store.byId[String(hid)];
      const uri = rec && rec.trackUri ? rec.trackUri : ("spotify:track:" + hid);
      if (!map[name].includes(uri)) map[name].push(uri);
    }
  }
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(map));
  return map;
}

async function syncPush(token, playlistId, trackUri, hidden) {
  let ids = await ensureTracksMetadata([{ uri: trackUri }], token);
  const targetId = Number(ids[0]);
  const currentMap = hiddenMap();
  const plName = playlistNameById(playlistId);
  const store = readTracksMetadataStore();
  const hiddenIds = new Set();
  for (const u of (plName && currentMap[plName]) || []) {
    const existingId = store.uriToId[u];
    if (existingId) hiddenIds.add(Number(existingId));
  }
  if (hidden && targetId) hiddenIds.add(targetId);
  if (!hidden && targetId) hiddenIds.delete(targetId);

  const res = await fetch(SPOT_HIDDEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken: token, playlistId, hiddenIds: [...hiddenIds] })
  });
  if (!res.ok) throw new Error("ERROR sync push " + res.status);
  const data = await res.json();
  if (data.error) throw new Error("ERROR sync push " + data.error);
}

function hiddenMap() {
  const raw = localStorage.getItem(HIDDEN_KEY);
  return raw ? JSON.parse(raw) : {};
}

function lookupTrack(uri) {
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
  const all = typeof getTracksForSource === "function"
    ? getTracksForSource(targetName)
    : ((cache[targetName] && cache[targetName].tracks) || []);
  return all.filter(t => !isHidden(targetName, t.uri) && !isSpotifyLocalTrack(t));
}

function findMainTrackCardForCurrent() {
  const listEl = el && el.list ? el.list : document.getElementById("track-list");
  if (!listEl || !currentTrack) return null;

  const cards = [...listEl.querySelectorAll(".track")];
  for (const c of cards) {
    if (c.classList.contains("current")) return c;
  }

  const targetUri = currentTrack.uri || "";
  const targetName = (currentTrack.name || "").trim().toLowerCase();
  const targetArtists = (currentTrack.artists || "").trim().toLowerCase();

  for (const c of cards) {
    const idx = Number(c.dataset.index);
    const t = Number.isFinite(idx) && typeof displayTracks === "function"
      ? displayTracks(sourceName())[idx]
      : null;
    if (t && typeof sameRecording === "function" && sameRecording(t, currentTrack)) {
      return c;
    }
    if (targetUri && c.dataset && c.dataset.uri === targetUri) {
      return c;
    }
  }

  for (const c of cards) {
    const nameEl = c.querySelector(".track-name");
    const artEl = c.querySelector(".track-artists");
    const n = (nameEl && nameEl.textContent ? nameEl.textContent : "").trim().toLowerCase();
    const a = (artEl && artEl.textContent ? artEl.textContent : "").trim().toLowerCase();
    if (targetName && n === targetName && (!targetArtists || a === targetArtists)) {
      return c;
    }
  }

  return null;
}

function scrollMainTrackListToCurrent() {
  if (!currentTrack) return;
  if (typeof setTracksOpen === "function") {
    setTracksOpen(true);
  }
  const runScroll = () => {
    const card = findMainTrackCardForCurrent();
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    }
  };
  runScroll();
  setTimeout(runScroll, 120);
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
      if (addRes.status === 429 && attempt < 4) {
        const ra = Number(addRes.headers.get("Retry-After"));
        const wait = Number.isFinite(ra) && ra > 0 ? ra * 1000 : 2000 * Math.pow(2, attempt);
        await new Promise(r => setTimeout(r, Math.min(wait, 30000)));
        attempt++;
        continue;
      }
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

function openHierarchyPanel() {
  const old = document.getElementById("tool-panel");
  if (old) old.remove();

  const panel = document.createElement("div");
  panel.id = "tool-panel";
  panel.className = "tool-panel";

  const head = document.createElement("div");
  head.className = "tool-head";
  const h3 = document.createElement("h3");
  h3.textContent = "Hierarchy";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "tool-close";
  close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  close.addEventListener("click", () => closeToolPanel());
  head.append(h3, close);
  panel.appendChild(head);

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = "When you add a song to a playlist, also add it to the linked ones below. Cascades downstream. Only runs while the toggle is ON. Removing a song only removes it from the playlist you clicked.";
  panel.appendChild(hint);

  const toggleRow = document.createElement("div");
  toggleRow.className = "hierarchy-toggle-row";
  const toggleLabel = document.createElement("span");
  toggleLabel.textContent = "Cascade";
  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "skip-toggle";
  const paintToggle = () => {
    toggleBtn.classList.toggle("on", hierarchyOn());
    toggleBtn.innerHTML = hierarchyOn()
      ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>'
      : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';
  };
  paintToggle();
  toggleBtn.addEventListener("click", () => {
    setHierarchyOn(!hierarchyOn());
    paintToggle();
    paintToolsBadge();
  });
  toggleRow.append(toggleLabel, toggleBtn);
  panel.appendChild(toggleRow);

  const list = document.createElement("div");
  list.className = "hierarchy-list";
  panel.appendChild(list);

  const names = Object.keys(PLAYLISTS).filter(n => !PLAYLISTS[n].extra);

  for (const name of names) {
    const row = document.createElement("div");
    row.className = "hierarchy-row";

    const header = document.createElement("button");
    header.type = "button";
    header.className = "hierarchy-header";
    const title = document.createElement("span");
    title.textContent = name;
    const summary = document.createElement("span");
    summary.className = "hierarchy-summary";
    const dests = (hierarchyMap()[name] || []);
    summary.textContent = dests.length ? "→ " + dests.join(", ") : "→ none";
    const chevron = document.createElement("i");
    chevron.className = "fa-solid fa-chevron-down hierarchy-chevron";
    header.append(title, summary, chevron);
    row.appendChild(header);

    const body = document.createElement("div");
    body.className = "hierarchy-body";
    body.style.display = "none";

    for (const other of names) {
      if (other === name) continue;
      const label = document.createElement("label");
      label.className = "hierarchy-option";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = dests.includes(other);
      cb.addEventListener("change", () => {
        const m = hierarchyMap();
        const cur = (m[name] || []).slice();
        const idx = cur.indexOf(other);
        if (cb.checked && idx === -1) cur.push(other);
        if (!cb.checked && idx !== -1) cur.splice(idx, 1);
        if (cur.length) m[name] = cur; else delete m[name];
        setHierarchyMap(m);
        summary.textContent = cur.length ? "→ " + cur.join(", ") : "→ none";
      });
      const span = document.createElement("span");
      span.textContent = other;
      label.append(cb, span);
      body.appendChild(label);
    }

    header.addEventListener("click", () => {
      const open = body.style.display !== "none";
      body.style.display = open ? "none" : "grid";
      chevron.style.transform = open ? "rotate(0deg)" : "rotate(180deg)";
    });

    row.appendChild(body);
    list.appendChild(row);
  }

  document.getElementById("tool-panel-host").appendChild(panel);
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

async function syncHold(token) {
  const res = await fetch(HOLD_URL + "?accessToken=" + encodeURIComponent(token));
  if (!res.ok) return;
  const data = await res.json();
  if (data.error) return;
  const remote = Number(data.holdUntil) || 0;
  const local = apiHoldUntil();
  if (remote > local) {
    localStorage.setItem(API_HOLD_KEY, String(remote));
    paintApiCounter();
  } else if (local > remote) {
    fetch(HOLD_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken: token, holdUntil: local })
    }).catch(() => {});
  }
}
