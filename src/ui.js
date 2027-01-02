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

function pickAuraColor({ prmry1, scndry1, trtry1 }) {
  const parseRgb = str => {
    if (!str || typeof str !== "string") return null;
    const s = str.trim();
    const rgb = s.match(/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i);
    if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    const hex = s.match(/^#([0-9a-f]{6})$/i);
    return hex ? [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16)) : null;
  };
  const lum = ([r, g, b]) => [r, g, b].reduce((acc, v, i) => {
    const c = Math.max(0, Math.min(1, v / 255));
    const lin = c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    return acc + lin * [0.2126, 0.7152, 0.0722][i];
  }, 0);
  const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

  const pRgb = parseRgb(prmry1);
  const sRgb = parseRgb(scndry1);
  const tRgb = parseRgb(trtry1);
  const cands = [
    { key: "prmry1", val: prmry1, rgb: pRgb },
    { key: "scndry1", val: scndry1, rgb: sRgb },
    { key: "trtry1", val: trtry1, rgb: tRgb }
  ].filter(c => c.val && c.rgb);

  if (!cands.length) return prmry1 || trtry1 || "";
  if (!pRgb) return (cands.find(c => c.key === "trtry1") || cands[0]).val;

  const pHsl = rgbToHslNormalized(pRgb[0] / 255, pRgb[1] / 255, pRgb[2] / 255);
  const score = rgb => {
    if (!rgb) return -1;
    const hsl = rgbToHslNormalized(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    const satPen = hsl.s < 0.22 ? 0.72 : 1;
    return contrast(pRgb, rgb) * (1 + circularHueDistance(pHsl.h, hsl.h) / 180) * (0.55 + Math.min(1, hsl.s) * 0.65) * satPen;
  };

  if (sRgb && tRgb) {
    const dist = Math.hypot((sRgb[0] - tRgb[0]) / 255, (sRgb[1] - tRgb[1]) / 255, (sRgb[2] - tRgb[2]) / 255);
    const maxCr = Math.max(contrast(pRgb, sRgb), contrast(pRgb, tRgb));
    if (dist < 0.34 && maxCr < 3.4 && pHsl.s >= 0.12) return prmry1;
  }

  const bestSecondary = tRgb && score(tRgb) > score(sRgb) ? trtry1 : (sRgb ? scndry1 : (tRgb ? trtry1 : prmry1));
  if (bestSecondary === prmry1) return prmry1;
  const bestRgb = bestSecondary === trtry1 ? tRgb : sRgb;
  if (bestRgb && contrast(pRgb, bestRgb) < 2.4 && pHsl.s >= 0.15) return prmry1;
  return bestSecondary;
}

function refreshArtAuraColors(colors = {}) {
  const root = document.documentElement;
  const wrap = document.querySelector("#player-view .np-art-wrap");
  const apply = settled => {
    const styles = settled ? getComputedStyle(root) : null;
    const p1 = colors.prmry1 || styles?.getPropertyValue("--prmry1").trim() || "";
    const p2 = colors.prmry2 || styles?.getPropertyValue("--prmry2").trim() || "";
    const s1 = colors.scndry1 || styles?.getPropertyValue("--scndry1").trim() || "";
    const t1 = colors.trtry1 || styles?.getPropertyValue("--trtry1").trim() || "";
    const aura = pickAuraColor({ prmry1: p1, scndry1: s1, trtry1: t1 });
    if (aura) root.style.setProperty("--auracolor", aura);
    if (!wrap) return;
    [["--aura-c0", p1], ["--aura-c1", s1], ["--aura-c2", settled ? p1 : p2], ["--aura-c3", t1]].forEach(([k, v]) => {
      if (v) wrap.style.setProperty(k, "var(--auracolor)");
    });
  };
  apply(false);
  if (!wrap) return;
  clearTimeout(wrap._auraSyncTimer);
  wrap._auraSyncTimer = setTimeout(() => apply(true), 360);
}


function restoreDefaultTertiary() {
  const root = document.documentElement;
  root.style.setProperty("--trtry1", "rgb(180, 165, 195)");
  root.style.setProperty("--trtry2", "rgb(135, 120, 150)");
  root.style.setProperty("--trtry3", "rgb(90, 78, 102)");
  root.style.setProperty("--trtry4", "rgb(32, 26, 40)");
  root.style.setProperty("--trtry5", "rgb(16, 13, 20)");
  refreshArtAuraColors();
}

function albumOverrideKey(track) {
  if (!track || typeof track !== "object") return "";
  const album = String(track.album || track.albumName || "").trim().toLowerCase();
  const artists = String(track.artists || "").split(",")[0].trim().toLowerCase();
  if (album && artists) return `${artists}::${album}`;
  if (album) return album;
  return String(track.image || "").trim();
}

let _adaptiveColorSeq = 0;
const _wixAlbumColorInFlight = new Map();

function readAlbumColorOverrides() {
  return {};
}

function normalizeAlbumColorOverride(entry, fallbackUpdatedAt = 0) {
  const src = entry && typeof entry === "object" ? entry : {};
  const baseParams = typeof getHardcodedCoverColorParams === "function"
    ? getHardcodedCoverColorParams()
    : {};
  const rawParams = typeof src.params === "string"
    ? (() => {
        try { return JSON.parse(src.params || "{}"); } catch (_) { return {}; }
      })()
    : (src.params && typeof src.params === "object" ? src.params : {});
  const params = {
    primaryLightOffset: 0,
    secondaryLightOffset: 0,
    tertiaryLightOffset: 0,
    ...baseParams,
    ...rawParams
  };
  const customColors = Array.isArray(src.customColors) && src.customColors.length === 3
    ? [...src.customColors]
    : (Array.isArray(params.customColors) && params.customColors.length === 3
      ? [...params.customColors]
      : ["#1db954", "#6e7882", "#8a94a6"]);
  const directHues = src.directHues || params.directHues || {};
  const lockedSlots = src.lockedSlots || params.lockedSlots || {};
  const slotCustomAssignments = src.slotCustomAssignments || params.slotCustomAssignments || {};
  const category = src.category || params.category || "auto";
  return {
    category,
    params: { ...params, category },
    directHues: {
      primary: directHues.primary ?? null,
      secondary: directHues.secondary ?? null,
      tertiary: directHues.tertiary ?? null
    },
    lockedSlots: {
      primary: lockedSlots.primary ? { ...lockedSlots.primary } : null,
      secondary: lockedSlots.secondary ? { ...lockedSlots.secondary } : null,
      tertiary: lockedSlots.tertiary ? { ...lockedSlots.tertiary } : null
    },
    customColors,
    slotCustomAssignments: {
      primary: slotCustomAssignments.primary ?? null,
      secondary: slotCustomAssignments.secondary ?? null,
      tertiary: slotCustomAssignments.tertiary ?? null
    },
    updatedAt: Number(src.updatedAt) || Number(fallbackUpdatedAt) || 0
  };
}

const ALBUM_COLORS_URL =
  (typeof PLAYLIST_DATA_INDEX_URL === "string" && PLAYLIST_DATA_INDEX_URL.includes("/_functions/"))
    ? PLAYLIST_DATA_INDEX_URL.replace(/\/_functions\/.*$/, "/_functions/albumcolors")
    : "";

  
async function syncAlbumColorsFromWix(token) {
  if (!ALBUM_COLORS_URL) return;
  try {
    const authToken = token || (typeof getToken === "function" ? await getToken() : null);
    if (!authToken) return;
    const res = await fetch(ALBUM_COLORS_URL + "?accessToken=" + encodeURIComponent(authToken));
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error || !Array.isArray(json.items)) return;
    const nextMap = {};
    for (const item of json.items) {
      if (!item || !item.albumKey) continue;
      const incoming = normalizeAlbumColorOverride(item, item.updatedAt);
      const existing = nextMap[item.albumKey];
      if (!existing || incoming.updatedAt >= existing.updatedAt) {
        nextMap[item.albumKey] = incoming;
      }
    }
    _wixAlbumColorOverrides = nextMap;
    if (currentTrack && localStorage.getItem("sp_adaptive_color") === "1") {
      applyAdaptiveColor(currentTrack);
    }
  } catch (err) {
    console.error("[albumcolors] GET failed", err);
  }
}

async function pushAlbumColorOverrideToWix(key, overrideData) {
  if (!key || !ALBUM_COLORS_URL || typeof getToken !== "function") return;
  try {
    const token = await getToken();
    if (!token) return;
    const res = await fetch(ALBUM_COLORS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accessToken: token,
        albumKey: key,
        action: overrideData ? "upsert" : "delete",
        overrideData: overrideData || null
      })
    });
    const json = await res.json().catch(() => ({}));
    console.log("[albumcolors] POST", res.status, key, json);
  } catch (err) {
    console.error("[albumcolors] POST failed", err);
  }
}

function writeAlbumColorOverride(track, overrideData) {
  const key = albumOverrideKey(track);
  if (!key) return "";
  let payload = null;
  if (!overrideData) {
    delete _wixAlbumColorOverrides[key];
  } else {
    payload = normalizeAlbumColorOverride({ ...overrideData, updatedAt: Date.now() }, Date.now());
    _wixAlbumColorOverrides[key] = payload;
  }
  pushAlbumColorOverrideToWix(key, payload);
  return key;
}

function getAlbumColorOverride(track) {
  const key = albumOverrideKey(track);
  if (!key) return null;
  const entry = _wixAlbumColorOverrides[key];
  return entry && typeof entry === "object" ? entry : null;
}

function applyAdaptiveColor(track, expectedSeq = null) {
  if (localStorage.getItem("sp_adaptive_color") !== "1" || !track || !track.image) return;
  const seq = expectedSeq !== null ? expectedSeq : ++_adaptiveColorSeq;
  const trackUri = track.uri || "";
  const candidates = typeof albumOverrideKeyCandidates === "function" ? albumOverrideKeyCandidates(track) : [];
  const albumOverride = findWixAlbumColorOverride(track) || getAlbumColorOverride(track);
  const hasWixOverride = Boolean(albumOverride && typeof albumOverride === "object");
  const rawParams = hasWixOverride
    ? (typeof albumOverride.params === "string"
      ? (() => { try { return JSON.parse(albumOverride.params || "{}"); } catch (_) { return {}; } })()
      : (albumOverride.params && typeof albumOverride.params === "object" ? albumOverride.params : {}))
    : {};
  const category = (hasWixOverride && albumOverride.category) || rawParams.category || "auto";
  const mergedParams = {
    ...getHardcodedCoverColorParams(),
    ...rawParams,
    categoryOverride: category
  };
  extractHueFromImageUrl(track.image, mergedParams).then(res => {
    if (seq !== _adaptiveColorSeq) return;
    if (trackUri && currentTrack && currentTrack.uri && currentTrack.uri !== trackUri) return;
    if (candidates.length && currentTrack && typeof albumOverrideKeyCandidates === "function") {
      const activeKeys = albumOverrideKeyCandidates(currentTrack);
      if (activeKeys.length && !activeKeys.some(k => candidates.includes(k))) return;
    }

    const direct = (hasWixOverride && albumOverride.directHues) || rawParams.directHues || {};
    const locked = (hasWixOverride && albumOverride.lockedSlots) || rawParams.lockedSlots || {};
    const customColors = (hasWixOverride && albumOverride.customColors) || rawParams.customColors || ["#1db954", "#6e7882", "#8a94a6"];
    const slotAssignments = (hasWixOverride && albumOverride.slotCustomAssignments) || rawParams.slotCustomAssignments || {};
    const hasDirectJson = Boolean(hasWixOverride && albumOverride.params);

    const effectiveCategory = category === "auto" ? (res.category || "analogous") : category;
    let workingRes = res;
    const rawPalette = Array.isArray(res.palette) ? res.palette : [];
    if (effectiveCategory !== "monochrome" && !hasDirectJson) {
      workingRes = sanitizeResultForCategory(res, rawPalette, effectiveCategory);
    }

    const applySlot = (slot, defH, defS, defL, satKey, offsetKey, lightKey) => {
      const lightOffset = Number(mergedParams[lightKey]) || 0;
      const lockedSlot = locked[slot];
      if (lockedSlot && typeof lockedSlot.h === "number") {
        return {
          h: lockedSlot.h,
          s: typeof lockedSlot.s === "number" ? lockedSlot.s : defS,
          l: Math.max(0.03, Math.min(0.97, (typeof lockedSlot.l === "number" ? lockedSlot.l : defL) + lightOffset))
        };
      }
      const assignedIdx = slotAssignments[slot];
      const satRaw = mergedParams[satKey];
      const hasSat = satRaw !== null && satRaw !== undefined && Number.isFinite(Number(satRaw));
      if (typeof assignedIdx === "number" && customColors[assignedIdx]) {
        const hex = customColors[assignedIdx];
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        const customHsl = rgbToHslNormalized(r, g, b);
        const h = (((Math.round(customHsl.h) + (Number(mergedParams[offsetKey]) || 0)) % 360) + 360) % 360;
        const s = hasSat ? Number(satRaw) : customHsl.s;
        const l = Math.max(0.02, Math.min(0.99, customHsl.l + lightOffset));
        return { h, s, l };
      }
      const picked = direct[slot];
      if (picked && typeof picked === "object" && typeof picked.h === "number") {
        const h = (((Math.round(picked.h) + (Number(mergedParams[offsetKey]) || 0)) % 360) + 360) % 360;
        const s = hasSat ? Number(satRaw) : (typeof picked.s === "number" ? picked.s : defS);
        const l = Math.max(0.02, Math.min(0.99, (typeof picked.l === "number" ? picked.l : defL) + lightOffset));
        return { h, s, l };
      }
      const h = picked !== null && picked !== undefined
        ? (((Number(picked) + (Number(mergedParams[offsetKey]) || 0)) % 360) + 360) % 360
        : defH;
      const s = hasSat ? Number(satRaw) : defS;
      const l = Math.max(0.02, Math.min(0.99, defL + lightOffset));
      return { h, s, l };
    };

    const pri = applySlot("primary", workingRes.h, workingRes.s, workingRes.l, "primarySatBlend", "primaryHueOffset", "primaryLightOffset");
    const sec = applySlot("secondary", workingRes.secondaryH, workingRes.secondaryS, workingRes.secondaryL, "secondarySatBlend", "secondaryHueOffset", "secondaryLightOffset");
    const ter = applySlot("tertiary", workingRes.tertiaryH, workingRes.tertiaryS, workingRes.tertiaryL, "tertiarySatBlend", "tertiaryHueOffset", "tertiaryLightOffset");
    applyHue(pri.h, pri.s, pri.l);
    applySecondaryHue(sec.h, sec.s, sec.l);
    applyTertiaryHue(ter.h, ter.s, ter.l);
    const themeCfg = (hasWixOverride && albumOverride.theme) || rawParams.theme;
    if (themeCfg && typeof themeCfg.hue === "number" && typeof applyThemeHue === "function") {
      applyThemeHue(themeCfg.hue, typeof themeCfg.sat === "number" ? themeCfg.sat : undefined);
    }
  });
}


function clampLeadLightness(l, h = 0, sat = 0.73, defL = 0.45) {
  return Number.isFinite(l) ? l : defL;
}

function isLightNeutralColor() {
  return false;
}

function sanitizePaletteForCategory(palette) {
  return Array.isArray(palette) ? palette : [];
}

function sanitizeResultForCategory(res, palette) {
  if (!res) return res;
  return {
    ...res,
    palette: Array.isArray(palette) ? palette : (res.palette || [])
  };
}

const COVER_COLOR_PRIMARY_RAW = `{
  "primary": {
    "primaryColorRank": 1,
    "primaryHueOffset": 0,
    "primarySatBlend": 0.5
  },
  "all": {
    "minSecondaryGap": 60,
    "secondaryLowSatThreshold": 0.12,
    "secondaryMaxLightness": 0.78,
    "secondaryMinWeightRatio": 0.04,
    "primaryColorRank": 1,
    "primaryHueOffset": 0,
    "primarySatBlend": 0.5,
    "secondaryColorRank": 3,
    "secondaryHueOffset": 0,
    "secondarySatBlend": 0.7,
    "tertiaryColorRank": 2,
    "tertiaryHueOffset": 0,
    "tertiarySatBlend": 0.5,
    "includeLightBeige": true
  }
}`;

const COVER_COLOR_SECONDARY_RAW = `{
  "secondary": {
    "secondaryColorRank": 4,
    "minSecondaryGap": 60,
    "secondaryLowSatThreshold": 0.12,
    "secondaryHueOffset": 0,
    "secondarySatBlend": 0.7
  },
  "all": {
    "minSecondaryGap": 60,
    "secondaryLowSatThreshold": 0.12,
    "secondaryMaxLightness": 0.78,
    "secondaryMinWeightRatio": 0.04,
    "primaryColorRank": 1,
    "primaryHueOffset": 0,
    "primarySatBlend": 0.5,
    "secondaryColorRank": 3,
    "secondaryHueOffset": 0,
    "secondarySatBlend": 0.7,
    "tertiaryColorRank": 2,
    "tertiaryHueOffset": 0,
    "tertiarySatBlend": 0.5,
    "includeLightBeige": true
  }
}`;

const COVER_COLOR_TERTIARY_RAW = `{
  "tertiary": {
    "tertiaryColorRank": 2,
    "tertiaryHueOffset": 0,
    "tertiarySatBlend": 0.5,
    "includeLightBeige": true
  },
  "all": {
    "minSecondaryGap": 60,
    "secondaryLowSatThreshold": 0.12,
    "secondaryMaxLightness": 0.78,
    "secondaryMinWeightRatio": 0.04,
    "primaryColorRank": 1,
    "primaryHueOffset": 0,
    "primarySatBlend": 0.5,
    "secondaryColorRank": 3,
    "secondaryHueOffset": 0,
    "secondarySatBlend": 0.7,
    "tertiaryColorRank": 2,
    "tertiaryHueOffset": 0,
    "tertiarySatBlend": 0.5,
    "includeLightBeige": true
  }
}`;

function getHardcodedCoverColorParams() {
  const fallback = {
    minSecondaryGap: 35,
    secondaryLowSatThreshold: 0.10,
    secondaryMaxLightness: 0.85,
    secondaryMinWeightRatio: 0.008,
    primaryColorRank: 1,
    primaryHueOffset: 0,
    primarySatBlend: null,
    secondaryColorRank: 1,
    secondaryHueOffset: 0,
    secondarySatBlend: null,
    tertiaryColorRank: 1,
    tertiaryHueOffset: 0,
    tertiarySatBlend: null,
    includeLightBeige: true
  };
  const parseRaw = raw => {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  };
  const pri = parseRaw(COVER_COLOR_PRIMARY_RAW);
  const sec = parseRaw(COVER_COLOR_SECONDARY_RAW);
  const ter = parseRaw(COVER_COLOR_TERTIARY_RAW);
  const merged = {
    ...fallback,
    ...(pri.all || {}),
    ...(sec.all || {}),
    ...(ter.all || {}),
    ...(pri.primary || pri),
    ...(sec.secondary || sec),
    ...(ter.tertiary || ter)
  };
  return {
    ...merged,
    minSecondaryGap: 35,
    secondaryMinWeightRatio: 0.008,
    secondaryColorRank: 1,
    tertiaryColorRank: 1,
    primarySatBlend: null,
    secondarySatBlend: null,
    tertiarySatBlend: null
  };
}

function resolveCoverColorParams(customParams = null) {
  const hardcoded = getHardcodedCoverColorParams();
  return {
    ...hardcoded,
    ...(customParams || {})
  };
}

function detectBorderBackgroundRgb(data, size) {
  const step = 4;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;
  const pushPixel = (x, y) => {
    const idx = (y * size + x) * 4;
    rSum += data[idx];
    gSum += data[idx + 1];
    bSum += data[idx + 2];
    count++;
  };
  for (let i = 0; i < size; i += step) {
    pushPixel(i, 0);
    pushPixel(i, size - 1);
    pushPixel(0, i);
    pushPixel(size - 1, i);
  }
  if (!count) return null;
  return { r: rSum / count / 255, g: gSum / count / 255, b: bSum / count / 255 };
}

function rgbToHslNormalized(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: ((h / 6) * 360 + 360) % 360, s, l };
}

function pickNearestHueBin(hue, rankedHues, maxGap = 30) {
  if (!rankedHues.length) return null;
  let best = null;
  let bestDist = Infinity;
  for (const item of rankedHues) {
    const dist = circularHueDistance(item.hue, hue);
    if (dist < bestDist) {
      bestDist = dist;
      best = item;
    }
  }
  return best && bestDist <= maxGap ? best : null;
}

