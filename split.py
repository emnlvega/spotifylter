import re
from pathlib import Path
from collections import defaultdict

SRC = Path("app.js")
OUT = Path(".")
SRC_DIR = OUT / "src"

MAPPING = {
    # core (api, cache, misc, dialogs)
    "spFetch": "core",
    "installApiCounter": "core",
    "apiLog": "core",
    "apiStats": "core",
    "apiLogPush": "core",
    "apiHoldSet": "core",
    "syncHold": "core",
    "buildApiCounter": "core",
    "readMeCache": "core",
    "writeMeCache": "core",
    "readPlaylistsCache": "core",
    "writePlaylistsCache": "core",
    "clearPlaylistsCache": "core",
    "readCache": "core",
    "writeCache": "core",
    "formatMs": "core",
    "bindImg": "core",
    "setStatus": "core",
    "setFeedback": "core",
    "showAppDialog": "core",

    # auth
    "redirectUri": "auth",
    "configuredClientId": "auth",
    "getClientId": "auth",
    "configuredToken": "auth",
    "parseCredential": "auth",
    "saveToken": "auth",
    "base64url": "auth",
    "beginLogin": "auth",
    "handleCallback": "auth",
    "getToken": "auth",
    "validateToken": "auth",
    "startSession": "auth",
    "usePastedToken": "auth",
    "signOut": "auth",
    "buildAuthBox": "auth",
    "showAuth": "auth",
    "showApp": "auth",

    # data (playlists, tracks, hidden, hierarchy, sync, ratings, pending)
    "ensureIdentity": "data",
    "resolveTracksByIds": "data",
    "ensurePlaylists": "data",
    "syncAllPlaylistsFromWix": "data",
    "loadPlaylist": "data",
    "discoverPlaylists": "data",
    "loadAll": "data",
    "createPlaylistWithTracks": "data",
    "ensureLoaded": "data",
    "reloadGridPlaylists": "data",
    "resolvePlaylistData": "data",
    "resolveTargets": "data",
    "syncPlaylist": "data",
    "syncPlaylistToWix": "data",
    "commitPlaylist": "data",
    "clearOpsForPlaylist": "data",
    "applyPlaylistFromWix": "data",
    "playlistNameById": "data",
    "sourceName": "data",
    "getPlaybackSource": "data",
    "setPlaybackSource": "data",
    "getTracksForSource": "data",
    "isPlayableTrack": "data",
    "isSpotifyLocalTrack": "data",
    "matchesRatingDotFilter": "data",
    "getFilteredPlaylistTracks": "data",
    "syncRatingDotFilterState": "data",
    "displayTracks": "data",
    "playableTracks": "data",
    "sameRecording": "data",
    "lookupTrack": "data",
    "findCachedTrack": "data",
    "versionsOf": "data",
    "hiddenMap": "data",
    "isHidden": "data",
    "setHidden": "data",
    "hiddenGrid": "data",
    "hideGrid": "data",
    "exportHidden": "data",
    "importHidden": "data",
    "unhideAll": "data",
    "undoLastHide": "data",
    "syncPull": "data",
    "syncPush": "data",
    "applyRatingGridVisibility": "data",
    "hierarchyMap": "data",
    "syncHierarchyPull": "data",
    "syncHierarchyPush": "data",
    "setHierarchyMap": "data",
    "hierarchyOn": "data",
    "setHierarchyOn": "data",
    "resolveHierarchy": "data",
    "genOpId": "data",
    "pushOp": "data",
    "applyOp": "data",
    "syncOps": "data",
    "paintPendingButton": "data",
    "replayPending": "data",
    "hasPending": "data",
    "queuePending": "data",
    "loadPendingFromWix": "data",
    "deletePendingFromWix": "data",
    "applyPendingLocally": "data",
    "schedulePendingReplay": "data",
    "addTrack": "data",
    "removeTrack": "data",
    "onAdd": "data",
    "saveToLibrary": "data",
    "parseTrackIds": "data",
    "ratingsMap": "data",
    "getSongRating": "data",
    "setSongRating": "data",
    "collectRatedTracks": "data",
    "readPendingRatings": "data",
    "writePendingRatings": "data",
    "flushPendingRatings": "data",
    "createRatedPlaylist": "data",
    "syncRatingsPull": "data",
    "paintRatingPill": "data",
    "ensureRatingListEntry": "data",
    "syncRatedTrackLists": "data",
    "readRatingListsCache": "data",
    "writeRatingListsCache": "data",
    "migrateRatingListsToOwnStorage": "data",
    "rebuildRatingListsFromCache": "data",
    "hydrateRatingListsState": "data",
    "getRatingListEntry": "data",

    # player (player, playerbar, queue, scale, offline, versions, recent, preview)
    "initPlayer": "player",
    "playTrack": "player",
    "previewPosition": "player",
    "seekPreview": "player",
    "fetchPlaybackState": "player",
    "reconcileDevice": "player",
    "playFromGesture": "player",
    "playFromManualQueue": "player",
    "seekRelative": "player",
    "seekCurrent": "player",
    "playRandom": "player",
    "activePresetAt": "player",
    "paintPresetsFromPosition": "player",
    "resetPresets": "player",
    "paintRepeatButton": "player",
    "cycleRepeat": "player",
    "updatePlayerBar": "player",
    "paintPlayingFromLabel": "player",
    "changedPlayingNow": "player",
    "currentPlayingUri": "player",
    "enqueueNext": "player",
    "resetShuffleQueue": "player",
    "playNextShuffled": "player",
    "playAdjacent": "player",
    "isUnplayable": "player",
    "queueTracks": "player",
    "queueUpcoming": "player",
    "removeFromQueue": "player",
    "attachQueueDrag": "player",
    "attachTrackTouchHold": "player",
    "playFirstInSource": "player",
    "buildPlayer": "player",
    "startProgress": "player",
    "applyPlayerScale": "player",
    "applyGridScale": "player",
    "ensureOfflineSimState": "player",
    "getSimulatedPositionMs": "player",
    "setSimulatedPositionMs": "player",
    "applyOfflineSimulatedState": "player",
    "toggleOfflinePlayback": "player",
    "startOfflineSimLoop": "player",
    "stopOfflineSimLoop": "player",
    "tickOfflineSimulation": "player",
    "startOfflineSession": "player",
    "closeVersionsPanel": "player",
    "openVersionsPanel": "player",
    "paintVersionsButton": "player",
    "recentList": "player",
    "pushRecent": "player",
    "refreshNpPanel": "player",
    "toggleRecentPanel": "player",
    "toggleNpPanel": "player",
    "paintNpGrid": "player",
    "paintRecentGrid": "player",
    "showPreviewSettings": "player",
    "togglePreviewMode": "player",
    "runOfflinePreview": "player",
    "stopPreviewMode": "player",
    "previewAdvance": "player",
    "previewWait": "player",
    "previewWaitUntil": "player",
    "previewLog": "player",
    "mutePreview": "player",
    "unmutePreview": "player",
    "runPreviewForCurrent": "player",

    # ui (ui, color, grid, tools, source, diagnostics)
    "createSongsPanelDock": "ui",
    "createSongsPanelDockd": "ui",
    "renderSourceGrid": "ui",
    "renderSourceSelect": "ui",
    "renderTracks": "ui",
    "highlightTracks": "ui",
    "renderGrid": "ui",
    "renderToolsGrid": "ui",
    "paintSongsProgress": "ui",
    "paintToolsBadge": "ui",
    "closeTrackContextMenu": "ui",
    "openTrackContextMenu": "ui",
    "buildHeader": "ui",
    "buildSourcesBar": "ui",
    "buildTargetBar": "ui",
    "setTracksOpen": "ui",
    "selectSource": "ui",
    "gridOrder": "ui",
    "moveInGridOrder": "ui",
    "saveGridOrder": "ui",
    "onDragMove": "ui",
    "onPointerMove": "ui",
    "onPointerUp": "ui",
    "markGridHasTrack": "ui",
    "closeToolPanel": "ui",
    "openTool": "ui",
    "openManualPlaylist": "ui",
    "openLocalPlaylistTool": "ui",
    "openSliceTool": "ui",
    "openHierarchyPanel": "ui",
    "findMainTrackCardForCurrent": "ui",
    "scrollMainTrackListToCurrent": "ui",
    "openDiagnosticsModal": "ui",
    "renderStructuredDataView": "ui",
    "exportDiagnosticsBundle": "ui",
    "importDiagnosticsBundle": "ui",
    "bindLongPressToggle": "ui",
    "hslToRgb": "ui",
    "secondaryColorEnabled": "ui",
    "circularHueDistance": "ui",
    "syncArtAuraPlaying": "ui",
    "refreshArtAuraColors": "ui",
    "applyTertiaryHue": "ui",
    "restoreDefaultTertiary": "ui",
    "applySecondaryHue": "ui",
    "applyAdaptiveColor": "ui",
    "applyHue": "ui",
    "extractHueFromImageUrl": "ui",
    "openColorTool": "ui",
    "applyRatingCovers": "ui",

    # entry point
    "boot": "main",
    "handleEnd": "main",
    "onPlayerState": "main",
}


