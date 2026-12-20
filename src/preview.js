function getPreviewSegmentConfig() {
  const count = Math.max(1, Math.min(20, Number(previewSegmentCount) || 5));
  const gap = Math.max(0, Math.min(0.12, Number(previewSegmentGap) || 0));
  const edges = Boolean(previewEdgeSegments);
  const edgeSecs = Math.max(1, Number(previewSeconds) || 5);
  return { count, gap, edges, edgeSecs };
}


function previewIndexToLetter(idx) {
  let n = Math.max(0, Number(idx) || 0);
  let out = "";
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

function getPreviewPartKeys() {
  const { count } = getPreviewSegmentConfig();
  return Array.from({ length: count }, (_, i) => previewIndexToLetter(i));
}

function getPreviewPartLabel(key) {
  if (key === "START") return "IN";
  if (key === "END") return "OUT";
  return key;
}

function schedulePreviewAfterPlay(track) {
  if (!previewMode || !track) return;
  const scheduledUri = track.uri;
  const expectedSeq = _playingChangeSeq;
  previewAbort = true;
  previewRunning = false;
  setTimeout(() => {
    if (!previewMode || previewRunning || _playingChangeSeq !== expectedSeq) return;
    if (!currentTrack || currentTrack.uri !== scheduledUri) return;
    previewAbort = false;
    if (OFFLINE) runOfflinePreview();
    else runPreviewForCurrent();
  }, 650);
}

function getPreviewRanges(durationMs) {
  const dur = Math.max(1, Number(durationMs) || 0);
  const { count, gap, edges } = getPreviewSegmentConfig();
  const baseCenters = count === 5
    ? [0.20, 0.35, 0.50, 0.65, 0.80]
    : Array.from({ length: count }, (_, i) => (i + 0.5) / count);

  const spreadFactor = 1 + gap * 3.5;
  const centers = baseCenters.map(c => Math.min(0.95, Math.max(0.05, 0.5 + (c - 0.5) * spreadFactor)));

  const boundaries = [0];
  for (let i = 0; i < centers.length - 1; i++) {
    boundaries.push((centers[i] + centers[i + 1]) / 2);
  }
  boundaries.push(1);

  const ranges = [];
  const stepRatio = (previewSeconds * 1000) / dur;
  const edgeMs = Math.max(0, dur - (Number(previewSeconds) || 5) * 1000);

  for (let i = 0; i < centers.length; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    const letter = previewIndexToLetter(i);
    ranges.push({
      key: letter,
      label: letter,
      start,
      end,
      seekMs: Math.floor(dur * centers[i]),
      stepRatio,
      edgeStartMs: 0,
      edgeEndMs: edgeMs,
      hasEdges: edges
    });
  }

  return ranges;
}

function syncPreviewSegmentUI() {
  const activeKeys = getActivePreviewKeys();
  const dur = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 0);
  const slices = getPreviewVisualSlices(dur);
  const pill = document.querySelector("#player-view .np-preset-pill");
  if (pill) {
    const keys = getPreviewPartKeys();
    if (pill.children.length !== keys.length) {
      pill.innerHTML = "";
      for (const key of keys) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "np-preset";
        b.dataset.preset = key;
        b.title = getPreviewPartLabel(key);
        b.addEventListener("mouseenter", () => {
          if (el && el.time) {
            el.time.dataset.presetHoverText = getPreviewPartLabel(key);
            el.time.textContent = getPreviewPartLabel(key);
          }
        });
        b.addEventListener("mouseleave", () => {
          if (el && el.time && el.time.dataset.presetHoverText) {
            delete el.time.dataset.presetHoverText;
            const d = Math.max(1, (currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 1);
            const p = lastState
              ? (lastState.paused ? lastState.position : lastState.position + (Date.now() - lastState.timestamp))
              : 0;
            el.time.textContent = formatMs(Math.min(d, Math.max(0, p))) + " / " + formatMs(d);
          }
        });
        b.addEventListener("click", () => {
          const targetMs = previewPosition((currentTrack && currentTrack.durationMs) || (lastState && lastState.duration) || 180000, key);
          presetTracking = true;
          lastPaintedPreset = null;
          window._previewActiveKey = key;
          window._previewManualKey = key;
          document.querySelectorAll("#player-view .np-preset").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.preset === key);
          });
          if (OFFLINE && typeof applyOfflineSimulatedState === "function") {
            applyOfflineSimulatedState(lastState ? lastState.paused : false, targetMs);
          } else if (player) {
            player.seek(targetMs);
          }
          if (previewMode) {
            restartPreviewIfActive(false);
          }
        });
        pill.appendChild(b);
      }
    }
    const maxPillWidth = 280;
    const btnWidth = Math.max(10, Math.floor(maxPillWidth / Math.max(1, keys.length)));
    pill.style.position = "relative";
    pill.style.zIndex = "5";
    pill.style.width = maxPillWidth + "px";
    pill.style.maxWidth = maxPillWidth + "px";
    pill.style.background = "var(--backgroundGrad2)";
    const btns = [...pill.querySelectorAll(".np-preset")];
    btns.forEach((b, i) => {
      b.style.flex = "1 1 0";
      b.style.minWidth = btnWidth + "px";
      b.style.maxWidth = btnWidth + "px";
      b.style.background = "";
      b.style.borderRadius = i === 0
        ? "var(--r-sm) 0 0 var(--r-sm)"
        : i === btns.length - 1
          ? "0 var(--r-sm) var(--r-sm) 0"
          : "0";
      b.classList.toggle("on", activeKeys.includes(b.dataset.preset));
    });
  }

  const progressWrap = el.progress && el.progress.parentElement;
  const splitsLayer = progressWrap && progressWrap.querySelector(".pip-preset-splits");
  if (progressWrap && splitsLayer) {
    splitsLayer.style.display = "flex";
    splitsLayer.style.flexDirection = "row";
    if (splitsLayer.children.length !== slices.length) {
      splitsLayer.innerHTML = "";
      for (let i = 0; i < slices.length; i++) {
        const seg = document.createElement("span");
        seg.className = "pip-preset-seg";
        seg.dataset.idx = String(i);
        seg.style.position = "relative";
        splitsLayer.appendChild(seg);
      }
    }
    for (let i = 0; i < slices.length; i++) {
      const seg = splitsLayer.children[i];
      if (!seg) continue;
      seg.style.width = ((slices[i].end - slices[i].start) * 100) + "%";
    }
  }
}