function extractHueFromImageUrl(url, customParams = null) {
  return new Promise(resolve => {
    const fallback = {
      h: 141, s: 0.73, l: 0.42,
      secondaryH: 202, secondaryS: 0.73, secondaryL: 0.52,
      tertiaryH: 270, tertiaryS: 0.73, tertiaryL: 0.54
    };
    const params = resolveCoverColorParams(customParams);
    if (!url) { resolve(fallback); return; }
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const size = 500;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, size, size);
      try {
        const data = ctx.getImageData(0, 0, size, size).data;
        const colorBuckets = {};
        const bucketSatSum = {};
        const bucketLightSum = {};
        const bucketWeightSum = {};
        const bucketAreaSum = {};
        let totalWeightedS = 0;
        let totalWeightedL = 0;
        let totalWeight = 0;
        let lightNeutralWeight = 0;
        let lightNeutralL = 0;
        let darkNeutralWeight = 0;
        let darkNeutralL = 0;
        let darkNeutralH = 0;
        let darkNeutralS = 0;
        let fallbackHue = 141;

        for (let i = 0; i < data.length; i += 4) {
          const px = (i / 4) % size;
          const py = Math.floor((i / 4) / size);
          const nx = px / size - 0.5;
          const ny = py / size - 0.5;
          const dist = Math.min(1, Math.hypot(nx, ny) * 1.414);
          const centerBias = 1.15 - 0.25 * dist;

          const r = data[i] / 255;
          const g = data[i + 1] / 255;
          const b = data[i + 2] / 255;
          const { h, s, l } = rgbToHslNormalized(r, g, b);
          fallbackHue = h;

          if (s < 0.16 && l > 0.80) {
            lightNeutralWeight += centerBias;
            lightNeutralL += l * centerBias;
          } else if (l < 0.22 && (s < 0.18 || l < 0.10)) {
            darkNeutralWeight += centerBias;
            darkNeutralL += l * centerBias;
            darkNeutralH += h * centerBias;
            darkNeutralS += s * centerBias;
          }

          const maxL = params.includeLightBeige ? 0.96 : 0.90;
          if (s > 0.04 && l > 0.08 && l < maxL) {
            const hueBin = (Math.round(h / 10) * 10) % 360;
            const lightFactor = 1 - Math.abs(l - 0.52) * 0.65;
            const weight = (s + 0.18) * Math.max(0.25, lightFactor) * centerBias;
            colorBuckets[hueBin] = (colorBuckets[hueBin] || 0) + weight;
            bucketSatSum[hueBin] = (bucketSatSum[hueBin] || 0) + s * weight;
            bucketLightSum[hueBin] = (bucketLightSum[hueBin] || 0) + l * weight;
            bucketWeightSum[hueBin] = (bucketWeightSum[hueBin] || 0) + weight;
            bucketAreaSum[hueBin] = (bucketAreaSum[hueBin] || 0) + centerBias;
            totalWeightedS += s * weight;
            totalWeightedL += l * weight;
            totalWeight += weight;
          }
        }

        const bucketAvgS = bin => (bucketWeightSum[bin] ? bucketSatSum[bin] / bucketWeightSum[bin] : 0);
        const bucketAvgL = (bin, defL) => (bucketWeightSum[bin] ? bucketLightSum[bin] / bucketWeightSum[bin] : defL);

        const rawBins = Object.entries(colorBuckets).map(([hueStr, weight]) => {
          const hueNum = Number(hueStr);
          const avgS = bucketAvgS(hueNum);
          const avgL = bucketAvgL(hueNum, 0.5);
          const area = bucketAreaSum[hueNum] || weight;
          const dominanceScore = area * (0.45 + avgS * 0.85);
          const salienceScore = Math.pow(weight, 0.62) * (0.25 + Math.pow(avgS, 1.35) * 1.9);
          return {
            hue: hueNum,
            weight,
            area,
            s: avgS,
            l: avgL,
            dominanceScore,
            salienceScore,
            rgb: hslToRgb(hueNum, Math.max(0.08, avgS), Math.min(0.88, Math.max(0.16, avgL)))
          };
        });

        const dominantHues = [...rawBins].sort((a, b) => b.dominanceScore - a.dominanceScore);
        const salientHues = [...rawBins].sort((a, b) => b.salienceScore - a.salienceScore);

        const avgS = totalWeight > 0 ? totalWeightedS / totalWeight : 0;
        const avgL = totalWeight > 0 ? totalWeightedL / totalWeight : 0.42;
        const borderRgb = detectBorderBackgroundRgb(data, size);
        const borderHsl = borderRgb ? rgbToHslNormalized(borderRgb.r, borderRgb.g, borderRgb.b) : null;

        let edgeSamples = 0;
        let edgeUniformCount = 0;
        const pad = Math.max(4, Math.floor(size * 0.04));
        for (let k = 0; k < size; k += 4) {
          const coords = [
            [k, pad],
            [k, size - 1 - pad],
            [pad, k],
            [size - 1 - pad, k]
          ];
          for (const [x, y] of coords) {
            const idx = (y * size + x) * 4;
            const hsl = rgbToHslNormalized(data[idx] / 255, data[idx + 1] / 255, data[idx + 2] / 255);
            edgeSamples++;
            if (borderHsl && Math.abs(hsl.l - borderHsl.l) < 0.09 && Math.abs(hsl.s - borderHsl.s) < 0.14) {
              edgeUniformCount++;
            }
          }
        }
        const edgeUniformRatio = edgeSamples > 0 ? edgeUniformCount / edgeSamples : 0;

        const borderIsWhiteOrLight = Boolean(borderHsl && borderHsl.l > 0.80 && borderHsl.s < 0.25 && edgeUniformRatio >= 0.55);
        const borderIsChromatic = Boolean(borderHsl && borderHsl.s >= 0.16 && borderHsl.l > 0.10 && borderHsl.l < 0.94 && edgeUniformRatio >= 0.45);
        const borderMatch = borderIsChromatic ? pickNearestHueBin(borderHsl.h, dominantHues, 30) : null;

        const significantHues = salientHues.filter(item => item.weight >= totalWeight * 0.015 && item.s >= 0.14);
        const maxPairGap = significantHues.length >= 2
          ? circularHueDistance(significantHues[0].hue, significantHues[1].hue)
          : 0;

        const hasClearThirdColor = significantHues.length >= 3;
        const category = (params.categoryOverride && params.categoryOverride !== "auto")
          ? params.categoryOverride
          : (avgS < 0.08 && !borderIsChromatic)
            ? "monochrome"
            : (borderIsWhiteOrLight && !hasClearThirdColor)
              ? "bordered"
              : (borderMatch && borderMatch.weight >= totalWeight * 0.22 && borderHsl.l > 0.16)
                ? "bordered"
                : (significantHues.length >= 2 && maxPairGap >= 35)
                  ? "highContrast"
                  : "analogous";

        const categoryRules = {
          monochrome: { secGap: 0, terGap: 0, minWeightRatio: 0, forceNeutralSec: true },
          bordered: { secGap: params.minSecondaryGap, terGap: 35, minWeightRatio: 0.01, forceNeutralSec: false },
          highContrast: { secGap: params.minSecondaryGap, terGap: 28, minWeightRatio: 0.008, forceNeutralSec: false },
          analogous: { secGap: 18, terGap: 18, minWeightRatio: 0.006, forceNeutralSec: false }
        };
        const rule = categoryRules[category] || categoryRules.analogous;

        if (category === "monochrome") {
          const baseL = Math.max(0.28, Math.min(0.68, avgL || 0.48));
          const priL = baseL;
          const secL = Math.min(0.86, Math.max(priL + 0.12, baseL * 1.25));
          const terL = Math.max(0.16, Math.min(priL - 0.12, baseL * 0.72));
          const monoPalette = dominantHues.slice(0, 10).map(item => ({
            ...item,
            hue: 0,
            s: 0,
            rgb: hslToRgb(0, 0, Math.min(0.88, Math.max(0.18, item.l)))
          }));
          resolve({
            h: 0, s: 0, l: priL,
            secondaryH: 0, secondaryS: 0, secondaryL: secL,
            tertiaryH: 0, tertiaryS: 0, tertiaryL: terL,
            category,
            palette: monoPalette
          });
          return;
        }

        const pickByRank = (rankVal, list, defaultItem) => {
          if (!rankVal || !list.length) return defaultItem;
          const idx = Math.max(0, Math.min(list.length - 1, Number(rankVal) - 1));
          return list[idx] || defaultItem;
        };

        const groupIntoFourRanks = list => {
          const clusters = [];
          for (const item of list) {
            const match = clusters.find(c => circularHueDistance(c.hue, item.hue) <= 32);
            if (!match) {
              if (clusters.length < 4) {
                clusters.push({
                  hue: item.hue,
                  s: item.s,
                  l: item.l,
                  weight: item.weight,
                  area: item.area,
                  salienceScore: item.salienceScore,
                  count: 1,
                  rgb: item.rgb
                });
              }
            } else {
              const totalW = match.area + item.area;
              match.hue = Math.round(((match.hue * match.area + item.hue * item.area) / totalW) % 360);
              match.s = (match.s * match.area + item.s * item.area) / totalW;
              match.l = (match.l * match.area + item.l * item.area) / totalW;
              match.weight += item.weight;
              match.area += item.area;
              match.salienceScore = Math.max(match.salienceScore, item.salienceScore);
              match.count++;
            }
          }
          return clusters.sort((a, b) => b.area - a.area);
        };

        if (category === "bordered") {
          const ranked4 = groupIntoFourRanks(dominantHues);
          const borderIsNeutral = Boolean(borderHsl && borderHsl.s < 0.14);
          const borderCluster = borderHsl
            ? {
                hue: borderIsNeutral ? 0 : Math.round(borderHsl.h),
                s: borderIsNeutral ? 0 : borderHsl.s,
                l: borderHsl.l,
                area: totalWeight
              }
            : (ranked4[0] || { hue: 48, s: 0.57, l: 0.87, area: 1 });

          const terRank = Math.max(1, Math.min(4, Number(params.tertiaryColorRank) || 1));
          const terCandidate = terRank === 1 && borderHsl
            ? borderCluster
            : (ranked4[terRank - 1] || borderCluster);
          const refTertiaryHue = (((terCandidate.hue + (Number(params.tertiaryHueOffset) || 0)) % 360) + 360) % 360;
          const refTerL = Math.max(0.03, Math.min(0.98, (terCandidate.l > 0.75 ? 0.87 : terCandidate.l) + (Number(params.tertiaryLightOffset) || 0)));

          const primaryCandidates = ranked4.filter(c => circularHueDistance(c.hue, refTertiaryHue) >= 25);
          const priPool = primaryCandidates.length ? primaryCandidates : ranked4;
          const priRank = Math.max(1, Math.min(4, Number(params.primaryColorRank) || 1));
          const priCandidate = priPool[priRank - 1] || priPool[0] || { hue: fallbackHue, s: 0.21, l: 0.37 };
          const finalPrimaryHue = (((priCandidate.hue + (Number(params.primaryHueOffset) || 0)) % 360) + 360) % 360;
          const priS = (params.primarySatBlend !== null && params.primarySatBlend !== undefined && Number.isFinite(Number(params.primarySatBlend)))
            ? Math.max(0, Math.min(1, Number(params.primarySatBlend)))
            : Math.max(0.08, Math.min(1, priCandidate.s));
          const priL = clampLeadLightness(priCandidate.l, finalPrimaryHue, priS, 0.37);

          const secCandidates = [];
          for (const c of [...ranked4, ...salientHues.filter(item => item.s >= 0.25 && item.weight >= totalWeight * 0.004)]) {
            if (!secCandidates.some(existing => circularHueDistance(existing.hue, c.hue) <= 22 && Math.abs(existing.l - c.l) < 0.16)) {
              secCandidates.push(c);
            }
          }

          const contrastScore = c => {
            const gapPri = circularHueDistance(c.hue, finalPrimaryHue);
            const gapTer = circularHueDistance(c.hue, refTertiaryHue);
            const nearTerPenalty = (gapTer < 28 && Math.abs(c.l - refTerL) < 0.18) ? 140 : 0;
            const satBonus = Math.pow(Math.max(0, c.s), 1.2) * 110;
            return gapPri * 0.75 + gapTer * 0.55 + Math.abs(c.l - priL) * 120 + satBonus - nearTerPenalty;
          };
          const secPool = secCandidates
            .filter(c =>
              circularHueDistance(c.hue, finalPrimaryHue) >= rule.secGap &&
              !(circularHueDistance(c.hue, refTertiaryHue) < 28 && Math.abs(c.l - refTerL) < 0.18)
            )
            .sort((a, b) => contrastScore(b) - contrastScore(a));
          const secFallback = [...secCandidates].sort((a, b) => contrastScore(b) - contrastScore(a));
          const secFiltered = secPool.filter(c => (c.area || 0) >= totalWeight * 0.015);
          const secList = secFiltered.length ? secFiltered : (secPool.length ? secPool : secFallback);
          const secRank = Math.max(1, Math.min(4, Number(params.secondaryColorRank) || 1));
          const secCandidate = secList[secRank - 1] || secList[0] || priCandidate;
          const finalSecondaryHue = (((secCandidate.hue + (Number(params.secondaryHueOffset) || 0)) % 360) + 360) % 360;
          const secS = (params.secondarySatBlend !== null && params.secondarySatBlend !== undefined && Number.isFinite(Number(params.secondarySatBlend)))
            ? Math.max(0, Math.min(1, Number(params.secondarySatBlend)))
            : Math.max(0.15, Math.min(1, secCandidate.s));
          const secL = clampLeadLightness(secCandidate.l, finalSecondaryHue, secS, 0.44);

          const isLightWhiteBorder = borderIsNeutral && borderHsl && borderHsl.l > 0.78 && terRank === 1;
          const finalTertiaryHue = isLightWhiteBorder
            ? (((180 + (Number(params.tertiaryHueOffset) || 0)) % 360) + 360) % 360
            : refTertiaryHue;
          const terS = (params.tertiarySatBlend !== null && params.tertiarySatBlend !== undefined && Number.isFinite(Number(params.tertiarySatBlend)))
            ? Math.max(0, Math.min(1, Number(params.tertiarySatBlend)))
            : (isLightWhiteBorder
              ? 0.02
              : Math.max(0.08, Math.min(0.85, terCandidate.l > 0.75 ? Math.max(terCandidate.s, 0.57) : terCandidate.s)));
          const terL = isLightWhiteBorder
            ? Math.max(0.03, Math.min(0.98, 0.92 + (Number(params.tertiaryLightOffset) || 0)))
            : refTerL;

          resolve({
            h: Number.isNaN(finalPrimaryHue) ? 100 : finalPrimaryHue,
            s: Number.isNaN(priS) ? 0.21 : priS,
            l: Number.isNaN(priL) ? 0.37 : priL,
            secondaryH: Number.isNaN(finalSecondaryHue) ? 0 : finalSecondaryHue,
            secondaryS: Number.isNaN(secS) ? 0.72 : secS,
            secondaryL: Number.isNaN(secL) ? 0.44 : secL,
            tertiaryH: Number.isNaN(finalTertiaryHue) ? 48 : finalTertiaryHue,
            tertiaryS: Number.isNaN(terS) ? 0.57 : terS,
            tertiaryL: Number.isNaN(terL) ? 0.87 : terL,
            category,
            palette: ranked4.slice(0, 4)
          });
          return;
        }

        const primaryPicked = (params.primaryColorRank && params.primaryColorRank !== 1)
          ? pickByRank(params.primaryColorRank, dominantHues, dominantHues[0] || { hue: fallbackHue, weight: -1, s: 0.6, l: 0.45 })
          : (dominantHues[0] || { hue: fallbackHue, weight: -1, s: 0.6, l: 0.45 });

        const bestHue = primaryPicked.hue;
        const maxWeight = primaryPicked.weight;
        const finalPrimaryHue = (((bestHue + (Number(params.primaryHueOffset) || 0)) % 360) + 360) % 360;

        const minSecWeight = Math.max(totalWeight * rule.minWeightRatio, maxWeight * params.secondaryMinWeightRatio);
        const contrastCandidates = salientHues.filter(
          item =>
            item.hue !== bestHue &&
            circularHueDistance(item.hue, bestHue) >= rule.secGap &&
            item.weight >= minSecWeight &&
            item.s >= 0.16 &&
            item.l >= 0.18 &&
            item.l <= 0.86
        );

        let secondaryPicked = null;
        if (!rule.forceNeutralSec && contrastCandidates.length) {
          secondaryPicked = pickByRank(params.secondaryColorRank, contrastCandidates, contrastCandidates[0]);
        } else if (!rule.forceNeutralSec && category === "highContrast" && salientHues.length) {
          const sameHueSalient = salientHues.filter(item => item.hue !== bestHue && item.s >= 0.25);
          secondaryPicked = sameHueSalient[0] || salientHues[0];
        }
        const hasValidSecondary = Boolean(secondaryPicked);
        const secondaryHue = hasValidSecondary ? secondaryPicked.hue : bestHue;
        const finalSecondaryHue = hasValidSecondary
          ? (((secondaryHue + (Number(params.secondaryHueOffset) || 0)) % 360) + 360) % 360
          : 0;

        const thirdPool = salientHues.filter(
          item =>
            item.hue !== bestHue &&
            circularHueDistance(item.hue, bestHue) >= rule.terGap &&
            (!hasValidSecondary || (item.hue !== secondaryHue && circularHueDistance(item.hue, secondaryHue) >= rule.terGap)) &&
            item.weight >= totalWeight * rule.minWeightRatio &&
            item.s >= 0.18 &&
            item.l >= 0.16 &&
            item.l <= 0.84
        );
        const hasValidTertiary = thirdPool.length > 0;
        const rankedCandidate = hasValidTertiary
          ? pickByRank(params.tertiaryColorRank || 1, thirdPool, thirdPool[0])
          : null;

        const priS = (params.primarySatBlend !== null && params.primarySatBlend !== undefined && Number.isFinite(Number(params.primarySatBlend)))
          ? Math.max(0, Math.min(1, Number(params.primarySatBlend)))
          : Math.max(0.08, Math.min(1, primaryPicked.s));
        const priL = clampLeadLightness(primaryPicked.l, finalPrimaryHue, priS, 0.45);

        const rawSecS = hasValidSecondary ? secondaryPicked.s : 0;
        const blendedSecS = (!hasValidSecondary || rawSecS < params.secondaryLowSatThreshold)
          ? 0
          : ((params.secondarySatBlend !== null && params.secondarySatBlend !== undefined && Number.isFinite(Number(params.secondarySatBlend)))
            ? Math.max(0, Math.min(1, Number(params.secondarySatBlend)))
            : Math.max(0.15, Math.min(1, rawSecS)));
        const secL = hasValidSecondary
          ? clampLeadLightness(secondaryPicked.l, finalSecondaryHue, blendedSecS, 0.50)
          : (darkNeutralWeight > 0 ? clampLeadLightness(darkNeutralL / darkNeutralWeight, 0, 0, 0.24) : 0.26);

        let finalTertiaryHue;
        let terS;
        let terL;
        const hasStrongDarkBg = darkNeutralWeight > totalWeight * 0.45 && !hasValidTertiary;
        const hasDominantWhite =
          params.includeLightBeige &&
          category === "highContrast" &&
          !hasValidTertiary &&
          lightNeutralWeight > size * 0.55 &&
          lightNeutralWeight > totalWeight * 0.22;

        if (hasValidTertiary) {
          finalTertiaryHue = (((rankedCandidate.hue + (Number(params.tertiaryHueOffset) || 0)) % 360) + 360) % 360;
          terS = (params.tertiarySatBlend !== null && params.tertiarySatBlend !== undefined && Number.isFinite(Number(params.tertiarySatBlend)))
            ? Math.max(0, Math.min(1, Number(params.tertiarySatBlend)))
            : Math.max(0.15, Math.min(1, rankedCandidate.s));
          terL = clampLeadLightness(rankedCandidate.l, finalTertiaryHue, terS, 0.48);
        } else if (category === "highContrast" && !hasValidTertiary) {
          const sameFamilyBin = dominantHues.find(
            item => circularHueDistance(item.hue, finalPrimaryHue) <= 20 && item.l < priL - 0.06
          );
          finalTertiaryHue = sameFamilyBin ? sameFamilyBin.hue : finalPrimaryHue;
          terS = Math.max(0.25, priS * 0.85);
          terL = Math.max(0.16, Math.min(0.34, priL * 0.65));
        } else if (hasValidSecondary) {
          const nearSecHue = (((finalSecondaryHue - 15 + (Number(params.tertiaryHueOffset) || 0)) % 360) + 360) % 360;
          finalTertiaryHue = nearSecHue;
          terS = (params.tertiarySatBlend !== null && params.tertiarySatBlend !== undefined && Number.isFinite(Number(params.tertiarySatBlend)))
            ? Math.max(0, Math.min(1, Number(params.tertiarySatBlend)))
            : Math.max(0.12, Math.min(0.85, blendedSecS * 0.72));
          terL = Math.max(0.16, Math.min(0.75, secL * 0.70));
        } else if (hasStrongDarkBg) {
          const avgDarkH = darkNeutralWeight > 0 ? Math.round(darkNeutralH / darkNeutralWeight) : 345;
          finalTertiaryHue = (((avgDarkH + (Number(params.tertiaryHueOffset) || 0)) % 360) + 360) % 360;
          terS = Math.max(0.08, Math.min(0.25, darkNeutralS / Math.max(1, darkNeutralWeight)));
          terL = Math.max(0.14, Math.min(0.26, (darkNeutralL / darkNeutralWeight) + 0.06));
        } else if (hasDominantWhite) {
          finalTertiaryHue = 0;
          terS = 0;
          terL = Math.min(0.86, Math.max(0.68, lightNeutralL / lightNeutralWeight));
        } else {
          finalTertiaryHue = (((finalPrimaryHue + 30 + (Number(params.tertiaryHueOffset) || 0)) % 360) + 360) % 360;
          terS = Math.max(0.15, priS * 0.75);
          terL = clampLeadLightness(priL * 0.85, finalTertiaryHue, terS, 0.45);
        }

        const mergedPalette = [];
        for (const item of [...dominantHues, ...salientHues]) {
          if (!mergedPalette.some(p => p.hue === item.hue)) {
            mergedPalette.push(item);
          }
          if (mergedPalette.length >= 10) break;
        }

        resolve({
          h: Number.isNaN(finalPrimaryHue) ? 141 : finalPrimaryHue,
          s: Number.isNaN(priS) ? 0.73 : priS,
          l: Number.isNaN(priL) ? 0.42 : priL,
          secondaryH: Number.isNaN(finalSecondaryHue) ? 202 : finalSecondaryHue,
          secondaryS: Number.isNaN(blendedSecS) ? 0.73 : blendedSecS,
          secondaryL: Number.isNaN(secL) ? 0.52 : secL,
          tertiaryH: Number.isNaN(finalTertiaryHue) ? 270 : finalTertiaryHue,
          tertiaryS: Number.isNaN(terS) ? 0.73 : terS,
          tertiaryL: Number.isNaN(terL) ? 0.54 : terL,
          category,
          palette: mergedPalette
        });
      } catch (e) {
        resolve(fallback);
      }
    };
    img.onerror = () => resolve(fallback);
    img.src = url;
  });
}

function applyHue(h, s = 0.73, l = 0.42) {
  const root = document.documentElement;
  const sat = s;
  const leadL = l;

  if (sat === 0) {
    const prmry1L = leadL;
    const prmry1Rgb = hslToRgb(0, 0, prmry1L);
    const prmry2Rgb = hslToRgb(0, 0, prmry1L * 0.68);
    root.style.setProperty("--prmry1", prmry1Rgb);
    root.style.setProperty("--prmry2", prmry2Rgb);
    root.style.setProperty("--prmry3", hslToRgb(0, 0, prmry1L * 0.44));
    root.style.setProperty("--prmry4", hslToRgb(0, 0, prmry1L * 0.24));
    root.style.setProperty("--line", hslToRgb(0, 0, 0.22));
    root.style.setProperty("--muted", hslToRgb(0, 0, 0.50));
    root.style.setProperty("--primary5", hslToRgb(0, 0, prmry1L * 0.12));
    refreshArtAuraColors({ prmry1: prmry1Rgb, prmry2: prmry2Rgb });
    return;
  }

  const prmry1L = leadL;
  const prmry1Rgb = hslToRgb(h, sat, prmry1L);
  const prmry2Rgb = hslToRgb(h, sat * 0.90, prmry1L * 0.68);
  root.style.setProperty("--prmry1", prmry1Rgb);
  root.style.setProperty("--prmry2", prmry2Rgb);
  root.style.setProperty("--prmry3", hslToRgb(h, sat * 0.80, prmry1L * 0.44));
  root.style.setProperty("--prmry4", hslToRgb(h, sat * 0.70, prmry1L * 0.24));
  root.style.setProperty("--line", hslToRgb(h, sat * 0.4, 0.13));
  root.style.setProperty("--muted", hslToRgb(h, sat * 0.55, 0.48));
  root.style.setProperty("--primary5", hslToRgb(h, sat * 0.60, prmry1L * 0.12));
  refreshArtAuraColors({ prmry1: prmry1Rgb, prmry2: prmry2Rgb });
}

function applySecondaryHue(h, s = 0.73, l = 0.52) {
  const root = document.documentElement;
  const sat = s;
  const leadL = l;

  if (sat === 0) {
    const scndry1Rgb = hslToRgb(0, 0, leadL);
    root.style.setProperty("--scndry1", scndry1Rgb);
    root.style.setProperty("--scndry2", hslToRgb(0, 0, leadL * 0.72));
    root.style.setProperty("--scndry3", hslToRgb(0, 0, leadL * 0.48));
    root.style.setProperty("--scndry4", hslToRgb(0, 0, leadL * 0.24));
    root.style.setProperty("--scndry5", hslToRgb(0, 0, leadL * 0.12));
    refreshArtAuraColors({ scndry1: scndry1Rgb });
    return;
  }

  const scndry1Rgb = hslToRgb(h, sat, leadL);
  root.style.setProperty("--scndry1", scndry1Rgb);
  root.style.setProperty("--scndry2", hslToRgb(h, sat * 0.90, leadL * 0.72));
  root.style.setProperty("--scndry3", hslToRgb(h, sat * 0.80, leadL * 0.48));
  root.style.setProperty("--scndry4", hslToRgb(h, sat * 0.70, leadL * 0.24));
  root.style.setProperty("--scndry5", hslToRgb(h, sat * 0.60, leadL * 0.12));
  refreshArtAuraColors({ scndry1: scndry1Rgb });
}

function applyTertiaryHue(h, s = 0.73, l = 0.54) {
  const root = document.documentElement;
  const sat = s;
  const leadL = l;

  if (sat === 0) {
    const trtry1Rgb = hslToRgb(0, 0, leadL);
    root.style.setProperty("--trtry1", trtry1Rgb);
    root.style.setProperty("--trtry2", hslToRgb(0, 0, leadL * 0.74));
    root.style.setProperty("--trtry3", hslToRgb(0, 0, leadL * 0.50));
    root.style.setProperty("--trtry4", hslToRgb(0, 0, leadL * 0.26));
    root.style.setProperty("--trtry5", hslToRgb(0, 0, leadL * 0.13));
    refreshArtAuraColors({ trtry1: trtry1Rgb });
    return;
  }

  const trtry1Rgb = hslToRgb(h, sat, leadL);
  root.style.setProperty("--trtry1", trtry1Rgb);
  root.style.setProperty("--trtry2", hslToRgb(h, sat * 0.90, leadL * 0.74));
  root.style.setProperty("--trtry3", hslToRgb(h, sat * 0.80, leadL * 0.50));
  root.style.setProperty("--trtry4", hslToRgb(h, sat * 0.70, leadL * 0.26));
  root.style.setProperty("--trtry5", hslToRgb(h, sat * 0.60, leadL * 0.13));
  refreshArtAuraColors({ trtry1: trtry1Rgb });
}

function createToolModalSurface({ id, title, hint, badgeText, accentVar = "var(--prmry1)", buttonVariant = "tertiary", maxWidth = "540px", onClose }) {
  const buttonClasses = {
    primary: "modalButtonPrimary",
    secondary: "modalButtonSecondary",
    tertiary: "modalButtonTertiary"
  };
  const closeClass = buttonClasses[buttonVariant] || buttonClasses.tertiary;

  const panel = document.createElement("div");
  panel.id = id;
  panel.className = "tool-panel";
  panel.style.cssText = `max-width:${maxWidth};background-color:var(--bg);background-image:radial-gradient(circle at var(--x-0) var(--y-0),var(--bg) var(--s-start-0),transparent var(--s-end-0)),radial-gradient(circle at var(--x-1) var(--y-1),var(--bg) var(--s-start-1),transparent var(--s-end-1)),radial-gradient(circle at var(--x-2) var(--y-2),var(--prmry3) var(--s-start-2),transparent var(--s-end-2)),radial-gradient(circle at var(--x-3) var(--y-3),var(--prmry3) var(--s-start-3),transparent var(--s-end-3)),radial-gradient(circle at var(--x-4) var(--y-4),var(--scndry2) var(--s-start-4),transparent var(--s-end-4)),radial-gradient(circle at var(--x-5) var(--y-5),var(--prmry3) var(--s-start-5),transparent var(--s-end-5)),radial-gradient(circle at var(--x-6) var(--y-6),var(--trtry2) var(--s-start-6),transparent var(--s-end-6)),radial-gradient(circle at var(--x-7) var(--y-7),var(--scndry2) var(--s-start-7),transparent var(--s-end-7)),radial-gradient(circle at var(--x-8) var(--y-8),var(--prmry3) var(--s-start-8),transparent var(--s-end-8)),radial-gradient(circle at var(--x-9) var(--y-9),var(--prmry4) var(--s-start-9),transparent var(--s-end-9));background-blend-mode:normal;background-attachment:fixed;border:0px solid color-mix(in srgb,${accentVar} 55%,var(--line));box-shadow:0 16px 40px rgba(0,0,0,0.65);position:relative;overflow:hidden;contain:none;`;

  const head = document.createElement("div");
  head.className = "tool-head";
  head.style.cssText = `padding-bottom:10px;border-bottom:1px solid color-mix(in srgb,${accentVar} 35%,var(--line));gap:10px;`;

  const titleWrap = document.createElement("div");
  titleWrap.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0;";

  const h3 = document.createElement("h3");
  h3.textContent = title;
  h3.style.cssText = "margin:0;font-size:15px;font-weight:800;letter-spacing:0.03em;color:var(--text);";
  titleWrap.appendChild(h3);

  if (badgeText) {
    const badge = document.createElement("span");
    badge.textContent = badgeText;
    const badgeClass = accentVar.includes("scndry")
      ? "badgeSecondary"
      : (accentVar.includes("trtry") ? "badgeTertiary" : "badgePrimary");
    badge.className = badgeClass;
    titleWrap.appendChild(badge);
  }

  const close = document.createElement("button");
  close.type = "button";
  close.className = `tool-close ${closeClass}`;
  close.style.cssText = "width:30px;height:30px;padding:0;display:inline-flex;align-items:center;justify-content:center;";
  close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  if (typeof onClose === "function") close.addEventListener("click", onClose);

  head.append(titleWrap, close);
  panel.appendChild(head);

  if (hint) {
    const hintEl = document.createElement("p");
    hintEl.className = "tool-hint";
    hintEl.textContent = hint;
    hintEl.style.cssText = "margin:0;font-size:12px;color:var(--scndry1);line-height:1.45;";
    panel.appendChild(hintEl);
  }

  return { panel, close };
}

function createToolOverlayShell(maxWidth = "540px", gradVar = "var(--backgroundGrad4)", accentVar = "var(--prmry1)") {
  const overlay = document.createElement("div");
  overlay.style.cssText = "position:fixed;inset:0;background:rgba(6,8,12,0.82);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;z-index:1000;padding:16px;";

  const box = document.createElement("div");
  box.className = "tool-panel";
  box.style.cssText = `margin:0;width:min(${maxWidth},92vw);max-height:88vh;overflow-y:auto;background:${gradVar},var(--surface);border:1px solid color-mix(in srgb,${accentVar} 55%,var(--line));box-shadow:0 20px 48px rgba(0,0,0,0.72);`;

  overlay.appendChild(box);
  return { overlay, box };
}

async function fetchWixAlbumColorOverride(key) {
  if (!key || !ALBUM_COLORS_URL || typeof getToken !== "function") return null;
  const token = await getToken();
  if (!token) return null;
  const res = await fetch(`${ALBUM_COLORS_URL}?accessToken=${encodeURIComponent(token)}`);
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  if (data.error || !Array.isArray(data.items)) return null;
  return data.items.find(item => item && item.albumKey === key) || null;
}

function buildFullColorParamsSnapshot({
  category = "auto",
  params = {},
  directHues = { primary: null, secondary: null, tertiary: null },
  lockedSlots = { primary: null, secondary: null, tertiary: null },
  customColors = ["#1db954", "#6e7882", "#8a94a6"],
  slotCustomAssignments = { primary: null, secondary: null, tertiary: null },
  theme = {}
} = {}) {
  const fullParams = {
    ...getHardcodedCoverColorParams(),
    primaryLightOffset: 0,
    secondaryLightOffset: 0,
    tertiaryLightOffset: 0,
    ...params,
    category,
    directHues: {
      primary: directHues.primary ?? null,
      secondary: directHues.secondary ?? null,
      tertiary: directHues.tertiary ?? null
    },
    lockedSlots: {
      primary: lockedSlots.primary ? { ...lockedSlots.primary } : null,
      secondary: lockedSlots.secondary ? { ...lockedSlots.secondary } : null,
      tertiary: lockedSlots.tertiary ? { ...lockedSlots.tertiary } : null
    },
    customColors: Array.isArray(customColors) && customColors.length === 3
      ? [...customColors]
      : ["#1db954", "#6e7882", "#8a94a6"],
    slotCustomAssignments: {
      primary: slotCustomAssignments.primary ?? null,
      secondary: slotCustomAssignments.secondary ?? null,
      tertiary: slotCustomAssignments.tertiary ?? null
    },
    theme: {
      hue: theme.hue ?? 141,
      sat: theme.sat ?? 0.73,
      adaptive: Boolean(theme.adaptive)
    }
  };
  return fullParams;
}

function albumOverrideKeyCandidates(track) {
  if (!track || typeof track !== "object") return [];
  const album = String(track.album || track.albumName || "").trim().toLowerCase();
  const firstArtist = String(track.artists || "").split(",")[0].trim().toLowerCase();
  const image = String(track.image || "").trim();
  const keys = [];
  if (firstArtist && album) keys.push(`${firstArtist}::${album}`);
  if (album) keys.push(album);
  if (image) keys.push(image);
  return [...new Set(keys.filter(Boolean))];
}

function findWixAlbumColorOverride(track) {
  if (!_wixAlbumColorOverrides || typeof _wixAlbumColorOverrides !== "object") return null;
  const candidates = albumOverrideKeyCandidates(track);
  for (const k of candidates) {
    if (_wixAlbumColorOverrides[k]) return _wixAlbumColorOverrides[k];
  }
  const targetAlbum = String((track && (track.album || track.albumName)) || "").trim().toLowerCase();
  if (!targetAlbum) return null;
  for (const [k, v] of Object.entries(_wixAlbumColorOverrides)) {
    if (k.endsWith("::" + targetAlbum) || k === targetAlbum) return v;
  }
  return null;
}

async function syncAlbumColorForTrack(track) {
  const candidates = albumOverrideKeyCandidates(track);
  const key = candidates[0] || (typeof albumOverrideKey === "function" ? albumOverrideKey(track) : "");
  if (!key) return null;
  const seq = ++_adaptiveColorSeq;

  const existingOverride = findWixAlbumColorOverride(track);
  if (existingOverride && localStorage.getItem("sp_adaptive_color") === "1" && track) {
    applyAdaptiveColor(track, seq);
  }

  let req = _wixAlbumColorInFlight.get(key);
  if (!req) {
    req = (async () => {
      for (const candidate of candidates) {
        const found = await fetchWixAlbumColorOverride(candidate);
        if (found) return { matchedKey: candidate, item: found };
      }
      return null;
    })().finally(() => {
      if (_wixAlbumColorInFlight.get(key) === req) {
        _wixAlbumColorInFlight.delete(key);
      }
    });
    _wixAlbumColorInFlight.set(key, req);
  }

  const result = await req;
  if (seq !== _adaptiveColorSeq) return null;

  const stillSameTrack = currentTrack && (
    (currentTrack.uri && track && currentTrack.uri === track.uri) ||
    albumOverrideKeyCandidates(currentTrack).some(k => candidates.includes(k))
  );
  if (!stillSameTrack) return null;

  if (!result || !result.item) {
    if (!existingOverride && localStorage.getItem("sp_adaptive_color") === "1" && track) {
      applyAdaptiveColor(track, seq);
    }
    return existingOverride || null;
  }

  const normalized = normalizeAlbumColorOverride(result.item, result.item.updatedAt);
  _wixAlbumColorOverrides[result.matchedKey] = normalized;
  if (result.matchedKey !== key) {
    _wixAlbumColorOverrides[key] = normalized;
  }
  if (localStorage.getItem("sp_adaptive_color") === "1" && track) {
    applyAdaptiveColor(track, seq);
  }
  return normalized;
}

async function clearAlbumColorOverrideEverywhere(track) {
  const key = typeof albumOverrideKey === "function" ? albumOverrideKey(track) : "";
  if (!key) return;
  delete _wixAlbumColorOverrides[key];
  if (typeof writeAlbumColorOverride === "function") {
    writeAlbumColorOverride(track, null);
  }
  if (typeof deleteWixAlbumColorOverride === "function") {
    try {
      await deleteWixAlbumColorOverride(key);
      return;
    } catch (_) {}
  }
  if (typeof saveWixAlbumColorOverride === "function") {
    try {
      await saveWixAlbumColorOverride(key, null);
    } catch (_) {}
  }
}

