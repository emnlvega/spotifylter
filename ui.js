function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (0 <= h && h < 60) { r = c; g = x; b = 0; }
  else if (60 <= h && h < 120) { r = x; g = c; b = 0; }
  else if (120 <= h && h < 180) { r = 0; g = c; b = x; }
  else if (180 <= h && h < 240) { r = 0; g = x; b = c; }
  else if (240 <= h && h < 300) { r = x; g = 0; b = c; }
  else if (300 <= h && h < 360) { r = c; g = 0; b = x; }
  return `rgb(${Math.round((r + m) * 255)}, ${Math.round((g + m) * 255)}, ${Math.round((b + m) * 255)})`;
}

function secondaryColorEnabled() {
  return localStorage.getItem("sp_secondary_color") === "1";
}

function circularHueDistance(a, b) {
  const diff = Math.abs(((a - b) % 360) + 360) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function syncArtAuraPlaying(isPlaying) {
  const wrap = document.querySelector("#player-view .np-art-wrap");
  if (!wrap) return;
  wrap.classList.toggle("playing", Boolean(isPlaying));
}

function refreshArtAuraColors() {
  const wrap = document.querySelector("#player-view .np-art-wrap");
  if (!wrap) return;
  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue("--accent").trim() || "rgb(29, 185, 84)";
  const action = styles.getPropertyValue("--action").trim() || "rgb(26, 145, 67)";
  const scndry1 = styles.getPropertyValue("--scndry1").trim() || "rgb(155, 165, 175)";
  const scndry2 = styles.getPropertyValue("--scndry2").trim() || "rgb(110, 120, 130)";
  wrap.style.setProperty("--aura-c0", accent);
  wrap.style.setProperty("--aura-c1", scndry1);
  wrap.style.setProperty("--aura-c2", action);
  wrap.style.setProperty("--aura-c3", scndry2);
}

function applySecondaryHue(h, s = 0.73) {
  const root = document.documentElement;
  const sat = Math.max(0, s);

  if (sat === 0) {
    root.style.setProperty("--scndry1", hslToRgb(0, 0, 0.70));
    root.style.setProperty("--scndry2", hslToRgb(0, 0, 0.50));
    root.style.setProperty("--scndry3", hslToRgb(0, 0, 0.30));
    root.style.setProperty("--scndry4", hslToRgb(0, 0, 0.14));
    refreshArtAuraColors();
    return;
  }

  root.style.setProperty("--scndry1", hslToRgb(h, sat, 0.52));
  root.style.setProperty("--scndry2", hslToRgb(h, sat * 0.90, 0.38));
  root.style.setProperty("--scndry3", hslToRgb(h, sat * 0.80, 0.25));
  root.style.setProperty("--scndry4", hslToRgb(h, sat * 0.70, 0.13));
  refreshArtAuraColors();
}

function applyAdaptiveColor(track) {
  if (localStorage.getItem("sp_adaptive_color") === "1" && track && track.image) {
    extractHueFromImageUrl(track.image).then(res => {
      applyHue(res.h, res.s);
      applySecondaryHue(res.secondaryH, res.secondaryS);
    });
  }
}

function applyHue(h, s = 0.73) {
  const root = document.documentElement;
  const sat = Math.max(0, s);

  if (sat === 0) {
    root.style.setProperty("--accent", hslToRgb(0, 0, 0.75));
    root.style.setProperty("--action", hslToRgb(0, 0, 0.65));
    root.style.setProperty("--darkG", hslToRgb(0, 0, 0.18));
    root.style.setProperty("--blackG", hslToRgb(0, 0, 0.08));
    root.style.setProperty("--line", hslToRgb(0, 0, 0.22));
    root.style.setProperty("--muted", hslToRgb(0, 0, 0.50));
    refreshArtAuraColors();
    return;
  }

  root.style.setProperty("--accent", hslToRgb(h, sat, 0.42));
  root.style.setProperty("--action", hslToRgb(h, sat * 0.95, 0.34));
  root.style.setProperty("--darkG", hslToRgb(h, sat * 0.85, 0.24));
  root.style.setProperty("--blackG", hslToRgb(h, sat * 0.65, 0.10));
  root.style.setProperty("--line", hslToRgb(h, sat * 0.4, 0.13));
  root.style.setProperty("--muted", hslToRgb(h, sat * 0.55, 0.48));
  refreshArtAuraColors();
}

async function extractHueFromImageUrl(url) {
  return new Promise(resolve => {
    if (!url) { resolve({ h: 141, s: 0.73, secondaryH: 202, secondaryS: 0.73 }); return; }
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 100;
      canvas.height = 100;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, 100, 100);
      try {
        const data = ctx.getImageData(0, 0, 100, 100).data;
        let colorBuckets = {};
        let bucketSatSum = {};
        let bucketWeightSum = {};
        let totalWeightedS = 0;
        let totalWeight = 0;
        let fallbackHue = 141;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i] / 255;
          const g = data[i+1] / 255;
          const b = data[i+2] / 255;
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          let h = 0, s = 0, l = (max + min) / 2;
          if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h /= 6;
          }
          h *= 360;
          fallbackHue = h;
          if (s > 0.02 && l > 0.08 && l < 0.92) {
            const hueBin = Math.round(h / 15) * 15;
            const weight = (s + 0.1) * (1 - Math.abs(l - 0.5));
            colorBuckets[hueBin] = (colorBuckets[hueBin] || 0) + weight;
            bucketSatSum[hueBin] = (bucketSatSum[hueBin] || 0) + s * weight;
            bucketWeightSum[hueBin] = (bucketWeightSum[hueBin] || 0) + weight;
            totalWeightedS += s * weight;
            totalWeight += weight;
          }
        }
        let bestHue = fallbackHue;
        let maxWeight = -1;
        for (const [hueStr, weight] of Object.entries(colorBuckets)) {
          if (weight > maxWeight) {
            maxWeight = weight;
            bestHue = Number(hueStr);
          }
        }
        let secondaryHue = (bestHue + 180) % 360;
        let secondaryMaxWeight = -1;
        for (const [hueStr, weight] of Object.entries(colorBuckets)) {
          const candidateHue = Number(hueStr);
          if (circularHueDistance(candidateHue, bestHue) >= 60 && weight > secondaryMaxWeight) {
            secondaryMaxWeight = weight;
            secondaryHue = candidateHue;
          }
        }
        const avgS = totalWeight > 0 ? totalWeightedS / totalWeight : 0;
        const rawSecS = secondaryMaxWeight > 0 && bucketWeightSum[secondaryHue]
          ? bucketSatSum[secondaryHue] / bucketWeightSum[secondaryHue]
          : 0;
        const secS = rawSecS < 0.12 ? 0 : rawSecS;
        resolve({
          h: isNaN(bestHue) ? 141 : bestHue,
          s: Math.max(0, avgS),
          secondaryH: isNaN(secondaryHue) ? 202 : secondaryHue,
          secondaryS: Math.max(0, secS)
        });
      } catch (e) {
        resolve({ h: 141, s: 0.73, secondaryH: 202, secondaryS: 0.73 });
      }
    };
    img.onerror = () => resolve({ h: 141, s: 0.73, secondaryH: 202, secondaryS: 0.73 });
    img.src = url;
  });
}

function openColorTool() {
  const old = document.getElementById("tool-panel");
  if (old) old.remove();

  const prevHue = localStorage.getItem("sp_theme_hue") !== null ? Number(localStorage.getItem("sp_theme_hue")) : 141;
  const prevSat = localStorage.getItem("sp_theme_sat") !== null ? Number(localStorage.getItem("sp_theme_sat")) : 0.73;
  const prevAdaptive = localStorage.getItem("sp_adaptive_color") === "1";
  let currentHue = prevHue;
  let currentSat = prevSat;
  let adaptiveActive = prevAdaptive;

  const restoreDefaultSecondary = () => {
    const root = document.documentElement;
    root.style.setProperty("--scndry1", "rgb(155, 165, 175)");
    root.style.setProperty("--scndry2", "rgb(110, 120, 130)");
    root.style.setProperty("--scndry3", "rgb(70, 78, 86)");
    root.style.setProperty("--scndry4", "rgb(22, 26, 30)");
  };

  const panel = document.createElement("div");
  panel.id = "tool-panel";
  panel.className = "tool-panel";

  const head = document.createElement("div");
  head.className = "tool-head";
  const h3 = document.createElement("h3");
  h3.textContent = "Color Theme";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "tool-close";
  close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  close.addEventListener("click", () => {
    if (adaptiveActive) {
      localStorage.setItem("sp_adaptive_color", "1");
      if (currentTrack && currentTrack.image) {
        extractHueFromImageUrl(currentTrack.image).then(res => {
          applyHue(res.h, res.s);
          applySecondaryHue(res.secondaryH, res.secondaryS);
        });
      }
    } else {
      localStorage.setItem("sp_adaptive_color", "0");
      applyHue(prevHue, prevSat);
      restoreDefaultSecondary();
    }
    closeToolPanel();
  });
  head.append(h3, close);
  panel.appendChild(head);

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = "Adjust the theme hue and saturation live or enable adaptive color based on the current track cover.";
  panel.appendChild(hint);

  const adaptiveRow = document.createElement("div");
  adaptiveRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--bg);border:1px solid var(--line);border-radius:var(--r-sm);";
  const adaptiveLabel = document.createElement("span");
  adaptiveLabel.textContent = "Adaptive Color";
  adaptiveLabel.style.cssText = "font-size:13px;font-weight:600;";
  const adaptiveToggle = document.createElement("button");
  adaptiveToggle.type = "button";
  adaptiveToggle.className = "skip-toggle" + (adaptiveActive ? " on" : "");
  adaptiveToggle.innerHTML = adaptiveActive ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>' : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';

  adaptiveToggle.addEventListener("click", async () => {
    adaptiveActive = !adaptiveActive;
    adaptiveToggle.classList.toggle("on", adaptiveActive);
    adaptiveToggle.innerHTML = adaptiveActive ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>' : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';
    slider.disabled = adaptiveActive;
    satSlider.disabled = adaptiveActive;
    if (adaptiveActive) {
      let imgUrl = (currentTrack && currentTrack.image) || null;
      if (!imgUrl) {
        const recents = recentList();
        if (recents.length && recents[0].image) imgUrl = recents[0].image;
      }
      const res = await extractHueFromImageUrl(imgUrl);
      applyHue(res.h, res.s);
      applySecondaryHue(res.secondaryH, res.secondaryS);
    } else {
      applyHue(currentHue, currentSat);
      restoreDefaultSecondary();
    }
  });
  adaptiveRow.append(adaptiveLabel, adaptiveToggle);
  panel.appendChild(adaptiveRow);

  const sliderWrap = document.createElement("label");
  sliderWrap.className = "tool-label";
  sliderWrap.textContent = "Hue Slider";
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = "0";
  slider.max = "360";
  slider.value = String(currentHue);
  slider.disabled = adaptiveActive;
  slider.style.cssText = "width:100%;cursor:pointer;";

  slider.addEventListener("input", () => {
    if (adaptiveActive) return;
    currentHue = Number(slider.value);
    applyHue(currentHue, currentSat);
  });
  sliderWrap.appendChild(slider);
  panel.appendChild(sliderWrap);

  const satWrap = document.createElement("label");
  satWrap.className = "tool-label";
  satWrap.textContent = "Saturation Slider";
  const satSlider = document.createElement("input");
  satSlider.type = "range";
  satSlider.min = "0";
  satSlider.max = "1";
  satSlider.step = "0.05";
  satSlider.value = String(currentSat);
  satSlider.disabled = adaptiveActive;
  satSlider.style.cssText = "width:100%;cursor:pointer;";

  satSlider.addEventListener("input", () => {
    if (adaptiveActive) return;
    currentSat = Number(satSlider.value);
    applyHue(currentHue, currentSat);
  });
  satWrap.appendChild(satSlider);
  panel.appendChild(satWrap);

  const actions = document.createElement("div");
  actions.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-top:8px;";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.textContent = "Reset";
  resetBtn.style.cssText = "background:var(--surface-2);color:var(--text);border:1px solid var(--line);padding:8px 14px;border-radius:var(--r-sm);cursor:pointer;";
  resetBtn.addEventListener("click", () => {
    currentHue = 141;
    currentSat = 0.73;
    slider.value = "141";
    satSlider.value = "0.73";
    adaptiveActive = false;
    adaptiveToggle.classList.remove("on");
    adaptiveToggle.innerHTML = '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';
    slider.disabled = false;
    satSlider.disabled = false;
    applyHue(141, 0.73);
    restoreDefaultSecondary();
  });

  const rightActions = document.createElement("div");
  rightActions.style.cssText = "display:flex;gap:8px;";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.textContent = "Cancel";
  cancelBtn.style.cssText = "background:var(--surface-2);color:var(--text);border:1px solid var(--line);padding:8px 14px;border-radius:var(--r-sm);cursor:pointer;";
  cancelBtn.addEventListener("click", () => {
    if (prevAdaptive) {
      localStorage.setItem("sp_adaptive_color", "1");
      if (currentTrack && currentTrack.image) {
        extractHueFromImageUrl(currentTrack.image).then(res => {
          applyHue(res.h, res.s);
          applySecondaryHue(res.secondaryH, res.secondaryS);
        });
      }
    } else {
      localStorage.setItem("sp_adaptive_color", "0");
      applyHue(prevHue, prevSat);
      restoreDefaultSecondary();
    }
    closeToolPanel();
  });

  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.textContent = "Confirm";
  confirmBtn.style.cssText = "background:var(--accent);color:var(--bg);border:none;font-weight:700;padding:8px 14px;border-radius:var(--r-sm);cursor:pointer;";
  confirmBtn.addEventListener("click", () => {
    localStorage.setItem("sp_theme_hue", String(currentHue));
    localStorage.setItem("sp_theme_sat", String(currentSat));
    localStorage.setItem("sp_adaptive_color", adaptiveActive ? "1" : "0");
    if (!adaptiveActive) restoreDefaultSecondary();
    panel.remove();
    setFeedback("Theme color saved", false);
  });

  rightActions.append(cancelBtn, confirmBtn);
  actions.append(resetBtn, rightActions);
  panel.appendChild(actions);

  document.getElementById("tool-panel-host").appendChild(panel);
}

