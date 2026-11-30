const VERSION_NUMBER = "v1.30b"
let OFFLINE = localStorage.getItem("sp_offline") === "1";
const CLIENT_ID = "ERROR";
const ACCESS_TOKEN = "ERROR";
const SYNC_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/hidden";
const HIERARCHY_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/hierarchy";
const OPS_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/ops";
const HOLD_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/hold";
const OPS_CURSOR_KEY = "sp_ops_cursor";
const SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-library-modify",
  "playlist-read-private",
  "playlist-read-collaborative",
  "playlist-modify-public",
  "playlist-modify-private"
].join(" ");

const HIERARCHY_KEY = "sp_hierarchy";
const HIERARCHY_ON_KEY = "sp_hierarchy_on";
const ME_KEY = "sp_me_v1";
const ME_TTL = 60 * 60 * 1000;
const PLAYLISTS_CACHE_KEY = "sp_playlists_v1";
const PLAYLISTS_TTL = 60 * 60 * 1000;
const LOCAL_PLAYLISTS_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/localplaylists";

const LOGO_SVG = '<svg viewBox="0 0 3994 1883" xmlns="http://www.w3.org/2000/svg"><g transform="matrix(1,0,0,1,-100.338058,-100.340635)"><g transform="matrix(4.166667,0,0,4.166667,0,0)"><path d="M202.186,109.034L150.19,109.034C149.678,109.034 149.172,108.991 148.675,108.907L148.675,119.385C148.675,135.561 135.561,148.675 119.385,148.675L109.034,148.675L109.034,185.994L445.465,185.994C460.482,185.994 472.498,197.219 472.498,210.855L472.498,289.145C472.498,302.781 460.482,314.006 445.465,314.006L432.857,314.006L432.857,351.325L443.208,351.325C459.385,351.325 472.498,364.438 472.498,380.615L472.498,443.207C472.498,459.384 459.385,472.498 443.208,472.498L380.615,472.498C364.439,472.498 351.325,459.384 351.325,443.207L351.325,432.488C350.494,432.73 349.637,432.856 348.76,432.856L301.234,432.856L301.234,451.057C301.234,464.693 289.218,475.918 274.201,475.918L54.535,475.918C39.518,475.918 27.502,464.693 27.502,451.057L27.502,372.767C27.502,359.131 39.518,347.905 54.535,347.905L274.201,347.905C289.218,347.905 301.234,359.131 301.234,372.767L301.234,390.966L348.76,390.966C349.637,390.966 350.494,391.092 351.325,391.334L351.325,380.615C351.325,364.438 364.439,351.325 380.615,351.325L390.967,351.325L390.967,314.006L51.115,314.006C36.097,314.006 24.081,302.781 24.081,289.145L24.081,210.855C24.081,197.219 36.097,185.994 51.115,185.994L67.143,185.994L67.143,148.675L56.792,148.675C40.615,148.675 27.502,135.561 27.502,119.385L27.502,56.792C27.502,40.616 40.615,27.502 56.792,27.502L119.385,27.502C135.561,27.502 148.675,40.616 148.675,56.792L148.675,67.27C149.172,67.186 149.678,67.143 150.19,67.143L202.186,67.143L202.186,48.943C202.186,35.307 214.202,24.082 229.22,24.082L448.885,24.082C463.903,24.082 475.919,35.307 475.919,48.943L475.919,127.233C475.919,140.869 463.903,152.095 448.885,152.095L229.22,152.095C214.202,152.095 202.186,140.869 202.186,127.233L202.186,109.034ZM119.385,52.647L56.792,52.647C54.503,52.647 52.647,54.503 52.647,56.792L52.647,119.385C52.647,121.674 54.503,123.53 56.792,123.53L119.385,123.53C121.674,123.53 123.529,121.674 123.529,119.385L123.529,56.792C123.529,54.503 121.674,52.647 119.385,52.647ZM443.208,376.47L380.615,376.47C378.326,376.47 376.471,378.326 376.471,380.615L376.471,443.207C376.471,445.497 378.326,447.352 380.615,447.352L443.208,447.352C445.497,447.352 447.353,445.497 447.353,443.207L447.353,380.615C447.353,378.326 445.497,376.47 443.208,376.47Z" fill="currentColor"/></g><g transform="matrix(1,0,0,1,-166.90289,0)"><path d="M2542.786,774.973L2542.786,633.728L2490.253,633.728C2427.681,633.728 2377.614,586.954 2377.614,530.137L2377.614,203.931C2377.614,147.114 2427.681,100.341 2490.253,100.341L4147.632,100.341C4210.204,100.341 4260.271,147.114 4260.271,203.931L4260.271,530.137C4260.271,586.954 4210.204,633.728 4147.632,633.728L2717.331,633.728L2717.331,774.973L3405.527,774.973C3468.099,774.973 3518.166,821.746 3518.166,878.564L3518.166,1204.77C3518.166,1261.587 3468.099,1308.36 3405.527,1308.36L2717.331,1308.36L2717.331,1455.923C2717.331,1458.595 2717.22,1461.239 2717.002,1463.852L2760.46,1463.852C2827.862,1463.852 2882.502,1518.491 2882.502,1585.894L2882.502,1846.698C2882.502,1914.1 2827.862,1968.741 2760.46,1968.741L2499.655,1968.741C2432.254,1968.741 2377.614,1914.1 2377.614,1846.698L2377.614,1585.894C2377.614,1518.491 2432.254,1463.852 2499.655,1463.852L2543.115,1463.852C2542.897,1461.239 2542.786,1458.595 2542.786,1455.923L2542.786,1308.36L2490.253,1308.36C2427.681,1308.36 2377.614,1261.587 2377.614,1204.77L2377.614,878.564C2377.614,821.746 2427.681,774.973 2490.253,774.973L2542.786,774.973ZM2760.46,1568.624L2499.655,1568.624C2490.118,1568.624 2482.387,1576.357 2482.387,1585.894L2482.387,1846.698C2482.387,1856.236 2490.118,1863.968 2499.655,1863.968L2760.46,1863.968C2769.998,1863.968 2777.73,1856.236 2777.73,1846.698L2777.73,1585.894C2777.73,1576.357 2769.998,1568.624 2760.46,1568.624Z" fill="currentColor"/></g></g></svg>';
const inner = LOGO_SVG.slice(LOGO_SVG.indexOf('>') + 1, LOGO_SVG.lastIndexOf('</svg>'))
  .replaceAll('fill="currentColor"', 'fill="var(--blackG)" fill-opacity="0.15"');