function openColorTool() {
  const existingModal = document.getElementById("color-tool-modal");
  if (existingModal) {
    existingModal.remove();
    syncActiveToolTile(null);
    return;
  }
  const existingPanel = document.getElementById("tool-panel");
  if (existingPanel && existingPanel.dataset.tool === "color") {
    closeToolPanel(false);
    return;
  }
  if (existingPanel) existingPanel.remove();

  let prevHue = localStorage.getItem("sp_theme_hue") !== null ? Number(localStorage.getItem("sp_theme_hue")) : 141;
  let prevSat = localStorage.getItem("sp_theme_sat") !== null ? Number(localStorage.getItem("sp_theme_sat")) : 0.73;
  let prevAdaptive = localStorage.getItem("sp_adaptive_color") === "1";
  const defaultCoverParams = {
    ...getHardcodedCoverColorParams(),
    primaryLightOffset: 0,
    secondaryLightOffset: 0,
    tertiaryLightOffset: 0
  };
  const activeTrack = typeof currentTrack !== "undefined" ? currentTrack : null;
  let prevAlbumOverride = typeof getAlbumColorOverride === "function" ? getAlbumColorOverride(activeTrack) : null;
  const prevPack = prevAlbumOverride && prevAlbumOverride.params && typeof prevAlbumOverride.params === "object"
    ? prevAlbumOverride.params
    : {};

  let currentHue = prevHue;
  let currentSat = prevSat;
  let adaptiveActive = prevAdaptive;
  let activeSlot = "secondary";
  let mobileTab = "palette";
  let categoryOverride = (prevAlbumOverride && prevAlbumOverride.category) || prevPack.category || "auto";
  let coverParams = {
    ...defaultCoverParams,
    ...prevPack
  };
  let directSlotHues = {
    primary: (prevAlbumOverride && prevAlbumOverride.directHues && prevAlbumOverride.directHues.primary) ?? (prevPack.directHues && prevPack.directHues.primary) ?? null,
    secondary: (prevAlbumOverride && prevAlbumOverride.directHues && prevAlbumOverride.directHues.secondary) ?? (prevPack.directHues && prevPack.directHues.secondary) ?? null,
    tertiary: (prevAlbumOverride && prevAlbumOverride.directHues && prevAlbumOverride.directHues.tertiary) ?? (prevPack.directHues && prevPack.directHues.tertiary) ?? null
  };
  let lockedSlots = {
    primary: (prevAlbumOverride && prevAlbumOverride.lockedSlots && prevAlbumOverride.lockedSlots.primary) || (prevPack.lockedSlots && prevPack.lockedSlots.primary) || null,
    secondary: (prevAlbumOverride && prevAlbumOverride.lockedSlots && prevAlbumOverride.lockedSlots.secondary) || (prevPack.lockedSlots && prevPack.lockedSlots.secondary) || null,
    tertiary: (prevAlbumOverride && prevAlbumOverride.lockedSlots && prevAlbumOverride.lockedSlots.tertiary) || (prevPack.lockedSlots && prevPack.lockedSlots.tertiary) || null
  };
  const rawCustom = (Array.isArray(prevAlbumOverride && prevAlbumOverride.customColors) && prevAlbumOverride.customColors.length === 3)
    ? prevAlbumOverride.customColors
    : (Array.isArray(prevPack.customColors) && prevPack.customColors.length === 3 ? prevPack.customColors : ["#1db954", "#6e7882", "#8a94a6"]);
  let customColors = [...rawCustom];
  let slotCustomAssignments = {
    primary: (prevAlbumOverride && prevAlbumOverride.slotCustomAssignments && prevAlbumOverride.slotCustomAssignments.primary) ?? (prevPack.slotCustomAssignments && prevPack.slotCustomAssignments.primary) ?? null,
    secondary: (prevAlbumOverride && prevAlbumOverride.slotCustomAssignments && prevAlbumOverride.slotCustomAssignments.secondary) ?? (prevPack.slotCustomAssignments && prevPack.slotCustomAssignments.secondary) ?? null,
    tertiary: (prevAlbumOverride && prevAlbumOverride.slotCustomAssignments && prevAlbumOverride.slotCustomAssignments.tertiary) ?? (prevPack.slotCustomAssignments && prevPack.slotCustomAssignments.tertiary) ?? null
  };
  let lastComputedSlots = { primary: null, secondary: null, tertiary: null };
  let lastSeenTrackKey = activeTrack ? (activeTrack.uri || activeTrack.image || "") : "";
  let initialPreviewApplied = false;
  let sessionOverrideCleared = false;
  let previewSeq = 0;

  const getDirectHueValue = entry => {
    if (entry === null || entry === undefined) return null;
    if (typeof entry === "object" && typeof entry.h === "number") return entry.h;
    return Number.isFinite(Number(entry)) ? Number(entry) : null;
  };

  const buildFullSnapshot = () => buildFullColorParamsSnapshot({
    category: categoryOverride,
    params: coverParams,
    directHues: directSlotHues,
    lockedSlots,
    customColors,
    slotCustomAssignments,
    theme: { hue: currentHue, sat: currentSat, adaptive: adaptiveActive }
  });

  const hydrateFromState = (sourceObj) => {
    const src = sourceObj && typeof sourceObj === "object" ? sourceObj : {};
    const p = src.params && typeof src.params === "object" ? src.params : src;
    categoryOverride = src.category || p.category || "auto";
    coverParams = { ...defaultCoverParams, ...p };
    const dh = src.directHues || p.directHues || {};
    directSlotHues = {
      primary: dh.primary ?? null,
      secondary: dh.secondary ?? null,
      tertiary: dh.tertiary ?? null
    };
    const ls = src.lockedSlots || p.lockedSlots || {};
    lockedSlots = {
      primary: ls.primary || null,
      secondary: ls.secondary || null,
      tertiary: ls.tertiary || null
    };
    const cc = Array.isArray(src.customColors) && src.customColors.length === 3
      ? src.customColors
      : (Array.isArray(p.customColors) && p.customColors.length === 3 ? p.customColors : ["#1db954", "#6e7882", "#8a94a6"]);
    customColors = [...cc];
    const sa = src.slotCustomAssignments || p.slotCustomAssignments || {};
    slotCustomAssignments = {
      primary: sa.primary ?? null,
      secondary: sa.secondary ?? null,
      tertiary: sa.tertiary ?? null
    };
  };

  const isMobile = () => window.matchMedia("(max-width: 640px)").matches;
  const isLightNeutral = item => {
    if (!item) return false;
    const s = Number(item.s) || 0;
    const l = Number(item.l) || 0;
    return (l > 0.90 && s < 0.22) || (l > 0.95 && s < 0.35) || s < 0.08;
  };
  const isBorderWhite = () => false;

  const sanitizePaletteForCategory = (palette, cat) => {
    const list = Array.isArray(palette) ? palette : [];
    if (cat === "monochrome") return list;
    if (cat === "bordered") {
      const nonWhite = list.filter(item => !isBorderWhite(item));
      return nonWhite.length ? nonWhite : list;
    }
    const chromatic = list.filter(item => !isLightNeutral(item));
    return chromatic.length ? chromatic : list;
  };

  const sanitizeResultForCategory = (res, palette, cat) => {
    if (!res || cat === "monochrome") return res;
    const effectiveCat = cat === "auto" ? (res.category || "analogous") : cat;
    if (effectiveCat === "monochrome") return res;
    const pool = sanitizePaletteForCategory(palette, effectiveCat);
    if (!pool.length) return res;

    const pickSlot = (h, s, l, idx) => {
      const bad = effectiveCat === "bordered" ? isBorderWhite({ s, l }) : isLightNeutral({ s, l });
      if (!bad) return { h, s, l };
      const cand = pool[idx % pool.length] || pool[0];
      return {
        h: cand.hue,
        s: Math.max(0.18, cand.s || 0.5),
        l: Math.min(0.86, Math.max(0.16, cand.l || 0.5))
      };
    };

    const p = pickSlot(res.h, res.s, res.l, 0);
    const secBad = effectiveCat === "bordered"
      ? isBorderWhite({ s: res.secondaryS, l: res.secondaryL })
      : isLightNeutral({ s: res.secondaryS, l: res.secondaryL });
    const s = secBad
      ? (() => {
          const alt = pool.find(item => circularHueDistance(item.hue, p.h) >= 25) || pool[1] || pool[0];
          return {
            h: alt.hue,
            s: Math.max(0.18, alt.s || 0.5),
            l: Math.min(0.86, Math.max(0.16, alt.l || 0.5))
          };
        })()
      : { h: res.secondaryH, s: res.secondaryS, l: res.secondaryL };

    const terBad = effectiveCat === "bordered"
      ? isBorderWhite({ s: res.tertiaryS, l: res.tertiaryL })
      : isLightNeutral({ s: res.tertiaryS, l: res.tertiaryL });
    const t = terBad
      ? (() => {
          const alt = pool.find(item => circularHueDistance(item.hue, p.h) >= 20 && circularHueDistance(item.hue, s.h) >= 20) || pool[2] || pool[0];
          return {
            h: alt.hue,
            s: Math.max(0.18, alt.s || 0.5),
            l: Math.min(0.86, Math.max(0.16, alt.l || 0.5))
          };
        })()
      : { h: res.tertiaryH, s: res.tertiaryS, l: res.tertiaryL };

    return {
      ...res,
      h: p.h, s: p.s, l: p.l,
      secondaryH: s.h, secondaryS: s.s, secondaryL: s.l,
      tertiaryH: t.h, tertiaryS: t.s, tertiaryL: t.l,
      palette: pool
    };
  };

  const expandPaletteToTen = (palette, res) => {
    const base = Array.isArray(palette) ? [...palette] : [];
    const seeds = [
      res && { hue: res.h, s: res.s, l: res.l },
      res && { hue: res.secondaryH, s: res.secondaryS, l: res.secondaryL },
      res && { hue: res.tertiaryH, s: res.tertiaryS, l: res.tertiaryL }
    ].filter(Boolean);
    for (const s of seeds) {
      if (base.length >= 10) break;
      if (!base.some(b => circularHueDistance(b.hue, s.hue) < 12)) {
        base.push({ hue: s.hue, s: s.s, l: s.l, rgb: hslToRgb(s.hue, Math.max(0, s.s || 0.6), Math.max(0.06, Math.min(0.94, s.l || 0.5))) });
      }
    }
    const sources = base.length ? base : seeds;
    let i = 0;
    while (base.length < 10 && sources.length) {
      const ref = sources[i % sources.length];
      const deltaL = (i % 2 === 0 ? 1 : -1) * (0.08 + Math.floor(i / 2) * 0.06);
      const nextL = Math.max(0.08, Math.min(0.92, (ref.l || 0.5) + deltaL));
      const nextS = Math.max(0, Math.min(1, ref.s || 0.5));
      base.push({ hue: ref.hue, s: nextS, l: nextL, rgb: hslToRgb(ref.hue, nextS, nextL) });
      i++;
    }
    return base.slice(0, 10);
  };

  const makeStepperSlider = (labelText, min, max, step, initialVal, resetVal, onChange) => {
    const wrap = document.createElement("label");
    wrap.className = "tool-label";
    wrap.style.cssText = "margin:0;display:flex;flex-direction:column;gap:3px;font-size:11px;";
    const topLine = document.createElement("div");
    topLine.style.cssText = "display:flex;justify-content:space-between;font-family:monospace;";
    const nameSpan = document.createElement("span");
    nameSpan.textContent = labelText;
    const valSpan = document.createElement("span");
    valSpan.style.color = "var(--prmry1)";
    valSpan.textContent = initialVal === null || initialVal === undefined ? "AUTO" : String(initialVal);
    const row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;gap:5px;";
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(initialVal === null || initialVal === undefined ? (resetVal ?? min) : initialVal);
    input.style.cssText = "flex:1;min-width:0;cursor:pointer;";
    const minusBtn = document.createElement("button");
    minusBtn.type = "button";
    minusBtn.className = "modalButtonTertiary";
    minusBtn.textContent = "-";
    minusBtn.style.cssText = "width:24px;height:24px;padding:0;font-family:monospace;font-weight:700;flex-shrink:0;";
    const eqBtn = document.createElement("button");
    eqBtn.type = "button";
    eqBtn.className = "modalButtonTertiary";
    eqBtn.textContent = "=";
    eqBtn.title = "Reset to default";
    eqBtn.style.cssText = "width:24px;height:24px;padding:0;font-family:monospace;font-weight:700;flex-shrink:0;";
    const plusBtn = document.createElement("button");
    plusBtn.type = "button";
    plusBtn.className = "modalButtonTertiary";
    plusBtn.textContent = "+";
    plusBtn.style.cssText = "width:24px;height:24px;padding:0;font-family:monospace;font-weight:700;flex-shrink:0;";
    const stepBy = delta => {
      const prec = String(step).includes(".") ? String(step).split(".")[1].length : 0;
      const next = Math.max(Number(min), Math.min(Number(max), Number((Number(input.value) + delta).toFixed(prec))));
      input.value = String(next);
      onChange(next);
    };
    input.addEventListener("input", () => onChange(Number(input.value)));
    minusBtn.addEventListener("click", () => stepBy(-Number(step)));
    eqBtn.addEventListener("click", () => {
      if (resetVal === null) {
        input.value = String((Number(min) + Number(max)) / 2);
        onChange(null);
        return;
      }
      const target = resetVal === undefined ? 0 : resetVal;
      input.value = String(target);
      onChange(Number(target));
    });
    plusBtn.addEventListener("click", () => stepBy(Number(step)));
    topLine.append(nameSpan, valSpan);
    row.append(input, minusBtn, eqBtn, plusBtn);
    wrap.append(topLine, row);
    return { wrap, input, valSpan };
  };

  const restoreDefaultSecondary = () => {
    const root = document.documentElement;
    root.style.setProperty("--scndry1", "rgb(155, 165, 175)");
    root.style.setProperty("--scndry2", "rgb(110, 120, 130)");
    root.style.setProperty("--scndry3", "rgb(70, 78, 86)");
    root.style.setProperty("--scndry4", "rgb(22, 26, 30)");
    root.style.setProperty("--scndry5", "rgb(11, 13, 15)");
  };

  const getCoverUrl = () => {
    if (currentTrack && currentTrack.image) return currentTrack.image;
    const recents = typeof recentList === "function" ? recentList() : [];
    return (recents.length && recents[0].image) || null;
  };

  const parseHexHsl = hex => {
    if (!hex || typeof hex !== "string" || !hex.startsWith("#") || hex.length < 7) return null;
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    return rgbToHslNormalized(r, g, b);
  };

  const { overlay, box: panel } = createToolOverlayShell("620px", "var(--backgroundGrad4)", "var(--prmry1)");
  overlay.id = "color-tool-modal";
  overlay.style.background = "transparent";
  overlay.style.backdropFilter = "none";
  overlay.style.pointerEvents = "none";
  overlay.style.alignItems = "flex-start";
  overlay.style.justifyContent = "flex-end";
  overlay.style.padding = "18px";
  panel.id = "tool-panel";
  panel.dataset.tool = "color";
  panel.style.pointerEvents = "auto";
  panel.style.maxWidth = "560px";
  panel.style.width = "min(560px, 94vw)";
  panel.style.maxHeight = "92vh";
  panel.style.backgroundColor = "rgba(10, 13, 18, 0.80)";
  panel.style.backgroundImage = "linear-gradient(rgba(10, 13, 18, 0.68), rgba(10, 13, 18, 0.82)), var(--backgroundGrad4)";
  panel.style.boxShadow = "none";

  const head = document.createElement("div");
  head.className = "tool-head";
  head.style.cssText = "position:sticky;top:0;z-index:20;background:rgba(10, 13, 18, 0.96);padding-bottom:10px;border-bottom:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));gap:10px;";
  const titleWrap = document.createElement("div");
  titleWrap.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0;";
  const h3 = document.createElement("h3");
  h3.textContent = "Color Theme";
  h3.style.cssText = "margin:0;font-size:15px;font-weight:800;letter-spacing:0.03em;color:var(--text);";
  titleWrap.append(h3);
  const headRight = document.createElement("div");
  headRight.style.cssText = "display:flex;align-items:center;gap:6px;";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "tool-close modalButtonTertiary";
  close.style.cssText = "width:30px;height:30px;padding:0;display:inline-flex;align-items:center;justify-content:center;";
  close.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  headRight.append(close);
  head.append(titleWrap, headRight);
  panel.appendChild(head);

  const trackWatchTimer = setInterval(async () => {
    if (!overlay.isConnected) {
      clearInterval(trackWatchTimer);
      return;
    }
    const nextKey = currentTrack ? (currentTrack.uri || currentTrack.image || "") : "";
    if (nextKey !== lastSeenTrackKey) {
      lastSeenTrackKey = nextKey;
      sessionOverrideCleared = false;
      await syncAlbumColorForTrack(currentTrack);
      const nextOv = typeof getAlbumColorOverride === "function" ? getAlbumColorOverride(currentTrack) : null;
      hydrateFromState(nextOv || {});
      paintScopeRow();
      for (const [k, obj] of Object.entries(paramInputs)) {
        const val = coverParams[k];
        obj.input.value = String(val === null || val === undefined ? 0.5 : val);
        obj.valSpan.textContent = val === null || val === undefined ? "AUTO" : String(val);
      }
      paintBeigeBtn();
      paintLockBtn();
      paintCustomColorsRow();
      syncAlbumLabel();
      syncCoverLivePreview();
    }
  }, 400);

  const cleanupAndClose = () => {
    clearInterval(trackWatchTimer);
    window.removeEventListener("resize", applyResponsiveLayout);
    overlay.remove();
    syncActiveToolTile(null);
  };

  const revertPreview = () => {
    const liveTrack = typeof currentTrack !== "undefined" ? currentTrack : activeTrack;
    const liveKey = liveTrack ? (liveTrack.uri || liveTrack.image || "") : "";
    const sameTrackAsOpen = liveKey === lastSeenTrackKey;
    if (sameTrackAsOpen && liveTrack && typeof writeAlbumColorOverride === "function" && prevAlbumOverride) {
      writeAlbumColorOverride(liveTrack, prevAlbumOverride, false);
    }
    if (prevAdaptive && sameTrackAsOpen) {
      localStorage.setItem("sp_adaptive_color", "1");
      if (liveTrack) {
        applyAdaptiveColor(liveTrack);
      } else {
        const imgUrl = getCoverUrl();
        if (imgUrl) {
          extractHueFromImageUrl(imgUrl, prevAlbumOverride && prevAlbumOverride.params ? prevAlbumOverride.params : null).then(res => {
            applyHue(res.h, res.s, res.l);
            applySecondaryHue(res.secondaryH, res.secondaryS, res.secondaryL);
            applyTertiaryHue(res.tertiaryH, res.tertiaryS, res.tertiaryL);
          });
        }
      }
    } else {
      localStorage.setItem("sp_adaptive_color", "0");
      applyHue(prevHue, prevSat);
      restoreDefaultSecondary();
      restoreDefaultTertiary();
    }
    cleanupAndClose();
  };

  close.addEventListener("click", revertPreview);

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = "Adjust the theme hue and saturation live or enable adaptive color based on the current track cover.";
  panel.appendChild(hint);

  const mobileTabs = document.createElement("div");
  mobileTabs.className = "mobile-tab-bar";
  const mobileMain = document.createElement("div");
  mobileMain.style.cssText = "display:flex;flex-direction:column;gap:8px;";

  const tabDefs = [
    ["adaptive", "Adaptive"],
    ["palette", "Palette"],
    ["sliders", "Sliders"]
  ];
  const mobileTabBtns = {};
  const renderMobileMain = () => {
    const mobile = isMobile();
    mobileTabs.style.display = mobile ? "grid" : "none";
    hint.style.display = mobile ? "none" : "";
    head.style.position = "sticky";
    head.style.top = "0";
    head.style.zIndex = "20";
    head.style.background = mobile ? "rgba(10, 13, 18, 0.98)" : "rgba(10, 13, 18, 0.96)";
    if (mobile) {
      mobileTabs.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:6px;position:sticky;top:40px;z-index:19;background:rgba(10, 13, 18, 0.98);padding:4px 0;";
    } else {
      mobileTabs.style.position = "";
      mobileTabs.style.top = "";
      mobileTabs.style.zIndex = "";
      mobileTabs.style.background = "";
      mobileTabs.style.padding = "";
    }
    if (typeof confirmBtn !== "undefined" && typeof resetBtn !== "undefined" && typeof syncBtn !== "undefined") {
      if (mobile) {
        if (syncBtn.parentElement !== headRight) headRight.insertBefore(syncBtn, close);
        if (confirmBtn.parentElement !== headRight || confirmBtn.nextSibling !== close) headRight.insertBefore(confirmBtn, close);
        syncBtn.style.display = "inline-flex";
        syncBtn.style.padding = "5px 8px";
        syncBtn.style.fontSize = "11px";
        confirmBtn.style.padding = "5px 9px";
        confirmBtn.style.fontSize = "11px";
      } else {
        if (syncBtn.parentElement !== actions) actions.insertBefore(syncBtn, rightActions);
        if (confirmBtn.parentElement !== rightActions) rightActions.appendChild(confirmBtn);
        syncBtn.style.display = "";
        syncBtn.style.padding = "";
        syncBtn.style.fontSize = "";
        confirmBtn.style.padding = "";
        confirmBtn.style.fontSize = "";
      }
    }
    if (!mobile) {
      overlay.style.alignItems = "flex-start";
      overlay.style.justifyContent = "flex-end";
      overlay.style.padding = "18px";
      panel.style.width = "min(560px, 94vw)";
      panel.style.maxHeight = "92vh";
      panel.style.borderRadius = "";
      panel.append(adaptiveRow, selectorBox, sliderWrap.wrap, satWrap.wrap);
      return;
    }
    overlay.style.alignItems = "flex-end";
    overlay.style.justifyContent = "center";
    overlay.style.padding = "8px";
    panel.style.width = "100%";
    panel.style.maxWidth = "100%";
    panel.style.maxHeight = "44vh";
    mobileMain.innerHTML = "";
    if (mobileTab === "adaptive") {
      mobileMain.append(adaptiveRow, albumBar);
    } else if (mobileTab === "palette") {
      mobileMain.append(slotTabs, previewStrip, palettePickerWrap);
    } else {
      mobileMain.append(controlsHost, sliderWrap.wrap, satWrap.wrap, pasteRow, copyRow);
    }
    for (const [id, btn] of Object.entries(mobileTabBtns)) {
      btn.classList.toggle("active", id === mobileTab);
    }
  };

  for (const [id, label] of tabDefs) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mobile-tab-btn";
    btn.textContent = label;
    btn.addEventListener("click", () => {
      mobileTab = id;
      renderMobileMain();
    });
    mobileTabBtns[id] = btn;
    mobileTabs.appendChild(btn);
  }
  panel.append(mobileTabs, mobileMain);

  const adaptiveRow = document.createElement("div");
  adaptiveRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:9px 12px;background:var(--btnGradprimaryON);border:1px solid color-mix(in srgb,var(--prmry1) 40%,var(--line));border-radius:var(--r-sm);";
  const adaptiveLabel = document.createElement("span");
  adaptiveLabel.textContent = "Adaptive Color";
  adaptiveLabel.style.cssText = "font-size:13px;font-weight:700;color:var(--text);";
  const adaptiveToggle = document.createElement("button");
  adaptiveToggle.type = "button";
  adaptiveToggle.className = "modalButtonPrimary" + (adaptiveActive ? " modalButtonPrimaryactive" : "");
  adaptiveToggle.innerHTML = adaptiveActive ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>' : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';

  const selectorBox = document.createElement("div");
  selectorBox.style.cssText = "display:flex;flex-direction:column;gap:8px;padding:11px 12px;background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--scndry1) 35%,var(--line));border-radius:var(--r-sm);";

  const albumBar = document.createElement("div");
  albumBar.className = "album-scope-bar";
  const albumTop = document.createElement("div");
  albumTop.className = "album-scope-top";
  const albumInfo = document.createElement("span");
  albumInfo.className = "album-scope-label";
  const syncAlbumLabel = () => {
    const key = typeof albumOverrideKey === "function" ? albumOverrideKey(currentTrack) : "";
    albumInfo.textContent = key ? `Album scope: ${key}` : "Album scope: global";
    albumInfo.title = albumInfo.textContent;
  };
  syncAlbumLabel();

  const clearAlbumBtn = document.createElement("button");
  clearAlbumBtn.type = "button";
  clearAlbumBtn.className = "modalButtonTertiary album-scope-clear";
  clearAlbumBtn.textContent = "Clear Album";
  clearAlbumBtn.addEventListener("click", async () => {
    sessionOverrideCleared = true;
    await clearAlbumColorOverrideEverywhere(currentTrack);
    hydrateFromState({ category: "auto", params: defaultCoverParams });
    paintScopeRow();
    for (const [k, obj] of Object.entries(paramInputs)) {
      const defVal = defaultCoverParams[k];
      obj.input.value = String(defVal === null || defVal === undefined ? 0.5 : defVal);
      obj.valSpan.textContent = defVal === null || defVal === undefined ? "AUTO" : String(defVal);
    }
    paintBeigeBtn();
    paintLockBtn();
    paintCustomColorsRow();
    syncCoverLivePreview();
    if (typeof setFeedback === "function") setFeedback("Cleared album color override", false);
  });
  albumTop.append(albumInfo, clearAlbumBtn);

  const scopeRow = document.createElement("div");
  scopeRow.className = "album-scope-row";
  const scopeDefs = [
    ["auto", "Auto"],
    ["analogous", "Analogous"],
    ["highContrast", "High Contrast"],
    ["bordered", "Border"],
    ["monochrome", "Monochrome"]
  ];
  const scopeBtns = {};
  const paintScopeRow = () => {
    for (const [val, btn] of Object.entries(scopeBtns)) {
      btn.classList.toggle("active", categoryOverride === val);
    }
  };
  for (const [val, label] of scopeDefs) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `album-scope-btn scope-${val}`;
    btn.dataset.scope = val;
    btn.title = label;
    const visual = document.createElement("span");
    visual.className = "album-scope-visual";
    const text = document.createElement("span");
    text.className = "album-scope-text";
    text.textContent = label;
    btn.append(visual, text);
    btn.addEventListener("click", () => {
      categoryOverride = val;
      directSlotHues = { primary: null, secondary: null, tertiary: null };
      lockedSlots = { primary: null, secondary: null, tertiary: null };
      slotCustomAssignments = { primary: null, secondary: null, tertiary: null };
      coverParams = { ...defaultCoverParams };
      if (val === "monochrome") {
        coverParams.primarySatBlend = 0;
        coverParams.secondarySatBlend = 0;
        coverParams.tertiarySatBlend = 0;
      }
      for (const [k, obj] of Object.entries(paramInputs)) {
        const defVal = coverParams[k];
        obj.input.value = String(defVal === null || defVal === undefined ? 0.5 : defVal);
        obj.valSpan.textContent = defVal === null || defVal === undefined ? "AUTO" : String(defVal);
      }
      paintBeigeBtn();
      paintLockBtn();
      paintCustomColorsRow();
      paintScopeRow();
      syncCoverLivePreview();
    });
    scopeBtns[val] = btn;
    scopeRow.appendChild(btn);
  }
  paintScopeRow();

  const paintScopeButtonSwatches = async imgUrl => {
    const resolveForCat = async cat => {
      const rawRes = await extractHueFromImageUrl(imgUrl, { ...defaultCoverParams, categoryOverride: cat });
      const detectedCat = cat === "auto" ? (rawRes.category || "analogous") : cat;
      const r = sanitizeResultForCategory(rawRes, rawRes.palette, detectedCat);
      return {
        cat: detectedCat,
        p: hslToRgb(r.h, Math.max(0, r.s), Math.max(0.05, Math.min(0.95, r.l))),
        s: hslToRgb(r.secondaryH, Math.max(0, r.secondaryS), Math.max(0.05, Math.min(0.95, r.secondaryL))),
        t: hslToRgb(r.tertiaryH, Math.max(0, r.tertiaryS), Math.max(0.05, Math.min(0.98, r.tertiaryL)))
      };
    };
    const applyVisualStyle = (btn, colors) => {
      const v = btn && btn.querySelector(".album-scope-visual");
      if (!v || !colors) return;
      v.style.boxShadow = "none";
      if (colors.cat === "bordered") {
        v.style.background = colors.p;
        v.style.boxShadow = `inset 0 0 0 2px ${colors.s}`;
      } else if (colors.cat === "highContrast") {
        v.style.background = `linear-gradient(90deg, ${colors.p} 0 48%, ${colors.t} 52% 100%)`;
      } else if (colors.cat === "monochrome") {
        v.style.background = `linear-gradient(90deg, ${colors.t}, ${colors.s}, ${colors.p})`;
      } else {
        v.style.background = `linear-gradient(90deg, ${colors.p}, ${colors.s}, ${colors.t})`;
      }
    };
    const [autoC, anaC, hcC, brdC, monoC] = await Promise.all([
      resolveForCat("auto"),
      resolveForCat("analogous"),
      resolveForCat("highContrast"),
      resolveForCat("bordered"),
      resolveForCat("monochrome")
    ]);
    const mapByCat = {
      analogous: anaC,
      highContrast: hcC,
      bordered: brdC,
      monochrome: monoC
    };
    const autoMatch = mapByCat[autoC.cat] || anaC;
    applyVisualStyle(scopeBtns.auto, autoMatch);
    applyVisualStyle(scopeBtns.analogous, anaC);
    applyVisualStyle(scopeBtns.highContrast, hcC);
    applyVisualStyle(scopeBtns.bordered, brdC);
    applyVisualStyle(scopeBtns.monochrome, monoC);
  };

  albumBar.append(albumTop, scopeRow);

  const slotTabs = document.createElement("div");
  slotTabs.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:6px;";
  const priTab = document.createElement("button");
  priTab.type = "button";
  priTab.textContent = "Primary";
  const secTab = document.createElement("button");
  secTab.type = "button";
  secTab.textContent = "Secondary";
  const terTab = document.createElement("button");
  terTab.type = "button";
  terTab.textContent = "Tertiary";

  const previewStrip = document.createElement("div");
  previewStrip.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:6px;align-items:stretch;";

  const makeSwatch = (titleText, borderVar) => {
    const card = document.createElement("div");
    card.style.cssText = `display:flex;flex-direction:column;gap:4px;padding:6px;background:var(--surface-2);border:1px solid color-mix(in srgb,${borderVar} 45%,var(--line));border-radius:var(--r-sm);font-family:monospace;font-size:10px;`;
    const chip = document.createElement("div");
    chip.style.cssText = "height:22px;border-radius:4px;border:1px solid var(--line);";
    const title = document.createElement("span");
    title.textContent = titleText;
    title.style.cssText = `color:${borderVar};font-weight:700;`;
    const val = document.createElement("span");
    val.style.cssText = "color:var(--text);word-break:break-all;";
    card.append(chip, title, val);
    return { card, chip, val };
  };

  const priSwatch = makeSwatch("PRIMARY", "var(--prmry1)");
  const secSwatch = makeSwatch("SECONDARY", "var(--scndry1)");
  const terSwatch = makeSwatch("TERTIARY", "var(--trtry1)");
  previewStrip.append(priSwatch.card, secSwatch.card, terSwatch.card);

  const palettePickerWrap = document.createElement("div");
  palettePickerWrap.style.cssText = "display:flex;flex-direction:column;gap:6px;";
  const paletteLabel = document.createElement("span");
  paletteLabel.style.cssText = "font-size:11px;font-weight:600;color:var(--muted);font-family:monospace;";
  const paletteRow = document.createElement("div");
  paletteRow.style.cssText = "display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;";

  const customColorRow = document.createElement("div");
  customColorRow.style.cssText = "display:flex;flex-direction:column;gap:6px;padding:6px 8px;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-sm);font-family:monospace;font-size:11px;";
  const customTop = document.createElement("div");
  customTop.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";
  const customColorLabel = document.createElement("span");
  customColorLabel.style.color = "var(--text)";
  const lockSlotBtn = document.createElement("button");
  lockSlotBtn.type = "button";
  lockSlotBtn.style.cssText = "padding:3px 7px;font-size:10px;font-family:monospace;font-weight:700;border-radius:4px;border:1px solid rgba(255,255,255,0.25);cursor:pointer;";
  const paintLockBtn = () => {
    const isLocked = Boolean(lockedSlots[activeSlot] && typeof lockedSlots[activeSlot].h === "number");
    lockSlotBtn.textContent = isLocked ? "LOCKED" : "Lock";
    lockSlotBtn.style.background = isLocked ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.5)";
    lockSlotBtn.style.color = isLocked ? "#0b0d0f" : "#ffffff";
  };
  lockSlotBtn.addEventListener("click", () => {
    if (lockedSlots[activeSlot] && typeof lockedSlots[activeSlot].h === "number") {
      lockedSlots[activeSlot] = null;
    } else if (lastComputedSlots[activeSlot]) {
      lockedSlots[activeSlot] = { ...lastComputedSlots[activeSlot] };
    }
    paintLockBtn();
    syncCoverLivePreview();
  });
  const clearCustomColorBtn = document.createElement("button");
  clearCustomColorBtn.type = "button";
  clearCustomColorBtn.textContent = "Auto";
  clearCustomColorBtn.style.cssText = "padding:3px 7px;font-size:10px;font-family:monospace;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:rgba(0,0,0,0.5);color:#ffffff;cursor:pointer;";
  clearCustomColorBtn.addEventListener("click", () => {
    const cfg = slotConfig[activeSlot];
    directSlotHues[activeSlot] = null;
    lockedSlots[activeSlot] = null;
    slotCustomAssignments[activeSlot] = null;
    coverParams[cfg.satKey] = null;
    coverParams[cfg.lightKey] = 0;
    coverParams[cfg.offsetKey] = 0;
    if (paramInputs[cfg.satKey]) {
      paramInputs[cfg.satKey].input.value = "0.5";
      paramInputs[cfg.satKey].valSpan.textContent = "AUTO";
    }
    if (paramInputs[cfg.lightKey]) {
      paramInputs[cfg.lightKey].input.value = "0";
      paramInputs[cfg.lightKey].valSpan.textContent = "0";
    }
    if (paramInputs[cfg.offsetKey]) {
      paramInputs[cfg.offsetKey].input.value = "0";
      paramInputs[cfg.offsetKey].valSpan.textContent = "0";
    }
    paintLockBtn();
    paintCustomColorsRow();
    syncCoverLivePreview();
  });
  const customTopRight = document.createElement("div");
  customTopRight.style.cssText = "display:flex;align-items:center;gap:6px;";
  customTopRight.append(lockSlotBtn, clearCustomColorBtn);
  customTop.append(customColorLabel, customTopRight);

  const syncSlotToPickedColor = (slot, hex) => {
    const hsl = parseHexHsl(hex);
    if (!hsl) return;
    const cfg = slotConfig[slot];
    const targetH = Math.round(hsl.h);
    const targetS = Number(hsl.s.toFixed(2));
    const targetL = Number(hsl.l.toFixed(2));
    const lightOffset = 0;

    coverParams[cfg.satKey] = targetS;
    coverParams[cfg.lightKey] = lightOffset;
    coverParams[cfg.offsetKey] = 0;

    if (paramInputs[cfg.satKey]) {
      paramInputs[cfg.satKey].input.value = String(targetS);
      paramInputs[cfg.satKey].valSpan.textContent = String(targetS);
    }
    if (paramInputs[cfg.lightKey]) {
      paramInputs[cfg.lightKey].input.value = "0";
      paramInputs[cfg.lightKey].valSpan.textContent = "0";
    }
    if (paramInputs[cfg.offsetKey]) {
      paramInputs[cfg.offsetKey].input.value = "0";
      paramInputs[cfg.offsetKey].valSpan.textContent = "0";
    }

    if (categoryOverride === "monochrome") {
      categoryOverride = "auto";
      paintScopeRow();
    }

    directSlotHues[slot] = { h: targetH, s: targetS, l: targetL };
    lockedSlots[slot] = { h: targetH, s: targetS, l: targetL };
  };

  const customSlotsGrid = document.createElement("div");
  customSlotsGrid.style.cssText = "display:grid;grid-template-columns:repeat(3,1fr);gap:6px;";
  const customSlotRefs = [];
  const paintCustomColorsRow = () => {
    const assigned = slotCustomAssignments[activeSlot];
    customSlotRefs.forEach((ref, idx) => {
      const isAssigned = assigned === idx;
      ref.input.value = customColors[idx] || "#1db954";
      ref.useBtn.textContent = isAssigned ? `C${idx + 1} ACTIVE` : `Use C${idx + 1}`;
      ref.useBtn.style.background = isAssigned ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.5)";
      ref.useBtn.style.color = isAssigned ? "#0b0d0f" : "#ffffff";
      ref.card.style.borderColor = isAssigned ? "rgba(255,255,255,0.85)" : "var(--line)";
    });
  };
  for (let i = 0; i < 3; i++) {
    const card = document.createElement("div");
    card.style.cssText = "display:flex;align-items:center;gap:5px;padding:4px 6px;border:1px solid var(--line);border-radius:4px;background:rgba(0,0,0,0.35);";
    const input = document.createElement("input");
    input.type = "color";
    input.value = customColors[i] || "#1db954";
    input.style.cssText = "width:26px;height:22px;padding:0;border:none;background:transparent;cursor:pointer;flex-shrink:0;";
    const useBtn = document.createElement("button");
    useBtn.type = "button";
    useBtn.style.cssText = "flex:1;padding:3px 5px;font-size:10px;font-family:monospace;font-weight:700;border-radius:3px;border:1px solid rgba(255,255,255,0.22);cursor:pointer;";
    input.addEventListener("input", () => {
      customColors[i] = input.value;
      for (const slotKey of ["primary", "secondary", "tertiary"]) {
        if (slotCustomAssignments[slotKey] === i) {
          syncSlotToPickedColor(slotKey, input.value);
        }
      }
      if (slotCustomAssignments[activeSlot] === i) {
        if (!adaptiveActive) {
          adaptiveActive = true;
          adaptiveToggle.classList.add("modalButtonPrimaryactive");
          adaptiveToggle.innerHTML = '<i class="fa-solid fa-toggle-on"></i><span>ON</span>';
          sliderWrap.input.disabled = true;
          satWrap.input.disabled = true;
        }
        paintLockBtn();
        syncCoverLivePreview();
      } else if (Object.values(slotCustomAssignments).includes(i)) {
        syncCoverLivePreview();
      }
      paintCustomColorsRow();
    });
    useBtn.addEventListener("click", () => {
      slotCustomAssignments[activeSlot] = i;
      syncSlotToPickedColor(activeSlot, customColors[i]);
      if (!adaptiveActive) {
        adaptiveActive = true;
        adaptiveToggle.classList.add("modalButtonPrimaryactive");
        adaptiveToggle.innerHTML = '<i class="fa-solid fa-toggle-on"></i><span>ON</span>';
        sliderWrap.input.disabled = true;
        satWrap.input.disabled = true;
      }
      paintLockBtn();
      paintCustomColorsRow();
      syncCoverLivePreview();
    });
    card.append(input, useBtn);
    customSlotRefs.push({ card, input, useBtn });
    customSlotsGrid.appendChild(card);
  }
  paintCustomColorsRow();
  customColorRow.append(customTop, customSlotsGrid);
  palettePickerWrap.append(paletteLabel, paletteRow, customColorRow);

  const controlsHost = document.createElement("div");
  controlsHost.style.cssText = "display:flex;flex-direction:column;gap:8px;";

  const beigeToggleRow = document.createElement("div");
  beigeToggleRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:7px 9px;background:var(--backgroundGrad5);border:1px solid color-mix(in srgb,var(--trtry1) 35%,var(--line));border-radius:var(--r-sm);font-family:monospace;font-size:11px;";
  const beigeToggleLabel = document.createElement("span");
  beigeToggleLabel.textContent = "Include Light / Beige Border";
  const beigeToggleBtn = document.createElement("button");
  beigeToggleBtn.type = "button";
  const paintBeigeBtn = () => {
    const on = Boolean(coverParams.includeLightBeige);
    beigeToggleBtn.textContent = on ? "ON" : "OFF";
    beigeToggleBtn.className = on ? "modalButtonTertiary modalButtonTertiaryactive" : "modalButtonTertiary";
    beigeToggleBtn.style.cssText = "padding:3px 9px;font-size:10px;font-family:monospace;font-weight:700;";
  };
  paintBeigeBtn();
  beigeToggleBtn.addEventListener("click", () => {
    coverParams.includeLightBeige = !coverParams.includeLightBeige;
    paintBeigeBtn();
    syncCoverLivePreview();
  });
  beigeToggleRow.append(beigeToggleLabel, beigeToggleBtn);
  controlsHost.appendChild(beigeToggleRow);

  const slotConfig = {
    primary: {
      rankKey: "primaryColorRank",
      offsetKey: "primaryHueOffset",
      satKey: "primarySatBlend",
      lightKey: "primaryLightOffset",
      label: "Cover Colors (Click for Primary)"
    },
    secondary: {
      rankKey: "secondaryColorRank",
      offsetKey: "secondaryHueOffset",
      satKey: "secondarySatBlend",
      lightKey: "secondaryLightOffset",
      label: "Cover Colors (Click for Secondary)"
    },
    tertiary: {
      rankKey: "tertiaryColorRank",
      offsetKey: "tertiaryHueOffset",
      satKey: "tertiarySatBlend",
      lightKey: "tertiaryLightOffset",
      label: "Cover Colors (Click for Tertiary)"
    }
  };

  const paramDefs = {
    primary: [
      { key: "primaryColorRank", label: "Color Slot Rank", min: 1, max: 10, step: 1, reset: 1 },
      { key: "primaryHueOffset", label: "Hue Nudge", min: -90, max: 90, step: 5, reset: 0 },
      { key: "primarySatBlend", label: "Saturation", min: 0, max: 1, step: 0.02, reset: null },
      { key: "primaryLightOffset", label: "Lightness", min: -0.60, max: 0.60, step: 0.02, reset: 0 }
    ],
    secondary: [
      { key: "secondaryColorRank", label: "Color Slot Rank", min: 1, max: 10, step: 1, reset: 1 },
      { key: "minSecondaryGap", label: "Min Hue Gap vs Primary", min: 0, max: 180, step: 5, reset: 35 },
      { key: "secondaryLowSatThreshold", label: "Neutral Sat Cutoff", min: 0, max: 0.6, step: 0.02, reset: 0.10 },
      { key: "secondaryHueOffset", label: "Hue Nudge", min: -90, max: 90, step: 5, reset: 0 },
      { key: "secondarySatBlend", label: "Saturation", min: 0, max: 1, step: 0.02, reset: null },
      { key: "secondaryLightOffset", label: "Lightness", min: -0.60, max: 0.60, step: 0.02, reset: 0 }
    ],
    tertiary: [
      { key: "tertiaryColorRank", label: "Color Slot Rank", min: 1, max: 10, step: 1, reset: 1 },
      { key: "tertiaryHueOffset", label: "Hue Nudge", min: -90, max: 90, step: 5, reset: 0 },
      { key: "tertiarySatBlend", label: "Saturation", min: 0, max: 1, step: 0.02, reset: null },
      { key: "tertiaryLightOffset", label: "Lightness", min: -0.60, max: 0.60, step: 0.02, reset: 0 }
    ]
  };

  const paramInputs = {};
  const addedKeys = new Set();
  for (const slotKey of ["primary", "secondary", "tertiary"]) {
    for (const def of paramDefs[slotKey]) {
      if (addedKeys.has(def.key)) continue;
      addedKeys.add(def.key);
      const stepper = makeStepperSlider(def.label, def.min, def.max, def.step, coverParams[def.key], def.reset, nextVal => {
        coverParams[def.key] = nextVal;
        if (def.key === "primaryColorRank") { directSlotHues.primary = null; lockedSlots.primary = null; slotCustomAssignments.primary = null; }
        if (def.key === "secondaryColorRank") { directSlotHues.secondary = null; lockedSlots.secondary = null; slotCustomAssignments.secondary = null; }
        if (def.key === "tertiaryColorRank") { directSlotHues.tertiary = null; lockedSlots.tertiary = null; slotCustomAssignments.tertiary = null; }
        paintLockBtn();
        paintCustomColorsRow();
        stepper.valSpan.textContent = nextVal === null || nextVal === undefined ? "AUTO" : String(coverParams[def.key]);
        syncCoverLivePreview();
      });
      paramInputs[def.key] = stepper;
      controlsHost.appendChild(stepper.wrap);
    }
  }

  const pasteRow = document.createElement("div");
  pasteRow.style.cssText = "display:flex;gap:6px;align-items:center;";
  const pasteInput = document.createElement("input");
  pasteInput.type = "text";
  pasteInput.placeholder = "Paste params JSON to test...";
  pasteInput.style.cssText = "flex:1;min-width:0;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:var(--r-sm);padding:5px 8px;font-family:monospace;font-size:11px;";
  const applyPasteBtn = document.createElement("button");
  applyPasteBtn.type = "button";
  applyPasteBtn.className = "modalButtonSecondary";
  applyPasteBtn.textContent = "Apply JSON";
  applyPasteBtn.style.cssText = "padding:5px 9px;font-size:11px;white-space:nowrap;";
  applyPasteBtn.addEventListener("click", async () => {
    try {
      const parsed = JSON.parse(pasteInput.value.trim());
      if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON");
      const base = parsed.all && typeof parsed.all === "object"
        ? { ...parsed, params: parsed.all }
        : (parsed.params && typeof parsed.params === "object" ? parsed : { params: parsed });
      const rawP = base.params && typeof base.params === "object" ? base.params : base;
      categoryOverride = base.category || rawP.category || "auto";
      coverParams = { ...rawP };
      const dh = base.directHues || rawP.directHues || {};
      directSlotHues = {
        primary: dh.primary ?? null,
        secondary: dh.secondary ?? null,
        tertiary: dh.tertiary ?? null
      };
      const ls = base.lockedSlots || rawP.lockedSlots || {};
      lockedSlots = {
        primary: ls.primary || null,
        secondary: ls.secondary || null,
        tertiary: ls.tertiary || null
      };
      const cc = Array.isArray(base.customColors) && base.customColors.length === 3
        ? base.customColors
        : (Array.isArray(rawP.customColors) && rawP.customColors.length === 3 ? rawP.customColors : ["#1db954", "#6e7882", "#8a94a6"]);
      customColors = [...cc];
      const sa = base.slotCustomAssignments || rawP.slotCustomAssignments || {};
      slotCustomAssignments = {
        primary: sa.primary ?? null,
        secondary: sa.secondary ?? null,
        tertiary: sa.tertiary ?? null
      };
      const themeObj = base.theme || rawP.theme;
      if (themeObj && typeof themeObj === "object") {
        if (typeof themeObj.hue === "number") {
          currentHue = themeObj.hue;
          sliderWrap.input.value = String(currentHue);
          sliderWrap.valSpan.textContent = String(currentHue);
        }
        if (typeof themeObj.sat === "number") {
          currentSat = themeObj.sat;
          satWrap.input.value = String(currentSat);
          satWrap.valSpan.textContent = String(currentSat);
        }
        if (typeof themeObj.adaptive === "boolean") adaptiveActive = themeObj.adaptive;
      }
      paintScopeRow();
      for (const [k, obj] of Object.entries(paramInputs)) {
        const val = coverParams[k];
        if (val !== undefined) {
          obj.input.value = String(val === null ? 0.5 : val);
          obj.valSpan.textContent = val === null ? "AUTO" : String(val);
        }
      }
      paintBeigeBtn();
      paintLockBtn();
      paintCustomColorsRow();
      adaptiveToggle.classList.toggle("modalButtonPrimaryactive", adaptiveActive);
      adaptiveToggle.innerHTML = adaptiveActive ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>' : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';
      sliderWrap.input.disabled = adaptiveActive;
      satWrap.input.disabled = adaptiveActive;
      await syncCoverLivePreview();
      if (typeof setFeedback === "function") setFeedback("Applied full params JSON", false);
    } catch (err) {
      if (typeof setFeedback === "function") setFeedback("Invalid params JSON: " + err.message, true);
    }
  });
  pasteRow.append(pasteInput, applyPasteBtn);

  const copyRow = document.createElement("div");
  copyRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;justify-content:space-between;align-items:center;padding-top:6px;border-top:1px solid var(--line);";
  const copyParamsBtn = document.createElement("button");
  copyParamsBtn.type = "button";
  copyParamsBtn.className = "modalButtonSecondary";
  copyParamsBtn.textContent = "Copy Params";
  copyParamsBtn.style.cssText = "padding:6px 10px;font-size:11px;";
  const setDefaultBtn = document.createElement("button");
  setDefaultBtn.type = "button";
  setDefaultBtn.className = "modalButtonTertiary";
  setDefaultBtn.textContent = "Default Slot";
  setDefaultBtn.style.cssText = "padding:6px 10px;font-size:11px;";

  const copyText = text => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  };

  copyParamsBtn.addEventListener("click", () => {
    copyText(JSON.stringify(buildFullSnapshot()));
    if (typeof setFeedback === "function") setFeedback("Copied full params JSON", false);
  });

  setDefaultBtn.addEventListener("click", () => {
    const slotKeys = paramDefs[activeSlot].map(d => d.key);
    for (const k of slotKeys) {
      const defVal = defaultCoverParams[k];
      coverParams[k] = defVal;
      if (paramInputs[k]) {
        paramInputs[k].input.value = String(defVal === null || defVal === undefined ? 0.5 : defVal);
        paramInputs[k].valSpan.textContent = defVal === null || defVal === undefined ? "AUTO" : String(defVal);
      }
    }
    directSlotHues[activeSlot] = null;
    lockedSlots[activeSlot] = null;
    slotCustomAssignments[activeSlot] = null;
    paintLockBtn();
    paintCustomColorsRow();
    if (activeSlot === "tertiary") {
      coverParams.includeLightBeige = defaultCoverParams.includeLightBeige;
      paintBeigeBtn();
    }
    syncCoverLivePreview();
    if (typeof setFeedback === "function") setFeedback("Restored default " + activeSlot + " parameters", false);
  });

  copyRow.append(copyParamsBtn, setDefaultBtn);
  selectorBox.append(albumBar, slotTabs, previewStrip, palettePickerWrap, controlsHost, pasteRow, copyRow);

  const paintSlotTabs = () => {
    const tabMap = [
      [priTab, activeSlot === "primary"],
      [secTab, activeSlot === "secondary"],
      [terTab, activeSlot === "tertiary"]
    ];
    for (const [btn, isActive] of tabMap) {
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      btn.style.cssText = isActive
        ? "padding:6px 8px;font-size:12px;font-weight:800;border-radius:var(--r-sm);border:1px solid rgba(255,255,255,0.85);background:rgba(255,255,255,0.5);color:#0b0d0f;cursor:pointer;"
        : "padding:6px 8px;font-size:12px;font-weight:700;border-radius:var(--r-sm);border:1px solid rgba(255,255,255,0.22);background:rgba(0,0,0,0.5);color:#ffffff;cursor:pointer;";
    }
    paletteLabel.textContent = slotConfig[activeSlot].label;
    customColorLabel.textContent = `Custom Colors (${activeSlot[0].toUpperCase() + activeSlot.slice(1)})`;
    paintLockBtn();
    paintCustomColorsRow();
    beigeToggleRow.style.display = activeSlot === "tertiary" ? "flex" : "none";
    for (const k of Object.keys(paramInputs)) {
      const belongs = paramDefs[activeSlot].some(d => d.key === k);
      paramInputs[k].wrap.style.display = belongs ? "flex" : "none";
    }
  };

  const applySlotDirectHue = (res, slot, pool) => {
    const cfg = slotConfig[slot];
    const lightOffset = Number(coverParams[cfg.lightKey]) || 0;

    if (categoryOverride === "monochrome") {
      const baseL = slot === "primary" ? res.l : (slot === "secondary" ? res.secondaryL : res.tertiaryL);
      const monoL = Math.max(0.03, Math.min(0.97, baseL + lightOffset));
      if (slot === "primary") return { ...res, h: 0, s: 0, l: monoL };
      if (slot === "secondary") return { ...res, secondaryH: 0, secondaryS: 0, secondaryL: monoL };
      return { ...res, tertiaryH: 0, tertiaryS: 0, tertiaryL: monoL };
    }

    const rawSatParam = coverParams[cfg.satKey];
    const hasSatOverride = rawSatParam !== null && rawSatParam !== undefined && Number.isFinite(Number(rawSatParam));
    const satVal = hasSatOverride ? Math.max(0, Math.min(1, Number(rawSatParam))) : 0;

    const locked = lockedSlots[slot];
    if (locked && typeof locked.h === "number") {
      const finalS = hasSatOverride ? satVal : locked.s;
      const finalL = Math.max(0.02, Math.min(0.99, locked.l + lightOffset));
      if (slot === "primary") return { ...res, h: locked.h, s: finalS, l: finalL };
      if (slot === "secondary") return { ...res, secondaryH: locked.h, secondaryS: finalS, secondaryL: finalL };
      return { ...res, tertiaryH: locked.h, tertiaryS: finalS, tertiaryL: finalL };
    }

    const assignedIdx = slotCustomAssignments[slot];
    const customHsl = (typeof assignedIdx === "number" && customColors[assignedIdx])
      ? parseHexHsl(customColors[assignedIdx])
      : null;

    if (customHsl) {
      const blendedHue = (((Math.round(customHsl.h) + (Number(coverParams[cfg.offsetKey]) || 0)) % 360) + 360) % 360;
      const blendedSat = hasSatOverride ? satVal : customHsl.s;
      const blendedLight = Math.max(0.02, Math.min(0.99, customHsl.l + lightOffset));
      if (slot === "primary") return { ...res, h: blendedHue, s: blendedSat, l: blendedLight };
      if (slot === "secondary") return { ...res, secondaryH: blendedHue, secondaryS: blendedSat, secondaryL: blendedLight };
      return { ...res, tertiaryH: blendedHue, tertiaryS: blendedSat, tertiaryL: blendedLight };
    }

    const pickedEntry = directSlotHues[slot];
    if (pickedEntry && typeof pickedEntry === "object" && typeof pickedEntry.h === "number") {
      const blendedHue = (((Math.round(pickedEntry.h) + (Number(coverParams[cfg.offsetKey]) || 0)) % 360) + 360) % 360;
      const blendedSat = hasSatOverride ? satVal : pickedEntry.s;
      const blendedLight = Math.max(0.02, Math.min(0.99, pickedEntry.l + lightOffset));
      if (slot === "primary") return { ...res, h: blendedHue, s: blendedSat, l: blendedLight };
      if (slot === "secondary") return { ...res, secondaryH: blendedHue, secondaryS: blendedSat, secondaryL: blendedLight };
      return { ...res, tertiaryH: blendedHue, tertiaryS: blendedSat, tertiaryL: blendedLight };
    }

    const pickedHue = getDirectHueValue(pickedEntry);
    if (pickedHue === null || pickedHue === undefined) {
      if (slot === "primary") {
        return {
          ...res,
          s: hasSatOverride ? satVal : res.s,
          l: Math.max(0.02, Math.min(0.99, res.l + lightOffset))
        };
      }
      if (slot === "secondary") {
        return {
          ...res,
          secondaryS: hasSatOverride ? satVal : res.secondaryS,
          secondaryL: Math.max(0.02, Math.min(0.99, res.secondaryL + lightOffset))
        };
      }
      return {
        ...res,
        tertiaryS: hasSatOverride ? satVal : res.tertiaryS,
        tertiaryL: Math.max(0.02, Math.min(0.99, res.tertiaryL + lightOffset))
      };
    }

    const match = pickNearestHueBin(pickedHue, pool, 15) || { hue: pickedHue, s: 0.72, l: 0.5 };
    const blendedHue = (((match.hue + (Number(coverParams[cfg.offsetKey]) || 0)) % 360) + 360) % 360;
    const blendedSat = hasSatOverride ? satVal : (match.s || 0.72);
    const blendedLight = Math.max(0.02, Math.min(0.99, (match.l || 0.5) + lightOffset));
    if (slot === "primary") return { ...res, h: blendedHue, s: blendedSat, l: blendedLight };
    if (slot === "secondary") return { ...res, secondaryH: blendedHue, secondaryS: blendedSat, secondaryL: blendedLight };
    return { ...res, tertiaryH: blendedHue, tertiaryS: blendedSat, tertiaryL: blendedLight };
  };

  const renderPaletteSwatches = (palette, activeResult) => {
    paletteRow.innerHTML = "";
    const items = expandPaletteToTen(palette, activeResult);
    const cfg = slotConfig[activeSlot];
    const currentRank = Number(coverParams[cfg.rankKey]);
    const activeHue = activeSlot === "primary"
      ? activeResult.h
      : (activeSlot === "secondary" ? activeResult.secondaryH : activeResult.tertiaryH);
    const activeDirectHue = getDirectHueValue(directSlotHues[activeSlot]);

    items.forEach((item, idx) => {
      const rank = idx + 1;
      const chipBtn = document.createElement("button");
      chipBtn.type = "button";
      const directMatch = activeDirectHue !== null && circularHueDistance(item.hue, activeDirectHue) <= 7.5;
      const isSelected = directMatch || (activeDirectHue === null && (currentRank === rank || circularHueDistance(item.hue, activeHue) <= 7.5));
      chipBtn.style.cssText = isSelected
        ? "display:flex;align-items:center;gap:3px;padding:4px 4px;font-family:monospace;font-size:9px;font-weight:700;border-radius:4px;border:1px solid rgba(255,255,255,0.85);background:rgba(255,255,255,0.5);color:#0b0d0f;cursor:pointer;min-width:0;"
        : "display:flex;align-items:center;gap:3px;padding:4px 4px;font-family:monospace;font-size:9px;font-weight:700;border-radius:4px;border:1px solid rgba(255,255,255,0.22);background:rgba(0,0,0,0.5);color:#ffffff;cursor:pointer;min-width:0;";
      const dot = document.createElement("span");
      const rawRgb = item.rgb || hslToRgb(item.hue, Math.max(0, item.s || 0.6), Math.max(0.06, Math.min(0.94, item.l || 0.5)));
      dot.style.cssText = `width:10px;height:10px;border-radius:2px;background:${rawRgb};border:1px solid rgba(255,255,255,0.35);flex-shrink:0;`;
      const txt = document.createElement("span");
      txt.textContent = `#${rank}`;
      txt.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
      chipBtn.append(dot, txt);
      chipBtn.addEventListener("click", () => {
        coverParams[cfg.rankKey] = rank;
        coverParams[cfg.satKey] = null;
        coverParams[cfg.lightKey] = 0;
        coverParams[cfg.offsetKey] = 0;
        directSlotHues[activeSlot] = {
          h: Math.round(item.hue),
          s: Number((item.s || 0.6).toFixed(2)),
          l: Number((item.l || 0.5).toFixed(2))
        };
        slotCustomAssignments[activeSlot] = null;
        lockedSlots[activeSlot] = null;
        paintLockBtn();
        paintCustomColorsRow();
        if (paramInputs[cfg.rankKey]) {
          paramInputs[cfg.rankKey].input.value = String(rank);
          paramInputs[cfg.rankKey].valSpan.textContent = String(rank);
        }
        if (paramInputs[cfg.satKey]) {
          paramInputs[cfg.satKey].input.value = "0.5";
          paramInputs[cfg.satKey].valSpan.textContent = "AUTO";
        }
        if (paramInputs[cfg.lightKey]) {
          paramInputs[cfg.lightKey].input.value = "0";
          paramInputs[cfg.lightKey].valSpan.textContent = "0";
        }
        if (paramInputs[cfg.offsetKey]) {
          paramInputs[cfg.offsetKey].input.value = "0";
          paramInputs[cfg.offsetKey].valSpan.textContent = "0";
        }
        if (!adaptiveActive) {
          adaptiveActive = true;
          adaptiveToggle.classList.add("modalButtonPrimaryactive");
          adaptiveToggle.innerHTML = '<i class="fa-solid fa-toggle-on"></i><span>ON</span>';
          sliderWrap.input.disabled = true;
          satWrap.input.disabled = true;
        }
        syncCoverLivePreview();
      });
      paletteRow.appendChild(chipBtn);
    });
  };

  const syncCoverLivePreview = async () => {
    const seq = ++previewSeq;
    const imgUrl = getCoverUrl();
    let res = await extractHueFromImageUrl(imgUrl, { ...coverParams, categoryOverride });
    if (seq !== previewSeq || !overlay.isConnected) return;
    const detectedCat = res.category || "analogous";
    const effectiveCat = categoryOverride === "auto" ? detectedCat : categoryOverride;
    const palette = Array.isArray(res.palette) ? res.palette : [];
    const hasExplicitSlot = Boolean(
      directSlotHues.primary !== null || directSlotHues.secondary !== null || directSlotHues.tertiary !== null ||
      lockedSlots.primary || lockedSlots.secondary || lockedSlots.tertiary ||
      slotCustomAssignments.primary !== null || slotCustomAssignments.secondary !== null || slotCustomAssignments.tertiary !== null
    );

    if (!hasExplicitSlot) {
      res = sanitizeResultForCategory(res, palette, effectiveCat);
    }
    const pool = Array.isArray(res.palette) && res.palette.length
      ? res.palette
      : sanitizePaletteForCategory(palette, effectiveCat);

    res = applySlotDirectHue(res, "primary", pool);
    res = applySlotDirectHue(res, "secondary", pool);
    res = applySlotDirectHue(res, "tertiary", pool);

    lastComputedSlots = {
      primary: { h: res.h, s: res.s, l: res.l },
      secondary: { h: res.secondaryH, s: res.secondaryS, l: res.secondaryL },
      tertiary: { h: res.tertiaryH, s: res.tertiaryS, l: res.tertiaryL }
    };

    const pRgb = hslToRgb(res.h, Math.max(0, Math.min(1, res.s)), Math.max(0.02, Math.min(0.99, res.l)));
    const sRgb = hslToRgb(res.secondaryH, Math.max(0, Math.min(1, res.secondaryS)), Math.max(0.02, Math.min(0.99, res.secondaryL)));
    const tRgb = hslToRgb(res.tertiaryH, Math.max(0, Math.min(1, res.tertiaryS)), Math.max(0.02, Math.min(0.99, res.tertiaryL)));

    priSwatch.chip.style.background = pRgb;
    priSwatch.val.textContent = `H:${Math.round(res.h)} S:${res.s.toFixed(2)} L:${res.l.toFixed(2)}`;
    secSwatch.chip.style.background = sRgb;
    secSwatch.val.textContent = `H:${Math.round(res.secondaryH)} S:${res.secondaryS.toFixed(2)} L:${res.secondaryL.toFixed(2)}`;
    terSwatch.chip.style.background = tRgb;
    terSwatch.val.textContent = `H:${Math.round(res.tertiaryH)} S:${res.tertiaryS.toFixed(2)} L:${res.tertiaryL.toFixed(2)}`;

    if (categoryOverride === "auto" && scopeBtns.auto) {
      scopeBtns.auto.title = `Auto (${detectedCat})`;
      scopeBtns.auto.dataset.detectedCategory = detectedCat;
    }

    paintScopeButtonSwatches(imgUrl);
    renderPaletteSwatches(pool, res);

    if (adaptiveActive && (initialPreviewApplied || sessionOverrideCleared)) {
      applyHue(res.h, res.s, res.l);
      applySecondaryHue(res.secondaryH, res.secondaryS, res.secondaryL);
      applyTertiaryHue(res.tertiaryH, res.tertiaryS, res.tertiaryL);
    }
    initialPreviewApplied = true;
  };

  priTab.addEventListener("click", () => { activeSlot = "primary"; paintSlotTabs(); syncCoverLivePreview(); });
  secTab.addEventListener("click", () => { activeSlot = "secondary"; paintSlotTabs(); syncCoverLivePreview(); });
  terTab.addEventListener("click", () => { activeSlot = "tertiary"; paintSlotTabs(); syncCoverLivePreview(); });
  slotTabs.append(priTab, secTab, terTab);
  paintSlotTabs();
  syncCoverLivePreview();

  adaptiveToggle.addEventListener("click", async () => {
    adaptiveActive = !adaptiveActive;
    adaptiveToggle.classList.toggle("modalButtonPrimaryactive", adaptiveActive);
    adaptiveToggle.innerHTML = adaptiveActive ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>' : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';
    sliderWrap.input.disabled = adaptiveActive;
    satWrap.input.disabled = adaptiveActive;
    if (adaptiveActive) {
      await syncCoverLivePreview();
    } else {
      applyHue(currentHue, currentSat);
      restoreDefaultSecondary();
      restoreDefaultTertiary();
    }
  });
  adaptiveRow.append(adaptiveLabel, adaptiveToggle);
  panel.append(adaptiveRow, selectorBox);

  const sliderWrap = makeStepperSlider("Hue Slider", 0, 360, 1, currentHue, 141, nextVal => {
    if (adaptiveActive) return;
    currentHue = nextVal;
    sliderWrap.valSpan.textContent = String(currentHue);
    applyHue(currentHue, currentSat);
  });
  sliderWrap.input.disabled = adaptiveActive;
  panel.appendChild(sliderWrap.wrap);

  const satWrap = makeStepperSlider("Saturation Slider", 0, 1, 0.02, currentSat, 0.73, nextVal => {
    if (adaptiveActive) return;
    currentSat = nextVal;
    satWrap.valSpan.textContent = String(currentSat);
    applyHue(currentHue, currentSat);
  });
  satWrap.input.disabled = adaptiveActive;
  panel.appendChild(satWrap.wrap);

  const actions = document.createElement("div");
  actions.className = "tool-actions";
  actions.style.justifyContent = "space-between";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "modalButtonTertiary";
  resetBtn.textContent = "Reset";
  resetBtn.addEventListener("click", async () => {
    sessionOverrideCleared = true;
    currentHue = 141;
    currentSat = 0.73;
    sliderWrap.input.value = "141";
    sliderWrap.valSpan.textContent = "141";
    satWrap.input.value = "0.73";
    satWrap.valSpan.textContent = "0.73";
    hydrateFromState({ category: "auto", params: defaultCoverParams });
    customColors = ["#1db954", "#6e7882", "#8a94a6"];
    paintScopeRow();
    paintLockBtn();
    paintCustomColorsRow();
    paintBeigeBtn();
    for (const [k, obj] of Object.entries(paramInputs)) {
      const defVal = defaultCoverParams[k];
      obj.input.value = String(defVal === null || defVal === undefined ? 0.5 : defVal);
      obj.valSpan.textContent = defVal === null || defVal === undefined ? "AUTO" : String(defVal);
    }
    const key = typeof albumOverrideKey === "function" ? albumOverrideKey(currentTrack) : "";
    if (key) {
      delete _wixAlbumColorOverrides[key];
    }
    adaptiveActive = true;
    adaptiveToggle.classList.add("modalButtonPrimaryactive");
    adaptiveToggle.innerHTML = '<i class="fa-solid fa-toggle-on"></i><span>ON</span>';
    sliderWrap.input.disabled = true;
    satWrap.input.disabled = true;
    await syncCoverLivePreview();
    if (typeof setFeedback === "function") setFeedback("Reset session song colors to auto (Wix kept)", false);
  });

  const syncBtn = document.createElement("button");
  syncBtn.type = "button";
  syncBtn.className = "modalButtonSecondary";
  syncBtn.style.cssText = "display:inline-flex;align-items:center;justify-content:center;text-align:center;";
  syncBtn.textContent = "Sync";
  syncBtn.addEventListener("click", async () => {
    const key = typeof albumOverrideKey === "function" ? albumOverrideKey(currentTrack) : "";
    if (!key) {
      if (typeof setFeedback === "function") setFeedback("No album key for current track", true);
      return;
    }
    syncBtn.disabled = true;
    try {
      const remote = await fetchWixAlbumColorOverride(key);
      if (!remote) {
        if (typeof setFeedback === "function") setFeedback("No Wix cover params found", true);
        return;
      }
      sessionOverrideCleared = false;
      const parsedRemoteParams = typeof remote.params === "string"
        ? JSON.parse(remote.params || "{}")
        : (remote.params || {});
      hydrateFromState({ ...remote, params: parsedRemoteParams });
      paintScopeRow();
      paintLockBtn();
      paintCustomColorsRow();
      paintBeigeBtn();
      for (const [k, obj] of Object.entries(paramInputs)) {
        const val = coverParams[k];
        obj.input.value = String(val === null || val === undefined ? 0.5 : val);
        obj.valSpan.textContent = val === null || val === undefined ? "AUTO" : String(val);
      }
      syncAlbumLabel();
      const snap = buildFullSnapshot();
      _wixAlbumColorOverrides[key] = {
        category: categoryOverride,
        params: snap,
        directHues: snap.directHues,
        lockedSlots: snap.lockedSlots,
        customColors: snap.customColors,
        slotCustomAssignments: snap.slotCustomAssignments,
        updatedAt: Number(remote.updatedAt) || Date.now()
      };
      if (!adaptiveActive) {
        adaptiveActive = true;
        adaptiveToggle.classList.add("modalButtonPrimaryactive");
        adaptiveToggle.innerHTML = '<i class="fa-solid fa-toggle-on"></i><span>ON</span>';
        sliderWrap.input.disabled = true;
        satWrap.input.disabled = true;
      }
      await syncCoverLivePreview();
      if (typeof setFeedback === "function") setFeedback("Synced full cover params from Wix", false);
    } catch (err) {
      if (typeof setFeedback === "function") setFeedback(err.message, true);
    } finally {
      syncBtn.disabled = false;
    }
  });

  const rightActions = document.createElement("div");
  rightActions.style.cssText = "display:flex;gap:8px;";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "modalButtonSecondary";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", revertPreview);

  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "tool-create modalButtonPrimary";
  confirmBtn.textContent = "Confirm";
  confirmBtn.addEventListener("click", () => {
    localStorage.setItem("sp_theme_hue", String(currentHue));
    localStorage.setItem("sp_theme_sat", String(currentSat));
    localStorage.setItem("sp_adaptive_color", adaptiveActive ? "1" : "0");
    if (currentTrack && typeof writeAlbumColorOverride === "function") {
      const snap = buildFullSnapshot();
      writeAlbumColorOverride(currentTrack, {
        category: categoryOverride,
        params: snap,
        directHues: snap.directHues,
        lockedSlots: snap.lockedSlots,
        customColors: snap.customColors,
        slotCustomAssignments: snap.slotCustomAssignments
      });
    }
    if (!adaptiveActive) {
      restoreDefaultSecondary();
      restoreDefaultTertiary();
    }
    prevHue = currentHue;
    prevSat = currentSat;
    prevAdaptive = adaptiveActive;
    prevAlbumOverride = currentTrack && typeof getAlbumColorOverride === "function"
      ? getAlbumColorOverride(currentTrack)
      : prevAlbumOverride;
    cleanupAndClose();
    setFeedback("Theme color saved", false);
  });

  rightActions.append(cancelBtn, confirmBtn);
  actions.append(resetBtn, syncBtn, rightActions);
  panel.appendChild(actions);

  const applyResponsiveLayout = () => renderMobileMain();
  window.addEventListener("resize", applyResponsiveLayout);

  overlay.addEventListener("click", e => {
    if (e.target === overlay) revertPreview();
  });

  document.body.appendChild(overlay);
  renderMobileMain();
  syncActiveToolTile("color");
}