function getActivePreviewKeys() {
  const keys = getPreviewPartKeys();
  const raw = String(previewPresets || "").split(",").filter(Boolean);
  const valid = raw.filter(k => keys.includes(k));
  if (valid.length) {
    return keys.filter(k => valid.includes(k));
  }
  previewPresets = keys.join(",");
  localStorage.setItem("sp_preview_presets", previewPresets);
  return keys;
}

function activePresetAt(ms, durationMs) {
  if (!durationMs || durationMs <= 0) return getPreviewPartKeys()[0] || "A";
  const slices = getPreviewVisualSlices(durationMs);
  const p = Math.min(1, Math.max(0, ms / durationMs));
  const { count } = getPreviewSegmentConfig();
  const keys = getPreviewPartKeys();
  if (count === 5) {
    if (p >= 0.80) return "E";
    if (p >= 0.65) return "D";
    if (p >= 0.50) return "C";
    if (p >= 0.35) return "B";
    return "A";
  }
  for (let i = slices.length - 1; i >= 0; i--) {
    if (p >= slices[i].start) return keys[Math.min(i, keys.length - 1)];
  }
  return keys[0];
}

function paintPresetsFromPosition(ms, durationMs) {
  if (!presetTracking) return;
  const active = window._previewActiveKey || activePresetAt(ms, durationMs);
  if (active === lastPaintedPreset) return;
  lastPaintedPreset = active;
  document.querySelectorAll("#player-view .np-preset").forEach(b => {
    b.classList.toggle("active", b.dataset.preset === active);
  });
}

function resetPresets() {
  presetTracking = false;
  lastPaintedPreset = null;
  window._previewActiveKey = null;
  document.querySelectorAll("#player-view .np-preset").forEach(b => b.classList.remove("active"));
}

function normalizePreviewGap(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-10, Math.min(10, Math.round(n)));
}

function getPreviewSegmentConfig() {
  const count = Math.max(1, Math.min(20, parseInt(previewSegmentCount, 10) || 5));
  const gap = normalizePreviewGap(previewSegmentGap);
  const edges = Boolean(previewEdgeSegments);
  return { count, gap, edges };
}

function getPreviewPartKeys() {
  const { count } = getPreviewSegmentConfig();
  if (count === 5) return ["A", "B", "C", "D", "E"];
  return Array.from({ length: count }, (_, i) => String(i + 1));
}

function getPreviewPartLabel(key) {
  return String(key);
}

function getActivePreviewKeys() {
  const keys = getPreviewPartKeys();
  const raw = String(previewPresets || "").split(",").filter(Boolean);
  const valid = raw.filter(k => keys.includes(k));
  if (valid.length) return keys.filter(k => valid.includes(k));
  previewPresets = keys.join(",");
  localStorage.setItem("sp_preview_presets", previewPresets);
  return keys;
}