const pat = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="20" width="160" height="160" rx="32" fill="var(--blackG)" fill-opacity="0"/></svg>`;
document.documentElement.style.setProperty('--logo-pattern', `url("data:image/svg+xml,${encodeURIComponent(pat)}")`);
const TOOLS = [
  { id: "manual",    icon: "fa-paste",        label: "Manual",    desc: "Paste track links" },
  { id: "combine",   icon: "fa-circle-plus",  label: "Combine",   desc: "Union, no duplicates" },
  { id: "subtract",  icon: "fa-circle-minus", label: "Subtract",  desc: "Origin minus selected" },
  { id: "intersect", icon: "fa-circle-nodes", label: "Intersect", desc: "Only songs in all selected" },
  { id: "slice",     icon: "fa-scissors",     label: "Slice",     desc: "Split playlist into parts locally" },
  { id: "hierarchy", icon: "fa-sitemap",      label: "Hierarchy", desc: "Auto-add to linked playlists" },
  { id: "color",     icon: "fa-palette",      label: "Color",     desc: "Customize theme hue and adaptive color" },
  { id: "offline",   icon: "fa-ban",          label: "Offline Mode", desc: "Toggle offline mode" }
];

const PLAYLISTS = {
};

const SOURCE_CANDIDATES = ["playlist"];
const TARGET_GRID = ["playlist"];

const RULES = {
};

const CACHE_KEY = "sp_cache_v3";
const HIDDEN_KEY = "sp_hidden";
const GRID_HIDE_KEY = "sp_grid_hidden";
const EXTRA_SOURCES = { "discover weekly": "37i9dQZEVXcHuSzt0MWVeH" };
const SOURCE_KEY = "sp_source";
const PLACEHOLDER = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="var(--blackG)"/></svg>'
);
const API_LOG_KEY = "sp_api_log";
const API_HOLD_KEY = "sp_api_hold";
const API_BUDGET_15M = 40;
const PLAYLIST_DATA_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/playlistdata";
const CLEAROPS_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/clearops";
const PLAYLIST_DATA_INDEX_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/playlistdata_index";
const PENDING_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/pending";
const PENDING_DELETE_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/pending_delete";

let cache = {};
let player = null;
let deviceId = null;
let currentTrack = null;
let pendingSeek = null;
let lastState = null;
let progressTimer = null;
let shuffleOn = localStorage.getItem("sp_shuffle") === "1";
let shuffleQueue = [];
let shuffleHistory = [];
let shufflePos = -1;
let hideOnSkip = localStorage.getItem("sp_hide_on_skip") !== "0";
let pendingTrackUri = null;
let pendingTrackUriAt = 0;
let sdkStaleUri = null;
let sourcesCollapsed = true;
//let toolsCollapsed = localStorage.getItem("sp_tools_collapsed") !== "0";
let toolsCollapsed = 1;
let playAll = localStorage.getItem("sp_play_all") === "1";
let reverseOrder = localStorage.getItem("sp_reverse") !== "0";
let songFilter = "";
let songSort = "default";
let songHiddenFilter = "unhidden";
let filterQueue = localStorage.getItem("sp_filter_queue") === "1";
let recentPanel = null;
let movingTile = null;
let dragCandidate = null;
let dragStartX = 0;
let dragStartY = 0;
let dragPointerId = null;
let justFinishedDrag = false;
let reorderMode = false;
let volumeShown = false;
let pendingQueue = [];
let presetTracking = false;
let lastPaintedPreset = null;
let repeatMode = localStorage.getItem("sp_repeat") || "off";
if (repeatMode === "one") repeatMode = "off";
let previewMode = false;
let previewRunning = false;
let previewAbort = false;
let npPanel = null;
let npView = "queue";
let endHandledFor = null;
let previewSeconds = Number(localStorage.getItem("sp_preview_secs") || "5");
let previewPresets = localStorage.getItem("sp_preview_presets") || "ABCDE";
let previewHoldTimer = null;
let previewLongPressed = false;
let paintTargetBar = () => {};
let paintApiCounter = () => {};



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

function refreshArtAuraColors() {
  const wrap = document.querySelector("#player-view .np-art-wrap");
  if (!wrap) return;
  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue("--accent").trim() || "rgb(29, 185, 84)";
  const action = styles.getPropertyValue("--action").trim() || "rgb(26, 145, 67)";
  const scndry1 = styles.getPropertyValue("--scndry1").trim() || "rgb(155, 165, 175)";
  const trtry1 = styles.getPropertyValue("--trtry1").trim() || "rgb(180, 165, 195)";
  wrap.style.setProperty("--aura-c0", accent);
  wrap.style.setProperty("--aura-c1", scndry1);
  wrap.style.setProperty("--aura-c2", action);
  wrap.style.setProperty("--aura-c3", trtry1);
}

function applyTertiaryHue(h, s = 0.73) {
  const root = document.documentElement;
  const sat = Math.max(0, s);

  if (sat === 0) {
    root.style.setProperty("--trtry1", hslToRgb(0, 0, 0.70));
    root.style.setProperty("--trtry2", hslToRgb(0, 0, 0.50));
    root.style.setProperty("--trtry3", hslToRgb(0, 0, 0.30));
    root.style.setProperty("--trtry4", hslToRgb(0, 0, 0.14));
    refreshArtAuraColors();
    return;
  }

  root.style.setProperty("--trtry1", hslToRgb(h, sat, 0.54));
  root.style.setProperty("--trtry2", hslToRgb(h, sat * 0.90, 0.40));
  root.style.setProperty("--trtry3", hslToRgb(h, sat * 0.80, 0.26));
  root.style.setProperty("--trtry4", hslToRgb(h, sat * 0.70, 0.14));
  refreshArtAuraColors();
}

function restoreDefaultTertiary() {
  const root = document.documentElement;
  root.style.setProperty("--trtry1", "rgb(180, 165, 195)");
  root.style.setProperty("--trtry2", "rgb(135, 120, 150)");
  root.style.setProperty("--trtry3", "rgb(90, 78, 102)");
  root.style.setProperty("--trtry4", "rgb(32, 26, 40)");
  refreshArtAuraColors();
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
      applyTertiaryHue(res.tertiaryH, res.tertiaryS);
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
    if (!url) { resolve({ h: 141, s: 0.73, secondaryH: 202, secondaryS: 0.73, tertiaryH: 270, tertiaryS: 0.73 }); return; }
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 500;
      canvas.height = 500;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, 500, 500);
      try {
        const data = ctx.getImageData(0, 0, 500, 500).data;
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
        let tertiaryHue = null;
        let tertiaryMaxWeight = -1;
        const pickTertiary = minGap => {
          for (const [hueStr, weight] of Object.entries(colorBuckets)) {
            const candidateHue = Number(hueStr);
            const bucketS = bucketWeightSum[candidateHue] ? bucketSatSum[candidateHue] / bucketWeightSum[candidateHue] : 0;
            if (
              bucketS >= 0.18 &&
              circularHueDistance(candidateHue, bestHue) >= minGap &&
              circularHueDistance(candidateHue, secondaryHue) >= minGap &&
              weight > tertiaryMaxWeight
            ) {
              tertiaryMaxWeight = weight;
              tertiaryHue = candidateHue;
            }
          }
        };
        pickTertiary(65);
        if (tertiaryHue === null) pickTertiary(40);
        if (tertiaryHue === null) {
          for (const [hueStr, weight] of Object.entries(colorBuckets)) {
            const candidateHue = Number(hueStr);
            const bucketS = bucketWeightSum[candidateHue] ? bucketSatSum[candidateHue] / bucketWeightSum[candidateHue] : 0;
            if (bucketS >= 0.15 && weight > tertiaryMaxWeight) {
              tertiaryMaxWeight = weight;
              tertiaryHue = candidateHue;
            }
          }
        }
        if (tertiaryHue === null) tertiaryHue = secondaryHue;

        const avgS = totalWeight > 0 ? totalWeightedS / totalWeight : 0;
        const rawSecS = secondaryMaxWeight > 0 && bucketWeightSum[secondaryHue]
          ? bucketSatSum[secondaryHue] / bucketWeightSum[secondaryHue]
          : 0;
        const secS = rawSecS < 0.12 ? 0 : rawSecS;
        const rawTerS = tertiaryMaxWeight > 0 && bucketWeightSum[tertiaryHue]
          ? bucketSatSum[tertiaryHue] / bucketWeightSum[tertiaryHue]
          : 0;
        const terS = rawTerS < 0.18 ? Math.max(0.35, avgS || 0.45) : rawTerS;
        resolve({
          h: isNaN(bestHue) ? 141 : bestHue,
          s: Math.max(0, avgS),
          secondaryH: isNaN(secondaryHue) ? 202 : secondaryHue,
          secondaryS: Math.max(0, secS),
          tertiaryH: isNaN(tertiaryHue) ? 270 : tertiaryHue,
          tertiaryS: Math.max(0, terS)
        });
      } catch (e) {
        resolve({ h: 141, s: 0.73, secondaryH: 202, secondaryS: 0.73, tertiaryH: 270, tertiaryS: 0.73 });
      }
    };
    img.onerror = () => resolve({ h: 141, s: 0.73, secondaryH: 202, secondaryS: 0.73, tertiaryH: 270, tertiaryS: 0.73 });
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
          applyTertiaryHue(res.tertiaryH, res.tertiaryS);
        });
      }
    } else {
      localStorage.setItem("sp_adaptive_color", "0");
      applyHue(prevHue, prevSat);
      restoreDefaultSecondary();
      restoreDefaultTertiary();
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
      applyTertiaryHue(res.tertiaryH, res.tertiaryS);
    } else {
      applyHue(currentHue, currentSat);
      restoreDefaultSecondary();
      restoreDefaultTertiary();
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
    restoreDefaultTertiary();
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
          applyTertiaryHue(res.tertiaryH, res.tertiaryS);
        });
      }
    } else {
      localStorage.setItem("sp_adaptive_color", "0");
      applyHue(prevHue, prevSat);
      restoreDefaultSecondary();
      restoreDefaultTertiary();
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
    if (!adaptiveActive) {
      restoreDefaultSecondary();
      restoreDefaultTertiary();
    }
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

let manualQueue = [];

function enqueueNext(track) {
  if (!track || !track.uri) return;
  manualQueue = manualQueue.filter(t => t.uri !== track.uri);
  manualQueue.unshift(track);
  refreshNpPanel();
  setFeedback("added to queue: " + track.name, false);
}

let _trackContextDismiss = null;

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

  const dismiss = ev => {
    if (menu.contains(ev.target)) return;
    if (ev.target && ev.target.closest("#track-list .track")) return;
    closeTrackContextMenu();
  };
  _trackContextDismiss = dismiss;
  document.addEventListener("click", dismiss);
  document.addEventListener("contextmenu", dismiss);
  window.addEventListener("scroll", dismiss, true);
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

const el = {
  status: document.getElementById("status-line"),
  auth: document.getElementById("auth-box"),
  clientId: document.getElementById("client-id-input"),
  redirect: document.getElementById("redirect-uri-display"),
  token: document.getElementById("token-input"),
  login: document.getElementById("login-btn"),
  tokenBtn: document.getElementById("token-btn"),
  main: document.getElementById("main"),
  source: document.getElementById("source-select"),
  refresh: document.getElementById("refresh-btn"),
  list: document.getElementById("track-list"),
  grid: document.getElementById("target-grid"),
  feedback: document.getElementById("feedback"),
  bar: document.getElementById("player-bar"),
  play: document.getElementById("play-btn"),
  pause: document.getElementById("pause-btn"),
  title: document.getElementById("player-title"),
  artists: document.getElementById("player-artists"),
  art: document.getElementById("player-art"),
  time: document.getElementById("player-time"),
  progress: document.getElementById("progress-bar")
};

let _statusResetTimer = null;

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

function formatMs(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function bindImg(node, url) {
  node.src = url || PLACEHOLDER;
  node.onerror = () => {
    node.onerror = null;
    node.src = PLACEHOLDER;
  };
}

function redirectUri() {
  return location.origin + location.pathname;
}

function configuredClientId() {
  const t = typeof CLIENT_ID === "string" ? CLIENT_ID.trim() : "";
  return t && t !== "ERROR" ? t : "";
}

function getClientId() {
  return configuredClientId() || localStorage.getItem("sp_client_id") || "";
}

function configuredToken() {
  const t = typeof ACCESS_TOKEN === "string" ? ACCESS_TOKEN.trim() : "";
  return t && t !== "ERROR" ? t : null;
}

function parseCredential(raw) {
  let s = String(raw || "").trim();
  if (!s) return { type: "empty" };
  if (s.startsWith("{")) {
    try {
      const j = JSON.parse(s);
      if (j.access_token) {
        return {
          type: "access",
          token: j.access_token,
          refresh: j.refresh_token || null,
          expiresIn: j.expires_in || 3600
        };
      }
      if (j.client_id) return { type: "client_id", token: String(j.client_id).trim() };
    } catch (_) { /* fall through */ }
  }
  s = s.replace(/^Bearer\s+/i, "").trim().replace(/^["']|["']$/g, "");
  if (/^[0-9a-f]{32}$/i.test(s)) return { type: "client_id", token: s };
  if (s.length >= 80) return { type: "access", token: s, refresh: null, expiresIn: 3600 };
  return { type: "client_id", token: s };
}

function saveToken(access, refresh, expiresIn) {
  localStorage.setItem("sp_token", JSON.stringify({
    access: access.trim(),
    refresh: refresh || null,
    expiresAt: Date.now() + (expiresIn || 3600) * 1000
  }));
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function beginLogin(clientId) {
  const id = (clientId || getClientId()).trim();
  if (!id) throw new Error("ERROR no client id");
  localStorage.setItem("sp_client_id", id);
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(64)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  localStorage.setItem("sp_verifier", verifier);
  const params = new URLSearchParams({
    client_id: id,
    response_type: "code",
    redirect_uri: redirectUri(),
    scope: SCOPES,
    code_challenge_method: "S256",
    code_challenge: challenge
  });
  location.href = "https://accounts.spotify.com/authorize?" + params.toString();
}

async function handleCallback() {
  const params = new URLSearchParams(location.search);
  const err = params.get("error");
  if (err) throw new Error("ERROR auth " + err);
  const code = params.get("code");
  if (!code) return null;
  const verifier = localStorage.getItem("sp_verifier");
  const clientId = getClientId();
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier
    })
  });
  if (!res.ok) throw new Error("ERROR token " + res.status);
  const data = await res.json();
  saveToken(data.access_token, data.refresh_token, data.expires_in);
  history.replaceState(null, "", location.pathname);
  return data.access_token;
}

async function getToken() {
  const configured = configuredToken();
  if (configured) return configured;
  const raw = localStorage.getItem("sp_token");
  if (!raw) return null;
  const t = JSON.parse(raw);
  if (t.access && /^[0-9a-f]{32}$/i.test(t.access)) {
    localStorage.removeItem("sp_token");
    return null;
  }
  if (Date.now() < t.expiresAt - 60000) return t.access;
  if (!t.refresh) {
    localStorage.removeItem("sp_token");
    return null;
  }
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: getClientId(),
      grant_type: "refresh_token",
      refresh_token: t.refresh
    })
  });
  if (!res.ok) {
    localStorage.removeItem("sp_token");
    throw new Error("ERROR refresh " + res.status);
  }
  const data = await res.json();
  saveToken(data.access_token, data.refresh_token || t.refresh, data.expires_in);
  return data.access_token;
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

async function ensureIdentity(token) {
  const cached = readMeCache();
  if (cached) return cached;
  const me = await validateToken(token);
  writeMeCache(me);
  return me;
}

const PLAYLIST_INDEX_CACHE_KEY = "sp_playlist_index_v1";
const PLAYLIST_INDEX_TTL = 24 * 60 * 60 * 1000;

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


async function validateToken(token) {
  const res = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (res.status === 401) {
    throw new Error("ERROR token 401 — Client ID and Client Secret are not access tokens. Put the Client ID above and log in.");
  }
  if (!res.ok) throw new Error("ERROR token " + res.status);
  return res.json();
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

function sourceName() {
  const saved = localStorage.getItem(SOURCE_KEY);
  if (saved && (SOURCE_CANDIDATES.includes(saved) || (typeof PLAYLISTS !== 'undefined' && PLAYLISTS[saved]))) {
    return saved;
  }
  return SOURCE_CANDIDATES[0];
}


const LOCAL_PLAYLISTS_DELETE_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/localplaylists_delete";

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

let playbackSourceName = localStorage.getItem("sp_playback_source") || "";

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

function isPlayableTrack(name, track) {
  if (!track || !track.uri) return false;
  if (isSpotifyLocalTrack(track.uri)) return false;
  return playAll || !isHidden(name, track.uri);
}

let _lastDisplayKey = "";
let _lastDisplayResult = [];

let ratingDot2Filter = false;
let ratingDot3Filter = false;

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

function queueTracks(name) {
  const targetName = name || getPlaybackSource();
  if (filterQueue) return displayTracks(targetName);
  const all = getTracksForSource(targetName);
  return reverseOrder ? [...all].reverse() : all;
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

function hiddenGrid(gridKey = "target") {
  const storageKey = gridKey === "source" ? "sp_source_hidden" : GRID_HIDE_KEY;
  const raw = localStorage.getItem(storageKey);
  return raw ? JSON.parse(raw) : [];
}

let showHiddenGrid = false;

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
      btn.style.borderColor = "var(--trtry1)";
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
      playingBadge.style.cssText = "position:absolute;bottom:6px;right:6px;z-index:2;font-size:9px;background:var(--trtry1);color:var(--bg);padding:1px 5px;border-radius:4px;letter-spacing:0.04em;";
      btn.appendChild(playingBadge);
    }

    gridEl.appendChild(btn);
  }

  gridEl.classList.toggle("has-moving", Boolean(movingTile));
  if (!isSource) paintTargetBar();
  if (typeof syncPipState === "function") syncPipState();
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
  if (sdkTrack && sdkTrack.uri !== prevUri) {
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
    applyAdaptiveColor(currentTrack);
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

function findCachedTrack(uri) {
  for (const name of Object.keys(cache)) {
    const hit = cache[name].tracks.find(t => t.uri === uri);
    if (hit) return hit;
  }
  return currentTrack && currentTrack.uri === uri ? currentTrack : null;
}

let isHandlingEnd = false;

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

function showApp() {
  el.auth.classList.add("hidden");
  el.main.classList.remove("hidden");
  el.bar.classList.remove("hidden");
  document.body.classList.remove("auth-mode");
}

function showAuth(message) {
  el.auth.classList.remove("hidden");
  document.body.classList.add("auth-mode");
  el.main.classList.add("hidden");
  el.bar.classList.add("hidden");
  el.redirect.textContent = redirectUri();
  if (!el.clientId.value) el.clientId.value = getClientId();
  setStatus(message || "Log in with your Client ID");
}



const RATING_LISTS_KEY = "sp_rating_lists_v1";
let ratingListsCache = readRatingListsCache();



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

const RATINGS_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/ratings";
const RATINGS_KEY = "sp_ratings";
const RATING_ON_KEY = "sp_rating_on";
let ratingOn = localStorage.getItem(RATING_ON_KEY) === "1";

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

const RATING_LIST_2_NAME = "●/●";
const RATING_LIST_3_NAME = "●/●/●";



const RATINGS_PENDING_KEY = "sp_ratings_pending";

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

async function startSession(token) {
  const me = await ensureIdentity(token);
  el.auth.classList.add("hidden");
  document.body.classList.remove("auth-mode");
  showApp();
  setStatus("Connecting player…");
  if (!player) await initPlayer(onPlayerState);
  setStatus("Discovering playlists…");
  for (const key of Object.keys(PLAYLISTS)) delete PLAYLISTS[key];
  SOURCE_CANDIDATES.length = 0;
  const found = await ensurePlaylists(token);
  for (const p of found) {
    PLAYLISTS[p.label] = { id: p.id, label: p.label, image: p.image };
    if (cache[p.label]) cache[p.label].id = p.id;
  }

  try {
    const res = await fetch(LOCAL_PLAYLISTS_URL + "?accessToken=" + encodeURIComponent(token));
    if (res.ok) {
      const data = await res.json();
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
        writeCache();
      }
    }
  } catch (err) {
    setFeedback(err.message, true);
  }

  const validNames = new Set(Object.keys(PLAYLISTS));
  for (const key of Object.keys(cache)) {
    if (!validNames.has(key) && !cache[key].local) delete cache[key];
  }
  const storedOrder = localStorage.getItem("sp_grid_order");
  if (storedOrder) {
    try {
      const pruned = JSON.parse(storedOrder).filter(n => validNames.has(n));
      localStorage.setItem("sp_grid_order", JSON.stringify(pruned));
    } catch (_) {}
  }
  for (const [name, entry] of Object.entries(cache)) {
    if (!entry || typeof entry !== "object") continue;
    if (entry.local && !PLAYLISTS[name]) {
      PLAYLISTS[name] = {
        id: entry.id || ("local_" + name),
        label: entry.label || name,
        image: entry.image || null,
        local: true
      };
    }
    if (entry.local && !SOURCE_CANDIDATES.includes(name)) {
      SOURCE_CANDIDATES.push(name);
    }
  }
  SOURCE_CANDIDATES.push(...Object.keys(PLAYLISTS).filter(n => !SOURCE_CANDIDATES.includes(n)));
  rebuildRatingListsFromCache();
  applyRatingGridVisibility();
  writeCache();

  const lastBootSync = Number(localStorage.getItem("sp_boot_sync_at") || 0);
  const shouldSyncBoot = Date.now() - lastBootSync >= 24 * 60 * 60 * 1000;

  if (shouldSyncBoot) {
    try {
      await syncPull(token);
    } catch (err) {
      setFeedback(err.message, true);
    }
    try {
      await syncAllPlaylistsFromWix(token);
      localStorage.setItem("sp_boot_sync_at", String(Date.now()));
    } catch (err) {
      setFeedback(err.message, true);
    }
  }

  try {
    await syncRatingsPull(token);
    rebuildRatingListsFromCache();
  } catch (err) {
    setFeedback(err.message, true);
  }
  try {
    await syncHierarchyPull(token);
  } catch (err) {
    setFeedback(err.message, true);
  }
  try {
    await syncOps(token);
  } catch (err) {
    setFeedback(err.message, true);
  }
  try {
    await loadPendingFromWix(token);
  } catch (err) {
    setFeedback(err.message, true);
  }

  renderGrid();
  renderSourceGrid();
  renderTracks();
  paintVersionsButton();
  paintRatingPill();

  const sourcesLabel = document.getElementById("sources-label");
  if (sourcesLabel) sourcesLabel.textContent = sourceName();

  const container = document.getElementById("source-container");
  if (container) container.style.display = "block";

  setStatus("");
}

async function usePastedToken(raw) {
  const parsed = parseCredential(raw);
  if (parsed.type === "empty") throw new Error("ERROR no token");
  if (parsed.type === "client_id") {
    await beginLogin(parsed.token);
    return;
  }
  saveToken(parsed.token, parsed.refresh, parsed.expiresIn);
  el.token.value = "";
  await startSession(parsed.token);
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
    try {
      const baseName = nameInput.value.trim() || ("Manual " + new Date().toISOString().slice(0, 10));
      if (isLocal) {
        const name = "local: " + baseName;
        const playlistId = "local_" + Date.now();
        const activeToken = token || (!OFFLINE ? await getToken() : "");
        const tracks = await resolveTracksByIds(ids, activeToken);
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
          local: true
        };
        writeCache();
        if (activeToken) {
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
  const all = filterQueue
    ? queueTracks(targetName)
    : (typeof getTracksForSource === "function"
      ? getTracksForSource(targetName)
      : ((cache[targetName] && cache[targetName].tracks) || []));
  return all.filter(t => !isHidden(targetName, t.uri) && !isSpotifyLocalTrack(t));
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

let _lastPlayAdjacentTime = 0;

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

let offlinePreviewTimer = null;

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

let _playingChangeSeq = 0;

function changedPlayingNow() {
  _playingChangeSeq++;
  previewAbort = true;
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

let _previewMuteTimer = null;
let _savedPreviewVol = null;
let _isPreviewMuted = false;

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

let _trackIndexCache = { name: "", uri: "", index: -1 };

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
  playingFrom.style.cssText = "display:block;flex:0 0 14px;flex-shrink:0;width:100%;height:14px;min-height:14px;line-height:14px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--trtry2);text-align:center;margin:0 0 6px;";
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
  controls.append(prev, toggle, rnd, filterBtn, previewBtn,queueBtn, volumeBtn, next);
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

function signOut() {
  localStorage.removeItem("sp_token");
  localStorage.removeItem("sp_verifier");
    localStorage.removeItem(OPS_CURSOR_KEY);
  localStorage.removeItem(ME_KEY);
  localStorage.removeItem(PLAYLISTS_CACHE_KEY);
  localStorage.removeItem(CACHE_KEY);
  localStorage.removeItem(HIDDEN_KEY);
  localStorage.removeItem(HIERARCHY_KEY);
  localStorage.removeItem(HIERARCHY_ON_KEY);
  location.reload();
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
  gDown.className= "outline-btn-trtry";
  gDown.textContent = "-";
  const gUp = document.createElement("button");
  gUp.type = "button";
  gUp.className= "outline-btn-trtry";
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
    bottomVersion.style.cssText = "text-align: left; color: var(--trtry1); font-size: 11px; font-family: monospace; margin: 20px 0 10px 0; padding: 1px;";
    el.main.appendChild(bottomVersion);
  }
  bottomVersion.textContent = VERSION_NUMBER;

  document.querySelectorAll("h1, h2, h3, header").forEach(node => {
    if (node.closest("#app-header")) return;
    if (node.textContent.trim().startsWith("spotifylter")) node.style.display = "none";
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

function buildAuthBox() {
  el.auth.innerHTML = "";
  const logo = document.createElement("span");
  logo.className = "auth-logo";
  logo.innerHTML = LOGO_SVG;
  const h2 = document.createElement("h2");
  h2.textContent = "spotifylter";
  const sub = document.createElement("p");
  sub.className = "auth-sub";
  sub.textContent = "Connect your Spotify account to begin.";
  const label = document.createElement("label");
  label.textContent = "Client ID";
  const clientInput = document.createElement("input");
  clientInput.id = "client-id-input";
  clientInput.type = "text";
  clientInput.placeholder = "Paste your Spotify Client ID";
  clientInput.autocomplete = "off";
  const help = document.createElement("details");
  help.className = "auth-help";
  const summary = document.createElement("summary");
  summary.textContent = "How do I get a Client ID?";
  const steps = document.createElement("ol");
  const li1 = document.createElement("li");
  li1.innerHTML = 'Open <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">developer.spotify.com/dashboard</a> and log in with the same Spotify account you use here.';
  const li2 = document.createElement("li");
  li2.textContent = "Click Create app. Give it any name and description.";
  const li3 = document.createElement("li");
  li3.textContent = "In Redirect URIs, paste exactly the address shown below. Then select Web API and save.";
  const li4 = document.createElement("li");
  li4.textContent = "Open the app and copy its Client ID into the field above.";
  steps.append(li1, li2, li3, li4);
  help.append(summary, steps);
  const redirectLabel = document.createElement("label");
  redirectLabel.textContent = "Redirect URI (must be registered)";
  const redirect = document.createElement("code");
  redirect.id = "redirect-uri-display";
  redirect.className = "auth-redirect";
  const loginBtn = document.createElement("button");
  loginBtn.id = "login-btn";
  loginBtn.type = "button";
  loginBtn.className = "auth-login";
  loginBtn.innerHTML = '<i class="fa-brands fa-spotify"></i><span>Log in with Spotify</span>';
  const offlineGroup = document.createElement("div");
  offlineGroup.style.cssText = "display:flex;align-items:stretch;width:100%;gap:0;box-sizing:border-box;";
  const offlineBtn = document.createElement("button");
  offlineBtn.id = "offline-start-btn";
  offlineBtn.type = "button";
  offlineBtn.className = "button-scndry";
  offlineBtn.style.cssText = "flex:1 1 0;min-width:0;margin:0;box-sizing:border-box;border-top-right-radius:0;border-bottom-right-radius:0;border-right:none;";
  offlineBtn.innerHTML = '<i class="fa-solid fa-wifi-slash"></i><span>Start in offline mode</span>';
  offlineBtn.addEventListener("click", () => {
    localStorage.setItem("sp_offline", "1");
    location.reload();
  });
  const importBtn = document.createElement("button");
  importBtn.id = "auth-import-btn";
  importBtn.type = "button";
  importBtn.className = "outline-btn-scndry";
  importBtn.style.cssText = "flex:0 0 auto;margin:0;border-top-left-radius:0;border-bottom-left-radius:0;border-left:none;border-top-color:var(--scndr1);border-right-color:var(--scndr1);border-bottom-color:var(--scndr1);";
  const dataTransferStates = [
    { mode: "import", html: '<i class="fa-solid fa-file-import"></i><span>Import Data</span>' },
    { mode: "export", html: '<i class="fa-solid fa-file-export"></i><span>Export Data</span>' }
  ];
  bindLongPressToggle(importBtn, dataTransferStates, mode => {
    if (mode === "export") {
      exportDiagnosticsBundle();
      return;
    }
    importDiagnosticsBundle(() => {
      location.reload();
    });
  });
  offlineGroup.append(offlineBtn, importBtn);
  el.auth.append(logo, h2, sub, label, clientInput, help, redirectLabel, redirect, loginBtn, offlineGroup);
  el.clientId = clientInput;
  el.redirect = redirect;
  el.login = loginBtn;
  el.offlineBtn = offlineBtn;
  el.authImportBtn = importBtn;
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

let pendingReplayTimer = null;
let lastAutoHidden = null;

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
let offlineSimTimer = null;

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

async function boot() {
  installApiCounter();
  renderGrid();
  buildPlayer();
  buildHeader();
  buildAuthBox();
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
  songsToggle.innerHTML = '<i class="fa-solid fa-list-ul"></i><span>Songs</span>';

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

  const playerZoom = document.createElement("div");
  playerZoom.className = "zoom-group";
  const playerZoomIcon = document.createElement("i");
  playerZoomIcon.className = "fa-solid fa-music";
  playerZoomIcon.title = "Player size";
  const pDown = document.createElement("button");
  pDown.type = "button";
  pDown.className= "outline-btn-trtry";
  pDown.textContent = "-";
  const pUp = document.createElement("button");
  pUp.type = "button";
  pUp.className= "outline-btn-trtry";
  pUp.textContent = "+";
  const pKey = "sp_player_scale";
  pDown.addEventListener("click", () => {
    const v = Math.max(0.6, Number(localStorage.getItem(pKey) || 1) - 0.1);
    localStorage.setItem(pKey, String(v));
    applyPlayerScale(v);
  });
  pUp.addEventListener("click", () => {
    const v = Math.min(2, Number(localStorage.getItem(pKey) || 1) + 0.1);
    localStorage.setItem(pKey, String(v));
    applyPlayerScale(v);
  });
  playerZoom.append(playerZoomIcon, pDown, pUp);
  applyPlayerScale(localStorage.getItem(pKey) || 1);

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
  playSourceBtn.className = "np-toggle";
  playSourceBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
  playSourceBtn.title = "Play first song in playlist";
  playSourceBtn.addEventListener("click", () => playFirstInSource());

  const unhideBtn = document.createElement("button");
  unhideBtn.type = "button";
  unhideBtn.className = "outline-btn-scndry";
  unhideBtn.innerHTML = '<i class="fa-solid fa-eye"></i><span>Unfilter all</span>';
  unhideBtn.addEventListener("click", () => unhideAll());

  const undoBtn = document.createElement("button");
  undoBtn.type = "button";
  undoBtn.className = "outline-btn-trtry";
  undoBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i>';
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
    reverseBtn.innerHTML = '<i class="fa-solid fa-arrow-down-wide-short"></i>';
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
  twoDotsBtn.textContent = RATING_LIST_2_NAME;
  const paintTwoDots = () => {
    twoDotsBtn.classList.toggle("on", ratingDot2Filter);
  };
  paintTwoDots();
  twoDotsBtn.addEventListener("click", () => {
    ratingDot2Filter = !ratingDot2Filter;
    paintTwoDots();
    syncRatingDotFilterState();
  });

  const threeDotsBtn = document.createElement("button");
  threeDotsBtn.type = "button";
  threeDotsBtn.className = "outline-btn";
  threeDotsBtn.textContent = RATING_LIST_3_NAME;
  const paintThreeDots = () => {
    threeDotsBtn.classList.toggle("on", ratingDot3Filter);
  };
  paintThreeDots();
  threeDotsBtn.addEventListener("click", () => {
    ratingDot3Filter = !ratingDot3Filter;
    paintThreeDots();
    syncRatingDotFilterState();
  });

  const spacer = document.createElement("span");
  spacer.className = "songs-tools-spacer";

  const sKey = "sp_songs_scale";
  const applyZoom = () => {
    const v = Number(localStorage.getItem(sKey) || 1);
    el.list.style.gridTemplateColumns = `repeat(auto-fill, minmax(${Math.round(160 * v)}px, 1fr))`;
  };
  const sDown = document.createElement("button");
  sDown.type = "button";
  sDown.className= "outline-btn-scndry";
  sDown.textContent = "-";
  const sUp = document.createElement("button");
  sUp.type = "button";
  sUp.className= "outline-btn-scndry";
  sUp.textContent = "+";
  sDown.addEventListener("click", () => {
    localStorage.setItem(sKey, String(Math.max(0.6, Number(localStorage.getItem(sKey) || 1) - 0.1)));
    applyZoom();
  });
  sUp.addEventListener("click", () => {
    localStorage.setItem(sKey, String(Math.min(2, Number(localStorage.getItem(sKey) || 1) + 0.1)));
    applyZoom();
  });
  const songsZoom = document.createElement("div");
  songsZoom.className = "zoom-group";
  songsZoom.append(sDown, sUp);
  applyZoom();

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
    { value: "all", label: "All" },
    { value: "unhidden", label: "Unfiltered" },
    { value: "hidden", label: "Filtered" }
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
    btn.textContent = st.label;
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
    queueToggle.innerHTML = '<i class="fa-solid fa-list-check"></i><span>Queue filter</span>';
    queueToggle.title = filterQueue ? "Next/prev walk only filtered songs" : "Next/prev walk the full playlist";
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

  songsFilters.append(filterWrap, hiddenSelect, hiddenStageGroup, sortSelect);

  songsTools.append(playSourceBtn, twoDotsBtn, threeDotsBtn, unhideBtn, undoBtn, trackListWinBtn, reverseBtn, queueToggle, spacer, songsZoom);

  const songsHeader = document.createElement("div");
  songsHeader.className = "songs-header";
  songsHeader.append(songsRow, songsTools, songsFilters);

  el.list.style.display = "none";
  songsTools.style.display = "none";
  songsFilters.style.display = "none";
  songsToggle.addEventListener("click", () => {
    const open = el.list.style.display === "none";
    setTracksOpen(open);
    el.list.style.display = open ? "grid" : "none";
    songsTools.style.display = open ? "flex" : "none";
    songsFilters.style.display = open ? "flex" : "none";
    songsToggle.classList.toggle("active", open);
  });

  const songsPanel = document.createElement("div");
  songsPanel.className = "songs-panel";
  el.list.parentElement.insertBefore(songsPanel, el.list);
  songsPanel.appendChild(songsHeader);
  songsPanel.appendChild(el.list);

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

  const toolsBtn = document.createElement("button");
  toolsBtn.type = "button";
  toolsBtn.className = "outline-btn-trtry";
  toolsBtn.innerHTML = '<i class="fa-solid fa-toolbox"></i><span> Tools</span>';
  toolsBtn.dataset.tool = "tools";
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
    const adaptiveOn = localStorage.getItem("sp_adaptive_color") === "1";
    if (adaptiveOn && currentTrack && currentTrack.image) {
      applyAdaptiveColor(currentTrack);
    } else if (savedHue !== null) {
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
    hydrateRatingListsState();
  } catch (err) {
    localStorage.removeItem("sp_token");
    showAuth(err.message);
  }
}

boot();