function showAppDialog({ type = "change", isQuestion = false, title = "", text = "", onConfirm = null, onCancel = null } = {}) {
  const existing = document.getElementById("app-custom-dialog");
  if (existing) existing.remove();

  const outlineColors = {
    add: "var(--accent)",
    delete: "var(--red)",
    change: "var(--yellow)"
  };
  const borderColor = outlineColors[type] || outlineColors.change;
  const defTitles = { add: "Confirm Add", delete: "Confirm Delete", change: "Notice" };
  const defTexts = { add: "Do you want to proceed with adding this?", delete: "Are you sure you want to delete this?", text: "Please review this action." };

  const finalTitle = title || defTitles[type] || "Notice";
  const finalText = text || defTexts[type] || "";

  const overlay = document.createElement("div");
  overlay.id = "app-custom-dialog";
  overlay.style.cssText = "position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(10,13,18,0.8);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;box-sizing:border-box;";

  const box = document.createElement("div");
  box.style.cssText = "background:var(--surface);border:1px solid " + borderColor + ";border-radius:var(--r-lg);width:min(400px,90vw);padding:20px;display:flex;flex-direction:column;gap:16px;box-shadow:0 8px 24px rgba(0,0,0,0.5);color:var(--text);position:relative;font-family:inherit;box-sizing:border-box;";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  closeBtn.style.cssText = "position:absolute;top:14px;right:14px;background:transparent;border:none;color:var(--muted);font-size:16px;cursor:pointer;padding:4px;";
  closeBtn.addEventListener("click", () => {
    overlay.remove();
    if (onCancel) onCancel();
  });

  const h3 = document.createElement("h3");
  h3.textContent = finalTitle;
  h3.style.cssText = "margin:0;font-size:16px;font-weight:600;color:var(--text);padding-right:24px;";

  const p = document.createElement("p");
  p.textContent = finalText;
  p.style.cssText = "margin:0;font-size:13px;color:var(--muted);line-height:1.4;";

  const actions = document.createElement("div");
  actions.style.cssText = "display:flex;gap:10px;justify-content:flex-end;margin-top:4px;";

  if (isQuestion) {
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.cssText = "background:var(--surface-2);color:var(--text);border:1px solid var(--line);padding:8px 16px;border-radius:var(--r-sm);font-size:13px;font-weight:500;cursor:pointer;";
    cancelBtn.addEventListener("click", () => {
      overlay.remove();
      if (onCancel) onCancel();
    });

    const confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.textContent = "Confirm";
    confirmBtn.style.cssText = "background:" + (type === "delete" ? "var(--red)" : type === "add" ? "var(--accent)" : "var(--line)") + ";color:var(--white);border:none;padding:8px 16px;border-radius:var(--r-sm);font-size:13px;font-weight:500;cursor:pointer;";
    confirmBtn.addEventListener("click", () => {
      overlay.remove();
      if (onConfirm) onConfirm();
    });

    actions.append(cancelBtn, confirmBtn);
  } else {
    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.textContent = "OK";
    okBtn.style.cssText = "background:var(--surface-2);color:var(--text);border:1px solid var(--line);padding:8px 16px;border-radius:var(--r-sm);font-size:13px;font-weight:500;cursor:pointer;";
    okBtn.addEventListener("click", () => {
      overlay.remove();
      if (onConfirm) onConfirm();
    });
    actions.appendChild(okBtn);
  }

  box.append(closeBtn, h3, p, actions);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  overlay.addEventListener("click", e => {
    if (e.target === overlay) {
      overlay.remove();
      if (onCancel) onCancel();
    }
  });
}

function closeTrackContextMenu() {
  const existing = document.getElementById("track-context-menu");
  if (existing) existing.remove();
}

function openTrackContextMenu(x, y, track) {
  closeTrackContextMenu();
  const menu = document.createElement("div");
  menu.id = "track-context-menu";
  menu.className = "track-context-menu";

  const name = sourceName();
  const hidden = isHidden(name, track.uri);

  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
  addBtn.addEventListener("click", ev => {
    ev.stopPropagation();
    enqueueNext(track);
    closeTrackContextMenu();
  });

  const hideBtn = document.createElement("button");
  hideBtn.type = "button";
  hideBtn.innerHTML = '<i class="fa-solid ' + (hidden ? "fa-eye" : "fa-eye-slash") + '"></i><span>' + (hidden ? "Unfilter song" : "Filter song") + '</span>';
  hideBtn.addEventListener("click", ev => {
    ev.stopPropagation();
    setHidden(name, track.uri, !hidden);
    renderTracks();
    renderGrid();
    closeTrackContextMenu();
  });

  menu.append(addBtn, hideBtn);
  document.body.appendChild(menu);

  const rect = menu.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - rect.width - 8);
  const top = Math.min(y, window.innerHeight - rect.height - 8);
  menu.style.left = Math.max(8, left) + "px";
  menu.style.top = Math.max(8, top) + "px";

  setTimeout(() => {
    const dismiss = ev => {
      if (menu.contains(ev.target)) return;
      closeTrackContextMenu();
      document.removeEventListener("click", dismiss);
      document.removeEventListener("contextmenu", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
    document.addEventListener("click", dismiss);
    document.addEventListener("contextmenu", dismiss);
    window.addEventListener("scroll", dismiss, true);
  }, 300);
}

function setStatus(text) {
  clearTimeout(_statusResetTimer);
  el.status.textContent = text;
  if (typeof syncPipState === "function") syncPipState();
  if (text) {
    _statusResetTimer = setTimeout(() => {
      el.status.textContent = "";
      el.status.classList.remove("error");
      if (typeof syncPipState === "function") syncPipState();
    }, 5000);
  }
}

function setFeedback(text, isError) {
  clearTimeout(_statusResetTimer);
  el.status.textContent = text || "";
  el.status.classList.toggle("error", Boolean(isError));
  if (typeof syncPipState === "function") syncPipState();
  if (text) {
    _statusResetTimer = setTimeout(() => {
      el.status.textContent = "";
      el.status.classList.remove("error");
      if (typeof syncPipState === "function") syncPipState();
    }, 5000);
  }
}

function renderSourceGrid() {
  let grid = document.getElementById("source-grid");
  if (!grid) {
    grid = document.createElement("div");
    grid.id = "source-grid";
    el.source.parentElement.insertBefore(grid, el.source);
  }
  const bars = grid.parentElement.querySelectorAll(".sources-bar");
  const bar = bars[0] || buildSourcesBar();
  for (let i = 1; i < bars.length; i++) {
    bars[i].remove();
  }
  grid.parentElement.insertBefore(bar, grid);
  el.source.style.display = "none";
  renderGrid("source");
  grid.style.display = sourcesCollapsed ? "none" : "grid";
}

function closeToolPanel() {
  const old = document.getElementById("tool-panel");
  if (old) old.remove();
  toolsCollapsed = true;
  localStorage.setItem("sp_tools_collapsed", "1");
  renderToolsGrid();
  const toolsBtn = document.querySelector('[data-tool="tools"]');
  if (toolsBtn) toolsBtn.classList.remove("active");
}

function setTracksOpen(open) {
  const songsToggle = document.querySelector(".songs-row .fill-btn");
  const songsTools = document.querySelector(".songs-tools");
  const songsFilters = document.querySelector(".songs-filters");
  if (!el.list) return;
  el.list.style.display = open ? "grid" : "none";
  el.list.style.marginBottom = "";
  if (songsTools) {
    songsTools.style.display = open ? "flex" : "none";
    songsTools.style.borderTop = open ? "1px solid var(--line)" : "";
    songsTools.style.paddingTop = open ? "10px" : "";
  }
  if (songsFilters) songsFilters.style.display = open ? "flex" : "none";
  if (songsToggle) songsToggle.classList.toggle("active", Boolean(open));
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

async function selectSource(name, play) {
  if (play) {
    setPlaybackSource(name);
    changedPlayingNow();
  }
  localStorage.setItem(SOURCE_KEY, name);
  setTracksOpen(true);

  const sourcesLabel = document.getElementById("sources-label");
  if (sourcesLabel) sourcesLabel.textContent = sourceName();
  const grid = document.getElementById("source-grid");
  if (grid) {
    for (const tile of grid.querySelectorAll(".source-tile")) {
      tile.classList.toggle("active", tile.dataset.name === name);
    }
  }
  const ratingEntry = getRatingListEntry(name);
  if (ratingEntry) {
    rebuildRatingListsFromCache();
  }
  const pickFirst = () => {
    const activeEntry = getRatingListEntry(name) || cache[name];
    const tracks = (activeEntry && activeEntry.tracks) || [];
    return tracks.find(t => !isHidden(name, t.uri)) || tracks[0];
  };
  const finish = async () => {
    _lastDisplayKey = "";
    renderTracks();
    if (play) {
      const first = pickFirst();
      if (first) {
        currentTrack = first;
        updatePlayerBar(first);
      }
    } else if (!currentTrack) {
      const first = pickFirst();
      if (first) {
        currentTrack = first;
        updatePlayerBar(first);
      }
    }
    highlightTracks();
    markGridHasTrack();
    if (play && currentTrack) {
      try {
        const token = !OFFLINE ? await getToken() : "";
        await playFromGesture(currentTrack, token);
        updatePlayerBar(currentTrack);
        highlightTracks();
        markGridHasTrack();
      } catch (err) {
        setFeedback(err.message, true);
      }
    }
  };

  if (OFFLINE || ratingEntry) {
    await finish();
    return;
  }

  const entry = PLAYLISTS[name] || cache[name];
  if (entry && entry.local) {
    renderTracks();
    if (play) {
      const first = pickFirst();
      if (first) {
        currentTrack = first;
        updatePlayerBar(first);
      }
    } else if (!currentTrack) {
      const first = pickFirst();
      if (first) {
        currentTrack = first;
        updatePlayerBar(first);
      }
    }
    highlightTracks();
    markGridHasTrack();
    if (play && currentTrack) {
      try {
        const token = await getToken();
        await playFromGesture(currentTrack, token);
      } catch (err) {
        setFeedback(err.message, true);
      }
    }
    return;
  }

  try {
    const token = await getToken();
    setStatus("Loading " + name);
    const source = await resolvePlaylistData(name, token);
    if (source === "none") {
      const changed = await syncPlaylist(name, token);
      if (changed) await commitPlaylist(name, token);
    } else {
      const changed = await syncPlaylist(name, token);
      if (changed) {
        try { await commitPlaylist(name, token); } catch (_) {}
        renderSourceGrid();
      }
    }
    setStatus("");
    await finish();
  } catch (err) {
    setStatus("");
    setFeedback(err.message, true);
  }
}

function renderSourceSelect() {
  el.source.innerHTML = "";
  const saved = localStorage.getItem(SOURCE_KEY);
  for (const name of SOURCE_CANDIDATES) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = (cache[name] && cache[name].label) || PLAYLISTS[name].label;
    el.source.appendChild(opt);
  }
  el.source.value = SOURCE_CANDIDATES.includes(saved) ? saved : SOURCE_CANDIDATES[0];
}

function paintSongsProgress(name) {
  const activeName = (typeof getPlaybackSource === "function" && getPlaybackSource()) || name || sourceName();
  const all = (cache[activeName] && cache[activeName].tracks) || [];
  let hidden = 0;
  for (const t of all) if (isHidden(activeName, t.uri)) hidden++;
  const total = all.length;
  const pct = total ? Math.round((hidden / total) * 100) : 0;
  const isComplete = total > 0 && hidden >= total;
  const node = document.getElementById("songs-progress");
  if (node) {
    const wasComplete = node.dataset.fullFiltered === "1";
    node.dataset.fullFiltered = isComplete ? "1" : "0";
    node.textContent = hidden + "/" + total + " (" + pct + "%)";
    node.classList.toggle("is-complete", isComplete);
    if (isComplete && !wasComplete) {
      node.animate(
        [
          { transform: "scale(1)", filter: "brightness(1)" },
          { transform: "scale(1.08)", filter: "brightness(1.4)" },
          { transform: "scale(1)", filter: "brightness(1)" }
        ],
        { duration: 500, easing: "ease-out" }
      );
    }
  }
  const tile = document.querySelector(`#source-grid .source-tile[data-name="${CSS.escape(activeName)}"], #target-grid button[data-name="${CSS.escape(activeName)}"]`);
  if (tile) {
    const wasTileComplete = tile.dataset.fullFiltered === "1";
    tile.dataset.fullFiltered = isComplete ? "1" : "0";
    tile.classList.toggle("playlist-filtered-100", isComplete);
    if (isComplete && !wasTileComplete) {
      tile.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(0.96)" },
          { transform: "scale(1.02)" },
          { transform: "scale(1)" }
        ],
        { duration: 450, easing: "ease-out" }
      );
    }
  }
}