function getPreviewCenters(count, gap) {
  const base = count === 5
    ? [0.20, 0.35, 0.50, 0.65, 0.80]
    : Array.from({ length: count }, (_, i) => (i + 0.5) / count);
  const g = normalizePreviewGap(gap);
  if (g === 0) return base;
  if (g > 0) {
    const t = Math.min(1, g / 10);
    const uniform = Array.from({ length: count }, (_, i) => (i + 1) / (count + 1));
    return base.map((c, i) => c + (uniform[i] - c) * t);
  }
  const compress = Math.max(0.25, 1 + g * 0.06);
  return base.map(c => Math.min(0.95, Math.max(0.05, 0.5 + (c - 0.5) * compress)));
}

function getPreviewVisualSlices(durationMs) {
  const dur = Math.max(1, Number(durationMs) || 0);
  const { count, gap } = getPreviewSegmentConfig();
  const centers = getPreviewCenters(count, gap);
  const points = [0, ...centers, 1];
  const slices = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    const presetIdx = Math.min(count - 1, Math.max(0, i - (count === 5 ? 1 : 0)));
    const key = previewIndexToLetter(presetIdx);
    const seekMs = Math.floor(dur * centers[Math.min(i, centers.length - 1)]);
    slices.push({ key, preset: key, start, end, seekMs });
  }
  return slices;
}

function previewPosition(durationMs, part) {
  const dur = Math.max(0, Number(durationMs) || 0);
  const { count, gap } = getPreviewSegmentConfig();
  const keys = getPreviewPartKeys();
  const centers = getPreviewCenters(count, gap);
  const idx = keys.indexOf(String(part));
  const ratio = idx >= 0 ? centers[idx] : 0.20;
  return Math.floor(dur * ratio);
}

function runOfflinePreview(startFromBeginning = true) {
  clearTimeout(offlinePreviewTimer);
  offlinePreviewTimer = null;
  if (!previewMode || !OFFLINE || !currentTrack) return;
  previewRunning = true;
  previewAbort = false;
  presetTracking = true;
  lastPaintedPreset = null;
  window._previewActiveKey = null;

  const startedUri = currentTrack.uri;
  const durationMs = Math.max(1000, currentTrack.durationMs || 180000);
  const parts = getActivePreviewKeys();
  const { edges } = getPreviewSegmentConfig();
  const stepMs = Math.max(250, (Number(previewSeconds) || 10) * 1000);
  const steps = [];

  if (edges) steps.push({ key: null, seekMs: 0, waitMs: stepMs });
  for (const part of parts) {
    steps.push({
      key: part,
      seekMs: Math.min(previewPosition(durationMs, part), Math.max(0, durationMs - 2000)),
      waitMs: stepMs
    });
  }

  let startIdx = 0;
  let initialRemainingMs = steps[0] ? steps[0].waitMs : 0;
  let skipInitialSeek = false;
  if (!startFromBeginning && steps.length) {
    const pos = typeof getSimulatedPositionMs === "function" ? getSimulatedPositionMs() : 0;
    const manualKey = window._previewManualKey;
    const currentKey = manualKey || activePresetAt(pos, durationMs);
    let hitIdx = steps.findIndex(s => s.key === currentKey);
    if (hitIdx < 0 && edges && pos < stepMs) hitIdx = 0;
    if (hitIdx >= 0) {
      startIdx = hitIdx;
      skipInitialSeek = !manualKey;
      const slice = getPreviewVisualSlices(durationMs).find(s => s.key === steps[hitIdx].key);
      const sliceEndMs = slice ? slice.end * durationMs : durationMs;
      initialRemainingMs = manualKey ? stepMs : Math.max(250, Math.min(stepMs, sliceEndMs - pos));
    }
  }
  window._previewManualKey = null;

  const runStep = (idx, remainingMs, shouldSeek = true) => {
    if (!previewMode || previewAbort || !OFFLINE || !currentTrack || currentTrack.uri !== startedUri) {
      previewRunning = false;
      presetTracking = false;
      resetPresets();
      return;
    }
    if (idx >= steps.length) {
      previewRunning = false;
      presetTracking = false;
      resetPresets();
      previewAdvance();
      return;
    }
    const s = steps[idx];
    if (remainingMs === s.waitMs && shouldSeek) {
      window._previewActiveKey = s.key;
      lastPaintedPreset = null;
      applyOfflineSimulatedState(false, s.seekMs);
      paintPresetsFromPosition(s.seekMs, durationMs);
    } else if (remainingMs === initialRemainingMs && !shouldSeek) {
      window._previewActiveKey = s.key;
      lastPaintedPreset = null;
      paintPresetsFromPosition(typeof getSimulatedPositionMs === "function" ? getSimulatedPositionMs() : s.seekMs, durationMs);
    }
    if (lastState && lastState.paused) {
      offlinePreviewTimer = setTimeout(() => runStep(idx, remainingMs, false), 250);
      return;
    }
    const tick = 250;
    if (remainingMs <= tick) {
      offlinePreviewTimer = setTimeout(() => runStep(idx + 1, steps[idx + 1] ? steps[idx + 1].waitMs : 0, true), remainingMs);
      return;
    }
    offlinePreviewTimer = setTimeout(() => runStep(idx, remainingMs - tick, false), tick);
  };

  runStep(startIdx, initialRemainingMs, startFromBeginning || !skipInitialSeek);
}

