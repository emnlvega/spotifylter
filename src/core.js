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
  if (res.status >= 500 && attempt <= 4) {
    await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt - 1)));
    return spFetch(url, token, attempt + 1);
  }
  return res;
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