function renderTracks() {
  const name = sourceName();
  const tracks = displayTracks(name);
  let idx = 0;
  el.list.innerHTML = "";

  const existingBatchMenu = document.getElementById("batch-context-menu");
  if (existingBatchMenu) existingBatchMenu.remove();

  const selectedCards = new Set();
  const selectedTracks = new Map();
  let rangeAnchorIdx = null;
  let selecting = false;
  let justSelected = false;
  let dismissBatchMenu = null;
  let autoScrollTimer = null;

  const stopAutoScroll = () => {
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
    }
  };

  const updateAutoScroll = (clientY, selectAtPointer) => {
    const edge = 64;
    const maxStep = 18;
    let delta = 0;
    if (clientY < edge) {
      delta = -Math.ceil(((edge - clientY) / edge) * maxStep);
    } else if (clientY > window.innerHeight - edge) {
      delta = Math.ceil(((clientY - (window.innerHeight - edge)) / edge) * maxStep);
    }
    stopAutoScroll();
    if (delta !== 0) {
      autoScrollTimer = setInterval(() => {
        window.scrollBy(0, delta);
        if (selectAtPointer) selectAtPointer();
      }, 16);
    }
  };

  const paintCardSelected = (card, isSel) => {
    card.classList.toggle("batch-selected", isSel);
    card.style.outline = isSel ? "2px solid var(--accent)" : "";
    card.style.outlineOffset = isSel ? "-2px" : "";
    card.style.background = isSel ? "var(--surface-2)" : "";
  };

  const clearBatchSelection = () => {
    stopAutoScroll();
    for (const c of selectedCards) {
      paintCardSelected(c, false);
    }
    selectedCards.clear();
    selectedTracks.clear();
    const menu = document.getElementById("batch-context-menu");
    if (menu) menu.remove();
    if (dismissBatchMenu) {
      document.removeEventListener("click", dismissBatchMenu);
      document.removeEventListener("contextmenu", dismissBatchMenu);
      window.removeEventListener("scroll", dismissBatchMenu, true);
      dismissBatchMenu = null;
    }
  };

  const openBatchContextMenu = (x, y) => {
    const oldMenu = document.getElementById("batch-context-menu");
    if (oldMenu) oldMenu.remove();

    const items = [...selectedTracks.values()];
    if (!items.length) return;

    const menu = document.createElement("div");
    menu.id = "batch-context-menu";
    menu.className = "track-context-menu";

    const header = document.createElement("div");
    header.style.cssText = "padding:6px 12px;font-size:12px;font-weight:600;color:var(--muted);border-bottom:1px solid var(--line);";
    header.textContent = items.length + (items.length === 1 ? " song selected" : " songs selected");

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
    addBtn.addEventListener("click", ev => {
      ev.stopPropagation();
      for (let i = items.length - 1; i >= 0; i--) {
        enqueueNext(items[i]);
      }
      setFeedback("added " + items.length + " songs to queue", false);
      clearBatchSelection();
    });

    const hideBtn = document.createElement("button");
    hideBtn.type = "button";
    hideBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i><span>Filter songs</span>';
    hideBtn.addEventListener("click", ev => {
      ev.stopPropagation();
      for (const t of items) {
        setHidden(name, t.uri, true);
      }
      clearBatchSelection();
      renderTracks();
      renderGrid();
      setFeedback("filtered " + items.length + " songs", false);
    });

    const hasFiltered = items.some(t => isHidden(name, t.uri));
    menu.append(header, addBtn, hideBtn);

    if (hasFiltered) {
      const unhideBtn = document.createElement("button");
      unhideBtn.type = "button";
      unhideBtn.innerHTML = '<i class="fa-solid fa-eye"></i><span>Unfilter songs</span>';
      unhideBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        for (const t of items) {
          setHidden(name, t.uri, false);
        }
        clearBatchSelection();
        renderTracks();
        renderGrid();
        setFeedback("unfiltered " + items.length + " songs", false);
      });
      menu.appendChild(unhideBtn);
    }

    document.body.appendChild(menu);

    const rect = menu.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - rect.width - 8);
    const top = Math.min(y, window.innerHeight - rect.height - 8);
    menu.style.left = Math.max(8, left) + "px";
    menu.style.top = Math.max(8, top) + "px";

    dismissBatchMenu = ev => {
      if (menu.contains(ev.target)) return;
      clearBatchSelection();
    };

    setTimeout(() => {
      if (!dismissBatchMenu) return;
      document.addEventListener("click", dismissBatchMenu);
      document.addEventListener("contextmenu", dismissBatchMenu);
      window.addEventListener("scroll", dismissBatchMenu, true);
    }, 50);
  };

  const toggleCardSelection = (card, track) => {
    if (selectedCards.has(card)) {
      paintCardSelected(card, false);
      selectedCards.delete(card);
      selectedTracks.delete(track.uri);
    } else {
      paintCardSelected(card, true);
      selectedCards.add(card);
      selectedTracks.set(track.uri, track);
    }
  };

  const selectRange = (startIdx, endIdx, anchorCard, anchorX, anchorY) => {
    clearBatchSelection();
    const from = Math.max(0, Math.min(startIdx, endIdx));
    const to = Math.min(tracks.length - 1, Math.max(startIdx, endIdx));
    const cardNodes = el.list.querySelectorAll(".track");
    for (let i = from; i <= to; i++) {
      const c = cardNodes[i];
      const t = tracks[i];
      if (c && t) {
        paintCardSelected(c, true);
        selectedCards.add(c);
        selectedTracks.set(t.uri, t);
      }
    }
    const r = (anchorCard || cardNodes[to]).getBoundingClientRect();
    openBatchContextMenu(anchorX || r.right, anchorY || r.bottom);
  };

  for (const track of tracks) {
    const cardIdx = idx;
    const isLocalFile = isSpotifyLocalTrack(track);
    if (isLocalFile && !isHidden(name, track.uri)) {
      setHidden(name, track.uri, true);
    }
    const hidden = isHidden(name, track.uri) || isLocalFile;
    const card = document.createElement("div");
    card.dataset.index = String(idx);
    card.className = "track" + (currentTrack && sameRecording(track, currentTrack) ? " current" : "") + (hidden ? " dimmed" : "");
    idx++;
    card.setAttribute("role", "listitem");
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    bindImg(img, track.image);
    const meta = document.createElement("div");
    meta.innerHTML = `<p class="track-name"></p><p class="track-artists"></p><p class="track-dur"></p>`;
    meta.querySelector(".track-name").textContent = track.name;
    meta.querySelector(".track-artists").textContent = track.artists;
    meta.querySelector(".track-dur").textContent = formatMs(track.durationMs);
    card.append(img, meta);
    if (hidden) {
      const un = document.createElement("button");
      un.type = "button";
      un.className = "track-unhide";
      un.textContent = "+";
      un.addEventListener("click", ev => {
        ev.stopPropagation();
        setHidden(name, track.uri, false);
        renderTracks();
      });
      card.appendChild(un);
    }

    card.addEventListener("pointerdown", ev => {
      if (ev.button !== 0 || ev.target.closest(".track-unhide")) return;
      const startX = ev.clientX;
      const startY = ev.clientY;
      let dragging = false;
      let lastX = ev.clientX;
      let lastY = ev.clientY;
      const visited = new Set();

      const selectAtCoords = (cx, cy) => {
        const under = document.elementFromPoint(cx, cy);
        const targetCard = under && under.closest("#track-list .track");
        if (!targetCard || visited.has(targetCard)) return;
        const tIdx = Number(targetCard.dataset.index);
        const tTrack = tracks[tIdx];
        if (!tTrack) return;
        visited.add(targetCard);
        toggleCardSelection(targetCard, tTrack);
      };

      const onMove = moveEv => {
        lastX = moveEv.clientX;
        lastY = moveEv.clientY;
        if (!dragging) {
          if (Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY) < 8) return;
          clearBatchSelection();
          dragging = true;
          selecting = true;
          justSelected = true;
          el.list.style.userSelect = "none";
          el.list.style.touchAction = "none";
          const sel = window.getSelection();
          if (sel) sel.removeAllRanges();
          toggleCardSelection(card, track);
          visited.add(card);
        }
        if (moveEv.cancelable) moveEv.preventDefault();
        selectAtCoords(lastX, lastY);
        updateAutoScroll(lastY, () => selectAtCoords(lastX, lastY));
      };

      const onUp = () => {
        stopAutoScroll();
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onUp);
        el.list.style.userSelect = "";
        el.list.style.touchAction = "";
        if (selecting) {
          selecting = false;
          if (selectedTracks.size > 0) {
            openBatchContextMenu(lastX, lastY);
          }
          setTimeout(() => { justSelected = false; }, 150);
        }
      };

      document.addEventListener("pointermove", onMove, { passive: false });
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onUp);
    });

    card.addEventListener("dblclick", ev => {
      if (ev.target.closest(".track-unhide")) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (rangeAnchorIdx === null) {
        rangeAnchorIdx = cardIdx;
        clearBatchSelection();
        paintCardSelected(card, true);
        selectedCards.add(card);
        selectedTracks.set(track.uri, track);
        setFeedback("Range start set at #" + (cardIdx + 1) + " — double-tap another song", false);
      } else {
        const start = rangeAnchorIdx;
        rangeAnchorIdx = null;
        selectRange(start, cardIdx, card, ev.clientX, ev.clientY);
      }
    });

    card.addEventListener("contextmenu", ev => {
      ev.preventDefault();
      if (selecting || justSelected || selectedTracks.size > 0) return;
      openTrackContextMenu(ev.clientX, ev.clientY, track);
    });
    attachTrackTouchHold(card, track);
    card.addEventListener("click", async () => {
      if (justSelected) return;
      try {
        setPlaybackSource(name);
        resetShuffleQueue(name, track.uri);
        changedPlayingNow();
        const token = await getToken();
        currentTrack = track;
        await playFromGesture(track, token);
        updatePlayerBar(track);
        highlightTracks();
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    el.list.appendChild(card);
  }
  paintSongsProgress(name);
  refreshNpPanel();
}

function highlightTracks() {
  const tracks = displayTracks(sourceName());
  for (const node of el.list.querySelectorAll(".track")) {
    const i = Number(node.dataset.index);
    node.classList.toggle("current", Boolean(currentTrack) && sameRecording(tracks[i], currentTrack));
  }
}

function markGridHasTrack() {
  const cur = currentTrack && currentTrack.uri;
  if (!cur) return;

  for (const btn of el.grid.children) {
    const entry = cache[btn.dataset.name];
    if (!entry || !entry.tracks) continue;

    if (!(entry._uriSet instanceof Set) || entry._uriSetTimestamp !== entry.tracks.length) {
      entry._uriSet = new Set(entry.tracks.map(t => t.uri));
      entry._uriSetTimestamp = entry.tracks.length;
    }

    const has = entry._uriSet.has(cur);
    btn.classList.toggle("has-track", Boolean(has));
  }
}

function gridOrder(gridKey = "target") {
  const storageKey = gridKey === "source" ? "sp_source_order" : "sp_grid_order";
  const current = gridKey === "source"
    ? [...SOURCE_CANDIDATES]
    : Object.keys(PLAYLISTS).filter(n => !PLAYLISTS[n].extra);
  const raw = localStorage.getItem(storageKey);
  if (!raw) return current;
  try {
    const stored = JSON.parse(raw);
    const inStored = stored.filter(n => current.includes(n));
    const newOnes = current.filter(n => !inStored.includes(n));
    return [...inStored, ...newOnes];
  } catch (_) {
    return current;
  }
}

function moveInGridOrder(name, dir) {
  const order = gridOrder();
  const idx = order.indexOf(name);
  if (idx === -1) return;
  const target = idx + dir;
  if (target < 0 || target >= order.length) return;
  [order[idx], order[target]] = [order[target], order[idx]];
  localStorage.setItem("sp_grid_order", JSON.stringify(order));
  renderGrid();
}

function saveGridOrder(order, gridKey = "target") {
  const storageKey = gridKey === "source" ? "sp_source_order" : "sp_grid_order";
  localStorage.setItem(storageKey, JSON.stringify(order));
}

function onDragMove(ev) {
  if (!movingTile) return;
  const moving = el.grid.querySelector('button[data-name="' + CSS.escape(movingTile) + '"]');
  if (!moving) return;
  const under = document.elementFromPoint(ev.clientX, ev.clientY);
  const target = under && under.closest("#target-grid button");
  if (!target || target === moving) return;
  const rect = target.getBoundingClientRect();
  const isLeftHalf = ev.clientX < rect.left + rect.width / 2;
  if (isLeftHalf) {
    if (target.previousElementSibling === moving) return;
    el.grid.insertBefore(moving, target);
  } else {
    if (target.nextElementSibling === moving) return;
    el.grid.insertBefore(moving, target.nextSibling);
  }
}

function onPointerMove(ev) {
  if (movingTile) { onDragMove(ev); return; }
  if (!dragCandidate) return;
  const dx = ev.clientX - dragStartX;
  const dy = ev.clientY - dragStartY;
  if (Math.hypot(dx, dy) < 10) return;
  movingTile = dragCandidate;
  dragCandidate = null;
  const moving = el.grid.querySelector('button[data-name="' + CSS.escape(movingTile) + '"]');
  if (moving) moving.classList.add("moving");
  el.grid.classList.add("has-moving");
  onDragMove(ev);
}

function onPointerUp() {
  document.body.removeEventListener("pointermove", onPointerMove);
  document.body.removeEventListener("pointerup", onPointerUp);
  document.body.removeEventListener("pointercancel", onPointerUp);
  if (movingTile) {
    const moving = el.grid.querySelector('button[data-name="' + CSS.escape(movingTile) + '"]');
    if (moving) moving.classList.remove("moving");
    el.grid.classList.remove("has-moving");
    const visible = [...el.grid.querySelectorAll("button[data-name]")].map(b => b.dataset.name);
    const previous = gridOrder();
    const hiddenOnes = previous.filter(n => !visible.includes(n));
    saveGridOrder([...visible, ...hiddenOnes]);
    justFinishedDrag = true;
    setTimeout(() => { justFinishedDrag = false; }, 150);
  }
  movingTile = null;
  dragCandidate = null;
  dragPointerId = null;
}

function renderGrid(gridKey = "target") {
  const isSource = gridKey === "source";
  const gridEl = isSource ? document.getElementById("source-grid") : el.grid;
  if (!gridEl) return;
  gridEl.innerHTML = "";
  gridEl.style.touchAction = "pan-y";
  const hidden = hiddenGrid(gridKey);
  const cur = currentTrack && currentTrack.uri;
  const playingSrc = getPlaybackSource();
  const orderedNames = isSource
    ? [...new Set([...gridOrder("source"), ...SOURCE_CANDIDATES])]
    : gridOrder("target");

  for (const name of orderedNames) {
    const entry = PLAYLISTS[name] || cache[name];
    if (!entry) continue;
    if (!isSource && (!PLAYLISTS[name] || entry.extra)) continue;
    const isHidden = hidden.includes(name);
    if (isHidden && !showHiddenGrid) continue;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.name = name;
    btn.className = isSource
      ? "source-tile" + (name === sourceName() ? " active" : "")
      : "";
    btn.style.position = "relative";
    btn.style.touchAction = "pan-y";
    if (isSource && name === playingSrc) {
      btn.style.borderColor = "var(--scndry1)";
    }
    if (isHidden) btn.classList.add("hidden-tile");

    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    img.style.webkitTouchCallout = "none";
    img.style.userSelect = "none";
    bindImg(img, entry.image || (cache[name] && cache[name].image));
    const label = document.createElement("span");
    label.textContent = entry.label || name;
    btn.append(img, label);

    if (name === RATING_LIST_2_NAME || name === RATING_LIST_3_NAME) {
      img.style.display = "none";
      btn.classList.add("rating-cover-card");
      btn.classList.add(name === RATING_LIST_2_NAME ? "rating-list-2" : "rating-list-3");
      btn.style.background = name === RATING_LIST_2_NAME ? "var(--secondaryGrad)" : "var(--primaryGrad)";
    }

    if (isSource && entry.local) {
      const badge = document.createElement("span");
      badge.className = "local-badge";
      badge.textContent = "local";
      badge.style.cssText = "position:absolute;bottom:26px;left:6px;z-index:2;font-size:9px;background:var(--scndry1);color:var(--bg);padding:1px 5px;border-radius:4px;letter-spacing:0.04em;";
      btn.appendChild(badge);
    }

    const cachedEntry = cache[name];
    const isWixSynced = cachedEntry && cachedEntry.tracks && cachedEntry.tracks.length > 0 && !cachedEntry.partial;
    if (isWixSynced && !entry.local) {
      const syncedBadge = document.createElement("span");
      syncedBadge.className = "local-badge";
      syncedBadge.textContent = "synced";
      syncedBadge.style.cssText = "position:absolute;bottom:26px;left:6px;z-index:2;font-size:9px;background:rgba(10,13,18,0.85);color:var(--muted);padding:1px 5px;border-radius:4px;letter-spacing:0.04em;";
      btn.appendChild(syncedBadge);
    }

    if (reorderMode) {
      btn.style.webkitTouchCallout = "none";
      btn.style.userSelect = "none";
      btn.addEventListener("contextmenu", ev => {
        ev.preventDefault();
      });

      if (isSource && !entry.local) {
        const minus = document.createElement("span");
        minus.className = "grid-minus";
        minus.setAttribute("role", "button");
        minus.textContent = isHidden ? "+" : "-";
        minus.title = isHidden ? "Show playlist" : "Hide playlist";
        minus.addEventListener("click", ev => {
          ev.stopPropagation();
          hideGrid(name, !isHidden, "source");
          renderGrid("source");
        });
        btn.appendChild(minus);
      }

      if (isSource && entry.local) {
        const minus = document.createElement("span");
        minus.className = "grid-minus";
        minus.setAttribute("role", "button");
        minus.textContent = "-";
        minus.title = "Delete local playlist";
        minus.style.cssText = "position:absolute;top:6px;left:6px;z-index:2;background:rgba(10,13,18,0.8);border:none;width:22px;height:22px;border-radius:4px;display:flex;align-items:center;justify-content:center;color:var(--text);font-weight:bold;cursor:pointer;";
        minus.addEventListener("click", async ev => {
          ev.stopPropagation();
          showAppDialog({
            type: "delete",
            isQuestion: true,
            title: "Delete Local Playlist",
            text: "Are you sure you want to delete local playlist " + name + "?",
            onConfirm: async () => {
              try {
                const token = !OFFLINE ? await getToken() : "";
                await fetch(LOCAL_PLAYLISTS_DELETE_URL, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ accessToken: token, playlistId: entry.id })
                });
              } catch (err) {
                console.warn("[local] delete failed from Wix", err.message);
              }
              delete PLAYLISTS[name];
              delete cache[name];
              const idx = SOURCE_CANDIDATES.indexOf(name);
              if (idx !== -1) SOURCE_CANDIDATES.splice(idx, 1);
              writeCache();
              if (sourceName() === name && SOURCE_CANDIDATES.length) {
                selectSource(SOURCE_CANDIDATES[0]);
              }
              renderGrid("target");
              renderGrid("source");
              renderTracks();
              setFeedback("deleted local playlist " + name, false);
            }
          });
        });
        btn.appendChild(minus);
      }

      if (!isSource) {
        const badge = document.createElement("span");
        badge.className = "grid-minus";
        badge.setAttribute("role", "button");
        badge.textContent = isHidden ? "+" : "-";
        badge.title = isHidden ? "Show playlist" : "Hide playlist";
        badge.addEventListener("click", async ev => {
          ev.stopPropagation();
          hideGrid(name, !isHidden, "target");
          renderGrid("target");
        });

        const sync = document.createElement("span");
        sync.className = "grid-sync";
        sync.setAttribute("role", "button");
        sync.innerHTML = '<i class="fa-solid fa-rotate"></i>';
        sync.title = "Sync this playlist";
        sync.addEventListener("click", async ev => {
          ev.stopPropagation();
          if (sync.classList.contains("busy")) return;

          showAppDialog({
            type: "change",
            isQuestion: true,
            title: "Sync Playlist",
            text: "Do you want to sync " + name + " with Spotify now?",
            onConfirm: async () => {
              sync.classList.add("busy");
              try {
                const token = await getToken();
                const changed = await syncPlaylist(name, token);
                if (changed) {
                  try { await commitPlaylist(name, token); } catch (_) {}
                  setFeedback("synced " + name, false);
                } else {
                  setFeedback("synced " + name + " (unchanged)", false);
                }
                renderGrid("target");
                renderTracks();
              } catch (err) {
                setFeedback(err.message, true);
              } finally {
                sync.classList.remove("busy");
              }
            }
          });
        });

        if (entry.local) {
          sync.style.right = "58px";
          const delBtn = document.createElement("span");
          delBtn.className = "grid-sync";
          delBtn.setAttribute("role", "button");
          delBtn.innerHTML = '<i class="fa-solid fa-trash"></i>';
          delBtn.title = "Delete local playlist";
          delBtn.style.right = "32px";
          delBtn.addEventListener("click", async ev => {
            ev.stopPropagation();
            showAppDialog({
              type: "delete",
              isQuestion: true,
              title: "Delete Local Playlist",
              text: "Are you sure you want to delete local playlist " + name + "?",
              onConfirm: async () => {
                try {
                  const token = !OFFLINE ? await getToken() : "";
                  await fetch(LOCAL_PLAYLISTS_DELETE_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ accessToken: token, playlistId: entry.id })
                  });
                } catch (_) {}
                delete PLAYLISTS[name];
                delete cache[name];
                const idx = SOURCE_CANDIDATES.indexOf(name);
                if (idx !== -1) SOURCE_CANDIDATES.splice(idx, 1);
                writeCache();
                if (sourceName() === name && SOURCE_CANDIDATES.length) {
                  selectSource(SOURCE_CANDIDATES[0]);
                }
                renderGrid("target");
                renderGrid("source");
                renderTracks();
                setFeedback("deleted local playlist " + name, false);
              }
            });
          });
          btn.append(badge, delBtn, sync);
        } else {
          btn.append(badge, sync);
        }
      }

      btn.classList.add("reordering");

      btn.addEventListener("pointerdown", ev => {
        if (ev.button !== 0 || ev.target.closest(".grid-minus, .grid-sync, .grid-edit")) return;
        const startX = ev.clientX;
        const startY = ev.clientY;
        let dragging = false;

        const cleanup = () => {
          document.removeEventListener("pointermove", onMove);
          document.removeEventListener("pointerup", onUp);
          document.removeEventListener("pointercancel", onUp);
          btn.style.touchAction = "pan-y";
        };

        const onMove = moveEv => {
          const dx = moveEv.clientX - startX;
          const dy = moveEv.clientY - startY;
          if (!dragging) {
            if (Math.hypot(dx, dy) < 12) return;
            if (Math.abs(dy) > Math.abs(dx) * 1.35) {
              cleanup();
              return;
            }
            dragging = true;
            btn.style.touchAction = "none";
            btn.classList.add("moving");
            gridEl.classList.add("has-moving");
            const sel = window.getSelection();
            if (sel) sel.removeAllRanges();
          }
          if (moveEv.cancelable) moveEv.preventDefault();

          const buttons = [...gridEl.querySelectorAll("button[data-name]")];
          const target = buttons.find(b => {
            if (b === btn) return false;
            const r = b.getBoundingClientRect();
            return moveEv.clientX >= r.left && moveEv.clientX <= r.right &&
                   moveEv.clientY >= r.top && moveEv.clientY <= r.bottom;
          });

          if (!target) return;

          const order = buttons.map(b => b.dataset.name);
          const fromIdx = order.indexOf(name);
          const toIdx = order.indexOf(target.dataset.name);

          if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
            order.splice(fromIdx, 1);
            order.splice(toIdx, 0, name);

            const map = new Map(buttons.map(b => [b.dataset.name, b]));
            order.forEach(n => {
              const node = map.get(n);
              if (node) gridEl.appendChild(node);
            });
          }
        };

        const onUp = () => {
          cleanup();
          if (!dragging) return;
          btn.classList.remove("moving");
          gridEl.classList.remove("has-moving");
          btn.dataset.justDragged = "1";
          setTimeout(() => { delete btn.dataset.justDragged; }, 150);

          const visible = [...gridEl.querySelectorAll("button[data-name]")].map(b => b.dataset.name);
          const previous = gridOrder(gridKey);
          const hiddenOnes = previous.filter(n => !visible.includes(n));
          saveGridOrder([...visible, ...hiddenOnes], gridKey);
        };

        document.addEventListener("pointermove", onMove, { passive: false });
        document.addEventListener("pointerup", onUp);
        document.addEventListener("pointercancel", onUp);
      });
    }

    if (isSource) {
      btn.title = "Click to load · double-click to play";
      btn.addEventListener("click", () => {
        if (reorderMode || btn.dataset.justDragged) return;
        selectSource(name);
      });
      btn.addEventListener("dblclick", () => {
        if (reorderMode || btn.dataset.justDragged) return;
        selectSource(name, true);
      });
    } else {
      const has = cur && cache[name] && cache[name].tracks && cache[name].tracks.some(t => sameRecording(t, currentTrack));
      if (has) btn.classList.add("has-track");
      btn.addEventListener("click", () => {
        if (reorderMode || btn.dataset.justDragged) return;
        onAdd(name, btn);
      });
    }

    if (isSource && name === playingSrc) {
      const playingBadge = document.createElement("span");
      playingBadge.className = "local-badge";
      playingBadge.textContent = "playing";
      playingBadge.style.cssText = "position:absolute;bottom:6px;right:6px;z-index:2;font-size:9px;background:var(--action);color:var(--bg);padding:1px 5px;border-radius:4px;letter-spacing:0.04em;";
      btn.appendChild(playingBadge);
    }

    gridEl.appendChild(btn);
  }

  gridEl.classList.toggle("has-moving", Boolean(movingTile));
  if (!isSource) paintTargetBar();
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
        await playFromGesture(t, token);
        updatePlayerBar(t);
        highlightTracks();
        markGridHasTrack();
        paintVersionsButton();
        paintRecentGrid();
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    list.appendChild(card);
  }
}