function stopPreviewMode() {
  clearTimeout(offlinePreviewTimer);
  offlinePreviewTimer = null;
  previewRunning = false;
  previewMode = false;
  previewAbort = true;
  unmutePreview();

  const btn = document.getElementById("np-preview-btn");
  if (btn) btn.classList.remove("active");

  const settings = document.getElementById("preview-settings");
  if (settings) settings.remove();

  const badge = document.querySelector(".np-preview-badge");
  if (badge) badge.classList.toggle("active", Boolean(previewMode || document.getElementById("preview-settings")));

  resetPresets();
}

function togglePreviewMode() {
  if (previewMode) {
    stopPreviewMode();
    setFeedback("preview off", false);
    return;
  }

  previewMode = true;
  const btn = document.getElementById("np-preview-btn");
  if (btn) btn.classList.add("active");

  const settings = document.getElementById("preview-settings");
  if (settings) settings.remove();

  const badge = document.querySelector(".np-preview-badge");
  if (badge) badge.classList.toggle("active", Boolean(previewMode || document.getElementById("preview-settings")));

  const activeLabel = getActivePreviewKeys().join(",");
  setFeedback("preview on · " + (Number(previewSeconds) || 10) + "s · " + activeLabel, false);
  if (OFFLINE) {
    runOfflinePreview();
  } else {
    runPreviewForCurrent();
  }
}

async function previewAdvance() {
  const name = getPlaybackSource();
  const tracks = queueTracks(name);
  if (!tracks.length && !manualQueue.length) return false;
  if (!currentTrack) return false;
  if (!manualQueue.length && shuffleOn) {
    changedPlayingNow();
    previewRunning = false;
    previewAbort = false;
    await playNextShuffled(hideOnSkip);
    return true;
  }
  if (hideOnSkip && !playAll && !isSpotifyLocalTrack(currentTrack.uri)) {
    setHidden(name, currentTrack.uri, true);
    lastAutoHidden = { playlistName: name, track: currentTrack };
  }
  let candidate = null;
  if (manualQueue.length) {
    while (manualQueue.length) {
      const next = manualQueue.shift();
      saveManualQueue();
      syncQueueViews();
      if (isPlayableTrack(name, next)) {
        candidate = next;
        break;
      }
    }
  }
  if (!candidate) {
    const playable = tracks.filter(t => isPlayableTrack(name, t));
    if (!playable.length) return false;
    let idx = playable.findIndex(t => sameRecording(t, currentTrack));
    if (idx === -1) idx = 0;
    candidate = playable[(idx + 1) % playable.length];
  }
  if (!candidate) return false;
  try {
    const token = !OFFLINE ? await getToken() : "";
    changedPlayingNow();
    previewRunning = false;
    previewAbort = false;
    currentTrack = candidate;
    updatePlayerBar(candidate);
    await playFromGesture(candidate, token);
    renderTracks();
    highlightTracks();
    if (queueTabActive) renderQueueInTrackList();
    const expectedSeq = _playingChangeSeq;
    setTimeout(() => {
      if (!previewMode || previewRunning || _playingChangeSeq !== expectedSeq) return;
      if (OFFLINE) runOfflinePreview();
      else runPreviewForCurrent();
    }, 600);
    return true;
  } catch (err) {
    setFeedback(err.message, true);
    return false;
  }
}

async function previewWait(ms) {
  const start = await player.getCurrentState();
  if (!start) return false;
  const targetPos = start.position + ms;
  const dur = start.duration || Infinity;
  while (true) {
    if (previewAbort || !previewMode) return false;
    try {
      const s = await player.getCurrentState();
      if (!s) return false;
      if (s.track_window.current_track && currentTrack && s.track_window.current_track.uri !== currentTrack.uri) return false;
      if (!s.paused && s.position >= targetPos) return true;
      if (!s.paused && s.position >= dur - 200) return false;
    } catch (_) {
      return false;
    }
    await new Promise(r => setTimeout(r, 250));
  }
}

