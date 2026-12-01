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

const VERIFIED_ME_STORAGE_KEY = 'sp_verified_me';
const VERIFIED_ME_TTL_MS = 10 * 60 * 1000;

function readCachedVerifiedMe(token) {
    if (!token) {
        return null;
    }
    try {
        const raw = localStorage.getItem(VERIFIED_ME_STORAGE_KEY);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw);
        if (parsed.token !== token) {
            return null;
        }
        if (Date.now() - parsed.verifiedAt > VERIFIED_ME_TTL_MS) {
            return null;
        }
        return parsed.userId || null;
    } catch (e) {
        return null;
    }
}

function writeCachedVerifiedMe(token, userId) {
    if (!token || !userId) {
        return;
    }
    try {
        localStorage.setItem(VERIFIED_ME_STORAGE_KEY, JSON.stringify({
            token,
            userId,
            verifiedAt: Date.now()
        }));
    } catch (e) {}
}

function clearCachedVerifiedMe() {
    try {
        localStorage.removeItem(VERIFIED_ME_STORAGE_KEY);
    } catch (e) {}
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

function signOut() {
  clearCachedVerifiedMe();
  localStorage.removeItem('sp_access_token');
  localStorage.removeItem('sp_refresh_token');
  localStorage.removeItem('sp_token_expiry');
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