function showApp() {
  el.auth.classList.add("hidden");
  el.main.classList.remove("hidden");
  el.bar.classList.remove("hidden");
  document.body.classList.remove("auth-mode");
}

function applyRatingCovers() {
  const styles = {
    [RATING_LIST_2_NAME]: { bg: "var(--secondaryGrad)", label: RATING_LIST_2_NAME },
    [RATING_LIST_3_NAME]: { bg: "var(--primaryGrad)", label: RATING_LIST_3_NAME }
  };
  for (const elNode of document.querySelectorAll("[data-name], [data-source], [data-playlist]")) {
    const key = elNode.dataset.name || elNode.dataset.source || elNode.dataset.playlist;
    const cfg = styles[key];
    if (!cfg) continue;
    const box = elNode.querySelector(".source-art, .target-art, .grid-art, .cover") || elNode;
    const img = box.tagName === "IMG" ? box : box.querySelector("img");
    if (img) img.style.display = "none";
    const target = box.tagName === "IMG" && box.parentElement ? box.parentElement : box;
    target.classList.add("rating-cover-card");
    target.style.background = cfg.bg;
    let badge = target.querySelector(".rating-cover-label");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "rating-cover-label";
      badge.textContent = cfg.label;
      target.appendChild(badge);
    }
  }
}