function closeTrackContextMenu() {
  if (_trackContextDismiss) {
    document.removeEventListener("click", _trackContextDismiss);
    document.removeEventListener("contextmenu", _trackContextDismiss);
    window.removeEventListener("scroll", _trackContextDismiss, true);
    _trackContextDismiss = null;
  }
  const existing = document.getElementById("track-context-menu");
  if (existing) existing.remove();
}

function trackToOpenUrl(track) {
  const uri = track && track.uri ? String(track.uri) : "";
  const match = uri.match(/spotify:track:([A-Za-z0-9]+)/);
  if (match) return "https://open.spotify.com/track/" + match[1];
  return uri;
}

function copyTrackUrl(track) {
  const url = trackToOpenUrl(track);
  if (!url) {
    setFeedback("ERROR no URL", true);
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(
      () => setFeedback("copied track URL", false),
      () => setFeedback("ERROR copy failed", true)
    );
  }
}

function openTrackContextMenu(x, y, track) {
  const old = document.getElementById("track-context-menu");
  if (old) old.remove();
  const menu = document.createElement("div");
  menu.id = "track-context-menu";
  menu.className = "track-context-menu";
  const addQ = document.createElement("button");
  addQ.type = "button";
  addQ.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
  addQ.addEventListener("click", ev => {
    ev.stopPropagation();
    enqueueNext({ ...track, _queueKind: "manual" });
    menu.remove();
  });
  menu.appendChild(addQ);
  const copyUrlBtn = document.createElement("button");
  copyUrlBtn.type = "button";
  copyUrlBtn.innerHTML = '<i class="fa-solid fa-link"></i><span>Copy song URL</span>';
  copyUrlBtn.addEventListener("click", ev => {
    ev.stopPropagation();
    copyTrackUrl(track);
    menu.remove();
  });
  menu.appendChild(copyUrlBtn);
  const name = sourceName();
  const hidden = isHidden(name, track.uri);
  const tog = document.createElement("button");
  tog.type = "button";
  tog.innerHTML = hidden
    ? '<i class="fa-solid fa-eye"></i><span>Unfilter song</span>'
    : '<i class="fa-solid fa-eye-slash"></i><span>Filter song</span>';
  tog.addEventListener("click", ev => {
    ev.stopPropagation();
    const nextHidden = !hidden;
    setHidden(name, track.uri, nextHidden);
    menu.remove();
    const shouldRebuild = (songHiddenFilter === "hidden" && !nextHidden) || (songHiddenFilter === "unhidden" && nextHidden);
    if (shouldRebuild) {
      renderTracks();
    } else {
      const card = el.list && el.list.querySelector(`.track[data-uri="${CSS.escape(track.uri)}"]`);
      if (card) {
        card.classList.toggle("dimmed", nextHidden);
        const addBadge = card.querySelector(".queue-add-badge");
        const unhideBtn = card.querySelector(".track-unhide");
        if (nextHidden) {
          if (addBadge) addBadge.remove();
          if (!unhideBtn) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "np-badge track-unhide";
            btn.style.top = "0";
            btn.style.right = "0";
            btn.style.left = "auto";
            btn.style.bottom = "auto";
            btn.style.borderRadius = "0 0 0 5px";
            btn.textContent = "+";
            btn.addEventListener("click", e2 => {
              e2.stopPropagation();
              setHidden(name, track.uri, false);
              if (songHiddenFilter === "hidden") {
                renderTracks();
              } else {
                card.classList.remove("dimmed");
                btn.remove();
                renderGrid();
                refreshNpPanel();
              }
            });
            card.appendChild(btn);
          }
        } else {
          if (unhideBtn) unhideBtn.remove();
          if (!addBadge) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.title = "Add to queue";
            btn.innerHTML = '<i class="fa-solid fa-plus"></i>';
            btn.className = "np-badge np-badge-dark-left queue-add-badge";
            btn.style.left = "0";
            btn.style.right = "auto";
            btn.style.borderRadius = "0 0 5px 0";
            btn.addEventListener("pointerdown", e2 => {
              if (e2.button !== 0) return;
              e2.preventDefault();
              e2.stopPropagation();
              e2.stopImmediatePropagation();
              enqueueNext({ ...track, _queueKind: "manual" });
            });
            btn.addEventListener("click", e2 => {
              e2.preventDefault();
              e2.stopPropagation();
              e2.stopImmediatePropagation();
            });
            card.appendChild(btn);
          }
        }
      }
    }
    renderGrid();
    refreshNpPanel();
  });
  menu.appendChild(tog);

  const meta = PLAYLISTS[name];
  if (meta && meta.local) {
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.innerHTML = '<i class="fa-solid fa-trash"></i><span>Delete from playlist</span>';
    delBtn.addEventListener("click", async ev => {
      ev.stopPropagation();
      menu.remove();
      if (typeof ensureSourceTracksInMemory === "function") {
        await ensureSourceTracksInMemory(name, "");
      }
      const entry = cache[name] || {
        id: meta.id,
        label: meta.label || name,
        image: meta.image || null,
        tracks: [],
        local: true
      };
      const prevTracks = Array.isArray(entry.tracks) ? entry.tracks : [];
      const nextTracks = prevTracks.filter(t => t && t.uri !== track.uri);
      const image = nextTracks.find(t => t && t.image) ? nextTracks.find(t => t && t.image).image : (entry.image || meta.image || null);
      PLAYLISTS[name] = { ...meta, image, local: true };
      cache[name] = {
        ...entry,
        id: meta.id,
        label: meta.label || name,
        image,
        loadedAt: Date.now(),
        total: nextTracks.length,
        tracks: nextTracks,
        local: true
      };
      writeCache();
      renderTracks();
      renderSourceGrid();
      refreshNpPanel();
      if (!OFFLINE && typeof LOCAL_PLAYLISTS_URL === "string" && LOCAL_PLAYLISTS_URL && typeof getToken === "function") {
        try {
          const token = await getToken();
          if (token) {
            const wixRes = await fetch(LOCAL_PLAYLISTS_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                accessToken: token,
                playlistId: meta.id,
                label: meta.label || name,
                image,
                tracks: nextTracks
              })
            });
            if (!wixRes.ok) throw new Error("ERROR wix save " + wixRes.status);
          }
        } catch (err) {
          setFeedback(err.message, true);
          return;
        }
      }
      setFeedback("deleted from " + name, false);
    });
    menu.appendChild(delBtn);
  }

  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  const left = Math.min(x, window.innerWidth - rect.width - 8);
  const top = Math.min(y, window.innerHeight - rect.height - 8);
  menu.style.left = Math.max(8, left) + "px";
  menu.style.top = Math.max(8, top) + "px";
  const dismiss = ev => {
    if (menu.contains(ev.target)) return;
    menu.remove();
    document.removeEventListener("click", dismiss);
    document.removeEventListener("contextmenu", dismiss);
    window.removeEventListener("scroll", dismiss, true);
  };
  setTimeout(() => {
    document.addEventListener("click", dismiss);
    document.addEventListener("contextmenu", dismiss);
    window.addEventListener("scroll", dismiss, true);
  }, 50);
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