async function previewWaitUntil(targetMs, durationMs) {
  let lastLog = 0;
  while (true) {
    if (previewAbort || !previewMode) {
      return false;
    }
    try {
      const s = await player.getCurrentState();
      if (!s) {
        await new Promise(r => setTimeout(r, 250));
        continue;
      }
      if (!s.paused) {
        if (s.position >= targetMs) {
          return true;
        }
        if (durationMs > 10000 && s.position >= durationMs - 500) {
          return false;
        }
      }
      const now = Date.now();
      if (now - lastLog > 2000) {
        lastLog = now;
      }
    } catch (err) {
      console.log("[preview] wait error", err.message);
    }
    await new Promise(r => setTimeout(r, 250));
  }
}

function previewLog(eventName, detail) {
  const ts = new Date().toISOString().slice(11, 23);
  console.log(`[preview ${ts}] ${eventName}`, detail || {});
}

async function mutePreview() {
  if (_isPreviewMuted || !player) return;
  try {
    const v = await player.getVolume();
    _savedPreviewVol = typeof v === "number" && !Number.isNaN(v) ? v : Number(localStorage.getItem("sp_volume") || 0.8);
    _isPreviewMuted = true;
    await player.setVolume(0);
    //previewLog("muted", { savedVol: _savedPreviewVol });
    clearTimeout(_previewMuteTimer);
    _previewMuteTimer = setTimeout(() => {
      previewLog("mute-safety-timeout");
      unmutePreview();
    }, 3000);
  } catch (err) {
    _isPreviewMuted = false;
    _savedPreviewVol = null;
    previewLog("mute-error", { err: err && err.message ? err.message : String(err) });
  }
}

async function unmutePreview() {
  clearTimeout(_previewMuteTimer);
  _previewMuteTimer = null;
  if (!_isPreviewMuted) return;
  const vol = _savedPreviewVol;
  _isPreviewMuted = false;
  _savedPreviewVol = null;
  if (player && typeof vol === "number" && !Number.isNaN(vol)) {
    try {
      await player.setVolume(vol);
      //previewLog("unmuted", { restoredVol: vol });
    } catch (err) {
      previewLog("unmute-error", { err: err && err.message ? err.message : String(err) });
    }
  }
}

async function runPreviewForCurrent(startFromBeginning = true) {
  if (!player || !currentTrack || previewRunning || !previewMode) return;
  previewRunning = true;
  previewAbort = false;
  presetTracking = true;
  lastPaintedPreset = null;
  window._previewActiveKey = null;

  const startSeq = _playingChangeSeq;
  const durationMs = Math.max(0, currentTrack.durationMs || (lastState && lastState.duration) || 0);
  const parts = getActivePreviewKeys();
  const { edges } = getPreviewSegmentConfig();
  const stepMs = Math.max(250, (Number(previewSeconds) || 10) * 1000);
  const steps = [];

  if (edges) steps.push({ key: null, seekMs: 0, waitMs: stepMs });
  for (const part of parts) {
    steps.push({
      key: part,
      seekMs: durationMs > 2000 ? Math.min(previewPosition(durationMs, part), durationMs - 2000) : 0,
      waitMs: stepMs
    });
  }

  let startIdx = 0;
  let skipFirstSeek = false;
  if (!startFromBeginning && steps.length) {
    const manualKey = window._previewManualKey;
    let pos = lastState ? lastState.position : 0;
    try {
      const s = await player.getCurrentState();
      if (s && typeof s.position === "number") pos = s.position;
    } catch (_) {}
    const currentKey = manualKey || activePresetAt(pos, durationMs);
    let hitIdx = steps.findIndex(s => s.key === currentKey);
    if (hitIdx < 0 && edges && pos < stepMs) hitIdx = 0;
    if (hitIdx >= 0) {
      startIdx = hitIdx;
      skipFirstSeek = !manualKey;
    }
  }
  window._previewManualKey = null;

  const active = () =>
    previewMode && !previewAbort && Boolean(currentTrack) && _playingChangeSeq === startSeq;

  try {
    for (let idx = startIdx; idx < steps.length; idx++) {
      const step = steps[idx];
      if (!active()) break;
      window._previewActiveKey = step.key;

      if (durationMs > 2000 && !(idx === startIdx && skipFirstSeek)) {
        await mutePreview();
        for (let i = 0; i < 15; i++) {
          if (!active()) break;
          try {
            const s = await player.getCurrentState();
            if (!s || s.paused || !(s.duration > 0)) {
              await new Promise(r => setTimeout(r, 300));
              continue;
            }
            if (Math.abs(s.position - step.seekMs) < 1200) break;
            await player.seek(step.seekMs);
            await new Promise(r => setTimeout(r, 200));
            const after = await player.getCurrentState();
            if (after && !after.paused && Math.abs(after.position - step.seekMs) < 2500) break;
          } catch (_) {}
          await new Promise(r => setTimeout(r, 300));
        }
        await unmutePreview();
      }

      if (!active()) break;
      lastPaintedPreset = null;
      presetTracking = true;
      document.querySelectorAll("#player-view .np-preset").forEach(b => {
        b.classList.toggle("active", Boolean(step.key) && b.dataset.preset === step.key);
      });

      let elapsedMs = 0;
      let lastTick = Date.now();
      while (active() && elapsedMs < step.waitMs) {
        await new Promise(r => setTimeout(r, 250));
        const now = Date.now();
        let isPaused = Boolean(lastState && lastState.paused);
        try {
          const s = await player.getCurrentState();
          if (s) isPaused = Boolean(s.paused);
        } catch (_) {}
        if (!isPaused) {
          elapsedMs += now - lastTick;
        }
        lastTick = now;
      }
      if (!active()) return;
    }
  } finally {
    await unmutePreview();
    presetTracking = false;
    resetPresets();
    const shouldAdvance = previewMode && !previewAbort && Boolean(currentTrack) && _playingChangeSeq === startSeq;
    previewAbort = false;
    previewRunning = false;
    if (shouldAdvance) {
      try {
        await previewAdvance();
      } catch (_) {}
    }
  }
}