function runOfflinePreview() {
  clearTimeout(offlinePreviewTimer);
  offlinePreviewTimer = null;
  if (!previewMode || !OFFLINE || !currentTrack) return;
  previewRunning = true;
  previewAbort = false;
  presetTracking = true;
  lastPaintedPreset = null;

  const startedUri = currentTrack.uri;
  const durationMs = Math.max(1000, currentTrack.durationMs || 180000);
  const parts = previewPresets.split("").filter(p => "ABCDE".includes(p));
  if (!parts.length) parts.push("A", "B", "C", "D", "E");
  const stepMs = Math.max(250, (Number(previewSeconds) || 5) * 1000);

  const stepAt = idx => {
    if (!previewMode || previewAbort || !OFFLINE || !currentTrack || currentTrack.uri !== startedUri) {
      previewRunning = false;
      presetTracking = false;
      resetPresets();
      return;
    }
    if (idx >= parts.length) {
      previewRunning = false;
      presetTracking = false;
      resetPresets();
      previewAdvance();
      return;
    }
    const part = parts[idx];
    const seekTo = Math.min(previewPosition(durationMs, part), Math.max(0, durationMs - 2000));
    lastPaintedPreset = null;
    applyOfflineSimulatedState(false, seekTo);
    paintPresetsFromPosition(seekTo, durationMs);
    offlinePreviewTimer = setTimeout(() => stepAt(idx + 1), stepMs);
  };

  stepAt(0);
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

  setFeedback("preview on · " + previewSeconds + "s · " + previewPresets, false);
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
  if (hideOnSkip && !playAll && !isSpotifyLocalTrack(currentTrack.uri)) {
    setHidden(name, currentTrack.uri, true);
    lastAutoHidden = { playlistName: name, track: currentTrack };
  }
  let candidate = null;
  if (manualQueue.length) {
    while (manualQueue.length) {
      const next = manualQueue.shift();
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

async function runPreviewForCurrent() {
  if (!player || !currentTrack || previewRunning || !previewMode) return;
  previewRunning = true;
  previewAbort = false;
  presetTracking = true;
  lastPaintedPreset = null;

  const startSeq = _playingChangeSeq;
  let durationMs = currentTrack.durationMs || 0;
  const parts = previewPresets.split("").filter(p => "ABCDE".includes(p));
  if (!parts.length) parts.push("A", "B", "C", "D", "E");

  const active = () =>
    previewMode && !previewAbort && Boolean(currentTrack) && _playingChangeSeq === startSeq;

  try {
    for (const part of parts) {
      if (!active()) break;
      let seeked = false;

      if (durationMs > 2000) {
        await mutePreview();
        for (let i = 0; i < 15; i++) {
          if (!active()) break;
          try {
            const s = await player.getCurrentState();
            const rawSeek = previewPosition(durationMs, part);
            const seekTo = Math.min(rawSeek, durationMs - 2000);
            if (!s || s.paused || !(s.duration > 0)) {
              await new Promise(r => setTimeout(r, 300));
              continue;
            }
            if (Math.abs(s.position - seekTo) < 1200) {
              seeked = true;
              break;
            }
            await player.seek(seekTo);
            await new Promise(r => setTimeout(r, 200));
            const after = await player.getCurrentState();
            if (after && !after.paused && Math.abs(after.position - seekTo) < 2500) {
              seeked = true;
              break;
            }
          } catch (_) {}
          await new Promise(r => setTimeout(r, 300));
        }
        await unmutePreview();
      }

      if (!active()) break;
      const rawSeek = previewPosition(durationMs, part);
      const seekTo = durationMs > 2000 ? Math.min(rawSeek, durationMs - 2000) : 0;
      const targetPos = seeked ? seekTo + previewSeconds * 1000 : previewSeconds * 1000;
      const ok = await previewWaitUntil(targetPos, durationMs);
      if (!ok) return;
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
    if (npView === "queue" && i === 0) {
      const badge = document.createElement("span");
      badge.className = "np-next-badge";
      badge.textContent = "next";
      card.appendChild(badge);
    } else if (npView === "recent" && i === 0) {
      const badge = document.createElement("span");
      badge.className = "np-next-badge";
      badge.textContent = "previous";
      card.appendChild(badge);
    }

    const actionBtn = document.createElement("span");
    actionBtn.className = "np-tile-btn";
    actionBtn.setAttribute("role", "button");
    if (npView === "queue") {
      actionBtn.textContent = "-";
      actionBtn.title = "Remove from queue";
      actionBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        removeFromQueue(t);
      });
      attachQueueDrag(card, t, list);
    } else {
      actionBtn.textContent = "+";
      actionBtn.title = "Add to queue";
      actionBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        enqueueNext(t);
      });
    }

    card.append(img, meta, actionBtn);
    card.addEventListener("click", async () => {
      if (justSelected) return;
      try {
        const token = !OFFLINE ? await getToken() : "";
        currentTrack = t;
        updatePlayerBar(t);
        changedPlayingNow();
        previewRunning = false;
        previewAbort = false;
        await playFromGesture(t, token);
        renderTracks();
        highlightTracks();
        markGridHasTrack();
        paintVersionsButton();
        if (previewMode) {
          const scheduledUri = t.uri;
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
    list.appendChild(card);
  }
}

function showPreviewSettings() {
  const existing = document.getElementById("preview-settings");
  if (existing) { existing.remove(); return; }
  const center = document.querySelector("#player-view .np-center");
  if (!center) return;

  const panel = document.createElement("div");
  panel.id = "preview-settings";
  panel.className = "preview-settings";
  panel.addEventListener("click", e => e.stopPropagation());

  const timeRow = document.createElement("div");
  timeRow.className = "preview-setting-row";
  const timeLabel = document.createElement("span");
  timeLabel.textContent = "Time per preset";
  const timeSlider = document.createElement("input");
  timeSlider.type = "range";
  timeSlider.min = "1";
  timeSlider.max = "10";
  timeSlider.step = "1";
  timeSlider.value = String(Math.min(10, Math.max(1, previewSeconds)));

  const timeVal = document.createElement("span");
  timeVal.className = "preview-setting-val";
  timeVal.textContent = previewSeconds + "s";
  timeVal.title = "Double-click to type custom seconds";

  const applySeconds = val => {
    const num = parseInt(val, 10);
    if (Number.isFinite(num) && num > 0) {
      previewSeconds = num;
      localStorage.setItem("sp_preview_secs", String(previewSeconds));
      timeVal.textContent = previewSeconds + "s";
      if (num <= 10) {
        timeSlider.value = String(num);
      }
    }
  };

  timeSlider.addEventListener("input", () => {
    applySeconds(timeSlider.value);
  });

  timeVal.addEventListener("dblclick", () => {
    const input = document.createElement("input");
    input.type = "number";
    input.min = "1";
    input.className = "preview-setting-input";
    input.value = String(previewSeconds);

    const commit = () => {
      applySeconds(input.value);
      input.replaceWith(timeVal);
    };

    input.addEventListener("blur", commit);
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        input.blur();
      } else if (e.key === "Escape") {
        input.replaceWith(timeVal);
      }
    });

    timeVal.replaceWith(input);
    input.focus();
    input.select();
  });

  const bar = el.progress.parentElement || el.progress;
  if (bar) {
    bar.addEventListener("click", () => {
      if (previewSeconds > 10) {
        previewSeconds = 5;
        localStorage.setItem("sp_preview_secs", String(previewSeconds));
        timeVal.textContent = previewSeconds + "s";
        timeSlider.value = String(previewSeconds);
      }
    }, { capture: true });
  }

  timeRow.append(timeLabel, timeSlider, timeVal);

  const presetRow = document.createElement("div");
  presetRow.className = "preview-setting-row";
  const presetLabel = document.createElement("span");
  presetLabel.textContent = "Presets";
  const presetPill = document.createElement("div");
  presetPill.className = "preview-preset-pill";
  for (const part of ["A", "B", "C", "D", "E"]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = part;
    if (previewPresets.includes(part)) b.classList.add("on");
    b.addEventListener("click", () => {
      if (previewPresets.includes(part)) {
        if (previewPresets.length <= 1) return;
        previewPresets = previewPresets.replace(part, "");
      } else {
        previewPresets = (previewPresets + part).split("").sort().join("");
      }
      localStorage.setItem("sp_preview_presets", previewPresets);
      b.classList.toggle("on");
    });
    presetPill.appendChild(b);
  }
  presetRow.append(presetLabel, presetPill);

  panel.append(timeRow, presetRow);
  center.appendChild(panel);
}

function buildSourcesBar() {
  const bar = document.createElement("div");
  bar.className = "sources-bar";

  sourcesCollapsed = true;
  localStorage.setItem("sp_sources_collapsed", "1");

  const label = document.createElement("span");
  label.className = "sources-label";
  label.id = "sources-label";
  label.textContent = sourceName();

  const collapse = document.createElement("button");
  collapse.type = "button";
  collapse.className = "sources-collapse";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "outline-btn-scndry";

  const paintEdit = () => {
    editBtn.style.display = sourcesCollapsed ? "none" : "inline-flex";
    editBtn.classList.toggle("on", reorderMode || showHiddenGrid);
    editBtn.innerHTML = '<i class="fa-solid fa-pen"></i>';
    editBtn.title = reorderMode ? "Exit edit mode" : "Edit sources";
  };

  const paintCollapse = () => {
    collapse.innerHTML = sourcesCollapsed
      ? '<i class="fa-solid fa-chevron-down"></i>'
      : '<i class="fa-solid fa-chevron-up"></i>';
    collapse.title = sourcesCollapsed ? "Show sources" : "Hide sources";

    const grid = document.getElementById("source-grid");
    if (grid) grid.style.display = sourcesCollapsed ? "none" : "grid";
    paintEdit();
  };

  paintCollapse();

  collapse.addEventListener("click", () => {
    sourcesCollapsed = !sourcesCollapsed;
    localStorage.setItem("sp_sources_collapsed", sourcesCollapsed ? "1" : "0");
    paintCollapse();
  });

  editBtn.addEventListener("click", () => {
    reorderMode = !reorderMode;
    showHiddenGrid = reorderMode;
    paintEdit();
    paintTargetBar();
    applyRatingGridVisibility();
  });

  bar.append(label, collapse, editBtn);
  return bar;
}

function buildTargetBar() {
  const bar = document.createElement("div");
  bar.className = "target-bar";
  const label = document.createElement("span");
  label.className = "target-label";
  label.textContent = "";
  const progressSpan = document.createElement("span");
  progressSpan.id = "songs-progress";
  progressSpan.className = "songs-progress";

  const hierarchyText = document.createElement("span");
  hierarchyText.id = "hierarchy-status-text";
  hierarchyText.style.cssText = "font-size: 11px; color: var(--muted); margin-left: 8px;";
  hierarchyText.textContent = hierarchyOn() ? "Hierarchy: ON" : "";

  bar.append(label, progressSpan, hierarchyText, el.status);
  el.grid.parentElement.insertBefore(bar, el.grid);

  const bottom = document.createElement("div");
  bottom.className = "target-bar target-bottom";

  const hiddenBtn = document.createElement("button");
  hiddenBtn.type = "button";
  hiddenBtn.className = "outline-btn-scndry";
  const paintHidden = () => {
    const n = hiddenGrid("target").length + hiddenGrid("source").length;
    hiddenBtn.classList.toggle("on", showHiddenGrid);
    hiddenBtn.innerHTML = '<i class="fa-solid ' + (showHiddenGrid ? "fa-eye" : "fa-eye-slash") + '"></i><span>Hidden' + (n ? " · " + n : "") + '</span>';
    hiddenBtn.title = showHiddenGrid ? "Hide hidden playlists" : "Show hidden playlists";
  };
  paintHidden();
  hiddenBtn.addEventListener("click", () => {
    showHiddenGrid = !showHiddenGrid;
    paintHidden();
    renderGrid("target");
    renderGrid("source");
  });

  const reorderBtn = document.createElement("button");
  reorderBtn.type = "button";
  reorderBtn.className = "outline-btn-scndry";
  const paintReorder = () => {
    reorderBtn.classList.toggle("on", reorderMode || showHiddenGrid);
    reorderBtn.innerHTML = '<i class="fa-solid fa-pen"></i><span>' + (reorderMode ? "Done" : "Edit") + '</span>';
    reorderBtn.title = reorderMode ? "Exit edit mode" : "Edit playlists";
  };
  paintReorder();
  reorderBtn.addEventListener("click", () => {
    reorderMode = !reorderMode;
    showHiddenGrid = reorderMode;
    paintReorder();
    paintHidden();
    applyRatingGridVisibility();
  });

  const gridZoom = document.createElement("div");
  gridZoom.className = "zoom-group";
  const gridZoomIcon = document.createElement("i");
  gridZoomIcon.className = "fa-solid fa-table-cells";
  gridZoomIcon.title = "Grid size";
  const gDown = document.createElement("button");
  gDown.type = "button";
  gDown.className= "outline-btn-scndry";
  gDown.textContent = "-";
  const gUp = document.createElement("button");
  gUp.type = "button";
  gUp.className= "outline-btn-scndry";
  gUp.textContent = "+";
  const gKey = "sp_grid_scale";
  gDown.addEventListener("click", () => {
    const v = Math.max(0.6, Number(localStorage.getItem(gKey) || 1) - 0.1);
    localStorage.setItem(gKey, String(v));
    applyGridScale(v);
  });
  gUp.addEventListener("click", () => {
    const v = Math.min(2, Number(localStorage.getItem(gKey) || 1) + 0.1);
    localStorage.setItem(gKey, String(v));
    applyGridScale(v);
  });
  gridZoom.append(gridZoomIcon, gDown, gUp);
  applyGridScale(localStorage.getItem(gKey) || 1);

  const pendingBtn = document.createElement("button");
  pendingBtn.type = "button";
  pendingBtn.id = "pending-btn";
  pendingBtn.className = "outline-btn-scndry";
  pendingBtn.innerHTML = '<i class="fa-solid fa-clock"></i><span>Pending</span>';
  pendingBtn.style.display = "none";
  pendingBtn.title = "Replay queued changes";
  pendingBtn.addEventListener("click", () => replayPending());
  const right = document.createElement("div");
  right.className = "target-right";
  right.append(reorderBtn, gridZoom);
  right.appendChild(pendingBtn);
  bottom.appendChild(right);

  el.grid.parentElement.insertBefore(bottom, el.grid.nextSibling);

  return paintHidden;
}

function renderStructuredDataView(container, data, navStack) {
  container.innerHTML = "";
  const isPlainObj = v => v && typeof v === "object" && !Array.isArray(v);
  const stack = Array.isArray(navStack) ? navStack : [];

  if (stack.length > 0) {
    const crumbBar = document.createElement("div");
    crumbBar.style.cssText = "display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding:5px 8px;background:var(--surface-2);border:1px solid var(--line);font-size:10px;";
    const rootBtn = document.createElement("button");
    rootBtn.type = "button";
    rootBtn.textContent = "ROOT";
    rootBtn.style.cssText = "background:var(--blackG);border:1px solid var(--darkG);color:var(--accent);padding:2px 6px;font-family:monospace;font-size:10px;font-weight:700;cursor:pointer;";
    rootBtn.addEventListener("click", () => {
      stack.length = 0;
      renderStructuredDataView(container, data, stack);
    });
    crumbBar.appendChild(rootBtn);

    stack.forEach((step, idx) => {
      const sep = document.createElement("span");
      sep.textContent = "/";
      sep.style.color = "var(--grey)";
      const stepBtn = document.createElement("button");
      stepBtn.type = "button";
      stepBtn.textContent = step.label;
      stepBtn.style.cssText = "background:var(--surface);border:1px solid var(--line);color:var(--text);padding:2px 6px;font-family:monospace;font-size:10px;cursor:pointer;";
      stepBtn.addEventListener("click", () => {
        stack.splice(idx + 1);
        renderStructuredDataView(container, step.value, stack);
      });
      crumbBar.append(sep, stepBtn);
    });
    container.appendChild(crumbBar);
  }

  const current = stack.length > 0 ? stack[stack.length - 1].value : data;
  const drillInto = (label, nextVal) => {
    stack.push({ label: String(label), value: nextVal });
    renderStructuredDataView(container, data, stack);
  };

  if (Array.isArray(current)) {
    if (!current.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:8px;color:var(--grey);";
      empty.textContent = "EMPTY ARRAY []";
      container.appendChild(empty);
      return;
    }
    current.forEach((item, i) => {
      const expandable = isPlainObj(item) || Array.isArray(item);
      const row = document.createElement("div");
      row.style.cssText = `padding:7px 9px;border:1px solid ${expandable ? "var(--darkG)" : "var(--line)"};background:var(--darkGrad);display:flex;flex-direction:column;gap:4px;`;
      const top = document.createElement("div");
      top.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600;color:var(--text);";

      const titleBtn = document.createElement(expandable ? "button" : "span");
      if (expandable) {
        titleBtn.type = "button";
        titleBtn.style.cssText = "background:transparent;border:none;padding:0;color:var(--text);font-family:monospace;font-size:11px;font-weight:700;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;";
        titleBtn.innerHTML = `<i class="fa-solid fa-chevron-right" style="color:var(--accent);font-size:9px;"></i>`;
        const tSpan = document.createElement("span");
        tSpan.textContent = `#${i}  ` + (isPlainObj(item) ? (item.label || item.name || item.playlistId || item.uri || item.id || `item ${i}`) : `[array · ${item.length}]`);
        titleBtn.appendChild(tSpan);
        titleBtn.addEventListener("click", () => drillInto(`#${i}`, item));
      } else {
        titleBtn.textContent = `#${i}  ${String(item)}`;
      }

      const badge = document.createElement("span");
      badge.style.cssText = "color:var(--muted);font-weight:400;font-size:10px;flex-shrink:0;";
      if (isPlainObj(item) && Array.isArray(item.tracks)) badge.textContent = `${item.tracks.length} tracks`;
      else if (Array.isArray(item)) badge.textContent = `${item.length} items`;
      else if (isPlainObj(item)) badge.textContent = `${Object.keys(item).length} fields`;
      top.append(titleBtn, badge);
      row.appendChild(top);

      if (isPlainObj(item)) {
        const meta = document.createElement("div");
        meta.style.cssText = "color:var(--scndry1);font-size:10px;word-break:break-word;";
        meta.textContent = Object.entries(item)
          .filter(([k]) => k !== "tracks")
          .slice(0, 5)
          .map(([k, v]) => `${k}: ${typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}`)
          .join(" · ");
        row.appendChild(meta);
      }
      container.appendChild(row);
    });
    return;
  }

  if (isPlainObj(current)) {
    const entries = Object.entries(current);
    if (!entries.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:8px;color:var(--grey);";
      empty.textContent = "EMPTY OBJECT {}";
      container.appendChild(empty);
      return;
    }
    for (const [k, v] of entries) {
      const expandable = isPlainObj(v) || Array.isArray(v);
      const row = document.createElement("div");
      row.style.cssText = `padding:7px 9px;border:1px solid ${expandable ? "var(--darkG)" : "var(--line)"};background:${expandable ? "var(--backgroundGrad3)" : "var(--darkGrad)"};display:flex;justify-content:space-between;align-items:center;gap:10px;`;

      if (expandable) {
        const keyBtn = document.createElement("button");
        keyBtn.type = "button";
        keyBtn.style.cssText = "background:transparent;border:none;padding:0;font-weight:700;color:var(--text);font-family:monospace;font-size:11px;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;word-break:break-word;";
        keyBtn.innerHTML = `<i class="fa-solid fa-chevron-right" style="color:var(--accent);font-size:9px;"></i>`;
        const kSpan = document.createElement("span");
        kSpan.textContent = k;
        keyBtn.appendChild(kSpan);
        keyBtn.addEventListener("click", () => drillInto(k, v));

        const valEl = document.createElement("span");
        valEl.style.cssText = "color:var(--muted);text-align:right;font-size:10px;flex-shrink:0;font-weight:600;";
        if (Array.isArray(v)) valEl.textContent = `[${v.length}]`;
        else if (v.tracks && Array.isArray(v.tracks)) valEl.textContent = `${v.tracks.length} tracks`;
        else valEl.textContent = `{${Object.keys(v).length}}`;

        row.append(keyBtn, valEl);
      } else {
        const keyEl = document.createElement("span");
        keyEl.style.cssText = "font-weight:600;color:var(--scndry1);word-break:break-word;font-size:10px;";
        keyEl.textContent = k;

        const valEl = document.createElement("span");
        valEl.style.cssText = "color:var(--text);text-align:right;word-break:break-word;font-size:11px;";
        valEl.textContent = String(v);

        row.append(keyEl, valEl);
      }
      container.appendChild(row);
    }
    return;
  }

  const leaf = document.createElement("div");
  leaf.style.cssText = "padding:8px;color:var(--text);word-break:break-word;";
  leaf.textContent = String(current);
  container.appendChild(leaf);
}

function exportDiagnosticsBundle() {
  const payload = {
    exportedAt: new Date().toISOString(),
    memory: {
      cache,
      PLAYLISTS,
      SOURCE_CANDIDATES,
      shuffleQueue,
      manualQueue,
      pendingQueue,
      playbackSourceName: typeof getPlaybackSource === "function" ? getPlaybackSource() : playbackSourceName,
      _trackIndexCache: typeof _trackIndexCache !== "undefined" ? _trackIndexCache : undefined
    },
    localStorage: Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `spotifylter-diagnostics-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importDiagnosticsBundle(onDone) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.addEventListener("change", async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.localStorage && typeof parsed.localStorage === "object") {
        for (const [k, v] of Object.entries(parsed.localStorage)) {
          if (typeof v === "string") localStorage.setItem(k, v);
        }
      }
      if (parsed.memory && typeof parsed.memory === "object") {
        if (parsed.memory.cache && typeof parsed.memory.cache === "object") {
          for (const k of Object.keys(cache)) delete cache[k];
          Object.assign(cache, parsed.memory.cache);
        }
        if (parsed.memory.PLAYLISTS && typeof parsed.memory.PLAYLISTS === "object") {
          for (const k of Object.keys(PLAYLISTS)) delete PLAYLISTS[k];
          Object.assign(PLAYLISTS, parsed.memory.PLAYLISTS);
        }
        if (Array.isArray(parsed.memory.SOURCE_CANDIDATES)) {
          SOURCE_CANDIDATES.length = 0;
          SOURCE_CANDIDATES.push(...parsed.memory.SOURCE_CANDIDATES);
        }
        if (Array.isArray(parsed.memory.shuffleQueue)) {
          shuffleQueue.length = 0;
          shuffleQueue.push(...parsed.memory.shuffleQueue);
        }
        if (Array.isArray(parsed.memory.manualQueue)) {
          manualQueue.length = 0;
          manualQueue.push(...parsed.memory.manualQueue);
        }
        if (Array.isArray(parsed.memory.pendingQueue)) {
          pendingQueue.length = 0;
          pendingQueue.push(...parsed.memory.pendingQueue);
        }
        if (parsed.memory.playbackSourceName && typeof setPlaybackSource === "function") {
          setPlaybackSource(parsed.memory.playbackSourceName);
        }
      }
      if (typeof onDone === "function") onDone();
    } catch (err) {
      setFeedback("ERROR import failed: " + err.message, true);
    }
  });
  input.click();
}

function extractHydratedTracksFromPayload(payload) {
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(payload && payload.items)
      ? payload.items
      : [];

  const found = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    let list = Array.isArray(row.tracks) ? row.tracks : null;
    if (!list && typeof row.tracksJson === "string" && row.tracksJson.trim()) {
      try {
        const parsed = JSON.parse(row.tracksJson);
        if (Array.isArray(parsed)) list = parsed;
      } catch (_) {}
    }
    if (!Array.isArray(list)) continue;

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

      const candidate = {
        trackUri: fullUri,
        spotifyId,
        name,
        artists,
        durationMs,
        image,
        isrc
      };
      if (isHydratedTrackMeta(candidate)) {
        found.push(candidate);
      }
    }
  }
  return found;
}

async function importMetadataFromSpotPlaylistData(token, endpointUrl, onProgress) {
  const authToken = token || (typeof getToken === "function" ? await getToken() : "");
  if (!authToken) throw new Error("ERROR no token");
  if (!endpointUrl) throw new Error("ERROR missing SpotPlaylistData endpoint URL");

  const sep = endpointUrl.includes("?") ? "&" : "?";
  const url = `${endpointUrl}${sep}accessToken=${encodeURIComponent(authToken)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("ERROR SpotPlaylistData HTTP " + res.status);
  }
  const json = await res.json().catch(() => ({}));
  if (json.error) {
    throw new Error("ERROR SpotPlaylistData " + json.error);
  }

  const hydrated = extractHydratedTracksFromPayload(json);
  const store = readTracksMetadataStore();
  const byId = { ...(store.byId || {}) };
  const uriToId = { ...(store.uriToId || {}) };
  let maxId = Number(store.maxId) || 0;
  let importedCount = 0;

  for (const item of hydrated) {
    let assignedId = uriToId[item.trackUri];
    if (!assignedId) {
      maxId += 1;
      assignedId = maxId;
      uriToId[item.trackUri] = assignedId;
    }
    const existing = byId[String(assignedId)] || {};
    byId[String(assignedId)] = {
      ...existing,
      ...item,
      spotifylterId: Number(assignedId)
    };
    importedCount++;
    if (typeof onProgress === "function" && importedCount % 250 === 0) {
      onProgress(importedCount, hydrated.length);
    }
  }

  writeTracksMetadataStore({ byId, uriToId, maxId });

  for (const entry of Object.values(cache || {})) {
    if (!entry || !Array.isArray(entry.tracks)) continue;
    entry.tracks = entry.tracks.map(t => {
      if (!t || typeof t !== "object") return t;
      const uri = t.uri || t.trackUri || "";
      const mappedId = uri ? uriToId[uri] : null;
      const meta = mappedId ? byId[String(mappedId)] : null;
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

  if (typeof onProgress === "function") {
    onProgress(importedCount, hydrated.length);
  }

  return {
    importedTracks: importedCount,
    totalCataloged: Object.keys(byId).length
  };
}

async function openDiagnosticsModal() {
  const old = document.getElementById("diagnostics-modal");
  if (old) old.remove();

  const overlay = document.createElement("div");
  overlay.id = "diagnostics-modal";
  overlay.style.cssText = "position:fixed;inset:0;background:rgba(6,8,12,0.86);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;box-sizing:border-box;";

  const box = document.createElement("div");
  box.style.cssText = "background:var(--surface);border:1px solid var(--line);border-radius:0;width:min(640px,95vw);max-height:86vh;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:14px;color:var(--text);position:relative;box-sizing:border-box;";

  const head = document.createElement("div");
  head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:1px solid var(--line);";
  const title = document.createElement("h3");
  title.textContent = "DIAGNOSTICS // STORAGE";
  title.style.cssText = "margin:0;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;font-family:monospace;";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "tool-close";
  closeBtn.style.borderRadius = "0";
  closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  head.append(title, closeBtn);
  box.appendChild(head);

  const stats = apiStats();
  const holdMs = apiHoldUntil() - Date.now();
  const cacheKeys = Object.keys(cache || {});
  const totalCachedTracks = cacheKeys.reduce((sum, k) => sum + ((cache[k] && cache[k].tracks && cache[k].tracks.length) || 0), 0);
  const localRaw = localStorage.getItem(CACHE_KEY) || "";
  const localBytes = new Blob([localRaw]).size;
  const hiddenObj = hiddenMap();
  const hiddenTotal = Object.values(hiddenObj).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
  const opsCursor = localStorage.getItem(OPS_CURSOR_KEY) || "none";

  const summaryGrid = document.createElement("div");
  summaryGrid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1px;background:var(--line);border:1px solid var(--line);font-size:11px;";
  const metrics = [
    ["API (30S / 1M / 5M)", `${stats.s30} / ${stats.m1} / ${stats.m5}`],
    ["API HOLD", holdMs > 0 ? `${Math.ceil(holdMs / 1000)}s` : "NONE"],
    ["CACHED PLAYLISTS", `${cacheKeys.length} / ${totalCachedTracks} TRK`],
    ["CACHE SIZE", `${(localBytes / 1024).toFixed(1)} KB`],
    ["FILTERED SONGS", String(hiddenTotal)],
    ["PENDING / MANUAL", `${pendingQueue.length} / ${manualQueue.length}`]
  ];
  for (const [label, val] of metrics) {
    const cell = document.createElement("div");
    cell.style.cssText = "background:var(--bg);padding:8px 10px;display:flex;flex-direction:column;gap:3px;";
    cell.innerHTML = `<span style="color:var(--muted);font-size:10px;letter-spacing:0.06em;font-family:monospace;"></span><span style="font-weight:700;font-size:12px;font-family:monospace;"></span>`;
    cell.children[0].textContent = label;
    cell.children[1].textContent = val;
    summaryGrid.appendChild(cell);
  }
  box.appendChild(summaryGrid);

  const viewer = document.createElement("div");
  viewer.style.cssText = "display:none;flex-direction:column;gap:8px;background:var(--bg);border:1px solid var(--accent);padding:10px;";
  const viewerHead = document.createElement("div");
  viewerHead.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;font-family:monospace;padding-bottom:6px;border-bottom:1px solid var(--line);";
  const viewerLabel = document.createElement("span");
  viewerLabel.style.cssText = "font-weight:700;color:var(--text);word-break:break-all;";
  const viewerCtrls = document.createElement("div");
  viewerCtrls.style.cssText = "display:flex;align-items:center;gap:6px;flex-shrink:0;";
  const viewModeBtn = document.createElement("button");
  viewModeBtn.type = "button";
  viewModeBtn.className = "outline-btn-scndry";
  viewModeBtn.style.cssText = "padding:3px 8px;font-size:10px;border-radius:0;font-family:monospace;";
  const viewerClose = document.createElement("button");
  viewerClose.type = "button";
  viewerClose.className = "outline-btn-scndry";
  viewerClose.textContent = "HIDE";
  viewerClose.style.cssText = "padding:3px 8px;font-size:10px;border-radius:0;font-family:monospace;";
  viewerClose.addEventListener("click", () => {
    viewer.style.display = "none";
  });
  viewerCtrls.append(viewModeBtn, viewerClose);
  viewerHead.append(viewerLabel, viewerCtrls);

  const structuredPane = document.createElement("div");
  structuredPane.style.cssText = "display:none;max-height:240px;overflow:auto;font-family:monospace;font-size:11px;flex-direction:column;gap:4px;";
  const rawPane = document.createElement("pre");
  rawPane.style.cssText = "display:block;margin:0;max-height:240px;overflow:auto;font-family:monospace;font-size:11px;white-space:pre-wrap;word-break:break-word;color:var(--text);";

  let activeParsed = null;
  let activeRawText = "";
  let rawMode = true;

  const syncViewerMode = () => {
    if (rawMode) {
      structuredPane.style.display = "none";
      rawPane.style.display = "block";
      rawPane.textContent = activeRawText;
      viewModeBtn.textContent = "STRUCTURED";
    } else {
      rawPane.style.display = "none";
      structuredPane.style.display = "flex";
      renderStructuredDataView(structuredPane, activeParsed);
      viewModeBtn.textContent = "RAW JSON";
    }
  };

  viewModeBtn.addEventListener("click", () => {
    rawMode = !rawMode;
    syncViewerMode();
  });

  viewer.append(viewerHead, structuredPane, rawPane);
  box.appendChild(viewer);

  const showInViewer = (label, rawValue) => {
    viewerLabel.textContent = label;
    rawMode = true;
    if (typeof rawValue === "string") {
      try {
        activeParsed = JSON.parse(rawValue);
        activeRawText = JSON.stringify(activeParsed, null, 2);
      } catch (_) {
        activeParsed = rawValue;
        activeRawText = rawValue;
      }
    } else {
      activeParsed = rawValue;
      activeRawText = JSON.stringify(rawValue, null, 2);
    }
    syncViewerMode();
    viewer.style.display = "flex";
    viewer.scrollIntoView({ block: "nearest" });
  };

  const buildRowsList = (items, emptyText) => {
    const list = document.createElement("div");
    list.style.cssText = "background:var(--bg);border:1px solid var(--line);font-family:monospace;font-size:11px;max-height:150px;overflow-y:auto;display:flex;flex-direction:column;";
    if (!items.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:8px 10px;color:var(--muted);";
      empty.textContent = emptyText;
      list.appendChild(empty);
      return list;
    }
    items.forEach(({ label, meta, onClick }, idx) => {
      const row = document.createElement("button");
      row.type = "button";
      row.style.cssText = `display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;background:transparent;border:none;${idx > 0 ? "border-top:1px solid var(--line);" : ""}padding:6px 10px;color:var(--text);font-family:monospace;font-size:11px;text-align:left;cursor:pointer;`;
      row.addEventListener("mouseenter", () => { row.style.background = "var(--surface-2)"; });
      row.addEventListener("mouseleave", () => { row.style.background = "transparent"; });
      row.addEventListener("click", onClick);
      const left = document.createElement("span");
      left.textContent = label;
      const right = document.createElement("span");
      right.style.color = "var(--muted)";
      right.textContent = meta;
      row.append(left, right);
      list.appendChild(row);
    });
    return list;
  };

  const memSection = document.createElement("div");
  memSection.style.cssText = "display:flex;flex-direction:column;gap:6px;";
  const memTitle = document.createElement("div");
  memTitle.textContent = "MEMORY CACHES & STATE";
  memTitle.style.cssText = "font-size:10px;font-weight:700;letter-spacing:0.08em;color:var(--muted);font-family:monospace;";
  const memEntries = [
    ["cache", cache, `${cacheKeys.length} playlists`],
    ["PLAYLISTS", PLAYLISTS, `${Object.keys(PLAYLISTS || {}).length} entries`],
    ["SOURCE_CANDIDATES", SOURCE_CANDIDATES, `${(SOURCE_CANDIDATES || []).length} sources`],
    ["shuffleQueue", shuffleQueue, `${(shuffleQueue || []).length} items`],
    ["manualQueue", manualQueue, `${(manualQueue || []).length} items`],
    ["pendingQueue", pendingQueue, `${(pendingQueue || []).length} items`],
    ["playbackSourceName", typeof getPlaybackSource === "function" ? getPlaybackSource() : playbackSourceName, (typeof getPlaybackSource === "function" ? getPlaybackSource() : playbackSourceName) || "none"]
  ];
  if (typeof _trackIndexCache !== "undefined") {
    memEntries.push(["_trackIndexCache", _trackIndexCache, _trackIndexCache.name || "empty"]);
  }
  const memList = buildRowsList(
    memEntries.map(([label, data, metaText]) => ({
      label,
      meta: metaText,
      onClick: () => showInViewer("MEMORY // " + label, data)
    })),
    "No memory entries"
  );
  memSection.append(memTitle, memList);
  box.appendChild(memSection);

  const lsSection = document.createElement("div");
  lsSection.style.cssText = "display:flex;flex-direction:column;gap:6px;";
  const lsTitle = document.createElement("div");
  lsTitle.textContent = "LOCALSTORAGE KEYS";
  lsTitle.style.cssText = "font-size:10px;font-weight:700;letter-spacing:0.08em;color:var(--muted);font-family:monospace;";
  const allKeys = Object.keys(localStorage).sort();
  const lsList = buildRowsList(
    allKeys.map(k => {
      const v = localStorage.getItem(k) || "";
      const kb = (new Blob([v]).size / 1024).toFixed(2);
      return {
        label: k,
        meta: `${kb} KB`,
        onClick: () => showInViewer("LOCALSTORAGE // " + k, v)
      };
    }),
    "No keys found"
  );
  const cursorNote = document.createElement("div");
  cursorNote.textContent = "OPS CURSOR: " + opsCursor;
  cursorNote.style.cssText = "font-size:10px;color:var(--muted);font-family:monospace;letter-spacing:0.04em;";
  lsSection.append(lsTitle, lsList, cursorNote);
  box.appendChild(lsSection);

  const wixSection = document.createElement("div");
  wixSection.style.cssText = "display:flex;flex-direction:column;gap:6px;";
  const wixHead = document.createElement("div");
  wixHead.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;";
  const wixTitle = document.createElement("span");
  wixTitle.textContent = "WIX STORAGE";
  wixTitle.style.cssText = "font-size:10px;font-weight:700;letter-spacing:0.08em;color:var(--muted);font-family:monospace;";
  const wixBtnRow = document.createElement("div");
  wixBtnRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";

  const pushMetaBtn = document.createElement("button");
  pushMetaBtn.type = "button";
  pushMetaBtn.className = "outline-btn-scndry";
  pushMetaBtn.style.cssText = "padding:4px 10px;font-size:10px;border-radius:0;font-family:monospace;";
  pushMetaBtn.textContent = "PUSH METADATA";

  const checkWixBtn = document.createElement("button");
  checkWixBtn.type = "button";
  checkWixBtn.className = "outline-btn-scndry";
  checkWixBtn.style.cssText = "padding:4px 10px;font-size:10px;border-radius:0;font-family:monospace;";
  checkWixBtn.textContent = "CHECK WIX";

  const progressWrap = document.createElement("div");
  progressWrap.style.cssText = "display:flex;flex-direction:column;gap:4px;";
  const progressBarTrack = document.createElement("div");
  progressBarTrack.style.cssText = "width:100%;height:10px;background:var(--bg);border:1px solid var(--line);overflow:hidden;";
  const progressBarFill = document.createElement("div");
  progressBarFill.style.cssText = "width:0%;height:100%;background:var(--accent);transition:width 0.2s linear;";
  progressBarTrack.appendChild(progressBarFill);
  progressWrap.appendChild(progressBarTrack);

  const wixBox = document.createElement("div");
  wixBox.style.cssText = "background:var(--bg);border:1px solid var(--line);padding:8px 10px;font-family:monospace;font-size:11px;max-height:150px;overflow-y:auto;white-space:pre-wrap;color:var(--muted);";
  wixBox.textContent = OFFLINE
    ? "OFFLINE mode is ON — switch online to run PUSH METADATA or CHECK WIX."
    : "Click PUSH METADATA to sync new/changed hydrated tracks (closing this modal keeps sync running in background).";

  const pushedListTitle = document.createElement("div");
  pushedListTitle.textContent = "PUSHED SONGS (0)";
  pushedListTitle.style.cssText = "font-size:10px;font-weight:700;letter-spacing:0.08em;color:var(--muted);font-family:monospace;margin-top:4px;";

  const pushedSongsList = document.createElement("div");
  pushedSongsList.style.cssText = "background:var(--bg);border:1px solid var(--line);padding:6px 10px;font-family:monospace;font-size:11px;max-height:160px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;color:var(--text);";

  const renderPushedSongs = songs => {
    const list = Array.isArray(songs) ? songs : [];
    pushedListTitle.textContent = `PUSHED SONGS (${list.length})`;
    pushedSongsList.innerHTML = "";
    if (!list.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "color:var(--muted);";
      empty.textContent = "No songs pushed yet.";
      pushedSongsList.appendChild(empty);
      return;
    }
    list.forEach((s, idx) => {
      const row = document.createElement("div");
      row.style.cssText = `display:flex;justify-content:space-between;gap:8px;${idx > 0 ? "border-top:1px solid var(--line);padding-top:4px;" : ""}`;
      const left = document.createElement("span");
      left.textContent = `${s.name || "Unknown"} — ${s.artists || "Unknown"}`;
      const right = document.createElement("span");
      right.style.cssText = "color:var(--muted);flex-shrink:0;";
      right.textContent = s.id ? `#${s.id}` : "";
      row.append(left, right);
      pushedSongsList.appendChild(row);
    });
  };

  const setWixButtonsDisabled = disabled => {
    pushMetaBtn.disabled = disabled;
    checkWixBtn.disabled = disabled;
  };

  const syncProgressUi = state => {
    const pct = state.total > 0
      ? Math.min(100, Math.round((state.done / state.total) * 100))
      : (state.running ? 10 : 0);
    progressBarFill.style.width = `${pct}%`;
    setWixButtonsDisabled(Boolean(state.running));
    if (state.statusText) {
      wixBox.textContent = `${pct}% — ${state.statusText}`;
    }
    renderPushedSongs(state.pushedSongs);
  };

  const unsubscribeSync = typeof subscribeMetaSync === "function"
    ? subscribeMetaSync(syncProgressUi)
    : () => {};

  const closeModal = () => {
    unsubscribeSync();
    overlay.remove();
  };

  closeBtn.addEventListener("click", closeModal);
  overlay.addEventListener("click", e => {
    if (e.target === overlay) closeModal();
  });

  pushMetaBtn.addEventListener("click", async () => {
    if (OFFLINE) {
      wixBox.textContent = "OFFLINE mode is ON — switch to online mode to push metadata to Wix.";
      return;
    }
    setWixButtonsDisabled(true);
    try {
      const token = await getToken();
      await pushTracksMetadataToWix(token);
    } catch (err) {
      if (!String(err && err.message || "").includes("already running")) {
        wixBox.textContent = "ERROR " + err.message;
        setWixButtonsDisabled(false);
      }
    }
  });

  checkWixBtn.addEventListener("click", async () => {
    if (OFFLINE) {
      wixBox.textContent = "OFFLINE mode is ON — disable offline mode to query Wix.";
      return;
    }
    setWixButtonsDisabled(true);
    wixBox.textContent = "Checking Wix...";
    try {
      const token = await getToken();
      if (!token) {
        wixBox.textContent = "ERROR no token";
        return;
      }
      const [idxRes, pendRes] = await Promise.all([
        fetch(SPOT_PLAYLISTS_URL + "?accessToken=" + encodeURIComponent(token)),
        fetch(PENDING_URL + "?accessToken=" + encodeURIComponent(token))
      ]);
      const idxJson = idxRes.ok ? await idxRes.json() : { error: "HTTP " + idxRes.status };
      const pendJson = pendRes.ok ? await pendRes.json() : { error: "HTTP " + pendRes.status };
      const indexItems = Array.isArray(idxJson.items) ? idxJson.items : [];
      const pendingItems = Array.isArray(pendJson.items) ? pendJson.items : [];
      const lines = [
        `SpotPlaylists: ${idxJson.error ? "ERR " + idxJson.error : `${indexItems.length} playlists`}`,
        ...indexItems.slice(0, 20).map(it => `  - ${it.playlistId} | loadedAt=${it.loadedAt || 0} | ids=${(it.trackIds || []).length}`),
        `Pending items: ${pendJson.error ? "ERR " + pendJson.error : pendingItems.length}`
      ];
      wixBox.textContent = lines.join("\n");
    } catch (err) {
      wixBox.textContent = "ERROR " + err.message;
    } finally {
      setWixButtonsDisabled(false);
    }
  });

  wixBtnRow.append(pushMetaBtn, checkWixBtn);
  wixHead.append(wixTitle, wixBtnRow);
  wixSection.append(wixHead, progressWrap, wixBox, pushedListTitle, pushedSongsList);
  box.appendChild(wixSection);

  const actions = document.createElement("div");
  actions.style.cssText = "display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding-top:10px;border-top:1px solid var(--line);";

  const ioGroup = document.createElement("div");
  ioGroup.style.cssText = "display:flex;gap:8px;";
  const exportBtn = document.createElement("button");
  exportBtn.type = "button";
  exportBtn.className = "outline-btn-scndry";
  exportBtn.style.cssText = "border-radius:0;font-family:monospace;font-size:11px;";
  exportBtn.textContent = "EXPORT";
  exportBtn.addEventListener("click", exportDiagnosticsBundle);

  const importBtn = document.createElement("button");
  importBtn.type = "button";
  importBtn.className = "outline-btn-scndry";
  importBtn.style.cssText = "border-radius:0;font-family:monospace;font-size:11px;";
  importBtn.textContent = "IMPORT";
  importBtn.addEventListener("click", () => importDiagnosticsBundle(() => openDiagnosticsModal()));
  ioGroup.append(exportBtn, importBtn);

  const rightGroup = document.createElement("div");
  rightGroup.style.cssText = "display:flex;gap:8px;";
  const clearLogBtn = document.createElement("button");
  clearLogBtn.type = "button";
  clearLogBtn.className = "outline-btn-scndry";
  clearLogBtn.style.cssText = "border-radius:0;font-family:monospace;font-size:11px;";
  clearLogBtn.textContent = "CLEAR API LOG";
  clearLogBtn.addEventListener("click", () => {
    localStorage.removeItem(API_LOG_KEY);
    paintApiCounter();
    closeModal();
    openDiagnosticsModal();
  });
  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "outline-btn";
  doneBtn.style.cssText = "border-radius:0;font-family:monospace;font-size:11px;";
  doneBtn.textContent = "CLOSE";
  doneBtn.addEventListener("click", closeModal);
  rightGroup.append(clearLogBtn, doneBtn);

  actions.append(ioGroup, rightGroup);
  box.appendChild(actions);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

function buildHeader() {
  if (document.getElementById("app-header")) return;
  const header = document.createElement("header");
  header.id = "app-header";
  const logo = document.createElement("span");
  logo.className = "header-logo";
  logo.innerHTML = LOGO_SVG;
  logo.style.cursor = "pointer";
  logo.title = "Diagnostics & storage";
  logo.addEventListener("click", () => openDiagnosticsModal());

  const wrap = document.createElement("div");
  wrap.className = "header-text";

  header.append(logo, wrap);

  const versionSpan = document.createElement("span");
  versionSpan.className = "header-version";
  versionSpan.textContent = VERSION_NUMBER;
  versionSpan.style.cssText = "color: var(--blackG); margin-right: 12px; font-size: 10px; font-family: monospace;";

  const out = document.createElement("button");
  out.type = "button";
  out.className = "header-signout";
  out.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i><span>Sign out</span>';
  out.addEventListener("click", signOut);

  header.append(out);
  el.main.insertBefore(header, el.main.firstChild);

const offlineBadge = document.createElement("div");
offlineBadge.id = "offline-mode-badge";
offlineBadge.className = "offline-badge-full" + (OFFLINE ? "" : " offline-badge-hidden");
offlineBadge.textContent = "OFFLINE MODE";
header.insertAdjacentElement("afterend", offlineBadge);

  let bottomVersion = document.getElementById("bottom-version-footer");
  if (!bottomVersion) {
    bottomVersion = document.createElement("div");
    bottomVersion.id = "bottom-version-footer";
    bottomVersion.style.cssText = "text-align: left; color: var(--scndry1); font-size: 11px; font-family: monospace; margin: 20px 0 10px 0; padding: 1px;";
    el.main.appendChild(bottomVersion);
  }
  bottomVersion.textContent = VERSION_NUMBER;

  document.querySelectorAll("h1, h2, h3, header").forEach(node => {
    if (node.closest("#app-header")) return;
    if (node.textContent.trim().startsWith("spotifylter")) node.style.display = "none";
  });
}

async function renderToolsGrid() {
  const grid = document.getElementById("tools-grid");
  if (!grid) return;
  grid.innerHTML = "";
  grid.style.display = toolsCollapsed ? "none" : "grid";
  if (toolsCollapsed) return;
  for (const t of TOOLS) {
    if (t.id === "localplaylist") continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tool-tile";
    btn.innerHTML = '<i class="fa-solid ' + t.icon + '"></i><span>' + t.label + '</span>';
    btn.title = t.desc;
    if (t.id === "hierarchy") {
      const paintTile = () => btn.classList.toggle("cascade-on", hierarchyOn());
      paintTile();
      btn.title = "Click to configure · double-click to toggle cascade";
      let clickTimer = null;
      btn.addEventListener("click", () => {
        if (clickTimer) return;
        clickTimer = setTimeout(() => {
          clickTimer = null;
          openHierarchyPanel();
        }, 220);
      });
      btn.addEventListener("dblclick", () => {
        clearTimeout(clickTimer);
        clickTimer = null;
        setHierarchyOn(!hierarchyOn());
        paintTile();
        paintToolsBadge();
        setFeedback(hierarchyOn() ? "cascade ON" : "cascade OFF", false);
      });
      grid.appendChild(btn);
      continue;
    }
    if (t.id === "color") {
      btn.addEventListener("click", () => {
        openColorTool();
      });
      grid.appendChild(btn);
      continue;
    }
if (t.id === "offline") {
      const paintOfflineTile = () => {
        btn.classList.toggle("active", OFFLINE);
        btn.style.background = OFFLINE ? "var(--primaryGrad)" : "";
        btn.style.color = OFFLINE ? "var(--bg)" : "";
        btn.style.border = OFFLINE ? "1px solid var(--accent)" : "";
        const icon = btn.querySelector("i");
        if (icon) icon.style.color = OFFLINE ? "var(--bg)" : "";
      };
      paintOfflineTile();
      btn.title = OFFLINE ? "Offline mode: ON (click to go online)" : "Offline mode: OFF (click to go offline)";
      btn.addEventListener("click", () => {
        const nextState = !OFFLINE;
        localStorage.setItem("sp_offline", nextState ? "1" : "0");
        location.reload();
      });
      grid.appendChild(btn);
      continue;
    }

    btn.addEventListener("click", async () => {
      try {
        const token = await getToken();
        if (t.id === "manual") {
          await openManualPlaylist(token);
          return;
        }
        if (t.id === "slice") {
          await openSliceTool(token);
          return;
        }
        await openTool(t.id, token);
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    grid.appendChild(btn);
  }
}

async function openLocalPlaylistTool(token) {
    const old = document.getElementById("tool-panel");
    if (old) old.remove();

    const panel = document.createElement("div");
    panel.id = "tool-panel";
    panel.className = "tool-panel";

    const head = document.createElement("div");
    head.className = "tool-head";
    const h3 = document.createElement("h3");
    h3.textContent = "Create Local Playlist";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "tool-close outline-btn";
    close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
    close.addEventListener("click", () => closeToolPanel());
    head.append(h3, close);

    const hint = document.createElement("p");
    hint.className = "tool-hint";
    hint.textContent = "Paste Spotify track links below. This playlist will be saved locally on Wix with a special label.";
    panel.append(head, hint);

    const nameWrap = document.createElement("label");
    nameWrap.className = "tool-label";
    nameWrap.textContent = "Playlist name";
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.value = "Local " + new Date().toISOString().slice(0, 10);
    nameWrap.appendChild(nameInput);
    panel.appendChild(nameWrap);

    const area = document.createElement("textarea");
    area.rows = 10;
    area.style.cssText = "width:100%;resize:vertical;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:var(--r-sm);padding:8px;font-family:monospace;font-size:12px;outline:none;";
    area.placeholder = "https://open.spotify.com/track/...";
    panel.appendChild(area);

    const actions = document.createElement("div");
    actions.className = "tool-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", () => closeToolPanel());
    const create = document.createElement("button");
    create.type = "button";
    create.className = "tool-create";
    create.textContent = "Save local playlist";
    actions.append(cancel, create);
    panel.appendChild(actions);

    create.addEventListener("click", async () => {
        const ids = parseTrackIds(area.value);
        if (!ids.length) {
            setFeedback("ERROR no tracks", true);
            return;
        }
        create.disabled = true;
        create.textContent = "Working...";
        try {
            const playlistName = "local: " + (nameInput.value.trim() || "Playlist");
            const playlistId = "local_" + Date.now();
            const tracks = await resolveTracksByIds(ids, token);
            const trackIds = await ensureTracksMetadata(tracks, token);

            PLAYLISTS[playlistName] = { id: playlistId, label: playlistName, image: tracks[0] ? tracks[0].image : null, local: true };
            if (!SOURCE_CANDIDATES.includes(playlistName)) SOURCE_CANDIDATES.push(playlistName);
            cache[playlistName] = {
                id: playlistId,
                label: playlistName,
                image: tracks[0] ? tracks[0].image : null,
                loadedAt: Date.now(),
                total: tracks.length,
                tracks,
                local: true
            };
            writeCache();

            await fetch(SPOT_PLAYLISTS_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    accessToken: token,
                    playlistId,
                    label: playlistName,
                    image: tracks[0] ? tracks[0].image || "" : "",
                    isLocal: true,
                    snapshotId: "",
                    loadedAt: Date.now(),
                    trackIds
                })
            });

            localStorage.setItem(SOURCE_KEY, playlistName);
            renderSourceGrid();
            renderTracks();
            closeToolPanel();
            setFeedback("created local playlist " + playlistName, false);
        } catch (err) {
            create.disabled = false;
            create.textContent = "Save local playlist";
            setFeedback(err.message, true);
        }
    });

    document.getElementById("tool-panel-host").appendChild(panel);
}

async function openSliceTool(token) {
  const old = document.getElementById("tool-panel");
  if (old) old.remove();

  const panel = document.createElement("div");
  panel.id = "tool-panel";
  panel.className = "tool-panel";

  const head = document.createElement("div");
  head.className = "tool-head";
  const h3 = document.createElement("h3");
  h3.textContent = "Slice Playlist";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "tool-close";
  close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  close.addEventListener("click", () => closeToolPanel());
  head.append(h3, close);

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = "Split a loaded playlist into smaller local parts by track count, entirely offline without calling the Spotify API.";
  panel.append(head, hint);

  const originWrap = document.createElement("label");
  originWrap.className = "tool-label";
  originWrap.textContent = "Playlist to slice";
  const originSelect = document.createElement("select");
  for (const name of Object.keys(PLAYLISTS)) {
    if (PLAYLISTS[name].extra) continue;
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    originSelect.appendChild(opt);
  }
  originWrap.appendChild(originSelect);
  panel.appendChild(originWrap);

  const sizeWrap = document.createElement("label");
  sizeWrap.className = "tool-label";
  sizeWrap.textContent = "Tracks per part";
  const sizeInput = document.createElement("input");
  sizeInput.type = "number";
  sizeInput.value = "500";
  sizeInput.min = "10";
  sizeWrap.appendChild(sizeInput);
  panel.appendChild(sizeWrap);

  const preview = document.createElement("p");
  preview.className = "tool-preview";
  panel.appendChild(preview);

  const updatePreview = () => {
    const name = originSelect.value;
    const tracks = (cache[name] && cache[name].tracks) || [];
    const chunkSize = Math.max(1, parseInt(sizeInput.value, 10) || 500);
    const parts = Math.ceil(tracks.length / chunkSize);
    preview.textContent = `${tracks.length} total tracks → ${parts} local parts of ~${chunkSize} tracks`;
  };

  originSelect.addEventListener("change", updatePreview);
  sizeInput.addEventListener("input", updatePreview);
  updatePreview();

  const actions = document.createElement("div");
  actions.className = "tool-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => closeToolPanel());

  const create = document.createElement("button");
  create.type = "button";
  create.className = "tool-create";
  create.textContent = "Create local parts";
  actions.append(cancel, create);
  panel.appendChild(actions);

  create.addEventListener("click", async () => {
    const name = originSelect.value;
    const entry = cache[name];
    if (!entry || !entry.tracks || !entry.tracks.length) {
      setFeedback("ERROR playlist data not loaded yet", true);
      return;
    }

    const chunkSize = Math.max(1, parseInt(sizeInput.value, 10) || 500);
    const tracks = entry.tracks;
    create.disabled = true;
    create.textContent = "Slicing...";

    try {
      let createdCount = 0;
      for (let i = 0; i < tracks.length; i += chunkSize) {
        const chunk = tracks.slice(i, i + chunkSize);
        const partNum = Math.floor(i / chunkSize) + 1;
        const partName = `local: ${name} (Part ${partNum})`;
        const playlistId = `local_slice_${Date.now()}_${partNum}`;
        const image = chunk[0] ? chunk[0].image : null;
        const trackIds = await ensureTracksMetadata(chunk, token);

        PLAYLISTS[partName] = { id: playlistId, label: partName, image, local: true };
        if (!SOURCE_CANDIDATES.includes(partName)) SOURCE_CANDIDATES.push(partName);
        cache[partName] = {
          id: playlistId,
          label: partName,
          image,
          loadedAt: Date.now(),
          total: chunk.length,
          tracks: chunk,
          local: true
        };

        if (!OFFLINE && token) {
          await fetch(SPOT_PLAYLISTS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accessToken: token,
              playlistId,
              label: partName,
              image: image || "",
              isLocal: true,
              snapshotId: "",
              loadedAt: Date.now(),
              trackIds
            })
          }).catch(() => {});
        }
        createdCount++;
      }

      writeCache();
      renderSourceGrid();
      renderGrid();
      closeToolPanel();
      setFeedback(`Successfully created ${createdCount} local parts from ${name}`, false);
    } catch (err) {
      create.disabled = false;
      create.textContent = "Create local parts";
      setFeedback(err.message, true);
    }
  });

  document.getElementById("tool-panel-host").appendChild(panel);
}

async function openTool(toolId, token) {
  const old = document.getElementById("tool-panel");
  if (old) old.remove();

  const meta = {
    combine:   { title: "Combine",   hint: "Union of the checked playlists. Duplicates are dropped." },
    subtract:  { title: "Subtract",  hint: "Keep songs in the origin that are NOT in any checked playlist." },
    intersect: { title: "Intersect", hint: "Keep only songs present in every checked playlist." },
    dedupe:    { title: "Dedupe",    hint: "Copy the first checked playlist with duplicates removed." }
  }[toolId];

  const panel = document.createElement("div");
  panel.id = "tool-panel";
  panel.className = "tool-panel";

  const head = document.createElement("div");
  head.className = "tool-head";
  const h3 = document.createElement("h3");
  h3.textContent = meta.title;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "tool-close";
  close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  close.addEventListener("click", () => closeToolPanel());
  head.append(h3, close);

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = meta.hint;
  panel.append(head, hint);

  let originSelect = null;
  if (toolId === "subtract") {
    const wrap = document.createElement("label");
    wrap.className = "tool-label";
    wrap.textContent = "Origin playlist";
    originSelect = document.createElement("select");
    for (const name of Object.keys(PLAYLISTS)) {
      if (PLAYLISTS[name].extra) continue;
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      originSelect.appendChild(opt);
    }
    originSelect.addEventListener("change", updatePreview);
    wrap.appendChild(originSelect);
    panel.appendChild(wrap);
  }

  const list = document.createElement("div");
  list.className = "tool-list";
  const checks = new Map();
  for (const name of Object.keys(PLAYLISTS)) {
    if (PLAYLISTS[name].extra) continue;
    const row = document.createElement("label");
    row.className = "tool-row";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = name;
    cb.addEventListener("change", updatePreview);
    const span = document.createElement("span");
    span.textContent = name;
    row.append(cb, span);
    checks.set(name, cb);
    list.appendChild(row);
  }
  panel.appendChild(list);

  const nameWrap = document.createElement("label");
  nameWrap.className = "tool-label";
  nameWrap.textContent = "New playlist name";
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.value = meta.title + " " + new Date().toISOString().slice(0, 10);
  nameWrap.appendChild(nameInput);
  panel.appendChild(nameWrap);

  const preview = document.createElement("p");
  preview.className = "tool-preview";
  panel.appendChild(preview);

  const actions = document.createElement("div");
  actions.className = "tool-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => closeToolPanel());
  const create = document.createElement("button");
  create.type = "button";
  create.className = "tool-create";
  create.textContent = "Create playlist";
  actions.append(cancel, create);
  panel.appendChild(actions);

  function collect() {
    const origin = originSelect ? originSelect.value : null;
    const others = [...checks.entries()]
      .filter(([n, cb]) => cb.checked && n !== origin)
      .map(([n]) => n);
    return { origin, others };
  }

  function compute() {
    const { origin, others } = collect();
    if (toolId === "combine") {
      const seen = new Set();
      const out = [];
      for (const name of others) {
        for (const t of (cache[name] && cache[name].tracks) || []) {
          if (seen.has(t.uri)) continue;
          seen.add(t.uri);
          out.push(t.uri);
        }
      }
      return out;
    }
    if (toolId === "subtract") {
      if (!origin) return [];
      const remove = new Set();
      for (const name of others) {
        for (const t of (cache[name] && cache[name].tracks) || []) remove.add(t.uri);
      }
      return ((cache[origin] && cache[origin].tracks) || []).map(t => t.uri).filter(u => !remove.has(u));
    }
    if (toolId === "intersect") {
      if (others.length < 2) return [];
      const sets = others.map(n => new Set(((cache[n] && cache[n].tracks) || []).map(t => t.uri)));
      return [...sets[0]].filter(u => sets.every(s => s.has(u)));
    }
    if (toolId === "dedupe") {
      const name = others[0];
      if (!name) return [];
      const seen = new Set();
      return ((cache[name] && cache[name].tracks) || []).map(t => t.uri).filter(u => {
        if (seen.has(u)) return false;
        seen.add(u);
        return true;
      });
    }
    return [];
  }

  function updatePreview() {
    const { origin, others } = collect();
    const needed = origin ? [origin, ...others] : others;
    const missing = needed.filter(n => !cache[n] || !cache[n].tracks || cache[n].partial);
    if (missing.length) {
      preview.textContent = "Will load: " + missing.join(", ");
      return;
    }
    const out = compute();
    preview.textContent = out.length + " songs · " + new Set(out).size + " unique";
  }

  create.addEventListener("click", async () => {
    const { origin, others } = collect();
    const needed = origin ? [origin, ...others] : others;
    if (!needed.length) {
      setFeedback("ERROR select a playlist", true);
      return;
    }
    if (toolId === "intersect" && others.length < 2) {
      setFeedback("ERROR intersect needs 2+", true);
      return;
    }
    create.disabled = true;
    create.textContent = "Working…";
    try {
      await ensureLoaded(needed, token);
      const uris = compute();
      if (!uris.length) throw new Error("ERROR empty result");
      const name = nameInput.value.trim() || meta.title;
      setStatus("Creating " + name);
      const pl = await createPlaylistWithTracks(name, uris, token);
      PLAYLISTS[name] = { id: pl.id, label: name, image: null };
      SOURCE_CANDIDATES.push(name);
      const trackMap = new Map();
      for (const u of uris) {
        if (trackMap.has(u)) continue;
        const t = findCachedTrack(u);
        if (t) trackMap.set(u, t);
      }
      const built = [...trackMap.values()];
      cache[name] = {
        id: pl.id,
        label: name,
        image: built.length && built[0].image ? built[0].image : null,
        loadedAt: Date.now(),
        tracks: built,
        partial: false
      };
      writeCache();
      try { await syncPlaylistToWix(name, token); } catch (_) {}
      clearPlaylistsCache();
      renderSourceGrid();
      renderGrid();
      closeToolPanel();
      setFeedback("created " + name + " · " + built.length + " songs", false);
      setStatus("");
    } catch (err) {
      create.disabled = false;
      create.textContent = "Create playlist";
      setFeedback(err.message, true);
    }
  });
  updatePreview();
  document.getElementById("tool-panel-host").appendChild(panel);
}

function paintToolsBadge() {
  const btn = document.querySelector('[data-tool="tools"]');
  if (!btn) return;

  const existing = btn.querySelector(".hierarchy-dot");
  if (hierarchyOn() && !existing) {
    const dot = document.createElement("span");
    dot.className = "hierarchy-dot";
    dot.title = "Hierarchy cascade is ON";
    btn.appendChild(dot);
  } else if (!hierarchyOn() && existing) {
    existing.remove();
  }
}