function closeToolPanel(closeTools = true) {
  const old = document.getElementById("tool-panel");
  if (old) old.remove();
  syncActiveToolTile(null);
  if (closeTools) {
    toolsCollapsed = true;
    localStorage.setItem("sp_tools_collapsed", "1");
    renderToolsGrid();
    const toolsBtn = document.querySelector('[data-tool="tools"]');
    if (toolsBtn) toolsBtn.classList.remove("active");
  }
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

function protectedCacheSources(overrideSelected = null) {
  const keep = new Set();
  const selected = overrideSelected !== null
    ? overrideSelected
    : (typeof sourceName === "function" ? sourceName() : localStorage.getItem(SOURCE_KEY));
  const playing = typeof getPlaybackSource === "function" ? getPlaybackSource() : playbackSourceName;
  if (selected) keep.add(selected);
  if (playing) keep.add(playing);
  if (typeof RATING_LIST_2_NAME !== "undefined") keep.add(RATING_LIST_2_NAME);
  if (typeof RATING_LIST_3_NAME !== "undefined") keep.add(RATING_LIST_3_NAME);
  return keep;
}

function evictInactiveCacheTracks(extraKeep = [], overrideSelected = null) {
  if (typeof cache !== "object" || !cache) return;
  const keep = protectedCacheSources(overrideSelected);
  for (const name of extraKeep) {
    if (name) keep.add(name);
  }
  for (const [name, entry] of Object.entries(cache)) {
    if (keep.has(name) || !entry || typeof entry !== "object") continue;
    if (Array.isArray(entry.tracks) && entry.tracks.length) {
      entry._evictedUris = entry.tracks.map(t => t && t.uri).filter(Boolean);
      entry.total = entry.tracks.length;
      entry.tracks = [];
      entry.partial = true;
    }
    delete entry._uriSet;
    delete entry._uriSetTimestamp;
  }
  if (typeof _trackIndexCache !== "undefined" && _trackIndexCache.name && !keep.has(_trackIndexCache.name)) {
    _trackIndexCache = { name: "", uri: "", index: -1 };
  }
}

async function ensureSourceTracksInMemory(name, token = "") {
  if (!name) return null;
  const ratingEntry = typeof getRatingListEntry === "function" ? getRatingListEntry(name) : null;
  if (ratingEntry) return ratingEntry;

  const entry = cache[name];
  if (entry && Array.isArray(entry.tracks) && entry.tracks.length > 0 && !entry.partial) {
    return entry;
  }

  if (typeof readCache === "function") {
    const diskCache = readCache();
    const diskEntry = diskCache && diskCache[name];
    if (diskEntry && Array.isArray(diskEntry.tracks) && diskEntry.tracks.length > 0) {
      cache[name] = { ...entry, ...diskEntry, partial: false };
      return cache[name];
    }
  }

  const authToken = token || (!OFFLINE && typeof getToken === "function" ? await getToken() : "");
  const meta = PLAYLISTS[name] || entry;
  if (!OFFLINE && authToken && meta && meta.local && typeof syncPlaylist === "function") {
    await syncPlaylist(name, authToken);
    return cache[name] || null;
  }

  if (!OFFLINE && authToken && typeof resolvePlaylistData === "function") {
    await resolvePlaylistData(name, authToken);
    return cache[name] || null;
  }
  return entry || null;
}

async function selectSource(name, play, autoLoad = true) {
  const prevSelected = typeof sourceName === "function" ? sourceName() : localStorage.getItem(SOURCE_KEY);
  if (play) {
    setPlaybackSource(name);
    changedPlayingNow();
  }
  localStorage.setItem(SOURCE_KEY, name);
  if (prevSelected && prevSelected !== name) {
    evictInactiveCacheTracks([name], name);
  }
  if (autoLoad) {
    setTracksOpen(true);
  }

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
    evictInactiveCacheTracks([], name);
  };

  if (ratingEntry) {
    await finish();
    evictInactiveCacheTracks([], name);
    return;
  }

  await ensureSourceTracksInMemory(name, "");

  if (OFFLINE) {
    await finish();
    evictInactiveCacheTracks([], name);
    return;
  }

  const entry = PLAYLISTS[name] || cache[name];
  if (entry && entry.local) {
    await finish();
    evictInactiveCacheTracks([], name);
    return;
  }

  try {
    const token = await getToken();
    setStatus("Loading " + name);
    const source = await resolvePlaylistData(name, token);
    if (source === "none") {
      const changed = await syncPlaylist(name, token);
      if (changed) await commitPlaylist(name, token);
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
  wireShuffleQueueSync();
  if (queueTabActive) {
    renderQueueInTrackList();
    return;
  }
  const host = el.list && el.list.parentElement;
  if (host) host.querySelectorAll(".queue-toolbar").forEach(n => n.remove());
  if (queueTabActive) {
    renderQueueInTrackList();
    return;
  }
  const name = sourceName();
  const tracks = displayTracks(name);
  const renderToken = (renderTracks._token = (renderTracks._token || 0) + 1);
  if (renderTracks._rafId) {
    cancelAnimationFrame(renderTracks._rafId);
    renderTracks._rafId = null;
  }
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
    card.style.outline = isSel ? "2px solid var(--prmry1)" : "";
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

  const buildCard = (track, cardIdx) => {
    const isLocalFile = isSpotifyLocalTrack(track);
    if (isLocalFile && !isHidden(name, track.uri)) {
      setHidden(name, track.uri, true);
    }
    const hidden = isHidden(name, track.uri) || isLocalFile;
    const card = document.createElement("div");
    card.dataset.index = String(cardIdx);
    if (track && track.uri) {
      card.dataset.uri = track.uri;
    }
    card.className = "track" + (currentTrack && sameRecording(track, currentTrack) ? " current" : "") + (hidden ? " dimmed" : "");
    card.setAttribute("role", "listitem");
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    img.loading = "lazy";
    img.decoding = "async";
    bindImg(img, track.image);
    const meta = document.createElement("div");
    meta.innerHTML = `<p class="track-name"></p><p class="track-artists"></p><p class="track-dur"></p>`;
    meta.querySelector(".track-name").textContent = track.name;
    meta.querySelector(".track-artists").textContent = track.artists;
    meta.querySelector(".track-dur").textContent = formatMs(track.durationMs);
    card.append(img, meta);

    if (!hidden) {
      const addBadge = document.createElement("button");
      addBadge.type = "button";
      addBadge.title = "Add to queue";
      addBadge.innerHTML = '<i class="fa-solid fa-plus"></i>';
      addBadge.className = "np-badge np-badge-dark-left queue-add-badge";
      addBadge.style.left = "0";
      addBadge.style.right = "auto";
      addBadge.style.borderRadius = "0 0 5px 0";
      addBadge.addEventListener("pointerdown", ev => {
        if (ev.button !== 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        justSelected = true;
        enqueueNext({ ...track, _queueKind: "manual" });
        setTimeout(() => { justSelected = false; }, 150);
      });
      addBadge.addEventListener("click", ev => {
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
      });
      card.appendChild(addBadge);
    }

    if (hidden) {
      const hideToggle = document.createElement("button");
      hideToggle.type = "button";
      hideToggle.title = "Unhide song";
      hideToggle.className = "np-badge track-unhide";
      hideToggle.style.top = "0";
      hideToggle.style.right = "0";
      hideToggle.style.left = "auto";
      hideToggle.style.bottom = "auto";
      hideToggle.style.borderRadius = "0 0 0 5px";
      hideToggle.style.display = "inline-flex";
      hideToggle.style.alignItems = "center";
      hideToggle.style.justifyContent = "center";
      hideToggle.style.padding = "0";
      hideToggle.style.lineHeight = "1";
      hideToggle.innerHTML = '<i class="fa-solid fa-eye" style="font-size:10px;"></i>';
      hideToggle.addEventListener("click", ev => {
        ev.stopPropagation();
        setHidden(name, track.uri, false);
        renderTracks();
      });
      card.appendChild(hideToggle);
    }

    card.addEventListener("pointerdown", ev => {
      if (ev.button !== 0 || ev.target.closest(".track-unhide, .queue-add-badge")) return;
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
      if (ev.target.closest(".track-unhide, .queue-add-badge")) return;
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
        if (typeof schedulePreviewAfterPlay === "function") schedulePreviewAfterPlay(track);
      } catch (err) {
        setFeedback(err.message, true);
      }
    });
    return card;
  };

  const batchSize = 70;
  const appendBatch = () => {
    if (renderTracks._token !== renderToken) return;
    const frag = document.createDocumentFragment();
    const limit = Math.min(idx + batchSize, tracks.length);
    for (; idx < limit; idx++) {
      frag.appendChild(buildCard(tracks[idx], idx));
    }
    el.list.appendChild(frag);
    if (idx < tracks.length) {
      renderTracks._rafId = requestAnimationFrame(appendBatch);
    } else {
      renderTracks._rafId = null;
      paintSongsProgress(name);
      refreshNpPanel();
    }
  };

  appendBatch();
}

function highlightTracks() {
  if (!el || !el.list) return;
  const isQueueView = Boolean(typeof queueTabActive !== "undefined" && queueTabActive);
  const cards = [...el.list.querySelectorAll(".track")];
  cards.forEach(card => {
    card.classList.remove("current", "playing");
  });
  if (isQueueView) {
    const remainingManual = Array.isArray(manualQueue) ? manualQueue.filter(t => t && t.uri).length : 0;
    cards.forEach((card, idx) => {
      if (idx < remainingManual) {
        card.classList.add("current", "pinned", "manual-queued");
      } else {
        card.classList.remove("current", "pinned", "manual-queued");
      }
    });
    return;
  }
  if (!currentTrack) return;
  const activeName = typeof sourceName === "function" ? sourceName() : "";
  const tracks = typeof displayTracks === "function" && activeName ? displayTracks(activeName) : [];
  cards.forEach(card => {
    const uri = card.dataset.uri || "";
    const tIdx = card.dataset.index !== undefined ? Number(card.dataset.index) : -1;
    const t = Number.isInteger(tIdx) && tIdx >= 0 && tracks[tIdx] ? tracks[tIdx] : null;
    const matched = Boolean(
      (uri && currentTrack.uri && uri === currentTrack.uri) ||
      (t && typeof sameRecording === "function" && sameRecording(t, currentTrack))
    );
    if (matched) {
      card.classList.add("current", "playing");
    }
  });
}

function markGridHasTrack() {
  const cur = currentTrack && currentTrack.uri;
  if (!cur || !el || !el.grid) return;

  for (const btn of el.grid.children) {
    const name = btn.dataset.name;
    const entry = cache[name];
    let has = false;

    if (entry && Array.isArray(entry.tracks) && entry.tracks.length) {
      if (!(entry._uriSet instanceof Set) || entry._uriSetTimestamp !== entry.tracks.length) {
        entry._uriSet = new Set(entry.tracks.map(t => t && t.uri).filter(Boolean));
        entry._uriSetTimestamp = entry.tracks.length;
      }
      has = entry._uriSet.has(cur) || entry.tracks.some(t => sameRecording(t, currentTrack));
    } else if (entry && Array.isArray(entry._evictedUris)) {
      has = entry._evictedUris.includes(cur);
    }

    btn.classList.toggle("has-track", Boolean(has));
  }
}

function gridOrder(gridKey = "target") {
  const storageKey = gridKey === "source" ? "sp_source_order" : "sp_grid_order";
  const current = gridKey === "source"
    ? [...SOURCE_CANDIDATES]
    : Object.keys(PLAYLISTS).filter(n => !PLAYLISTS[n].extra);
  const raw = localStorage.getItem(storageKey);
  const base = (() => {
    if (!raw) return current;
    try {
      const stored = JSON.parse(raw);
      const inStored = stored.filter(n => current.includes(n));
      const newOnes = current.filter(n => !inStored.includes(n));
      return [...inStored, ...newOnes];
    } catch (_) {
      return current;
    }
  })();
  if (gridKey !== "source") return base;
  const targetOrder = gridOrder("target");
  const rank = new Map(targetOrder.map((n, i) => [n, i]));
  return [...base].sort((a, b) => {
    const ra = rank.has(a) ? rank.get(a) : Number.MAX_SAFE_INTEGER;
    const rb = rank.has(b) ? rank.get(b) : Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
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

function refreshSyncBadges(names) {
  const list = Array.isArray(names) && names.length ? names : Object.keys(PLAYLISTS);
  for (const name of list) {
    const entry = PLAYLISTS[name];
    const cached = cache[name];
    if (!entry || !cached) continue;
    const snap = window.wixSnapshotMap && entry.id ? window.wixSnapshotMap[entry.id] : null;
    if (snap) cached.snapshotId = snap;
    cached.dirty = false;
    cached.pendingSync = false;
  }
  writeCache();
  renderGrid("target");
  renderSourceGrid();
}

function syncHiddenGrid(name, hidden) {
  hideGrid(name, hidden, "source");
  hideGrid(name, hidden, "target");
  syncGridOrder(name);
  renderGrid("source");
  renderGrid("target");
  for (const gridId of ["source-grid", "target-grid"]) {
    const grid = document.getElementById(gridId);
    const btn = grid && grid.querySelector('button[data-name="' + CSS.escape(name) + '"]');
    if (!btn) continue;
    btn.classList.toggle("hidden-tile", Boolean(hidden));
    const minus = btn.querySelector(".grid-minus");
    if (minus) {
      minus.textContent = hidden ? "+" : "-";
      minus.title = hidden ? "Show playlist" : "Hide playlist";
    }
  }
}

function syncGridOrder(name) {
  const sourceOrder = getGridOrder("source");
  const targetOrder = getGridOrder("target");
  const idx = sourceOrder.indexOf(name);
  if (idx === -1) return;
  const nextTarget = targetOrder.filter(item => item !== name);
  const insertAt = Math.min(idx, nextTarget.length);
  nextTarget.splice(insertAt, 0, name);
  setGridOrder("target", nextTarget);
}

function syncGridOrder(name) {
  const order = typeof getGridOrder === "function" ? getGridOrder() : [];
  if (!Array.isArray(order) || !order.includes(name)) return;
  const next = order.filter(item => item !== name);
  next.push(name);
  if (typeof setGridOrder === "function") setGridOrder(next);
}

function openPlayerModeQueuePopup() {
  queueTabActive = true;
  const queueBtn = document.getElementById("songs-queue-tab-btn");
  if (queueBtn) queueBtn.classList.add("active");

  const npGrid = document.getElementById("np-grid");
  if (npGrid) {
    npGrid.style.display = "none";
    npGrid.classList.remove("open", "is-open", "queue-mode", "is-queue");
  }

  if (typeof renderQueueInTrackList === "function") {
    renderQueueInTrackList();
  }

  const pipWin = typeof trackListPipWindow !== "undefined" ? trackListPipWindow : null;
  if (typeof toggleTrackListPip === "function") {
    if (!pipWin || pipWin.closed) {
      toggleTrackListPip(true);
    }
    setTimeout(() => {
      queueTabActive = true;
      if (typeof renderQueueInTrackList === "function") {
        renderQueueInTrackList();
      }
      const activePip = typeof trackListPipWindow !== "undefined" ? trackListPipWindow : null;
      const pipList = activePip && !activePip.closed
        ? activePip.document.getElementById("track-list")
        : null;
      if (pipList) delete pipList.dataset.lastHtml;
      if (typeof syncTrackListPip === "function") syncTrackListPip(true);
    }, 60);
  }
}

function closePlayerModeQueueModal() {
  const modal = document.getElementById("play-mode-queue-modal");
  if (modal) modal.remove();
}

function openPlayerModeQueueModal(initialMode = "queue") {
  const forceTracks = initialMode === "tracks";
  const npGrid = document.getElementById("np-grid");
  if (npGrid) {
    npGrid.style.display = "none";
    npGrid.classList.remove("open", "is-open", "queue-mode", "is-queue");
  }

  if (forceTracks) {
    queueTabActive = false;
    const queueBtn = document.getElementById("songs-queue-tab-btn");
    if (queueBtn) queueBtn.classList.remove("active");
    if (typeof renderTracks === "function") renderTracks();
  } else if (typeof queueTabButtonClick === "function") {
    if (!queueTabActive) queueTabButtonClick(true);
    else if (typeof renderQueueInTrackList === "function") renderQueueInTrackList();
  } else {
    queueTabActive = true;
    if (typeof renderQueueInTrackList === "function") {
      renderQueueInTrackList();
    }
  }

  const queueBtn = document.getElementById("songs-queue-tab-btn");
  if (queueBtn) queueBtn.classList.toggle("active", !forceTracks);

  const existing = document.getElementById("play-mode-queue-modal");
  if (existing) {
    existing.remove();
    return;
  }

  const pipW = (typeof pipWindow !== "undefined" && pipWindow && !pipWindow.closed)
    ? (pipWindow.outerWidth || pipWindow.innerWidth || 584)
    : 584;
  const winW = Math.round(pipW);
  const winH = 540;

  const overlay = document.createElement("div");
  overlay.id = "play-mode-queue-modal";
  overlay.style.cssText = "position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(6,8,12,0.72);backdrop-filter:blur(1px);";

  const modal = document.createElement("div");
  modal.className = "pip-body pm-queue-modal";
  modal.style.cssText = `position:relative;width:min(${winW}px,96vw);height:min(${winH}px,92vh);border-radius:var(--r-md);border:1px solid var(--line);overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.8);display:flex;flex-direction:column;background:var(--backgroundGrad);`;

  const modalStyle = document.createElement("style");
  modalStyle.id = "pm-queue-modal-style";
  modalStyle.textContent = `
    #play-mode-queue-modal .pip-track-scroll {
      overflow-y:auto !important;
      overflow-x:hidden !important;
    }
    #play-mode-queue-modal .pip-track-scroll .np-grid-list,
    #play-mode-queue-modal .pip-track-scroll #track-list {
      display:grid !important;
      grid-template-columns:repeat(auto-fill,minmax(60px,1fr)) !important;
      gap:6px !important;
      align-content:start;
      width:100%;
      min-height:0 !important;
      height:auto !important;
      max-height:none !important;
      overflow:visible !important;
      padding-bottom:12px;
    }
    #play-mode-queue-modal .pip-track-scroll .track img {
      width:48px !important;
      height:48px !important;
      object-fit:cover;
      border-radius:var(--r-sm);
      flex-shrink:0;
    }
    #play-mode-queue-modal .pip-track-scroll .track-meta {
      min-width:0;
      overflow:hidden;
    }
    #play-mode-queue-modal .pip-track-scroll .track-name {
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
      font-size:10px;
      font-weight:600;
      line-height:1.2;
    }
    #play-mode-queue-modal .pip-track-scroll .track-artists {
      white-space:nowrap;
      overflow:hidden;
      text-overflow:ellipsis;
      font-size:9px;
      color:var(--scndry1);
      line-height:1.2;
    }
  `;
  modal.appendChild(modalStyle);

  const wrap = document.createElement("div");
  wrap.className = "pip-track-list-wrap";
  wrap.style.cssText = "display:flex;flex-direction:column;gap:6px;width:100%;height:100%;min-height:0;padding:6px;overflow:hidden;background:var(--backgroundGrad);box-sizing:border-box;";

  const titleBar = document.createElement("div");
  titleBar.className = "pip-track-title-bar";
  titleBar.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0;width:100%;padding:5px 8px;border-radius:var(--r-sm);background:var(--prmry3rad);border:1px solid var(--line);flex-shrink:0;position:relative;";

  const srcName = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");
  const srcEntry = (typeof PLAYLISTS !== "undefined" && PLAYLISTS[srcName]) || (typeof cache !== "undefined" && cache[srcName]) || null;
  const coverSrc = (srcEntry && srcEntry.image) || (typeof PLACEHOLDER !== "undefined" ? PLACEHOLDER : "");

  const titleImg = document.createElement("img");
  titleImg.alt = "";
  titleImg.style.cssText = `width:22px;height:22px;border-radius:4px;object-fit:cover;flex-shrink:0;border:1px solid var(--line);display:${coverSrc ? "block" : "none"};`;
  if (coverSrc) titleImg.src = coverSrc;

  const titleText = document.createElement("span");
  titleText.className = "pip-track-title-text";
  titleText.textContent = "Queue";
  titleText.style.cssText = "flex:1 1 0;min-width:0;font-size:12px;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";

  const pickerBadge = document.createElement("button");
  pickerBadge.type = "button";
  pickerBadge.title = "Select playlist";
  pickerBadge.style.cssText = "width:22px;height:22px;padding:0;border-radius:4px;border:1px solid var(--line);background:var(--surface-2);overflow:hidden;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;";

  const pickerImg = document.createElement("img");
  pickerImg.alt = "";
  pickerImg.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
  const syncPickerCover = () => {
    const activeName = typeof sourceName === "function" ? sourceName() : "";
    const activeEntry = (typeof PLAYLISTS !== "undefined" && PLAYLISTS[activeName]) || (typeof cache !== "undefined" && cache[activeName]) || null;
    const imgUrl = (activeEntry && activeEntry.image) || coverSrc || "";
    pickerImg.src = imgUrl;
    pickerImg.style.display = imgUrl ? "block" : "none";
    titleImg.src = imgUrl;
    titleImg.style.display = imgUrl ? "block" : "none";
  };
  syncPickerCover();
  pickerBadge.appendChild(pickerImg);

  pickerBadge.addEventListener("click", ev => {
    ev.stopPropagation();
    const oldPicker = modal.querySelector("#pm-playlist-picker");
    if (oldPicker) {
      oldPicker.remove();
      return;
    }
    const picker = document.createElement("div");
    picker.id = "pm-playlist-picker";
    picker.style.cssText = "position:absolute;top:38px;right:38px;z-index:9999;display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:4px;padding:6px;width:min(240px,calc(100% - 48px));max-height:190px;overflow-y:auto;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-sm);";

    const names = typeof gridOrder === "function"
      ? [...new Set([...gridOrder("source"), ...(typeof SOURCE_CANDIDATES !== "undefined" ? SOURCE_CANDIDATES : [])])]
      : Object.keys(typeof PLAYLISTS !== "undefined" ? PLAYLISTS : {});
    const currentListName = typeof sourceName === "function" ? sourceName() : "";

    for (const name of names) {
      const entry = (typeof PLAYLISTS !== "undefined" && PLAYLISTS[name]) || (typeof cache !== "undefined" && cache[name]);
      if (!entry) continue;
      const pBtn = document.createElement("button");
      pBtn.type = "button";
      pBtn.title = entry.label || name;
      pBtn.style.cssText = `width:34px;height:34px;padding:0;border-radius:4px;overflow:hidden;cursor:pointer;background:var(--bg);border:1px solid ${name === currentListName ? "var(--prmry1)" : "var(--line)"};`;
      const pImg = document.createElement("img");
      pImg.alt = "";
      pImg.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
      const imgUrl = entry.image || (typeof cache !== "undefined" && cache[name] && cache[name].image) || (typeof PLACEHOLDER !== "undefined" ? PLACEHOLDER : "");
      if (imgUrl) pImg.src = imgUrl;
      pBtn.appendChild(pImg);
      pBtn.addEventListener("click", async e => {
        e.stopPropagation();
        picker.remove();
        if (typeof selectSource === "function") {
          await selectSource(name, false, false);
        }
        syncPickerCover();
        paintModalContent();
      });
      picker.appendChild(pBtn);
    }

    modal.appendChild(picker);
    const closePicker = closeEv => {
      if (!picker.contains(closeEv.target) && !pickerBadge.contains(closeEv.target)) {
        picker.remove();
        document.removeEventListener("click", closePicker);
      }
    };
    setTimeout(() => document.addEventListener("click", closePicker), 0);
  });

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "outline-btn";
  closeBtn.style.cssText = "width:24px;height:24px;padding:0;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;";
  closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  closeBtn.addEventListener("click", closePlayerModeQueueModal);

  titleBar.append(titleImg, titleText, pickerBadge, closeBtn);

  const toolbar = typeof buildTrackListToolbar === "function" ? buildTrackListToolbar(document) : null;
  if (toolbar) toolbar.style.flexShrink = "0";

  const scroller = document.createElement("div");
  scroller.id = "pip-track-scroll";
  scroller.className = "pip-track-scroll";
  scroller.style.cssText = "flex:1 1 auto;min-height:0;width:100%;overflow-y:auto;overflow-x:hidden;display:block;";

  const list = document.createElement("div");
  list.id = "track-list";
  list.className = "np-grid-list";
  list.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(60px,1fr));gap:6px;align-content:start;width:100%;min-height:0;height:auto;max-height:none;overflow:visible;padding-bottom:12px;box-sizing:border-box;";

  const selectedCards = new Set();
  const selectedTracks = new Map();
  let rangeAnchorIdx = null;
  let selecting = false;
  let justSelected = false;
  let dismissBatchMenu = null;

  const paintCardSelected = (card, isSel) => {
    card.classList.toggle("batch-selected", isSel);
    card.style.outline = isSel ? "2px solid var(--prmry1)" : "";
    card.style.outlineOffset = isSel ? "-2px" : "";
    card.style.background = isSel ? "var(--surface-2)" : "";
  };

  const clearBatchSelection = () => {
    for (const c of selectedCards) paintCardSelected(c, false);
    selectedCards.clear();
    selectedTracks.clear();
    modal.querySelectorAll("#batch-context-menu").forEach(m => m.remove());
    if (dismissBatchMenu) {
      document.removeEventListener("click", dismissBatchMenu);
      document.removeEventListener("contextmenu", dismissBatchMenu);
      dismissBatchMenu = null;
    }
  };

  const openBatchContextMenu = (x, y, activeName) => {
    modal.querySelectorAll("#batch-context-menu").forEach(m => m.remove());
    const items = [...selectedTracks.values()];
    if (!items.length) return;

    const menu = document.createElement("div");
    menu.id = "batch-context-menu";
    menu.className = "track-context-menu";
    menu.style.cssText = "position:fixed;z-index:10070;";

    const header = document.createElement("div");
    header.style.cssText = "padding:6px 12px;font-size:12px;font-weight:600;color:var(--muted);border-bottom:1px solid var(--line);";
    header.textContent = items.length + (items.length === 1 ? " song selected" : " songs selected");

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Add to queue</span>';
    addBtn.addEventListener("click", ev => {
      ev.stopPropagation();
      for (let i = items.length - 1; i >= 0; i--) {
        if (typeof enqueueNext === "function") enqueueNext({ ...items[i], _queueKind: "manual" });
      }
      if (typeof setFeedback === "function") setFeedback("added " + items.length + " songs to queue", false);
      clearBatchSelection();
      paintModalContent();
    });

    const hideBtn = document.createElement("button");
    hideBtn.type = "button";
    hideBtn.innerHTML = '<i class="fa-solid fa-eye-slash"></i><span>Filter songs</span>';
    hideBtn.addEventListener("click", ev => {
      ev.stopPropagation();
      for (const t of items) {
        if (typeof setHidden === "function") setHidden(activeName, t.uri, true);
      }
      clearBatchSelection();
      if (typeof renderTracks === "function") renderTracks();
      if (typeof renderGrid === "function") renderGrid();
      paintModalContent();
    });

    menu.append(header, addBtn, hideBtn);

    if (items.some(t => typeof isHidden === "function" && isHidden(activeName, t.uri))) {
      const unhideBtn = document.createElement("button");
      unhideBtn.type = "button";
      unhideBtn.innerHTML = '<i class="fa-solid fa-eye"></i><span>Unfilter songs</span>';
      unhideBtn.addEventListener("click", ev => {
        ev.stopPropagation();
        for (const t of items) {
          if (typeof setHidden === "function") setHidden(activeName, t.uri, false);
        }
        clearBatchSelection();
        if (typeof renderTracks === "function") renderTracks();
        if (typeof renderGrid === "function") renderGrid();
        paintModalContent();
      });
      menu.appendChild(unhideBtn);
    }

    modal.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    const mRect = modal.getBoundingClientRect();
    const left = Math.min(x - mRect.left, mRect.width - rect.width - 8);
    const top = Math.min(y - mRect.top, mRect.height - rect.height - 8);
    menu.style.left = Math.max(8, left) + "px";
    menu.style.top = Math.max(8, top) + "px";

    dismissBatchMenu = closeEv => {
      if (!menu.contains(closeEv.target)) clearBatchSelection();
    };
    setTimeout(() => {
      if (!dismissBatchMenu) return;
      document.addEventListener("click", dismissBatchMenu);
      document.addEventListener("contextmenu", dismissBatchMenu);
    }, 50);
  };

  const bindAddBadge = (card, track, activeName) => {
    const addBadge = document.createElement("button");
    addBadge.type = "button";
    addBadge.title = "Add to queue";
    addBadge.innerHTML = '<i class="fa-solid fa-plus"></i>';
    addBadge.className = "np-badge np-badge-dark-left queue-add-badge";
    addBadge.style.cssText = "left:0;right:auto;border-radius:0 0 5px 0;z-index:3;";
    addBadge.addEventListener("pointerdown", ev => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      justSelected = true;
      if (typeof enqueueNext === "function") enqueueNext({ ...track, _queueKind: "manual" });
      if (typeof syncTrackListPip === "function") syncTrackListPip(true);
      paintModalContent();
      setTimeout(() => { justSelected = false; }, 150);
    });
    addBadge.addEventListener("click", ev => {
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
    });
    card.appendChild(addBadge);
    if (activeName && typeof isHidden === "function" && isHidden(activeName, track.uri)) {
      addBadge.style.display = "none";
    }
  };

  const readDotRatingFilter = () => {
    if (typeof ratingDot3Filter !== "undefined" && ratingDot3Filter) return "dot3";
    if (typeof ratingDot2Filter !== "undefined" && ratingDot2Filter) return "dot2";
    return "all";
  };

  const matchesDotRating = (track, filterVal) => {
    if (!filterVal || filterVal === "all") return true;
    const listName = filterVal === "dot3"
      ? (typeof RATING_LIST_3_NAME !== "undefined" ? RATING_LIST_3_NAME : "")
      : (typeof RATING_LIST_2_NAME !== "undefined" ? RATING_LIST_2_NAME : "");
    if (!listName) return true;
    if (typeof getRatingListEntry === "function") {
      const entry = getRatingListEntry(listName);
      const tracks = (entry && Array.isArray(entry.tracks)) ? entry.tracks : [];
      return tracks.some(t => t && (t.uri === track.uri || (typeof sameRecording === "function" && sameRecording(t, track))));
    }
    if (typeof getSongRating === "function") {
      return getSongRating(track.uri) >= (filterVal === "dot3" ? 3 : 2);
    }
    return true;
  };

  const paintModalContent = () => {
    clearBatchSelection();
    const isQueue = typeof queueTabActive !== "undefined" && Boolean(queueTabActive);
    const activeName = typeof sourceName === "function" ? sourceName() : "";
    titleText.textContent = isQueue ? "Queue" : (activeName || "Tracks");

    const slot = toolbar ? toolbar.querySelector("#pip-queue-toolbar-slot") : null;
    const qBtn = toolbar ? toolbar.querySelector("#pip-queue-view-btn") : null;
    if (qBtn) {
      qBtn.classList.toggle("on", isQueue);
      qBtn.classList.toggle("active", isQueue);
    }

    const filterStageVal = typeof songHiddenFilter !== "undefined"
      ? songHiddenFilter
      : (toolbar && toolbar.querySelector("#pip-track-filter")?.value) || "all";
    toolbar?.querySelectorAll("#pip-track-filter-stages button").forEach(b => {
      b.classList.toggle("active", b.dataset.value === filterStageVal);
    });

    const dotFilterVal = readDotRatingFilter();
    const searchVal = (toolbar && toolbar.querySelector(".songs-filter-input")?.value || "").trim().toLowerCase();
    list.innerHTML = "";

    if (isQueue) {
      if (slot) {
        slot.style.display = "flex";
        slot.innerHTML = "";
        if (typeof renderQueueToolbar === "function") {
          renderQueueToolbar(slot, document);
          const prepended = slot.querySelector(".queue-toolbar");
          if (prepended) {
            prepended.style.cssText = "display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px;width:100%;";
            prepended.querySelectorAll("button").forEach(b => {
              const txt = (b.textContent || "").trim().toLowerCase();
              if (txt.includes("bulk")) {
                b.addEventListener("click", ev => {
                  ev.preventDefault();
                  ev.stopPropagation();
                  if (typeof openAddToQueuePanel === "function") openAddToQueuePanel(document);
                }, { capture: true });
              } else if (txt.includes("clear")) {
                b.addEventListener("click", () => {
                  setTimeout(paintModalContent, 20);
                });
              }
            });
          }
        }
      }

      const upcoming = typeof queueUpcoming === "function" ? queueUpcoming(50) : [];
      const manualList = Array.isArray(manualQueue) ? manualQueue.filter(t => t && t.uri) : [];
      const items = [
        ...manualList.map((t, idx) => ({ ...t, _queueKind: "manual", _manualIndex: idx })),
        ...upcoming
          .filter(t => t && t.uri && t._queueKind !== "manual")
          .map((t, idx) => ({ ...t, _queueKind: t._queueKind || "auto", _autoIndex: idx }))
      ];

      items.forEach((t, i) => {
        const text = `${t.name || ""} ${t.artists || ""}`.toLowerCase();
        if (searchVal && !text.includes(searchVal)) return;
        const hidden = typeof isHidden === "function" && t.uri ? isHidden(activeName, t.uri) : false;
        if (filterStageVal === "hidden" && !hidden) return;
        if (filterStageVal === "unhidden" && hidden) return;
        if (!matchesDotRating(t, dotFilterVal)) return;
        const isManual = t._queueKind === "manual";
        const isCurrent = Boolean(
          (typeof currentTrack !== "undefined" && currentTrack && currentTrack.uri && t.uri === currentTrack.uri) ||
          (typeof currentTrack !== "undefined" && currentTrack && typeof sameRecording === "function" && sameRecording(t, currentTrack))
        );
        const card = document.createElement("div");
        card.className = "track" + (isCurrent ? " current" : "") + (isManual ? " pinned manual-queued" : "") + (hidden ? " dimmed" : "");
        card.dataset.uri = t.uri || "";
        card.dataset.index = String(i);
        card.innerHTML =
          (t.image ? `<img src="${t.image}" alt="" loading="lazy">` : "") +
          `<div class="track-meta"><div class="track-name">${t.name || ""}</div><div class="track-artists">${t.artists || ""}</div></div>`;
        const itemTrack = { ...t, _queueKind: isManual ? "manual" : "auto" };
        if (typeof attachQueueCardHandlers === "function") {
          attachQueueCardHandlers(card, itemTrack, list, document, window);
        }
        const remBadge = document.createElement("button");
        remBadge.type = "button";
        remBadge.title = "Remove from queue";
        remBadge.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        remBadge.className = "np-badge queue-remove-badge";
        remBadge.style.cssText = "top:0;right:0;left:auto;bottom:auto;border-radius:0 0 0 5px;z-index:3;";
        remBadge.addEventListener("pointerdown", ev => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          const src = (typeof getPlaybackSource === "function" && getPlaybackSource()) || (typeof sourceName === "function" ? sourceName() : "");
          if (!window._removedQueueUris) window._removedQueueUris = new Set();
          if (isManual) {
            if (Array.isArray(manualQueue)) {
              if (Number.isInteger(t._manualIndex) && manualQueue[t._manualIndex]) {
                manualQueue.splice(t._manualIndex, 1);
              } else {
                const mIdx = manualQueue.findIndex(x => x && x.uri === itemTrack.uri);
                if (mIdx !== -1) manualQueue.splice(mIdx, 1);
              }
              if (typeof saveManualQueue === "function") saveManualQueue();
            }
          } else {
            window._removedQueueUris.add(itemTrack.uri);
            if (typeof shuffleQueue !== "undefined" && Array.isArray(shuffleQueue)) {
              shuffleQueue = shuffleQueue.filter(u => u !== itemTrack.uri);
            }
            if (typeof removeUriFromUpcoming === "function") {
              removeUriFromUpcoming(src, itemTrack.uri);
            }
          }
          if (typeof syncQueueViews === "function") syncQueueViews();
          if (typeof syncTrackListPip === "function") syncTrackListPip(true);
          paintModalContent();
        });
        remBadge.addEventListener("click", ev => {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
        });
        card.appendChild(remBadge);
        list.appendChild(card);
      });
    } else {
      if (slot) {
        slot.style.display = "none";
        slot.innerHTML = "";
      }

      const rawTracks = (typeof cache !== "undefined" && cache[activeName] && Array.isArray(cache[activeName].tracks))
        ? cache[activeName].tracks
        : (typeof getDisplayTracks === "function" ? getDisplayTracks(activeName) : []);
      const curUri = typeof currentTrackUri === "function" ? currentTrackUri() : "";

      rawTracks.forEach((t, i) => {
        if (!t || !t.uri) return;
        const isLocalFile = typeof isSpotifyLocalTrack === "function" && isSpotifyLocalTrack(t);
        const hidden = (typeof isHidden === "function" && isHidden(activeName, t.uri)) || isLocalFile;
        if (filterStageVal === "hidden" && !hidden) return;
        if (filterStageVal === "unhidden" && hidden) return;
        if (!matchesDotRating(t, dotFilterVal)) return;
        const text = `${t.name || ""} ${t.artists || ""}`.toLowerCase();
        if (searchVal && !text.includes(searchVal)) return;

        const isCurrent = Boolean(
          t.uri === curUri ||
          (typeof currentTrack !== "undefined" && currentTrack && typeof sameRecording === "function" && sameRecording(t, currentTrack))
        );
        const card = document.createElement("div");
        card.className = "track" + (isCurrent ? " current" : "") + (hidden ? " dimmed" : "");
        card.dataset.uri = t.uri;
        card.dataset.index = String(i);
        card.innerHTML =
          (t.image ? `<img src="${t.image}" alt="" loading="lazy">` : "") +
          `<div class="track-meta"><div class="track-name">${t.name || ""}</div><div class="track-artists">${t.artists || ""}</div></div>`;

        if (!hidden) {
          bindAddBadge(card, t, activeName);
        } else {
          const hideToggle = document.createElement("button");
          hideToggle.type = "button";
          hideToggle.title = "Unhide song";
          hideToggle.className = "np-badge track-unhide";
          hideToggle.style.cssText = "top:0;right:0;left:auto;bottom:auto;border-radius:0 0 0 5px;display:inline-flex;align-items:center;justify-content:center;padding:0;line-height:1;z-index:3;";
          hideToggle.innerHTML = '<i class="fa-solid fa-eye" style="font-size:10px;"></i>';
          hideToggle.addEventListener("click", ev => {
            ev.stopPropagation();
            if (typeof setHidden === "function") setHidden(activeName, t.uri, false);
            if (typeof renderTracks === "function") renderTracks();
            if (typeof renderGrid === "function") renderGrid();
            paintModalContent();
          });
          card.appendChild(hideToggle);
        }

        card.addEventListener("pointerdown", ev => {
          if (ev.button !== 0 || ev.target.closest(".track-unhide, .queue-add-badge, .queue-remove-badge")) return;
          const startX = ev.clientX;
          const startY = ev.clientY;
          let dragging = false;
          let lastX = ev.clientX;
          let lastY = ev.clientY;
          const visited = new Set();

          const toggleSel = (c, tr) => {
            if (selectedCards.has(c)) {
              paintCardSelected(c, false);
              selectedCards.delete(c);
              selectedTracks.delete(tr.uri);
            } else {
              paintCardSelected(c, true);
              selectedCards.add(c);
              selectedTracks.set(tr.uri, tr);
            }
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
              toggleSel(card, t);
              visited.add(card);
            }
            if (moveEv.cancelable) moveEv.preventDefault();
            const under = document.elementFromPoint(lastX, lastY);
            const targetCard = under && under.closest("#play-mode-queue-modal #track-list .track");
            if (targetCard && !visited.has(targetCard)) {
              const tIdx = Number(targetCard.dataset.index);
              const tTrack = rawTracks[tIdx];
              if (tTrack) {
                visited.add(targetCard);
                toggleSel(targetCard, tTrack);
              }
            }
          };

          const onUp = () => {
            document.removeEventListener("pointermove", onMove);
            document.removeEventListener("pointerup", onUp);
            document.removeEventListener("pointercancel", onUp);
            if (selecting) {
              selecting = false;
              if (selectedTracks.size > 0) openBatchContextMenu(lastX, lastY, activeName);
              setTimeout(() => { justSelected = false; }, 150);
            }
          };

          document.addEventListener("pointermove", onMove, { passive: false });
          document.addEventListener("pointerup", onUp);
          document.addEventListener("pointercancel", onUp);
        });

        card.addEventListener("dblclick", ev => {
          if (ev.target.closest(".track-unhide, .queue-add-badge, .queue-remove-badge")) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (rangeAnchorIdx === null) {
            rangeAnchorIdx = i;
            clearBatchSelection();
            paintCardSelected(card, true);
            selectedCards.add(card);
            selectedTracks.set(t.uri, t);
            if (typeof setFeedback === "function") setFeedback("Range start set at #" + (i + 1) + " — double-tap another song", false);
          } else {
            const from = Math.max(0, Math.min(rangeAnchorIdx, i));
            const to = Math.min(rawTracks.length - 1, Math.max(rangeAnchorIdx, i));
            rangeAnchorIdx = null;
            clearBatchSelection();
            list.querySelectorAll(".track").forEach(c => {
              const ci = Number(c.dataset.index);
              const ct = rawTracks[ci];
              if (ci >= from && ci <= to && ct) {
                paintCardSelected(c, true);
                selectedCards.add(c);
                selectedTracks.set(ct.uri, ct);
              }
            });
            openBatchContextMenu(ev.clientX, ev.clientY, activeName);
          }
        });

        card.addEventListener("contextmenu", ev => {
          ev.preventDefault();
          if (selecting || justSelected || selectedTracks.size > 0) return;
          if (typeof openTrackContextMenu === "function") {
            openTrackContextMenu(ev.clientX, ev.clientY, t);
          }
        });

        if (typeof attachTrackTouchHold === "function") {
          attachTrackTouchHold(card, t);
        }

        card.addEventListener("click", async () => {
          if (justSelected) return;
          try {
            if (typeof setPlaybackSource === "function") setPlaybackSource(activeName);
            if (typeof resetShuffleQueue === "function") resetShuffleQueue(activeName, t.uri);
            if (typeof changedPlayingNow === "function") changedPlayingNow();
            const token = typeof getToken === "function" ? await getToken() : "";
            currentTrack = t;
            if (typeof playFromGesture === "function") await playFromGesture(t, token);
            if (typeof updatePlayerBar === "function") updatePlayerBar(t);
            if (typeof highlightTracks === "function") highlightTracks();
            if (typeof markGridHasTrack === "function") markGridHasTrack();
            if (typeof schedulePreviewAfterPlay === "function") schedulePreviewAfterPlay(t);
            paintModalContent();
          } catch (err) {
            if (typeof setFeedback === "function") setFeedback(err.message, true);
          }
        });

        list.appendChild(card);
      });
    }
  };

  if (toolbar) {
    const qBtn = toolbar.querySelector("#pip-queue-view-btn");
    if (qBtn) {
      qBtn.addEventListener("click", e => {
        e.preventDefault();
        e.stopImmediatePropagation();
        const nextQueue = !(typeof queueTabActive !== "undefined" && queueTabActive);
        queueTabActive = nextQueue;
        const mainQueueBtn = document.getElementById("songs-queue-tab-btn");
        if (mainQueueBtn) mainQueueBtn.classList.toggle("active", nextQueue);
        if (nextQueue && typeof renderQueueInTrackList === "function") {
          renderQueueInTrackList();
        } else if (!nextQueue && typeof renderTracks === "function") {
          renderTracks();
        }
        paintModalContent();
      }, { capture: true });
    }

    toolbar.querySelectorAll("#pip-track-filter-stages button").forEach(btn => {
      btn.addEventListener("click", () => {
        if (typeof songHiddenFilter !== "undefined") songHiddenFilter = btn.dataset.value;
        const sel = toolbar.querySelector("#pip-track-filter");
        if (sel) sel.value = btn.dataset.value;
        paintModalContent();
      }, { capture: true });
    });

    toolbar.querySelectorAll("[data-rating], [data-dots], .rating-dot, .dots-filter button, select[id*='rating'], select[id*='dot']").forEach(el => {
      const evName = el.tagName === "SELECT" ? "change" : "click";
      el.addEventListener(evName, () => {
        const val = el.dataset.rating ?? el.dataset.dots ?? el.dataset.value ?? el.value ?? "";
        if (typeof ratingFilter !== "undefined") ratingFilter = val;
        if (typeof songRatingFilter !== "undefined") songRatingFilter = val;
        if (typeof dotsFilter !== "undefined") dotsFilter = val;
        setTimeout(paintModalContent, 0);
      });
    });

    const dotBtn = toolbar.querySelector("#pip-cycle-dots-btn");
    if (dotBtn) {
      dotBtn.addEventListener("click", () => {
        setTimeout(paintModalContent, 0);
      });
    }

    const searchInput = toolbar.querySelector(".songs-filter-input");
    if (searchInput) searchInput.addEventListener("input", paintModalContent);
    const clearBtn = toolbar.querySelector(".songs-filter-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        paintModalContent();
      });
    }
  }

  paintModalContent();

  const queueSyncHooks = ["enqueueNext", "removeFromQueue", "clearManualQueue", "syncQueueViews"];
  const restoredHooks = [];
  for (const fnName of queueSyncHooks) {
    const orig = window[fnName];
    if (typeof orig !== "function" || orig._pmHooked) continue;
    const wrapped = function (...args) {
      const res = orig.apply(this, args);
      if (overlay.isConnected) paintModalContent();
      return res;
    };
    wrapped._pmHooked = true;
    window[fnName] = wrapped;
    restoredHooks.push([fnName, orig]);
  }

  const onQueueUpdated = () => {
    if (overlay.isConnected) {
      paintModalContent();
    }
  };
  document.addEventListener("queue:updated", onQueueUpdated);
  window.addEventListener("queue:updated", onQueueUpdated);
  const origCloseModal = closePlayerModeQueueModal;
  closePlayerModeQueueModal = () => {
    document.removeEventListener("queue:updated", onQueueUpdated);
    window.removeEventListener("queue:updated", onQueueUpdated);
    for (const [fnName, orig] of restoredHooks) {
      if (window[fnName] && window[fnName]._pmHooked) window[fnName] = orig;
    }
    origCloseModal();
  };

  scroller.appendChild(list);
  wrap.append(titleBar);
  if (toolbar) wrap.appendChild(toolbar);
  wrap.appendChild(scroller);
  modal.appendChild(wrap);
  overlay.appendChild(modal);

  overlay.addEventListener("click", ev => {
    if (ev.target === overlay) closePlayerModeQueueModal();
  });

  document.body.appendChild(overlay);
}