function restartPreviewIfActive(resetPosition = true) {
  if (!previewMode || !currentTrack) return;
  const isPlaying = Boolean(lastState && !lastState.paused);
  if (!isPlaying) return;
  clearTimeout(offlinePreviewTimer);
  offlinePreviewTimer = null;
  previewAbort = true;
  previewRunning = false;
  resetPresets();
  setTimeout(() => {
    if (!previewMode || !currentTrack) return;
    previewAbort = false;
    previewRunning = false;
    if (OFFLINE) runOfflinePreview(resetPosition);
    else runPreviewForCurrent(resetPosition);
  }, 80);
}

function showPreviewSettings() {
  const existing = document.getElementById("preview-settings");
  if (existing) {
    existing.remove();
    const badge = document.querySelector("#np-preview-btn .np-preview-badge");
    if (badge) badge.classList.toggle("active", Boolean(previewMode));
    return;
  }
  const center = document.querySelector("#player-view .np-center");
  if (!center) return;

  const panel = document.createElement("div");
  panel.id = "preview-settings";
  panel.className = "preview-settings";
  panel.style.cssText = "border:none;background-color:var(--bg);background-image:radial-gradient(circle at var(--x-0) var(--y-0),var(--bg) var(--s-start-0),transparent var(--s-end-0)),radial-gradient(circle at var(--x-1) var(--y-1),var(--bg) var(--s-start-1),transparent var(--s-end-1)),radial-gradient(circle at var(--x-2) var(--y-2),var(--prmry3) var(--s-start-2),transparent var(--s-end-2)),radial-gradient(circle at var(--x-3) var(--y-3),var(--prmry3) var(--s-start-3),transparent var(--s-end-3)),radial-gradient(circle at var(--x-4) var(--y-4),var(--scndry2) var(--s-start-4),transparent var(--s-end-4)),radial-gradient(circle at var(--x-5) var(--y-5),var(--prmry3) var(--s-start-5),transparent var(--s-end-5)),radial-gradient(circle at var(--x-6) var(--y-6),var(--trtry2) var(--s-start-6),transparent var(--s-end-6)),radial-gradient(circle at var(--x-7) var(--y-7),var(--scndry2) var(--s-start-7),transparent var(--s-end-7)),radial-gradient(circle at var(--x-8) var(--y-8),var(--prmry3) var(--s-start-8),transparent var(--s-end-8)),radial-gradient(circle at var(--x-9) var(--y-9),var(--prmry4) var(--s-start-9),transparent var(--s-end-9));background-blend-mode:normal;background-attachment:fixed;";
  panel.addEventListener("click", e => e.stopPropagation());

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "preview-close-btn modalButtonTertiary";
  closeBtn.title = "Close preview settings";
  closeBtn.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';
  closeBtn.addEventListener("click", () => {
    panel.remove();
    const badge = document.querySelector("#np-preview-btn .np-preview-badge");
    if (badge) badge.classList.toggle("active", Boolean(previewMode));
  });

  const attachEditableVal = (valEl, getCurrent, applyVal, formatVal, minVal, maxVal) => {
    valEl.title = "Double-click to type custom value";
    valEl.addEventListener("dblclick", () => {
      const input = document.createElement("input");
      input.type = "number";
      if (typeof minVal === "number") input.min = String(minVal);
      if (typeof maxVal === "number") input.max = String(maxVal);
      input.className = "preview-setting-input";
      input.value = String(getCurrent());
      const commit = () => {
        const parsed = parseInt(input.value, 10);
        if (Number.isFinite(parsed)) {
          const clamped = typeof minVal === "number" || typeof maxVal === "number"
            ? Math.max(minVal ?? parsed, Math.min(maxVal ?? parsed, parsed))
            : parsed;
          applyVal(clamped);
        }
        valEl.textContent = formatVal(getCurrent());
        input.replaceWith(valEl);
      };
      input.addEventListener("blur", commit);
      input.addEventListener("keydown", e => {
        if (e.key === "Enter") input.blur();
        else if (e.key === "Escape") input.replaceWith(valEl);
      });
      valEl.replaceWith(input);
      input.focus();
      input.select();
    });
  };

  const presetRow = document.createElement("div");
  presetRow.className = "preview-setting-row preview-preset-row";
  const presetPill = document.createElement("div");
  presetPill.className = "preview-preset-pill";
  presetPill.style.display = "flex";
  presetPill.style.flexWrap = "wrap";
  presetPill.style.justifyContent = "center";
  presetPill.style.width = "100%";
  presetPill.style.gap = "4px";

  const rebuildPresetButtons = () => {
    presetPill.innerHTML = "";
    const keys = getPreviewPartKeys();
    let active = getActivePreviewKeys();
    const compact = keys.length > 8;
    for (let i = 0; i < keys.length; i++) {
      const part = keys[i];
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = previewIndexToLetter(i);
      b.style.minWidth = compact ? "22px" : "26px";
      b.style.height = compact ? "22px" : "26px";
      b.style.padding = compact ? "0 4px" : "0 6px";
      b.style.fontSize = compact ? "10px" : "11px";
      if (active.includes(part)) b.classList.add("on");
      b.addEventListener("click", () => {
        active = getActivePreviewKeys();
        if (active.includes(part)) {
          if (active.length <= 1) return;
          active = active.filter(k => k !== part);
        } else {
          active = [...active, part];
        }
        previewPresets = active.join(",");
        localStorage.setItem("sp_preview_presets", previewPresets);
        rebuildPresetButtons();
        syncPreviewSegmentUI();
        restartPreviewIfActive(false);
      });
      presetPill.appendChild(b);
    }
  };
  presetRow.appendChild(presetPill);
  rebuildPresetButtons();

  const timeRow = document.createElement("div");
  timeRow.className = "preview-setting-row";
  const timeLabel = document.createElement("span");
  timeLabel.textContent = "Time per preset";
  const timeSlider = document.createElement("input");
  timeSlider.type = "range";
  timeSlider.min = "1";
  timeSlider.max = "20";
  timeSlider.step = "1";
  timeSlider.value = String(Math.min(20, Math.max(1, Number(previewSeconds) || 10)));
  const timeVal = document.createElement("span");
  timeVal.className = "preview-setting-val";
  timeVal.textContent = (Number(previewSeconds) || 10) + "s";

  const applyTime = num => {
    previewSeconds = Math.max(1, num);
    localStorage.setItem("sp_preview_secs", String(previewSeconds));
    timeVal.textContent = previewSeconds + "s";
    if (previewSeconds <= 20) timeSlider.value = String(previewSeconds);
    syncPreviewSegmentUI();
    restartPreviewIfActive(false);
  };
  timeSlider.addEventListener("input", () => applyTime(parseInt(timeSlider.value, 10) || 10));
  attachEditableVal(timeVal, () => Number(previewSeconds) || 10, applyTime, v => v + "s", 1);
  timeRow.append(timeLabel, timeSlider, timeVal);

  const countRow = document.createElement("div");
  countRow.className = "preview-setting-row";
  const countLabel = document.createElement("span");
  countLabel.textContent = "Segments";
  const countSlider = document.createElement("input");
  countSlider.type = "range";
  countSlider.min = "1";
  countSlider.max = "20";
  countSlider.step = "1";
  countSlider.value = String(previewSegmentCount);
  const countVal = document.createElement("span");
  countVal.className = "preview-setting-val";
  countVal.textContent = String(previewSegmentCount);

  const applyCount = num => {
    previewSegmentCount = Math.max(1, Math.min(20, num));
    localStorage.setItem("sp_preview_segs", String(previewSegmentCount));
    countVal.textContent = String(previewSegmentCount);
    countSlider.value = String(previewSegmentCount);
    previewPresets = getPreviewPartKeys().join(",");
    localStorage.setItem("sp_preview_presets", previewPresets);
    rebuildPresetButtons();
    syncPreviewSegmentUI();
    restartPreviewIfActive(true);
  };
  countSlider.addEventListener("input", () => applyCount(parseInt(countSlider.value, 10) || 5));
  attachEditableVal(countVal, () => previewSegmentCount, applyCount, v => String(v), 1, 20);

  const gapRow = document.createElement("div");
  gapRow.className = "preview-setting-row";
  const gapLabel = document.createElement("span");
  gapLabel.textContent = "Gap";
  const gapSlider = document.createElement("input");
  gapSlider.type = "range";
  gapSlider.min = "-10";
  gapSlider.max = "10";
  gapSlider.step = "1";
  gapSlider.value = String(normalizePreviewGap(previewSegmentGap));
  const gapVal = document.createElement("span");
  gapVal.className = "preview-setting-val";
  gapVal.textContent = String(normalizePreviewGap(previewSegmentGap));

  const applyGap = num => {
    previewSegmentGap = normalizePreviewGap(num);
    localStorage.setItem("sp_preview_gap", String(previewSegmentGap));
    gapVal.textContent = String(previewSegmentGap);
    gapSlider.value = String(previewSegmentGap);
    syncPreviewSegmentUI();
    restartPreviewIfActive(false);
  };
  gapSlider.addEventListener("input", () => applyGap(parseInt(gapSlider.value, 10) || 0));
  attachEditableVal(gapVal, () => normalizePreviewGap(previewSegmentGap), applyGap, v => String(v), -10, 10);

  const edgesRow = document.createElement("div");
  edgesRow.className = "preview-setting-row";
  edgesRow.style.gap = "6px";
  const edgesLabel = document.createElement("span");
  edgesLabel.textContent = "Start segment";
  const edgesToggle = document.createElement("button");
  edgesToggle.type = "button";
  edgesToggle.className = "modalButtonSecondary" + (previewEdgeSegments ? " modalButtonSecondaryactive" : "");
  edgesToggle.textContent = previewEdgeSegments ? "ON" : "OFF";

  edgesToggle.addEventListener("click", () => {
    previewEdgeSegments = !previewEdgeSegments;
    localStorage.setItem("sp_preview_edges", previewEdgeSegments ? "1" : "0");
    edgesToggle.classList.toggle("modalButtonSecondaryactive", previewEdgeSegments);
    edgesToggle.textContent = previewEdgeSegments ? "ON" : "OFF";
    syncPreviewSegmentUI();
    restartPreviewIfActive(false);
  });

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "modalButtonPrimary";
  resetBtn.style.marginLeft = "auto";
  resetBtn.textContent = "Reset defaults";
  resetBtn.addEventListener("click", () => {
    previewSeconds = 10;
    previewSegmentCount = 5;
    previewSegmentGap = 0;
    previewEdgeSegments = false;
    previewPresets = "A,B,C,D,E";
    localStorage.setItem("sp_preview_secs", "10");
    localStorage.setItem("sp_preview_segs", "5");
    localStorage.setItem("sp_preview_gap", "0");
    localStorage.setItem("sp_preview_edges", "0");
    localStorage.setItem("sp_preview_presets", previewPresets);
    timeSlider.value = "10";
    timeVal.textContent = "10s";
    countSlider.value = "5";
    countVal.textContent = "5";
    gapSlider.value = "0";
    gapVal.textContent = "0";
    edgesToggle.classList.remove("modalButtonSecondaryactive");
    edgesToggle.textContent = "OFF";
    rebuildPresetButtons();
    syncPreviewSegmentUI();
    restartPreviewIfActive(true);
  });

  countRow.append(countLabel, countSlider, countVal);
  gapRow.append(gapLabel, gapSlider, gapVal);
  edgesRow.append(edgesLabel, edgesToggle, resetBtn);

  panel.append(closeBtn, presetRow, timeRow, countRow, gapRow, edgesRow);
  center.appendChild(panel);
  const badge = document.querySelector("#np-preview-btn .np-preview-badge");
  if (badge) badge.classList.add("active");
}