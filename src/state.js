const VERSION_NUMBER = "v1.38e"
let OFFLINE = localStorage.getItem("sp_offline") === "1";
const CLIENT_ID = "ERROR";
const ACCESS_TOKEN = "ERROR";
const SYNC_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/hidden";
const HIERARCHY_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/hierarchy";
const OPS_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/ops";
const HOLD_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/hold";
const OPS_CURSOR_KEY = "sp_ops_cursor";
let _wixAlbumColorOverrides = {};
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
  .replaceAll('fill="currentColor"', 'fill="var(--prmry4)" fill-opacity="0.15"');
const pat = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="20" width="160" height="160" rx="32" fill="var(--prmry4)" fill-opacity="0"/></svg>`;
document.documentElement.style.setProperty('--logo-pattern', `url("data:image/svg+xml,${encodeURIComponent(pat)}")`);
document.documentElement.style.setProperty('--logo-mask', `url("data:image/svg+xml,${encodeURIComponent(LOGO_SVG)}")`);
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
  '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect width="48" height="48" fill="var(--prmry4)"/></svg>'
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
let previewSegmentCount = Math.max(1, Math.min(20, Number(localStorage.getItem("sp_preview_segs") || "5")));
let previewSegmentGap = Math.max(0, Math.min(0.12, Number(localStorage.getItem("sp_preview_gap") || "0")));
let previewEdgeSegments = localStorage.getItem("sp_preview_edges") === "1";
let previewEdgeSeconds = Math.max(1, Number(localStorage.getItem("sp_preview_edge_secs") || localStorage.getItem("sp_preview_secs") || "5"));

let manualQueue = [];

let _trackContextDismiss = null;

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

const PLAYLIST_INDEX_CACHE_KEY = "sp_playlist_index_v1";
const PLAYLIST_INDEX_TTL = 24 * 60 * 60 * 1000;

const LOCAL_PLAYLISTS_DELETE_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/localplaylists_delete";

let playbackSourceName = localStorage.getItem("sp_playback_source") || "";

let _lastDisplayKey = "";
let _lastDisplayResult = [];

let ratingDot2Filter = false;
let ratingDot3Filter = false;

let showHiddenGrid = false;

let isHandlingEnd = false;

const RATING_LISTS_KEY = "sp_rating_lists_v1";
let ratingListsCache = {};

const RATINGS_URL = "https://emnlvega.wixsite.com/my-site-2/_functions/ratings";
const RATINGS_KEY = "sp_ratings";
const RATING_ON_KEY = "sp_rating_on";
let ratingOn = localStorage.getItem(RATING_ON_KEY) === "1";

const RATING_LIST_2_NAME = "●/●";
const RATING_LIST_3_NAME = "●/●/●";

const RATINGS_PENDING_KEY = "sp_ratings_pending";

let _lastPlayAdjacentTime = 0;

let offlinePreviewTimer = null;

let _playingChangeSeq = 0;

let _previewMuteTimer = null;
let _savedPreviewVol = null;
let _isPreviewMuted = false;

let _trackIndexCache = { name: "", uri: "", index: -1 };

let pendingReplayTimer = null;
let lastAutoHidden = null;

let offlineSimTimer = null;
const ALBUM_COLOR_OVERRIDES_KEY = "sp_album_color_overrides";