def read(p):
    return p.read_text(encoding="utf-8", errors="surrogateescape")


def write(p, text):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding="utf-8", errors="surrogateescape")


def collapse_blanks(text):
    text = re.sub(r'[ \t]+\n', '\n', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text


def find_function_end(lines, start_line):
    first = lines[start_line]
    if first.count('{') == first.count('}') and first.count('{') > 0:
        return start_line
    for j in range(start_line + 1, len(lines)):
        if re.match(r'^\}', lines[j]):
            return j
    return len(lines) - 1


def parse_functions(lines):
    starts = []
    for i, line in enumerate(lines):
        m = re.match(r'^(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*\(', line)
        if m:
            starts.append((i, m.group(1)))
    funcs = {}
    for start, name in starts:
        funcs[name] = (start, find_function_end(lines, start))
    return funcs


def main():
    src = read(SRC).split("\n")
    funcs = parse_functions(src)

    by_mod, unmapped = defaultdict(list), []
    for name, span in funcs.items():
        mod = MAPPING.get(name)
        if mod:
            by_mod[mod].append((name, *span))
        else:
            unmapped.append(name)

    if unmapped:
        print("WARNING: unmapped -> src/core.js")
        for n in unmapped:
            print("  " + n)
            by_mod["core"].append((n, *funcs[n]))

    covered = set()
    for s, e in funcs.values():
        covered.update(range(s, e + 1))
    leftover = [src[i] for i in range(len(src)) if i not in covered]

    entry_items = sorted(by_mod.pop("main", []), key=lambda x: x[1])

    for mod in ("core", "auth", "data", "player", "ui"):
        items = sorted(by_mod.get(mod, []), key=lambda x: x[1])
        if not items:
            continue
        bodies = ["\n".join(src[s:e + 1]).rstrip() for _, s, e in items]
        out_path = SRC_DIR / f"{mod}.js"
        write(out_path, collapse_blanks("\n\n".join(bodies) + "\n"))
        print(f"OK  {out_path}  ({len(items)} functions)")

    leftover_text = collapse_blanks("\n".join(leftover)).strip()
    leftover_text = re.sub(r'\n*boot\(\);\s*$', '', leftover_text).strip()
    state_path = SRC_DIR / "state.js"
    write(state_path, leftover_text + "\n")
    print(f"OK  {state_path}")

    entry_bodies = ["\n".join(src[s:e + 1]).rstrip() for _, s, e in entry_items]
    main_path = OUT / "main.js"
    write(main_path, collapse_blanks("\n\n".join(entry_bodies) + "\n\nboot();\n"))
    print(f"OK  {main_path}")


if __name__ == "__main__":
    main()