function handleDequeueClick() {
  const inPlayerMode = document.documentElement.classList.contains("pc-play-mode");
  if (!inPlayerMode) {
    if (typeof toggleNpPanel === "function") toggleNpPanel();
    return;
  }
  openPlayerModeQueueModal();
}


function setPlayModeState(active) {
  const isDesktop = window.matchMedia("(min-width: 641px)").matches;
  const enabled = Boolean(active && isDesktop);
  document.documentElement.classList.toggle("pc-play-mode", enabled);

  let coverBg = document.getElementById("play-mode-cover-bg");
  if (enabled) {
    if (!coverBg) {
      coverBg = document.createElement("div");
      coverBg.id = "play-mode-cover-bg";
      document.body.prepend(coverBg);
    }
    const syncCoverBg = () => {
      const node = document.getElementById("play-mode-cover-bg");
      if (!node || !document.documentElement.classList.contains("pc-play-mode")) return;
      const imgUrl = (typeof currentTrack !== "undefined" && currentTrack && currentTrack.image) || "";
      const nextBg = imgUrl ? `url("${imgUrl.replace(/"/g, "%22")}")` : "none";
      if (node.dataset.bgUrl !== nextBg) {
        node.dataset.bgUrl = nextBg;
        node.style.backgroundImage = nextBg;
      }
      node.style.display = "block";
    };
    syncCoverBg();
    if (!window._playModeCoverSyncBound) {
      window._playModeCoverSyncBound = true;
      const watchCoverBg = () => syncCoverBg();
      document.addEventListener("track:changed", watchCoverBg);
      window.addEventListener("track:changed", watchCoverBg);
      window._playModeCoverTimer = setInterval(watchCoverBg, 2000);
    }
  } else {
    if (window._playModeCoverTimer) {
      clearInterval(window._playModeCoverTimer);
      window._playModeCoverTimer = null;
    }
    window._playModeCoverSyncBound = false;
    if (coverBg) {
      coverBg.style.backgroundImage = "none";
      delete coverBg.dataset.bgUrl;
      coverBg.remove();
    }
  }

  const hideTimers = window._playModeTimers || (window._playModeTimers = {});
  const clearActivityTimers = () => {
    clearTimeout(hideTimers.idle);
    if (hideTimers.cleanup) {
      hideTimers.cleanup();
      hideTimers.cleanup = null;
    }
  };

  if (enabled) {
    if (typeof npPanel !== "undefined" && npPanel && typeof toggleNpPanel === "function") {
      toggleNpPanel();
    }
    const npGridOpen = document.getElementById("np-grid");
    if (npGridOpen) {
      npGridOpen.style.display = "none";
      npGridOpen.classList.remove("open", "is-open", "queue-mode", "is-queue");
    }

    sourcesCollapsed = true;
    localStorage.setItem("sp_sources_collapsed", "1");
    const sourceGrid = document.getElementById("source-grid");
    if (sourceGrid) sourceGrid.style.display = "none";
    const sourceBar = document.querySelector("#source-container .sources-bar");
    if (sourceBar && typeof sourceBar._paintEdit === "function") sourceBar._paintEdit();

    setTracksOpen(false);
    const songsToggle = document.querySelector(".songs-row .fill-btn");
    if (songsToggle) {
      songsToggle.classList.remove("active");
      songsToggle.innerHTML = '<span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1;"><span style="display:inline-flex;align-items:center;gap:2px;"><i class="fa-solid fa-list"></i><i class="fa-solid fa-chevron-down"></i></span><span style="font-size:8px;line-height:1;text-align:center;">Songs</span></span>';
    }
    const closeSongsBtn = document.querySelector(".songs-header .preview-close-btn");
    if (closeSongsBtn) closeSongsBtn.style.display = "none";

    document.querySelectorAll(".preview-settings.open, .preview-settings.is-open, .preview-settings[data-open='true']").forEach(panel => {
      panel.classList.remove("open", "is-open");
      panel.dataset.prevDisplay = panel.style.display || "";
      panel.style.display = "none";
    });
    const previewToggle = document.querySelector("[data-preview-settings-toggle], .preview-settings-toggle, #preview-settings-btn");
    if (previewToggle) previewToggle.setAttribute("aria-expanded", "false");

    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  } else if (document.fullscreenElement && document.exitFullscreen) {
    closePlayerModeQueueModal();
    document.exitFullscreen().catch(() => {});
  }

  const targets = [
    document.getElementById("app-header"),
    document.querySelector(".sources-bar"),
    document.querySelector(".songs-header"),
    ...document.querySelectorAll(".np-preset-pill, .np-preset-adj, .np-preset-fwd, .np-preset-back, .np-preview-badge"),
    document.querySelector(".target-bar:not(.target-bottom)"),
    document.getElementById("target-grid"),
    document.querySelector(".target-bar.target-bottom"),
    document.getElementById("bottom-version-footer")
  ];

  for (const node of targets) {
    if (!node) continue;
    if (enabled) {
      if (!node.dataset.prevDisplay) {
        node.dataset.prevDisplay = node.style.display || "";
      }
      node.style.display = "none";
    } else if (Object.prototype.hasOwnProperty.call(node.dataset, "prevDisplay")) {
      node.style.display = node.dataset.prevDisplay;
      delete node.dataset.prevDisplay;
    } else {
      node.style.display = "";
    }
  }

  const host = (el && el.main) || document.body;
  if (enabled) {
    if (!host.dataset.prevPlayStyle) {
      host.dataset.prevPlayStyle = host.getAttribute("style") || "";
    }
    host.style.position = "fixed";
    host.style.inset = "0";
    host.style.width = "100vw";
    host.style.height = "100dvh";
    host.style.minHeight = "100dvh";
    host.style.overflow = "hidden";
    host.style.display = "flex";
    host.style.flexDirection = "column";
    host.style.justifyContent = "center";
    host.style.alignItems = "center";
    host.style.background = "transparent";
    host.style.backgroundColor = "transparent";
  } else if (Object.prototype.hasOwnProperty.call(host.dataset, "prevPlayStyle")) {
    if (host.dataset.prevPlayStyle) {
      host.setAttribute("style", host.dataset.prevPlayStyle);
    } else {
      host.removeAttribute("style");
    }
    delete host.dataset.prevPlayStyle;
  }

  document.querySelectorAll("#np-grid, .np-grid, .queue-drawer, .queue-panel, [data-queue-panel], .preview-settings").forEach(overlay => {
    if (enabled) {
      if (!overlay.dataset.prevOverlayStyle) {
        overlay.dataset.prevOverlayStyle = overlay.getAttribute("style") || "";
      }
      overlay.style.position = "fixed";
      overlay.style.zIndex = "9500";
    } else if (Object.prototype.hasOwnProperty.call(overlay.dataset, "prevOverlayStyle")) {
      if (overlay.dataset.prevOverlayStyle) {
        overlay.setAttribute("style", overlay.dataset.prevOverlayStyle);
      } else {
        overlay.removeAttribute("style");
      }
      delete overlay.dataset.prevOverlayStyle;
    }
  });

  let exitBtn = document.getElementById("play-mode-exit-btn");
  clearActivityTimers();

  if (enabled) {
    if (!exitBtn) {
      exitBtn = document.createElement("button");
      exitBtn.type = "button";
      exitBtn.id = "play-mode-exit-btn";
      exitBtn.className = "preview-close-btn modalButtonTertiary";
      exitBtn.innerHTML = '<i class="fa-solid fa-arrow-left"></i>';
      exitBtn.title = "Exit Player Mode (Esc)";
      exitBtn.addEventListener("click", () => setPlayModeState(false));
    }
    exitBtn.style.cssText = "position:fixed;left:16px;right:16px;bottom:16px;width:calc(100% - 32px);max-width:640px;margin:0 auto;display:inline-flex;align-items:center;justify-content:center;gap:6px;z-index:9999;opacity:0;pointer-events:none;transition:opacity 0.2s ease;";
    document.body.appendChild(exitBtn);

    const revealExitBtn = () => {
      exitBtn.style.opacity = "1";
      exitBtn.style.pointerEvents = "auto";
      document.documentElement.classList.remove("pc-play-mode-cursor-hidden");
      clearTimeout(hideTimers.idle);
      hideTimers.idle = setTimeout(() => {
        exitBtn.style.opacity = "0";
        exitBtn.style.pointerEvents = "none";
        document.documentElement.classList.add("pc-play-mode-cursor-hidden");
      }, 6000);
    };

    const onMouseMove = () => revealExitBtn();
    const onKeyDown = e => {
      if (e.key === "Escape") {
        setPlayModeState(false);
      } else {
        revealExitBtn();
      }
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && document.documentElement.classList.contains("pc-play-mode")) {
        setPlayModeState(false);
      }
    };

    document.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    hideTimers.cleanup = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.documentElement.classList.remove("pc-play-mode-cursor-hidden");
    };
  } else if (exitBtn) {
    exitBtn.remove();
    document.documentElement.classList.remove("pc-play-mode-cursor-hidden");
  }

  const playModeBtn = document.getElementById("play-mode-btn");
  if (playModeBtn) playModeBtn.classList.toggle("on", enabled);
}

function setBootPlaylistProgress(loaded, total) {
  if (typeof OFFLINE !== "undefined" && OFFLINE) {
    window._bootDone = true;
    window._bootStepTotal = 0;
    window._bootStepCount = 0;
    window._bootMaxRatio = 1;
    clearTimeout(window._bootAuraClearTimer);
    document.documentElement.classList.remove("boot-loading");
    document.querySelectorAll(".boot-loading").forEach(n => n.classList.remove("boot-loading"));
    const artWrap = document.querySelector("#player-view .np-art-wrap");
    const playingFrom = document.getElementById("np-playing-from");
    if (artWrap) {
      artWrap.setAttribute("aria-busy", "false");
      artWrap.removeAttribute("data-boot-progress");
    }
    if (playingFrom) {
      delete playingFrom.dataset.bootUpdating;
      playingFrom.style.removeProperty("--boot-pct");
      if (typeof paintPlayingFromLabel === "function") paintPlayingFromLabel();
    }
    return;
  }
  const rawLoaded = Number(loaded);
  const rawTotal = Number(total);
  const localCount = Array.isArray(window.localPlaylists)
    ? window.localPlaylists.length
    : Number(window._bootLocalCount) || 0;
  const hasExplicitTotal = Number.isFinite(rawTotal) && rawTotal > 0;
  const adjustedTotal = hasExplicitTotal
    ? Math.max(1, rawTotal > localCount && rawTotal - localCount >= 1 ? rawTotal - localCount : rawTotal)
    : 0;

  const hasLoaded = Number.isFinite(rawLoaded) && rawLoaded >= 0;
  const isComplete = hasExplicitTotal && hasLoaded && rawLoaded >= rawTotal;

  if (rawLoaded === 0 && !isComplete) {
    window._bootDone = false;
    window._bootStepCount = 0;
    window._bootStepTotal = 0;
    window._bootMaxRatio = 0;
  }

  if (window._bootDone && !isComplete) {
    return;
  }

  if (adjustedTotal > 0 && window._bootStepTotal !== adjustedTotal && !isComplete) {
    window._bootStepTotal = adjustedTotal;
    window._bootStepCount = Math.min(adjustedTotal - 1, Number(window._bootStepCount) || 0);
  }

  const stepTotal = Math.max(1, adjustedTotal || window._bootStepTotal || 1);
  const prevSteps = Number(window._bootStepCount) || 0;
  const nextStep = isComplete
    ? stepTotal
    : Math.min(stepTotal - 1, prevSteps + (hasLoaded ? 1 : 0));

  window._bootStepCount = Math.max(prevSteps, nextStep);
  const activeStep = isComplete ? stepTotal : window._bootStepCount;
  const rawRatio = activeStep / stepTotal;
  const prevRatio = Number(window._bootMaxRatio) || 0;
  const ratio = isComplete ? 1 : Math.max(prevRatio, rawRatio);
  window._bootMaxRatio = ratio;
  const pctNum = isComplete ? 100 : Math.min(99, Math.round(ratio * 100));
  const pct = (isComplete ? 100 : Math.min(99.9, ratio * 100)).toFixed(1) + "%";

  const artWrap = document.querySelector("#player-view .np-art-wrap");
  const logo = document.querySelector("#app-header .header-logo");
  const playingFrom = document.getElementById("np-playing-from");
  const targets = [artWrap, logo, document.documentElement].filter(Boolean);

  for (const node of targets) {
    node.style.setProperty("--boot-pct", pct);
    node.classList.toggle("boot-loading", !isComplete && activeStep < stepTotal);
  }
  if (artWrap) {
    artWrap.setAttribute("aria-busy", !isComplete && activeStep < stepTotal ? "true" : "false");
    artWrap.dataset.bootProgress = `${pctNum}%`;
  }
  clearTimeout(window._bootAuraClearTimer);
  if (!isComplete && activeStep < stepTotal) {
    if (playingFrom) {
      playingFrom.dataset.bootUpdating = "1";
      playingFrom.style.setProperty("--boot-pct", pct);
      playingFrom.textContent = `SYNCING ${pctNum}%`;
    }
  } else {
    window._bootDone = true;
    window._bootMaxRatio = 1;
    if (playingFrom && playingFrom.dataset.bootUpdating === "1") {
      playingFrom.style.setProperty("--boot-pct", "100%");
      playingFrom.textContent = "SYNCING 100%";
    }
    window._bootAuraClearTimer = setTimeout(() => {
      window._bootStepTotal = 0;
      window._bootStepCount = 0;
      window._bootMaxRatio = 0;
      document.documentElement.classList.remove("boot-loading");
      document.querySelectorAll(".boot-loading").forEach(n => n.classList.remove("boot-loading"));
      if (artWrap) artWrap.removeAttribute("data-boot-progress");
      if (playingFrom) {
        delete playingFrom.dataset.bootUpdating;
        playingFrom.style.removeProperty("--boot-pct");
        if (typeof paintPlayingFromLabel === "function") paintPlayingFromLabel();
      }
    }, 350);
  }
}

function renderGrid(gridKey = "target") {
  const isSource = gridKey === "source";
  const gridEl = isSource ? document.getElementById("source-grid") : el.grid;
  if (!gridEl) return;
  gridEl.innerHTML = "";
  gridEl.style.touchAction = "pan-y";
  const hiddenNames = hiddenGrid(gridKey);
  const cur = currentTrack && currentTrack.uri;
  const playingSrc = getPlaybackSource();
  const orderedNames = isSource
    ? [...new Set([...gridOrder("source"), ...SOURCE_CANDIDATES])]
    : gridOrder("target");

  for (const name of orderedNames) {
    const entry = PLAYLISTS[name] || cache[name];
    if (!entry) continue;
    if (!isSource && (!PLAYLISTS[name] || entry.extra)) continue;
    const isTileHidden = hiddenNames.includes(name);
    if (isTileHidden && !showHiddenGrid) continue;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.name = name;
    btn.className = isSource
      ? "source-tile" + (name === sourceName() ? " active" : "")
      : "";
    btn.style.position = "relative";
    btn.style.touchAction = "pan-y";
    if (isSource && name === playingSrc) {
      btn.style.borderColor = "var(--trtry1)";
    }
    if (isTileHidden) btn.classList.add("hidden-tile");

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
      badge.className = "local-badge badgeSecondary";
      badge.textContent = "local";
      badge.style.cssText = "position:absolute;bottom:26px;left:6px;z-index:2;font-size:7px;padding:1px 5px;border-radius:4px;letter-spacing:0.04em;";
      btn.appendChild(badge);
    }

    const cachedEntry = cache[name];
    const snap = (typeof getWixSnapshot === "function" ? getWixSnapshot(entry.id) : null)
      || (window.wixSnapshotMap && entry.id ? window.wixSnapshotMap[entry.id] : null);
    const cachedSnap = cachedEntry ? (cachedEntry.snapshot_id || cachedEntry.snapshotId || null) : null;
    const hasCachedTracks = Boolean(
      cachedEntry && (
        (Array.isArray(cachedEntry.tracks) && cachedEntry.tracks.length > 0) ||
        (Array.isArray(cachedEntry._evictedUris) && cachedEntry._evictedUris.length > 0)
      )
    );
    const isWixSynced = Boolean(
      cachedEntry &&
      hasCachedTracks &&
      (snap ? cachedSnap === snap : Boolean(cachedSnap || cachedEntry.loadedAt))
    );
    if (isWixSynced && !entry.local) {
      const syncedBadge = document.createElement("span");
      syncedBadge.className = "local-badge badgePrimary";
      syncedBadge.textContent = "synced";
      syncedBadge.style.cssText = "position:absolute;bottom:26px;left:6px;z-index:2;font-size:7px;padding:1px 5px;border-radius:4px;letter-spacing:0.04em;";
      btn.appendChild(syncedBadge);
    }

    if (reorderMode) {
      btn.style.webkitTouchCallout = "none";
      btn.style.userSelect = "none";
      btn.addEventListener("contextmenu", ev => {
        ev.preventDefault();
      });

      const createSyncButton = () => {
        const sync = document.createElement("span");
        sync.className = "grid-sync";
        sync.setAttribute("role", "button");
        sync.innerHTML = '<i class="fa-solid fa-rotate"></i>';
        sync.title = "Sync this playlist";
        if (isSource) {
          sync.style.cssText = "position:absolute;top:6px;left:6px;right:auto;z-index:2;background:rgba(10,13,18,0.8);border:none;width:22px;height:22px;border-radius:4px;display:flex;align-items:center;justify-content:center;color:var(--text);cursor:pointer;";
        }
        sync.addEventListener("click", async ev => {
          ev.stopPropagation();
          if (sync.classList.contains("busy")) return;

          const icon = sync.querySelector("i");
          let spinAnim = null;

          const startSyncSpin = () => {
            sync.classList.add("busy");
            if (icon && typeof icon.animate === "function") {
              spinAnim = icon.animate(
                [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
                { duration: 900, iterations: Infinity, easing: "linear" }
              );
            }
          };

          const stopSyncSpin = () => {
            sync.classList.remove("busy");
            if (spinAnim) {
              spinAnim.cancel();
              spinAnim = null;
            }
          };

          const runSync = async forceOverride => {
            startSyncSpin();
            try {
              const token = typeof getToken === "function" ? await getToken() : "";
              const changed = await syncPlaylist(name, token, { force: forceOverride, override: forceOverride });
              if (!entry.local && changed) {
                try { await commitPlaylist(name, token); } catch (_) {}
              }
              if (cache[name] && !cache[name].ratingList && !cache[name].local) {
                cache[name].partial = false;
                cache[name].loadedAt = cache[name].loadedAt || Date.now();
                writeCache();
              }
              renderGrid("target");
              renderGrid("source");
              renderTracks();
              setFeedback(entry.local ? "pulled local " + name + " from Wix" : (changed ? "synced " + name : "synced " + name + " (unchanged)"), false);
            } catch (err) {
              setFeedback(err.message, true);
            } finally {
              stopSyncSpin();
            }
          };

          if (entry.local) {
            await runSync(true);
            return;
          }

          let forceOverride = false;
          const overrideWrap = document.createElement("label");
          overrideWrap.id = "sp-sync-override";
          overrideWrap.style.cssText = "display:flex;align-items:center;gap:6px;margin-top:6px;font-size:12px;cursor:pointer;color:var(--text);";
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.style.accentColor = "var(--prmry1)";
          cb.addEventListener("change", () => { forceOverride = cb.checked; });
          const txt = document.createElement("span");
          txt.textContent = "Override (sync even if unchanged)";
          overrideWrap.append(cb, txt);

          showAppDialog({
            type: "change",
            isQuestion: true,
            title: "Sync Playlist",
            text: "Do you want to sync " + name + " with Spotify now?",
            extraContent: overrideWrap,
            onConfirm: async () => {
              const dialogOverrideCb = document.querySelector("#sp-sync-override input[type='checkbox']");
              forceOverride = Boolean((dialogOverrideCb && dialogOverrideCb.checked) || cb.checked || forceOverride);
              await runSync(forceOverride);
            }
          });
        });
        return sync;
      };

      if (isSource && !entry.local) {
        const minus = document.createElement("span");
        minus.className = "grid-minus";
        minus.setAttribute("role", "button");
        minus.textContent = isTileHidden ? "+" : "-";
        minus.title = isTileHidden ? "Show playlist" : "Hide playlist";
        minus.style.cssText = "position:absolute;top:6px;right:6px;left:auto;z-index:2;background:rgba(10,13,18,0.8);border:none;width:22px;height:22px;border-radius:4px;display:flex;align-items:center;justify-content:center;color:var(--text);font-weight:bold;cursor:pointer;";
        minus.addEventListener("click", ev => {
          ev.stopPropagation();
          syncHiddenGrid(name, !isTileHidden);
        });
        btn.append(minus, createSyncButton());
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
        badge.textContent = isTileHidden ? "+" : "-";
        badge.title = isTileHidden ? "Show playlist" : "Hide playlist";
        badge.addEventListener("click", async ev => {
          ev.stopPropagation();
          syncHiddenGrid(name, !isTileHidden);
        });

        const sync = createSyncButton();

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
          const nextOrder = [...visible, ...hiddenOnes];
          saveGridOrder(nextOrder, gridKey);
          if (!isSource) {
            saveGridOrder(nextOrder, "source");
            renderGrid("source");
          }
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
      const hasTracks = cur && cachedEntry && Array.isArray(cachedEntry.tracks) && cachedEntry.tracks.some(t => sameRecording(t, currentTrack));
      const hasEvicted = cur && cachedEntry && Array.isArray(cachedEntry._evictedUris) && cachedEntry._evictedUris.includes(cur);
      if (hasTracks || hasEvicted) btn.classList.add("has-track");
      btn.addEventListener("click", () => {
        if (reorderMode || btn.dataset.justDragged) return;
        onAdd(name, btn);
      });
    }

    if (isSource && name === playingSrc) {
      const playingBadge = document.createElement("span");
      playingBadge.className = "local-badge badgeTertiary";
      playingBadge.textContent = "playing";
      playingBadge.style.cssText = "position:absolute;bottom:6px;right:6px;z-index:2;font-size:7px;padding:1px 5px;border-radius:4px;letter-spacing:0.04em;";
      btn.appendChild(playingBadge);
    }

    gridEl.appendChild(btn);
  }

  gridEl.classList.toggle("has-moving", Boolean(movingTile));
  if (!isSource) paintTargetBar();
  if (typeof syncPipState === "function") syncPipState();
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

function getIsoWeekNumber(date = new Date()) {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  return Math.ceil((((utcDate - yearStart) / 86400000) + 1) / 7);
}

async function openManualPlaylist(token) {
  const isMobile = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(max-width: 720px)").matches;
  const { overlay, box } = createToolOverlayShell("520px", "var(--backgroundGrad4)", "var(--prmry1)");
  overlay.style.background = "transparent";
  overlay.style.backdropFilter = "none";
  box.style.cssText = "margin:0;width:min(520px,92vw);max-height:88vh;overflow-y:auto;background-color:var(--bg);background-image:radial-gradient(circle at var(--x-0) var(--y-0),var(--bg) var(--s-start-0),transparent var(--s-end-0)),radial-gradient(circle at var(--x-1) var(--y-1),var(--bg) var(--s-start-1),transparent var(--s-end-1)),radial-gradient(circle at var(--x-2) var(--y-2),var(--prmry3) var(--s-start-2),transparent var(--s-end-2)),radial-gradient(circle at var(--x-3) var(--y-3),var(--prmry3) var(--s-start-3),transparent var(--s-end-3)),radial-gradient(circle at var(--x-4) var(--y-4),var(--scndry2) var(--s-start-4),transparent var(--s-end-4)),radial-gradient(circle at var(--x-5) var(--y-5),var(--prmry3) var(--s-start-5),transparent var(--s-end-5)),radial-gradient(circle at var(--x-6) var(--y-6),var(--trtry2) var(--s-start-6),transparent var(--s-end-6)),radial-gradient(circle at var(--x-7) var(--y-7),var(--scndry2) var(--s-start-7),transparent var(--s-end-7)),radial-gradient(circle at var(--x-8) var(--y-8),var(--prmry3) var(--s-start-8),transparent var(--s-end-8)),radial-gradient(circle at var(--x-9) var(--y-9),var(--prmry4) var(--s-start-9),transparent var(--s-end-9));background-blend-mode:normal;background-attachment:fixed;border:0px solid color-mix(in srgb,var(--prmry1) 55%,var(--line));box-shadow:0 20px 48px rgba(0,0,0,0.72);contain:none;";

  const head = document.createElement("div");
  head.className = "tool-head";
  head.style.cssText = "padding-bottom:10px;border-bottom:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));";
  const title = document.createElement("h3");
  title.textContent = "Paste Spotify track links";
  title.style.cssText = "margin:0;font-weight:800;color:var(--text);font-size:16px;";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "tool-close modalButtonTertiary";
  closeBtn.style.cssText = "width:30px;height:30px;padding:0;display:inline-flex;align-items:center;justify-content:center;";
  closeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
  head.append(title, closeBtn);

  const modeRow = document.createElement("div");
  modeRow.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;";
  const createModeBtn = document.createElement("button");
  createModeBtn.type = "button";
  createModeBtn.textContent = "Create";
  const addModeBtn = document.createElement("button");
  addModeBtn.type = "button";
  addModeBtn.textContent = "Add";
  modeRow.append(createModeBtn, addModeBtn);

  let mode = "create";
  let previousCustomName = "Manual " + new Date().toISOString().slice(0, 10);

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = "Playlist name";
  nameInput.value = previousCustomName;
  nameInput.style.cssText = "width:100%;background:var(--prmry3rad);color:var(--text);border:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));border-radius:var(--r-sm);padding:8px 10px;font-size:13px;outline:none;box-sizing:border-box;";

  const discoverRow = document.createElement("label");
  discoverRow.style.cssText = "display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--prmry1) 30%,var(--line));border-radius:var(--r-sm);font-size:12px;font-weight:700;cursor:pointer;";
  const discoverCheck = document.createElement("input");
  discoverCheck.type = "checkbox";
  discoverCheck.style.accentColor = "var(--prmry1)";
  const discoverText = document.createElement("span");
  const weekNum = getIsoWeekNumber();
  discoverText.textContent = `Discover Weekly ${weekNum}`;
  discoverRow.append(discoverCheck, discoverText);

  discoverCheck.addEventListener("change", () => {
    if (discoverCheck.checked) {
      previousCustomName = nameInput.value;
      nameInput.value = `Discover Weekly ${weekNum}`;
    } else {
      nameInput.value = previousCustomName || ("Manual " + new Date().toISOString().slice(0, 10));
    }
  });

  const localSelectWrap = document.createElement("div");
  localSelectWrap.style.cssText = "display:none;flex-direction:column;gap:4px;";
  const localSelectLabel = document.createElement("label");
  localSelectLabel.textContent = "Local playlist";
  localSelectLabel.style.cssText = "font-size:12px;font-weight:700;color:var(--scndry1);";
  const localSelect = document.createElement("select");
  localSelect.style.cssText = "width:100%;background:var(--prmry3rad);color:var(--text);border:1px solid color-mix(in srgb,var(--scndry1) 40%,var(--line));border-radius:var(--r-sm);padding:8px 10px;font-size:13px;outline:none;box-sizing:border-box;";

  const localNames = Object.keys(PLAYLISTS).filter(n => Boolean(PLAYLISTS[n] && PLAYLISTS[n].local));
  for (const n of localNames) {
    const opt = document.createElement("option");
    opt.value = n;
    opt.textContent = (cache[n] && cache[n].label) || PLAYLISTS[n].label || n;
    localSelect.appendChild(opt);
  }
  localSelectWrap.append(localSelectLabel, localSelect);

  const localRow = document.createElement("label");
  localRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--btnGradprimaryON);border:1px solid color-mix(in srgb,var(--prmry1) 40%,var(--line));border-radius:var(--r-sm);font-size:13px;font-weight:700;cursor:pointer;";
  const localText = document.createElement("span");
  localText.textContent = "Local playlist";
  let isLocal = false;
  const localToggle = document.createElement("button");
  localToggle.type = "button";
  localToggle.className = "modalButtonSecondary";
  const paintLocalToggle = () => {
    localToggle.classList.toggle("modalButtonSecondaryactive", isLocal);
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
  area.rows = isMobile ? 3 : 4;
  area.placeholder = "https://open.spotify.com/track/...";
  area.style.cssText = isMobile
    ? "width:100%;min-height:56px;max-height:110px;resize:vertical;background:var(--prmry3rad);color:var(--text);border:0px solid color-mix(in srgb,var(--scndry1) 35%,var(--line));border-radius:var(--r-sm);padding:8px;font-family:monospace;font-size:11px;line-height:1.35;outline:none;box-sizing:border-box;flex-shrink:0;"
    : "width:100%;min-height:72px;resize:vertical;background:var(--prmry3rad);color:var(--text);border:0px solid color-mix(in srgb,var(--scndry1) 35%,var(--line));border-radius:var(--r-sm);padding:10px;font-family:monospace;font-size:12px;line-height:1.45;outline:none;box-sizing:border-box;flex-shrink:0;";

  const previewGrid = document.createElement("div");
  previewGrid.className = "np-grid-list";
  previewGrid.style.cssText = isMobile
    ? "display:none;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));grid-auto-rows:max-content;align-content:start;gap:6px;flex:1 1 auto;min-height:88px;max-height:200px;overflow:auto;padding:6px;background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));border-radius:var(--r-sm);box-sizing:border-box;"
    : "display:none;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));grid-auto-rows:max-content;align-content:start;gap:8px;flex:1 1 auto;min-height:120px;max-height:260px;overflow:auto;padding:8px;background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--prmry1) 35%,var(--line));border-radius:var(--r-sm);box-sizing:border-box;";

  let previewToken = 0;
  let previewTimer = null;
  const resolvedCache = new Map();
  const inflightById = new Map();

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

  const ensureResolvedTracks = async ids => {
    const uniqueIds = [...new Set(ids)];
    const resolvedList = uniqueIds.map(id => {
      if (resolvedCache.has(id)) return resolvedCache.get(id);
      const hit = findTrackFallback("spotify:track:" + id);
      if (hit && hit.uri) {
        resolvedCache.set(id, hit);
        return hit;
      }
      return null;
    });

    const pendingIds = uniqueIds.filter((_, idx) => !resolvedList[idx]);
    if (pendingIds.length && typeof resolveTracksByIds === "function") {
      const waiting = pendingIds.filter(id => inflightById.has(id));
      const toFetch = pendingIds.filter(id => !inflightById.has(id));

      if (toFetch.length) {
        const activeToken = token || (!OFFLINE && typeof getToken === "function" ? await getToken() : "");
        if (activeToken) {
          const chunkSize = 50;
          for (let i = 0; i < toFetch.length; i += chunkSize) {
            const chunk = toFetch.slice(i, i + chunkSize);
            const promise = (async () => {
              const fetched = await resolveTracksByIds(chunk, activeToken);
              const byId = new Map();
              for (const r of (Array.isArray(fetched) ? fetched : [])) {
                if (!r || !r.uri) continue;
                const parts = r.uri.split(":");
                const rid = parts[parts.length - 1];
                byId.set(rid, r);
                byId.set(r.uri, r);
              }
              for (const id of chunk) {
                const found = byId.get(id) || byId.get("spotify:track:" + id) || null;
                if (found) resolvedCache.set(id, found);
              }
            })().finally(() => chunk.forEach(id => inflightById.delete(id)));
            chunk.forEach(id => inflightById.set(id, promise));
          }
        }
      }

      const promises = [...new Set([...waiting, ...toFetch].map(id => inflightById.get(id)).filter(Boolean))];
      if (promises.length) {
        await Promise.allSettled(promises);
      }
    }

    return uniqueIds.map(id => resolvedCache.get(id) || {
      uri: "spotify:track:" + id,
      name: id,
      artists: "",
      durationMs: 0,
      image: null
    });
  };

  const renderPreviewGrid = async () => {
    const seq = ++previewToken;
    const rawIds = typeof parseTrackIds === "function" ? parseTrackIds(area.value) : [];
    const ids = [...new Set(rawIds)];
    if (!ids.length) {
      previewGrid.innerHTML = "";
      previewGrid.style.display = "none";
      return;
    }

    previewGrid.style.display = "grid";
    const tracks = await ensureResolvedTracks(ids);
    if (seq !== previewToken) return;
    previewGrid.innerHTML = "";

    const buildCard = (id, uri, imageSrc, titleText, artistText) => {
      const card = document.createElement("div");
      card.className = "track";
      card.dataset.uri = uri;
      card.style.cssText = "position:relative;display:flex;flex-direction:column;width:100%;min-width:0;max-width:none;height:auto;min-height:0;align-self:start;margin:0;padding:4px;box-sizing:border-box;overflow:hidden;background:var(--surface);";

      const delBadge = document.createElement("button");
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

      const img = document.createElement("img");
      img.src = imageSrc;
      img.alt = "";
      img.loading = "lazy";
      img.style.cssText = "width:100%;aspect-ratio:1/1;object-fit:cover;display:block;flex-shrink:0;";

      const meta = document.createElement("div");
      meta.className = "track-meta";
      meta.style.cssText = "display:flex;flex-direction:column;gap:1px;min-width:0;max-width:100%;width:100%;overflow:hidden;padding-top:3px;";

      const nameEl = document.createElement("div");
      nameEl.className = "track-name";
      nameEl.textContent = titleText;
      nameEl.title = titleText;
      nameEl.style.cssText = "margin:0;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25;font-size:11px;font-weight:600;color:var(--text);";

      const artEl = document.createElement("div");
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

  const schedulePreviewGrid = () => {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreviewGrid, 250);
  };

  area.addEventListener("input", schedulePreviewGrid);
  area.addEventListener("paste", schedulePreviewGrid);

  const row = document.createElement("div");
  row.className = "tool-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "modalButtonSecondary";
  cancel.textContent = "Cancel";
  const submitBtn = document.createElement("button");
  submitBtn.type = "button";
  submitBtn.className = "tool-create modalButtonPrimary";
  submitBtn.textContent = "Create";
  row.append(cancel, submitBtn);

  const paintMode = () => {
    const isAdd = mode === "add";
    createModeBtn.className = isAdd ? "modalButtonSecondary" : "modalButtonPrimary modalButtonPrimaryactive";
    addModeBtn.className = isAdd ? "modalButtonPrimary modalButtonPrimaryactive" : "modalButtonSecondary";
    nameInput.style.display = isAdd ? "none" : "block";
    discoverRow.style.display = isAdd ? "none" : "flex";
    localRow.style.display = isAdd ? "none" : "flex";
    localSelectWrap.style.display = isAdd ? "flex" : "none";
    submitBtn.textContent = isAdd ? "Add" : "Create";
    submitBtn.disabled = isAdd && localNames.length === 0;
  };

  createModeBtn.addEventListener("click", () => {
    mode = "create";
    paintMode();
  });
  addModeBtn.addEventListener("click", () => {
    mode = "add";
    paintMode();
  });
  paintMode();

  box.append(head, modeRow, nameInput, discoverRow, localSelectWrap, localRow, area, previewGrid, row);
  document.body.appendChild(overlay);

  const dismiss = () => {
    clearTimeout(previewTimer);
    previewToken++;
    overlay.remove();
  };
  closeBtn.addEventListener("click", dismiss);
  cancel.addEventListener("click", dismiss);
  overlay.addEventListener("click", e => { if (e.target === overlay) dismiss(); });

  submitBtn.addEventListener("click", async () => {
    clearTimeout(previewTimer);
    previewToken++;
    const parsedIds = typeof parseTrackIds === "function" ? parseTrackIds(area.value) : [];
    const ids = [...new Set(parsedIds)];
    if (!ids.length) {
      setFeedback("ERROR no tracks", true);
      return;
    }
    submitBtn.disabled = true;
    const prevLabel = submitBtn.textContent;
    submitBtn.textContent = "...";
    try {
      const activeToken = token || (!OFFLINE && typeof getToken === "function" ? await getToken() : "");
      const tracks = await ensureResolvedTracks(ids);

      if (mode === "add") {
        const targetName = localSelect.value;
        if (!targetName || !PLAYLISTS[targetName] || !PLAYLISTS[targetName].local) {
          throw new Error("ERROR no local playlist selected");
        }
        const meta = PLAYLISTS[targetName];
        if (typeof ensureSourceTracksInMemory === "function") {
          await ensureSourceTracksInMemory(targetName, activeToken);
        }
        const existingEntry = cache[targetName] || {
          id: meta.id,
          label: meta.label || targetName,
          image: meta.image || null,
          loadedAt: Date.now(),
          tracks: [],
          local: true
        };
        const currentTracks = Array.isArray(existingEntry.tracks) ? existingEntry.tracks.slice() : [];
        const existingUris = new Set(currentTracks.map(t => t && t.uri).filter(Boolean));
        const appended = [
          ...currentTracks,
          ...tracks.filter(t => t && t.uri && !existingUris.has(t.uri))
        ];
        const image = existingEntry.image || meta.image || (appended.find(t => t && t.image) || {}).image || null;

        PLAYLISTS[targetName] = { ...meta, image, local: true };
        cache[targetName] = {
          ...existingEntry,
          id: meta.id,
          label: meta.label || targetName,
          image,
          loadedAt: Date.now(),
          total: appended.length,
          tracks: appended,
          local: true
        };
        writeCache();

        if (activeToken && typeof LOCAL_PLAYLISTS_URL === "string" && LOCAL_PLAYLISTS_URL) {
          const wixRes = await fetch(LOCAL_PLAYLISTS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accessToken: activeToken,
              playlistId: meta.id,
              label: meta.label || targetName,
              image,
              tracks: appended
            })
          });
          if (!wixRes.ok) throw new Error("ERROR wix save " + wixRes.status);
          const wixJson = await wixRes.json().catch(() => ({}));
          if (wixJson.error) throw new Error("ERROR wix save " + wixJson.error);
        }

        localStorage.setItem(SOURCE_KEY, targetName);
        renderSourceGrid();
        renderTracks();
        dismiss();
        setFeedback(`added ${tracks.length} to ${targetName}`, false);
        return;
      }

      const baseName = discoverCheck.checked
        ? `Discover Weekly ${weekNum}`
        : (nameInput.value.trim() || ("Manual " + new Date().toISOString().slice(0, 10)));

      if (isLocal) {
        const name = "local: " + baseName;
        const playlistId = "local_" + Date.now();
        const image = (tracks.find(t => t && t.image) || {}).image || null;
        PLAYLISTS[name] = { id: playlistId, label: name, image, local: true };
        if (!SOURCE_CANDIDATES.includes(name)) SOURCE_CANDIDATES.push(name);
        cache[name] = {
          id: playlistId,
          label: name,
          image,
          loadedAt: Date.now(),
          total: tracks.length,
          tracks,
          local: true
        };
        writeCache();
        if (activeToken && typeof LOCAL_PLAYLISTS_URL === "string" && LOCAL_PLAYLISTS_URL) {
          const wixRes = await fetch(LOCAL_PLAYLISTS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accessToken: activeToken,
              playlistId,
              label: name,
              image,
              tracks
            })
          });
          if (!wixRes.ok) throw new Error("ERROR wix save " + wixRes.status);
          const wixJson = await wixRes.json().catch(() => ({}));
          if (wixJson.error) throw new Error("ERROR wix save " + wixJson.error);
        }
        localStorage.setItem(SOURCE_KEY, name);
        renderSourceGrid();
        renderTracks();
        dismiss();
        setFeedback("created " + name, false);
        return;
      }

      const plRes = await fetch("https://api.spotify.com/v1/me/playlists", {
        method: "POST",
        headers: { Authorization: `Bearer ${activeToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: baseName, public: false, description: "Pasted track links" })
      });
      if (!plRes.ok) throw new Error("ERROR create " + plRes.status);
      const pl = await plRes.json();
      const uris = ids.map(id => "spotify:track:" + id);
      for (let i = 0; i < uris.length; i += 100) {
        const addRes = await fetch(`https://api.spotify.com/v1/playlists/${pl.id}/items`, {
          method: "POST",
          headers: { Authorization: `Bearer ${activeToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ uris: uris.slice(i, i + 100) })
        });
        if (!addRes.ok) throw new Error("ERROR add " + addRes.status);
      }
      PLAYLISTS[baseName] = { id: pl.id, label: baseName, image: null };
      SOURCE_CANDIDATES.push(baseName);
      await loadPlaylist(baseName, activeToken);
      try { await syncPlaylistToWix(baseName, activeToken); } catch (_) {}
      clearPlaylistsCache();
      localStorage.setItem(SOURCE_KEY, baseName);
      renderSourceGrid();
      renderTracks();
      dismiss();
      setFeedback("created " + baseName, false);
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = prevLabel;
      setFeedback(err.message, true);
    }
  });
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

let _syncEditButtonsState = null;

function syncEditButtonsState() {
  if (typeof _syncEditButtonsState === "function") {
    _syncEditButtonsState();
  }
}

function clearPlaylistLocalState() {
  const prefixes = [
    "sp_cache",
    "sp_playlists",
    "sp_playlist_index",
    "sp_rating_lists",
    "sp_ratings",
    "sp_hidden",
    "sp_ops",
    "sp_snap_check_",
    "sp_source_order",
    "sp_grid_order",
    "sp_source_hidden",
    "sp_grid_hidden"
  ];
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (prefixes.some(p => key === p || key.startsWith(p))) {
      localStorage.removeItem(key);
    }
  }
  for (const k of Object.keys(cache)) delete cache[k];
  if (typeof ratingListsCache === "object" && ratingListsCache) {
    for (const k of Object.keys(ratingListsCache)) delete ratingListsCache[k];
  }
  pendingQueue.length = 0;
  if (window._hiddenSets) window._hiddenSets = {};
  if (window._uriTrackMap) window._uriTrackMap.clear();
  _lastDisplayKey = "";
  _lastDisplayResult = [];
  _trackIndexCache = { name: "", uri: "", index: -1 };
  paintPendingButton();
}

async function flushPlaylistsFromWix() {
  if (OFFLINE) {
    setFeedback("ERROR offline mode", true);
    return;
  }
  const token = await getToken();
  if (!token) {
    setFeedback("ERROR no token", true);
    return;
  }
  setStatus("Flushing playlists from Wix...");
  clearPlaylistLocalState();
  try {
    try {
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
        }
      }
    } catch (_) {}

    await syncAllPlaylistsFromWix(token);
    const byId = {};
    for (const [name, entry] of Object.entries(PLAYLISTS)) {
      if (entry && entry.id && !entry.local && !entry.ratingList) byId[entry.id] = name;
    }
    const idxRes = await fetch(PLAYLIST_DATA_INDEX_URL + "?accessToken=" + encodeURIComponent(token));
    if (idxRes.ok) {
      const idxJson = await idxRes.json().catch(() => ({}));
      const items = Array.isArray(idxJson.items) ? idxJson.items : [];
      window.wixSnapshotMap = {};
      for (const item of items) {
        if (item.playlistId && item.snapshotId) window.wixSnapshotMap[item.playlistId] = item.snapshotId;
        const name = byId[item.playlistId];
        if (name) await applyPlaylistFromWix(name, token);
      }
    }

    await loadPendingFromWix(token);

    const opsRes = await fetch(OPS_URL + "?accessToken=" + encodeURIComponent(token) + "&since=" + encodeURIComponent(new Date(0).toISOString()));
    if (opsRes.ok) {
      const opsJson = await opsRes.json().catch(() => ({}));
      const opsItems = Array.isArray(opsJson.items) ? opsJson.items : [];
      let newest = "";
      const seen = new Set();
      for (const op of opsItems) {
        if (!op || !op.playlistId) continue;
        if (op.opId) {
          if (seen.has(op.opId)) continue;
          seen.add(op.opId);
        }
        const name = playlistNameById(op.playlistId);
        if (!name) continue;
        let entry = cache[name];
        if (!entry) {
          entry = {
            id: op.playlistId,
            label: name,
            image: PLAYLISTS[name] ? PLAYLISTS[name].image || null : null,
            loadedAt: 0,
            tracks: [],
            partial: Boolean(PLAYLISTS[name] && PLAYLISTS[name].local ? false : true)
          };
          cache[name] = entry;
        }
        if (!Array.isArray(entry.tracks)) entry.tracks = [];
        if (op.action === "remove") {
          entry.tracks = entry.tracks.filter(t => t && t.uri !== op.trackUri);
        } else if (op.action === "add") {
          let track = null;
          if (op.trackJson) {
            try { track = JSON.parse(op.trackJson); } catch (_) { track = null; }
          }
          if (!track) track = lookupTrack(op.trackUri);
          if (!track) track = { uri: op.trackUri, name: op.trackUri, artists: "", durationMs: 0, image: null };
          if (!entry.tracks.some(t => sameRecording(t, track))) entry.tracks.push(track);
        }
        const opTime = Date.parse(op.createdAt);
        if (Number.isFinite(opTime)) {
          entry.loadedAt = Math.max(Number(entry.loadedAt) || 0, opTime);
        }
        if (op.createdAt && op.createdAt > newest) newest = op.createdAt;
      }
      if (newest) localStorage.setItem(OPS_CURSOR_KEY, newest);
    }

    await syncPull(token);
    await syncRatingsPull(token);
    hydrateRatingListsState();
    writeCache();

    const active = sourceName();
    if (active && !cache[active] && !getRatingListEntry(active) && PLAYLISTS[active] && !PLAYLISTS[active].local) {
      await resolvePlaylistData(active, token);
    }

    renderSourceGrid();
    renderGrid("target");
    renderTracks();
    highlightTracks();
    markGridHasTrack();
    setStatus("");
    setFeedback("Flushed and synced from Wix", false);
  } catch (err) {
    setStatus("");
    setFeedback(err.message, true);
  }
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

  const flushBtn = document.createElement("button");
  flushBtn.type = "button";
  flushBtn.className = "outline-btn-trtry";
  flushBtn.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i>';
  flushBtn.title = "Flush local playlist cache and reload from Wix";

  const paintEdit = () => {
    const active = reorderMode || showHiddenGrid;
    editBtn.style.display = sourcesCollapsed ? "none" : "inline-flex";
    flushBtn.style.display = sourcesCollapsed ? "none" : "inline-flex";
    editBtn.classList.toggle("on", active);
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
    syncEditButtonsState();
    renderGrid("source");
    renderGrid("target");
    applyRatingGridVisibility();
  });

  flushBtn.addEventListener("click", async () => {
    if (flushBtn.disabled) return;
    flushBtn.disabled = true;
    const icon = flushBtn.querySelector("i");
    const spinAnim = icon && typeof icon.animate === "function"
      ? icon.animate(
          [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
          { duration: 900, iterations: Infinity, easing: "linear" }
        )
      : null;
    try {
      await flushPlaylistsFromWix();
    } finally {
      if (spinAnim) spinAnim.cancel();
      flushBtn.disabled = false;
    }
  });

  bar.append(label, collapse, editBtn, flushBtn);
  bar._paintEdit = paintEdit;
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
    syncEditButtonsState();
    renderGrid("target");
    renderGrid("source");
  });

  const reorderBtn = document.createElement("button");
  reorderBtn.type = "button";
  reorderBtn.className = "outline-btn-scndry";
  const paintReorder = () => {
    const active = reorderMode || showHiddenGrid;
    reorderBtn.classList.toggle("on", active);
    reorderBtn.innerHTML = '<i class="fa-solid fa-pen"></i><span>' + (reorderMode ? "Done" : "Edit") + '</span>';
    reorderBtn.title = reorderMode ? "Exit edit mode" : "Edit playlists";
  };
  paintReorder();
  reorderBtn.addEventListener("click", () => {
    reorderMode = !reorderMode;
    showHiddenGrid = reorderMode;
    syncEditButtonsState();
    renderGrid("target");
    renderGrid("source");
    applyRatingGridVisibility();
  });

  const flushBtn = document.createElement("button");
  flushBtn.type = "button";
  flushBtn.className = "outline-btn-trtry";
  flushBtn.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i><span>Flush</span>';
  flushBtn.title = "Flush local playlist cache and reload from Wix";
  flushBtn.addEventListener("click", async () => {
    flushBtn.disabled = true;
    try {
      await flushPlaylistsFromWix();
    } finally {
      flushBtn.disabled = false;
    }
  });

  const gridZoom = document.createElement("div");
  gridZoom.className = "zoom-group";
  const gridZoomIcon = document.createElement("i");
  gridZoomIcon.className = "fa-solid fa-table-cells";
  gridZoomIcon.title = "Grid size";
  const gDown = document.createElement("button");
  gDown.type = "button";
  gDown.className = "outline-btn-trtry";
  gDown.textContent = "-";
  const gUp = document.createElement("button");
  gUp.type = "button";
  gUp.className = "outline-btn-trtry";
  gUp.textContent = "+";
  for (const btn of [gDown, gUp]) {
    btn.style.fontWeight = "800";
    btn.style.fontSize = "15px";
  }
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
  right.append(reorderBtn, flushBtn, gridZoom);
  right.appendChild(pendingBtn);
  bottom.appendChild(right);

  el.grid.parentElement.insertBefore(bottom, el.grid.nextSibling);

  _syncEditButtonsState = () => {
    paintReorder();
    paintHidden();
    const srcBar = document.querySelector("#source-container .sources-bar");
    if (srcBar && typeof srcBar._paintEdit === "function") srcBar._paintEdit();
  };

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
    rootBtn.style.cssText = "background:var(--prmry4);border:1px solid var(--prmry3);color:var(--prmry1);padding:2px 6px;font-family:monospace;font-size:10px;font-weight:700;cursor:pointer;";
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
      row.style.cssText = `padding:7px 9px;border:1px solid ${expandable ? "var(--prmry3)" : "var(--line)"};background:var(--prmry3rad);display:flex;flex-direction:column;gap:4px;`;
      const top = document.createElement("div");
      top.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600;color:var(--text);";

      const titleBtn = document.createElement(expandable ? "button" : "span");
      if (expandable) {
        titleBtn.type = "button";
        titleBtn.style.cssText = "background:transparent;border:none;padding:0;color:var(--text);font-family:monospace;font-size:11px;font-weight:700;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;";
        titleBtn.innerHTML = `<i class="fa-solid fa-chevron-right" style="color:var(--prmry1);font-size:9px;"></i>`;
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
      row.style.cssText = `padding:7px 9px;border:1px solid ${expandable ? "var(--prmry3)" : "var(--line)"};background:${expandable ? "var(--backgroundGrad3)" : "var(--prmry3rad)"};display:flex;justify-content:space-between;align-items:center;gap:10px;`;

      if (expandable) {
        const keyBtn = document.createElement("button");
        keyBtn.type = "button";
        keyBtn.style.cssText = "background:transparent;border:none;padding:0;font-weight:700;color:var(--text);font-family:monospace;font-size:11px;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;word-break:break-word;";
        keyBtn.innerHTML = `<i class="fa-solid fa-chevron-right" style="color:var(--prmry1);font-size:9px;"></i>`;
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

async function openDiagnosticsModal() {
  const old = document.getElementById("diagnostics-modal");
  if (old) old.remove();

  const overlay = document.createElement("div");
  overlay.id = "diagnostics-modal";
  overlay.style.cssText = "position:fixed;inset:0;background:rgba(6,8,12,0.86);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px;box-sizing:border-box;";

  const box = document.createElement("div");
  box.style.cssText = "background:var(--surface);border:1px solid var(--line);border-radius:0;width:min(620px,95vw);max-height:86vh;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:14px;color:var(--text);position:relative;box-sizing:border-box;";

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
  closeBtn.addEventListener("click", () => overlay.remove());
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
  viewer.style.cssText = "display:none;flex-direction:column;gap:8px;background:var(--bg);border:1px solid var(--prmry1);padding:10px;";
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
  structuredPane.style.cssText = "max-height:220px;overflow:auto;font-family:monospace;font-size:11px;display:flex;flex-direction:column;gap:4px;";
  const rawPane = document.createElement("pre");
  rawPane.style.cssText = "display:none;margin:0;max-height:220px;overflow:auto;font-family:monospace;font-size:11px;white-space:pre-wrap;word-break:break-word;color:var(--text);";

  let activeParsed = null;
  let activeRawText = "";
  let rawMode = false;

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
    rawMode = false;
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
  wixHead.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";
  const wixTitle = document.createElement("span");
  wixTitle.textContent = "WIX STORAGE";
  wixTitle.style.cssText = "font-size:10px;font-weight:700;letter-spacing:0.08em;color:var(--muted);font-family:monospace;";
  const checkWixBtn = document.createElement("button");
  checkWixBtn.type = "button";
  checkWixBtn.className = "outline-btn-scndry";
  checkWixBtn.style.cssText = "padding:4px 10px;font-size:10px;border-radius:0;font-family:monospace;";
  checkWixBtn.textContent = "CHECK WIX";
  const wixBox = document.createElement("div");
  wixBox.style.cssText = "background:var(--bg);border:1px solid var(--line);padding:8px 10px;font-family:monospace;font-size:11px;max-height:150px;overflow-y:auto;white-space:pre-wrap;color:var(--muted);";
  wixBox.textContent = OFFLINE ? "OFFLINE mode active" : "Click \"CHECK WIX\" to inspect index & pending items.";

  checkWixBtn.addEventListener("click", async () => {
    if (OFFLINE) {
      wixBox.textContent = "OFFLINE mode is ON — disable offline mode to query Wix.";
      return;
    }
    checkWixBtn.disabled = true;
    wixBox.textContent = "Checking Wix...";
    try {
      const token = await getToken();
      if (!token) {
        wixBox.textContent = "ERROR no token";
        return;
      }
      const [idxRes, pendRes] = await Promise.all([
        fetch(PLAYLIST_DATA_INDEX_URL + "?accessToken=" + encodeURIComponent(token)),
        fetch(PENDING_URL + "?accessToken=" + encodeURIComponent(token))
      ]);
      const idxJson = idxRes.ok ? await idxRes.json() : { error: "HTTP " + idxRes.status };
      const pendJson = pendRes.ok ? await pendRes.json() : { error: "HTTP " + pendRes.status };
      const indexItems = Array.isArray(idxJson.items) ? idxJson.items : [];
      const pendingItems = Array.isArray(pendJson.items) ? pendJson.items : [];
      const lines = [
        `Index status: ${idxJson.error ? "ERR " + idxJson.error : idxItemsCountText(indexItems.length)}`,
        ...indexItems.slice(0, 20).map(it => `  - ${it.playlistId} | loadedAt=${it.loadedAt || 0} | snap=${it.snapshotId || "-"}`),
        `Pending items: ${pendJson.error ? "ERR " + pendJson.error : pendingItems.length}`
      ];
      wixBox.textContent = lines.join("\n");
    } catch (err) {
      wixBox.textContent = "ERROR " + err.message;
    } finally {
      checkWixBtn.disabled = false;
    }
  });

  function idxItemsCountText(n) {
    return `${n} playlists`;
  }

  wixHead.append(wixTitle, checkWixBtn);
  wixSection.append(wixHead, wixBox);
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
    openDiagnosticsModal();
  });
  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "outline-btn";
  doneBtn.style.cssText = "border-radius:0;font-family:monospace;font-size:11px;";
  doneBtn.textContent = "CLOSE";
  doneBtn.addEventListener("click", () => overlay.remove());
  rightGroup.append(clearLogBtn, doneBtn);

  actions.append(ioGroup, rightGroup);
  box.appendChild(actions);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
  overlay.addEventListener("click", e => {
    if (e.target === overlay) overlay.remove();
  });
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
  versionSpan.style.cssText = "color: var(--white); margin-right: 12px; font-size: 10px; font-family: monospace;";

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
    bottomVersion.style.cssText = "text-align: left; color: var(--white); font-size: 11px; font-family: monospace; margin: 20px 0 10px 0; padding: 1px;";
    el.main.appendChild(bottomVersion);
  }
  bottomVersion.textContent = VERSION_NUMBER;

  document.querySelectorAll("h1, h2, h3, header").forEach(node => {
    if (node.closest("#app-header")) return;
    if (node.textContent.trim().startsWith("spotifylter")) node.style.display = "none";
  });
}

function syncActiveToolTile(activeToolId = null) {
  for (const tile of document.querySelectorAll("#tools-grid .tool-tile")) {
    const isActive = Boolean(activeToolId && tile.dataset.tool === activeToolId);
    tile.classList.toggle("is-open", isActive);
    if (tile.dataset.tool !== "offline") {
      tile.classList.toggle("active", isActive);
    }
  }
}

function setToolPanelOpen(panel, toolId) {
  if (!panel) return;
  panel.dataset.tool = toolId;
  syncActiveToolTile(toolId);
}

async function renderToolsGrid() {
  const grid = document.getElementById("tools-grid");
  if (!grid) return;
  grid.innerHTML = "";
  grid.style.display = toolsCollapsed ? "none" : "grid";
  if (toolsCollapsed) return;
  const openPanel = document.getElementById("tool-panel");
  const activeTool = openPanel ? openPanel.dataset.tool : null;

  const closeToolsBtn = document.createElement("button");
  closeToolsBtn.type = "button";
  closeToolsBtn.className = "close-tile";
  closeToolsBtn.innerHTML = '<i class="fa-solid fa-xmark"></i><span>Close Tools</span>';
  closeToolsBtn.title = "Close tools";
  closeToolsBtn.addEventListener("click", () => closeToolPanel(true));
  grid.appendChild(closeToolsBtn);

  for (const t of TOOLS) {
    if (t.id === "localplaylist") continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tool-tile";
    btn.dataset.tool = t.id;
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
        syncHierarchyUI();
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
        btn.style.background = OFFLINE ? "var(--white)" : "";
        btn.style.color = OFFLINE ? "var(--prmry4)" : "";
        btn.style.border = OFFLINE ? "1px solid var(--white)" : "";
        const icon = btn.querySelector("i");
        if (icon) icon.style.color = OFFLINE ? "var(--prmry4)" : "";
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
  syncActiveToolTile(activeTool);
}

function hierarchyDiscoverWeeklyOnly() {
  const raw = localStorage.getItem("sp_hierarchy_discover_only");
  return raw === null ? true : raw === "1";
}

function isNowPlayingLocalDiscoverWeekly() {
  const src = typeof getPlaybackSource === "function"
    ? getPlaybackSource()
    : (typeof playbackSourceName !== "undefined" ? playbackSourceName : "");
  const meta = PLAYLISTS && src ? PLAYLISTS[src] : null;
  if (!meta || !meta.local) return false;
  const normalized = String(meta.label || src || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return normalized.includes("discover weekly");
}

function openHierarchyPanel() {
  const existing = document.getElementById("tool-panel");
  if (existing && existing.dataset.tool === "hierarchy") {
    closeToolPanel(false);
    return;
  }
  if (existing) existing.remove();

  const { panel, close } = createToolModalSurface({
    id: "tool-panel",
    title: "Hierarchy",
    badgeText: "Cascade",
    accentVar: "var(--trtry1)",
    buttonVariant: "tertiary",
    maxWidth: "560px",
    onClose: () => closeToolPanel(false)
  });

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = "When you add a song to a playlist, also add it to the linked ones below. Cascades downstream. Only runs while the toggle is ON. Removing a song only removes it from the playlist you clicked.";
  panel.appendChild(hint);

  const toggleRow = document.createElement("div");
  toggleRow.className = "hierarchy-toggle-row";
  toggleRow.style.cssText = "background:var(--btnGradprimaryON);border-color:color-mix(in srgb,var(--trtry1) 45%,var(--line));";
  const toggleLabel = document.createElement("span");
  toggleLabel.textContent = "Cascade";
  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "modalButtonPrimary";
  const paintToggle = () => {
    toggleBtn.classList.toggle("modalButtonPrimaryactive", hierarchyOn());
    toggleBtn.innerHTML = hierarchyOn()
      ? '<i class="fa-solid fa-toggle-on"></i><span>ON</span>'
      : '<i class="fa-solid fa-toggle-off"></i><span>OFF</span>';
  };
  paintToggle();
  toggleBtn.addEventListener("click", () => {
    setHierarchyOn(!hierarchyOn());
    paintToggle();
    syncHierarchyUI();
  });
  toggleRow.append(toggleLabel, toggleBtn);
  panel.appendChild(toggleRow);

  const discoverRow = document.createElement("label");
  discoverRow.className = "hierarchy-option";
  discoverRow.style.cssText = "padding:8px 10px;border-radius:var(--r-sm);background:var(--surface);border:1px solid color-mix(in srgb,var(--trtry1) 35%,var(--line));cursor:pointer;";
  const discoverCb = document.createElement("input");
  discoverCb.type = "checkbox";
  discoverCb.checked = hierarchyDiscoverWeeklyOnly();
  discoverCb.style.accentColor = "var(--trtry1)";
  discoverCb.addEventListener("change", () => {
    localStorage.setItem("sp_hierarchy_discover_only", discoverCb.checked ? "1" : "0");
  });
  const discoverSpan = document.createElement("span");
  discoverSpan.textContent = "Aplicar solo para Discover Weekly";
  discoverRow.append(discoverCb, discoverSpan);
  panel.appendChild(discoverRow);

  const list = document.createElement("div");
  list.className = "hierarchy-list";
  list.style.cssText = "background:var(--prmry3rad);border-color:color-mix(in srgb,var(--trtry1) 30%,var(--line));";
  panel.appendChild(list);

  const names = Object.keys(PLAYLISTS).filter(n => !PLAYLISTS[n].extra);

  for (const name of names) {
    const row = document.createElement("div");
    row.className = "hierarchy-row";
    row.style.cssText = "border:1px solid transparent;border-radius:var(--r-sm);margin-bottom:3px;background:var(--surface);";

    const header = document.createElement("button");
    header.type = "button";
    header.className = "hierarchy-header";
    const title = document.createElement("span");
    title.textContent = name;
    const summary = document.createElement("span");
    summary.className = "hierarchy-summary";
    const dests = (hierarchyMap()[name] || []);
    summary.textContent = dests.length ? "-> " + dests.join(", ") : "-> none";
    summary.style.color = dests.length ? "var(--trtry1)" : "var(--grey)";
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
      cb.style.accentColor = "var(--trtry1)";
      cb.addEventListener("change", () => {
        const m = hierarchyMap();
        const cur = (m[name] || []).slice();
        const idx = cur.indexOf(other);
        if (cb.checked && idx === -1) cur.push(other);
        if (!cb.checked && idx !== -1) cur.splice(idx, 1);
        if (cur.length) m[name] = cur; else delete m[name];
        setHierarchyMap(m);
        summary.textContent = cur.length ? "-> " + cur.join(", ") : "-> none";
        summary.style.color = cur.length ? "var(--trtry1)" : "var(--grey)";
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
      row.style.borderColor = open ? "transparent" : "color-mix(in srgb,var(--trtry1) 45%,var(--line))";
    });

    row.appendChild(body);
    list.appendChild(row);
  }

  document.getElementById("tool-panel-host").appendChild(panel);
  setToolPanelOpen(panel, "hierarchy");
}

async function openLocalPlaylistTool(token) {
  const existing = document.getElementById("tool-panel");
  if (existing && existing.dataset.tool === "localplaylist") {
    closeToolPanel(false);
    return;
  }
  if (existing) existing.remove();

  const { panel, close } = createToolModalSurface({
    id: "tool-panel",
    title: "Create Local Playlist",
    badgeText: "Wix Local",
    accentVar: "var(--scndry1)",
    buttonVariant: "secondary",
    maxWidth: "540px",
    onClose: () => closeToolPanel(false)
  });

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = "Paste Spotify track links below. This playlist will be saved locally on Wix with a special label.";
  panel.appendChild(hint);

  const nameWrap = document.createElement("label");
  nameWrap.className = "tool-label";
  nameWrap.textContent = "Playlist name";
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.value = "Local " + new Date().toISOString().slice(0, 10);
  nameInput.style.cssText = "background:var(--prmry3rad);border-color:color-mix(in srgb,var(--scndry1) 40%,var(--line));";
  nameWrap.appendChild(nameInput);
  panel.appendChild(nameWrap);

  const area = document.createElement("textarea");
  area.rows = 10;
  area.style.cssText = "width:100%;resize:vertical;background:var(--bg);color:var(--text);border:1px solid color-mix(in srgb,var(--scndry1) 40%,var(--line));border-radius:var(--r-sm);padding:8px;font-family:monospace;font-size:12px;outline:none;";
  area.placeholder = "https://open.spotify.com/track/...";
  panel.appendChild(area);

  const actions = document.createElement("div");
  actions.className = "tool-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "modalButtonSecondary";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => closeToolPanel(false));
  const create = document.createElement("button");
  create.type = "button";
  create.className = "tool-create modalButtonPrimary";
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

      await fetch(LOCAL_PLAYLISTS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: token,
          playlistId,
          label: playlistName,
          image: tracks[0] ? tracks[0].image : null,
          tracks
        })
      });

      localStorage.setItem(SOURCE_KEY, playlistName);
      renderSourceGrid();
      renderTracks();
      closeToolPanel(false);
      setFeedback("created local playlist " + playlistName, false);
    } catch (err) {
      create.disabled = false;
      create.textContent = "Save local playlist";
      setFeedback(err.message, true);
    }
  });

  document.getElementById("tool-panel-host").appendChild(panel);
  setToolPanelOpen(panel, "localplaylist");
}

async function openSliceTool(token) {
  const existing = document.getElementById("tool-panel");
  if (existing && existing.dataset.tool === "slice") {
    closeToolPanel(false);
    return;
  }
  if (existing) existing.remove();

  const { panel, close } = createToolModalSurface({
    id: "tool-panel",
    title: "Slice Playlist",
    badgeText: "Offline Split",
    accentVar: "var(--trtry1)",
    buttonVariant: "tertiary",
    maxWidth: "540px",
    onClose: () => closeToolPanel(false)
  });

  const hint = document.createElement("p");
  hint.className = "tool-hint";
  hint.textContent = "Split a loaded playlist into smaller local parts by track count, entirely offline without calling the Spotify API.";
  panel.appendChild(hint);

  const originWrap = document.createElement("label");
  originWrap.className = "tool-label";
  originWrap.textContent = "Playlist to slice";
  const originSelect = document.createElement("select");
  originSelect.style.cssText = "background:var(--prmry3rad);border-color:color-mix(in srgb,var(--trtry1) 40%,var(--line));";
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
  sizeInput.style.cssText = "background:var(--prmry3rad);color:var(--text);border:1px solid color-mix(in srgb,var(--trtry1) 40%,var(--line));border-radius:var(--r-sm);padding:8px 12px;outline:none;";
  sizeWrap.appendChild(sizeInput);
  panel.appendChild(sizeWrap);

  const preview = document.createElement("p");
  preview.className = "tool-preview";
  preview.style.cssText = "padding:8px 10px;border-radius:var(--r-sm);background:var(--prmry3rad);border:1px solid color-mix(in srgb,var(--trtry1) 40%,var(--line));color:var(--trtry1);";
  panel.appendChild(preview);

  const updatePreview = () => {
    const name = originSelect.value;
    const tracks = (cache[name] && cache[name].tracks) || [];
    const chunkSize = Math.max(1, parseInt(sizeInput.value, 10) || 500);
    const parts = Math.ceil(tracks.length / chunkSize);
    preview.textContent = `${tracks.length} total tracks -> ${parts} local parts of ~${chunkSize} tracks`;
  };

  originSelect.addEventListener("change", updatePreview);
  sizeInput.addEventListener("input", updatePreview);
  updatePreview();

  const actions = document.createElement("div");
  actions.className = "tool-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "modalButtonSecondary";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => closeToolPanel(false));

  const create = document.createElement("button");
  create.type = "button";
  create.className = "tool-create modalButtonPrimary";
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
          await fetch(LOCAL_PLAYLISTS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accessToken: token,
              playlistId,
              label: partName,
              image,
              tracks: chunk
            })
          }).catch(() => {});
        }
        createdCount++;
      }

      writeCache();
      renderSourceGrid();
      renderGrid();
      closeToolPanel(false);
      setFeedback(`Successfully created ${createdCount} local parts from ${name}`, false);
    } catch (err) {
      create.disabled = false;
      create.textContent = "Create local parts";
      setFeedback(err.message, true);
    }
  });

  document.getElementById("tool-panel-host").appendChild(panel);
  setToolPanelOpen(panel, "slice");
}

async function openTool(toolId, token) {
  const existing = document.getElementById("tool-panel");
  if (existing && existing.dataset.tool === toolId) {
    closeToolPanel(false);
    return;
  }
  if (existing) existing.remove();

  const meta = {
    combine:   { title: "Combine",   hint: "Union of the checked playlists. Duplicates are dropped.", accent: "var(--prmry1)", variant: "primary" },
    subtract:  { title: "Subtract",  hint: "Keep songs in the origin that are NOT in any checked playlist.", accent: "var(--scndry1)", variant: "secondary" },
    intersect: { title: "Intersect", hint: "Keep only songs present in every checked playlist.", accent: "var(--trtry1)", variant: "tertiary" },
    dedupe:    { title: "Dedupe",    hint: "Copy the first checked playlist with duplicates removed.", accent: "var(--prmry1)", variant: "primary" }
  }[toolId];

  const { panel, close } = createToolModalSurface({
    id: "tool-panel",
    title: meta.title,
    hint: meta.hint,
    badgeText: "Set Op",
    accentVar: meta.accent,
    buttonVariant: meta.variant,
    maxWidth: "540px",
    onClose: () => closeToolPanel(false)
  });

  let originSelect = null;
  if (toolId === "subtract") {
    const wrap = document.createElement("label");
    wrap.className = "tool-label";
    wrap.textContent = "Origin playlist";
    originSelect = document.createElement("select");
    originSelect.style.cssText = `background:var(--prmry3rad);border-color:color-mix(in srgb,${meta.accent} 40%,var(--line));`;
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
  list.style.cssText = `background:var(--prmry3rad);border-color:color-mix(in srgb,${meta.accent} 35%,var(--line));`;
  const checks = new Map();
  for (const name of Object.keys(PLAYLISTS)) {
    if (PLAYLISTS[name].extra) continue;
    const row = document.createElement("label");
    row.className = "tool-row";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = name;
    cb.style.accentColor = meta.accent;
    cb.addEventListener("change", () => {
      row.style.background = cb.checked ? "var(--surface-2)" : "";
      row.style.borderLeft = cb.checked ? `2px solid ${meta.accent}` : "";
      updatePreview();
    });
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
  nameInput.style.cssText = `background:var(--prmry3rad);border-color:color-mix(in srgb,${meta.accent} 40%,var(--line));`;
  nameWrap.appendChild(nameInput);
  panel.appendChild(nameWrap);

  const preview = document.createElement("p");
  preview.className = "tool-preview";
  preview.style.cssText = `padding:8px 10px;border-radius:var(--r-sm);background:var(--prmry3rad);border:1px solid color-mix(in srgb,${meta.accent} 40%,var(--line));color:${meta.accent};`;
  panel.appendChild(preview);

  const actions = document.createElement("div");
  actions.className = "tool-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "modalButtonSecondary";
  cancel.textContent = "Cancel";
  cancel.addEventListener("click", () => closeToolPanel(false));
  const create = document.createElement("button");
  create.type = "button";
  create.className = "tool-create modalButtonPrimary";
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
    create.textContent = "Working...";
    try {
      await ensureLoaded(needed, token);
      evictInactiveCacheTracks(needed);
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
      closeToolPanel(false);
      setFeedback("created " + name + " · " + built.length + " songs", false);
      setStatus("");
    } catch (err) {
      create.disabled = false;
      create.textContent = "Create playlist";
      setFeedback(err.message, true);
    } finally {
      evictInactiveCacheTracks();
    }
  });
  updatePreview();
  document.getElementById("tool-panel-host").appendChild(panel);
  setToolPanelOpen(panel, toolId);
}

function paintToolsBadge() {
  const btn = document.querySelector('[data-tool="tools"]');
  if (!btn) return;
  const badge = btn.querySelector(".tools-hierarchy-badge");
  if (!badge) return;
  const on = hierarchyOn();
  btn.classList.toggle("cascade-on", on);
  badge.classList.toggle("is-on", on);
  badge.title = on ? "Hierarchy cascade: ON" : "Hierarchy cascade: OFF";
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
