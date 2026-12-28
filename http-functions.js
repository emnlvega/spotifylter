import { ok, response } from 'wix-http-functions';
import wixData from 'wix-data';
import crypto from 'crypto';

const AUTH_CACHE_COLLECTION = 'SpotAuthCache';
const AUTH_CACHE_TTL_MS = 3600 * 1000;
const COLLECTION = 'SpotHidden';

function corsHeaders() {
    console.log('corsHeaders called');
    return {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, GET, OPTIONS, DELETE",
        "Access-Control-Allow-Headers": "Content-Type"
    };
}

const VERIFY_CACHE_TTL_MS = 10 * 60 * 1000;
const verifiedTokenCache = new Map();

function hashToken(token) {
    return crypto.createHash('sha256').update(String(token)).digest('hex');
}

async function getCachedAuth(tokenHash, now) {
    const rows = await wixData.query(AUTH_CACHE_COLLECTION)
        .eq('tokenHash', tokenHash)
        .limit(1)
        .find({ suppressAuth: true });
    if (!rows.items.length) return null;
    const entry = rows.items[0];
    if (Number(entry.expiresAt) > now && entry.userId) {
        return { item: entry, userId: entry.userId };
    }
    return { item: entry, userId: null };
}

async function saveCachedAuth(tokenHash, userId, expiresAt, existingItem) {
    const record = {
        tokenHash,
        userId,
        expiresAt
    };
    if (existingItem && existingItem._id) {
        await wixData.update(AUTH_CACHE_COLLECTION, {
            ...existingItem,
            ...record
        }, { suppressAuth: true });
    } else {
        await wixData.insert(AUTH_CACHE_COLLECTION, record, { suppressAuth: true });
    }
}

async function verify(token) {
    if (!token) {
        throw new Error('ERROR no token');
    }
    const now = Date.now();
    const tokenHash = hashToken(token);
    const cached = await getCachedAuth(tokenHash, now);
    if (cached && cached.userId) {
        return cached.userId;
    }

    const res = await fetch('https://api.spotify.com/v1/me', {
        headers: { Authorization: 'Bearer ' + token }
    });
    if (!res.ok) {
        throw new Error('ERROR token ' + res.status);
    }
    const me = await res.json();
    if (!me || !me.id) {
        throw new Error('ERROR invalid user profile');
    }

    await saveCachedAuth(
        tokenHash,
        me.id,
        now + AUTH_CACHE_TTL_MS,
        cached ? cached.item : null
    );
    return me.id;
}

async function allRows(userId) {
    console.log('allRows: start userId=' + userId);
    const out = [];
    let page = await wixData.query(COLLECTION).eq('spotifyUser', userId).limit(1000).find();
    out.push(...page.items);
    console.log('allRows: first page items=' + page.items.length + ' total=' + out.length);
    while (page.hasNext()) {
        page = await page.next();
        out.push(...page.items);
        console.log('allRows: next page total=' + out.length);
    }
    console.log('allRows: done total=' + out.length);
    return out;
}

export function options_hidden() {
    console.log('options_hidden called');
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_hidden(request) {
    console.log('get_hidden: start');
    try {
        const userId = await verify(request.query.accessToken);
        console.log('get_hidden: verified userId=' + userId);
        const rows = await allRows(userId);
        const items = rows.filter(r => r.hidden).map(r => ({ playlistId: r.playlistId, trackUri: r.trackUri }));
        console.log('get_hidden: returning items=' + items.length);
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ items })
        });
    } catch (error) {
        console.log('get_hidden: ERROR ' + error.message);
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_hidden(request) {
    console.log('post_hidden: start');
    try {
        const bodyText = await request.body.text();
        const data = JSON.parse(bodyText);
        console.log('post_hidden: body parsed playlistId=' + data.playlistId + ' trackUri=' + data.trackUri + ' hidden=' + data.hidden);
        const userId = await verify(data.accessToken);
        console.log('post_hidden: verified userId=' + userId);
        const existing = await wixData.query(COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', data.playlistId)
            .eq('trackUri', data.trackUri)
            .find();
        console.log('post_hidden: existing rows=' + existing.items.length);
        if (data.hidden) {
            if (!existing.items.length) {
                await wixData.insert(COLLECTION, {
                    spotifyUser: userId,
                    playlistId: data.playlistId,
                    trackUri: data.trackUri,
                    hidden: true
                });
                console.log('post_hidden: inserted');
            } else {
                console.log('post_hidden: already exists, skip insert');
            }
        } else {
            for (const item of existing.items) {
                await wixData.remove(COLLECTION, item._id);
                console.log('post_hidden: removed _id=' + item._id);
            }
        }
        console.log('post_hidden: done');
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        console.log('post_hidden: ERROR ' + error.message);
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

const HIERARCHY_COLLECTION = 'SpotHierarchy';

export function options_hierarchy() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_hierarchy(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const rows = await wixData.query(HIERARCHY_COLLECTION)
            .eq('spotifyUser', userId)
            .limit(1)
            .find();
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ data: rows.items.length ? rows.items[0].data : null })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_hierarchy(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const existing = await wixData.query(HIERARCHY_COLLECTION)
            .eq('spotifyUser', userId)
            .limit(1)
            .find();
        if (existing.items.length) {
            await wixData.update(HIERARCHY_COLLECTION, { ...existing.items[0], data: body.data });
        } else {
            await wixData.insert(HIERARCHY_COLLECTION, { spotifyUser: userId, data: body.data });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

const OPS_COLLECTION = 'SpotOps';

export function options_ops() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_ops(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const since = request.query.since ? new Date(request.query.since) : new Date(0);
        const cutoff = isNaN(since.getTime()) ? new Date(0) : since;
        const items = [];
        let page = await wixData.query(OPS_COLLECTION)
            .eq('spotifyUser', userId)
            .gt('_createdDate', cutoff)
            .ascending('_createdDate')
            .limit(100)
            .find({ suppressAuth: true });
        items.push(...page.items);
        while (page.hasNext() && items.length < 1000) {
            page = await page.next();
            items.push(...page.items);
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: items.map(r => ({
                    opId: r.opId,
                    playlistId: r.playlistId,
                    trackUri: r.trackUri,
                    action: r.action,
                    trackJson: r.trackJson || null,
                    createdAt: r._createdDate ? new Date(r._createdDate).toISOString() : null
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_ops(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const op = body.op || {};
        if (!op.opId || !op.playlistId || !op.action) {
            throw new Error('ERROR missing op fields');
        }
        const dup = await wixData.query(OPS_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('opId', op.opId)
            .limit(1)
            .find({ suppressAuth: true });
        if (!dup.items.length) {
            await wixData.insert(OPS_COLLECTION, {
                spotifyUser: userId,
                opId: op.opId,
                playlistId: op.playlistId,
                trackUri: op.trackUri || '',
                action: op.action,
                trackJson: op.trackJson || '',
                createdAt: op.createdAt ? new Date(op.createdAt) : new Date()
            }, { suppressAuth: true });
        }
        const pruneCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const old = await wixData.query(OPS_COLLECTION)
            .eq('spotifyUser', userId)
            .lt('createdAt', pruneCutoff)
            .limit(200)
            .find({ suppressAuth: true });
        for (const r of old.items) {
            await wixData.remove(OPS_COLLECTION, r._id, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

const HOLD_COLLECTION = 'SpotHold';

export function options_hold() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_hold(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const rows = await wixData.query(HOLD_COLLECTION)
            .eq('spotifyUser', userId)
            .limit(1)
            .find({ suppressAuth: true });
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ holdUntil: rows.items.length ? rows.items[0].holdUntil : 0 })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_hold(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const existing = await wixData.query(HOLD_COLLECTION)
            .eq('spotifyUser', userId)
            .limit(1)
            .find({ suppressAuth: true });
        if (existing.items.length) {
            await wixData.update(HOLD_COLLECTION, {
                ...existing.items[0],
                holdUntil: Number(body.holdUntil) || 0
            }, { suppressAuth: true });
        } else {
            await wixData.insert(HOLD_COLLECTION, {
                spotifyUser: userId,
                holdUntil: Number(body.holdUntil) || 0
            }, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

const PLAYLIST_DATA_COLLECTION = 'SpotPlaylistData';

export function options_playlistdata() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_playlistdata(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const playlistId = request.query.playlistId;
        if (!playlistId) throw new Error('ERROR no playlistId');
        const rows = await wixData.query(PLAYLIST_DATA_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', playlistId)
            .limit(1)
            .find({ suppressAuth: true });
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ data: rows.items.length ? rows.items[0].data : null })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_playlistdata(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const parsed = JSON.parse(body.data);
        const loadedAt = Number(parsed && parsed.loadedAt) || Date.now();
        const snapshotId = parsed && parsed.snapshot_id ? parsed.snapshot_id : '';
        if (!parsed || !Array.isArray(parsed.tracks) || !parsed.tracks.length) {
            throw new Error('ERROR invalid playlist data');
        }
        const existing = await wixData.query(PLAYLIST_DATA_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', body.playlistId)
            .limit(1)
            .find({ suppressAuth: true });
        if (existing.items.length) {
            await wixData.update(PLAYLIST_DATA_COLLECTION, {
                ...existing.items[0],
                data: body.data,
                loadedAt: loadedAt,
                snapshotId: snapshotId
            }, { suppressAuth: true });
        } else {
            await wixData.insert(PLAYLIST_DATA_COLLECTION, {
                spotifyUser: userId,
                playlistId: body.playlistId,
                data: body.data,
                loadedAt: loadedAt,
                snapshotId: snapshotId
            }, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export function options_clearops() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function post_clearops(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        if (!body.playlistId) throw new Error('ERROR no playlistId');
        const rows = await wixData.query(OPS_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', body.playlistId)
            .limit(1000)
            .find({ suppressAuth: true });
        for (const r of rows.items) {
            await wixData.remove(OPS_COLLECTION, r._id, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true, cleared: rows.items.length })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function get_playlistdata_index(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const items = [];
        let page = await wixData.query(PLAYLIST_DATA_COLLECTION)
            .eq('spotifyUser', userId)
            .limit(1000)
            .find({ suppressAuth: true });
        items.push(...page.items);
        while (page.hasNext()) {
            page = await page.next();
            items.push(...page.items);
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: items.map(r => ({
                    playlistId: r.playlistId,
                    loadedAt: Number(r.loadedAt) || 0,
                    snapshotId: r.snapshotId || ''
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

const PENDING_COLLECTION = 'SpotPending';

export function options_pending() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_pending(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const items = [];
        let page = await wixData.query(PENDING_COLLECTION)
            .eq('spotifyUser', userId)
            .ascending('createdAt')
            .limit(100)
            .find({ suppressAuth: true });
        items.push(...page.items);
        while (page.hasNext()) {
            page = await page.next();
            items.push(...page.items);
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: items.map(r => ({
                    opId: r.opId,
                    playlistId: r.playlistId,
                    trackUri: r.trackUri,
                    action: r.action,
                    trackJson: r.trackJson || null,
                    createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : null
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_pending(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const op = body.op || {};
        if (!op.opId || !op.playlistId || !op.action) {
            throw new Error('ERROR missing op fields');
        }
        await wixData.insert(PENDING_COLLECTION, {
            spotifyUser: userId,
            opId: op.opId,
            playlistId: op.playlistId,
            trackUri: op.trackUri || '',
            action: op.action,
            trackJson: op.trackJson || '',
            createdAt: new Date()
        }, { suppressAuth: true });
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_pending_delete(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const rows = await wixData.query(PENDING_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('opId', body.opId)
            .limit(1)
            .find({ suppressAuth: true });
        for (const r of rows.items) {
            await wixData.remove(PENDING_COLLECTION, r._id, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

const LOCAL_COLLECTION = 'SpotLocalPlaylists';

export function options_localplaylists() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_localplaylists(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const rows = await wixData.query(LOCAL_COLLECTION)
            .eq('spotifyUser', userId)
            .limit(1000)
            .find({ suppressAuth: true });
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: rows.items.map(r => ({
                    playlistId: r.playlistId,
                    label: r.label,
                    image: r.image || null,
                    tracks: JSON.parse(r.tracksJson || '[]'),
                    loadedAt: Number(r.loadedAt) || Date.now()
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_localplaylists(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        if (!body.playlistId || !body.label) {
            throw new Error('ERROR missing local playlist fields');
        }
        const existing = await wixData.query(LOCAL_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', body.playlistId)
            .limit(1)
            .find({ suppressAuth: true });
        
        const record = {
            spotifyUser: userId,
            playlistId: body.playlistId,
            label: body.label,
            image: body.image || '',
            tracksJson: JSON.stringify(body.tracks || []),
            loadedAt: Date.now()
        };

        if (existing.items.length) {
            await wixData.update(LOCAL_COLLECTION, {
                ...existing.items[0],
                ...record
            }, { suppressAuth: true });
        } else {
            await wixData.insert(LOCAL_COLLECTION, record, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export function options_localplaylists_delete() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function post_localplaylists_delete(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const rows = await wixData.query(LOCAL_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', body.playlistId)
            .limit(1)
            .find({ suppressAuth: true });
        for (const r of rows.items) {
            await wixData.remove(LOCAL_COLLECTION, r._id, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}


const RATINGS_COLLECTION = 'SpotRatings';

export function options_ratings() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_ratings(request) {
    try {
        const q = request.query || {};
        const userId = await verify(q.accessToken);
        const items = [];
        let page = await wixData.query(RATINGS_COLLECTION)
            .eq('spotifyUser', userId)
            .limit(1000)
            .find({ suppressAuth: true });
        items.push(...page.items);
        while (page.hasNext()) {
            page = await page.next();
            items.push(...page.items);
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: items.map(r => ({
                    trackUri: r.trackUri,
                    rating: Number(r.rating) || 1
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_ratings(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const rating = Math.min(3, Math.max(1, Number(body.rating) || 1));
        if (!body.trackUri) throw new Error('ERROR no trackUri');
        const existing = await wixData.query(RATINGS_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('trackUri', body.trackUri)
            .limit(1)
            .find({ suppressAuth: true });
        if (body.action === 'delete' || rating === 1) {
            if (existing.items.length) {
                await wixData.remove(RATINGS_COLLECTION, existing.items[0]._id, { suppressAuth: true });
            }
        } else if (existing.items.length) {
            await wixData.update(RATINGS_COLLECTION, {
                ...existing.items[0],
                rating
            }, { suppressAuth: true });
        } else {
            await wixData.insert(RATINGS_COLLECTION, {
                spotifyUser: userId,
                trackUri: body.trackUri,
                rating
            }, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}
// ------------------------------------------
const TRACKS_METADATA_COLLECTION = 'TracksMetadata';
const SPOT_PLAYLISTS_COLLECTION = 'SpotPlaylists';
const SPOT_HIDDEN_COLLECTION = 'SpotPlaylistHidden';

async function queryAllByEq(collectionName, field, value, useSuppressAuth = true) {
    const out = [];
    const opts = useSuppressAuth ? { suppressAuth: true } : undefined;
    let page = opts
        ? await wixData.query(collectionName).eq(field, value).limit(1000).find(opts)
        : await wixData.query(collectionName).eq(field, value).limit(1000).find();
    out.push(...page.items);
    while (page.hasNext()) {
        page = opts ? await page.next(opts) : await page.next();
        out.push(...page.items);
    }
    return out;
}

export function options_tracksmetadata() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_tracksmetadata(request) {
    try {
        await verify(request.query.accessToken);
        const idsParam = request.query.ids || '';
        const urisParam = request.query.uris || '';
        const allItems = [];
        let page = await wixData.query(TRACKS_METADATA_COLLECTION).ascending('spotifylterId').limit(1000).find({ suppressAuth: true });
        allItems.push(...page.items);
        while (page.hasNext()) {
            page = await page.next({ suppressAuth: true });
            allItems.push(...page.items);
        }
        let filtered = allItems;
        if (idsParam) {
            const wantedIds = new Set(idsParam.split(',').map(s => Number(s.trim())).filter(n => Number.isFinite(n) && n > 0));
            filtered = filtered.filter(r => wantedIds.has(Number(r.spotifylterId)));
        } else if (urisParam) {
            const wantedUris = new Set(urisParam.split(',').map(s => s.trim()).filter(Boolean));
            filtered = filtered.filter(r => wantedUris.has(r.trackUri));
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: filtered.map(r => ({
                    spotifylterId: Number(r.spotifylterId),
                    spotifyId: r.spotifyId || '',
                    trackUri: r.trackUri || '',
                    name: r.name || '',
                    artists: r.artists || '',
                    durationMs: Number(r.durationMs) || 0,
                    image: r.image || '',
                    isrc: r.isrc || ''
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_tracksmetadata(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        await verify(body.accessToken);
        const incoming = Array.isArray(body.tracks) ? body.tracks : [];
        const uris = [...new Set(incoming.map(t => t && t.trackUri).filter(Boolean))];

        const byUri = new Map();
        for (let i = 0; i < uris.length; i += 50) {
            const slice = uris.slice(i, i + 50);
            const res = await wixData.query(TRACKS_METADATA_COLLECTION)
                .hasSome('trackUri', slice)
                .limit(100)
                .find({ suppressAuth: true });
            for (const row of res.items) {
                if (row.trackUri) byUri.set(row.trackUri, row);
            }
        }

        const maxRes = await wixData.query(TRACKS_METADATA_COLLECTION)
            .descending('spotifylterId')
            .limit(1)
            .find({ suppressAuth: true });
        let maxId = maxRes.items.length ? (Number(maxRes.items[0].spotifylterId) || 0) : 0;

        const saved = [];
        for (const t of incoming) {
            if (!t || !t.trackUri) continue;
            const prev = byUri.get(t.trackUri);
            if (prev) {
                const updatedRow = {
                    ...prev,
                    spotifyId: t.spotifyId || prev.spotifyId || '',
                    trackUri: t.trackUri,
                    name: t.name || prev.name || '',
                    artists: t.artists || prev.artists || '',
                    durationMs: Number(t.durationMs) || Number(prev.durationMs) || 0,
                    image: t.image !== undefined && t.image !== null ? t.image : (prev.image || ''),
                    isrc: t.isrc !== undefined && t.isrc !== null ? t.isrc : (prev.isrc || '')
                };
                await wixData.update(TRACKS_METADATA_COLLECTION, updatedRow, { suppressAuth: true });
                byUri.set(t.trackUri, updatedRow);
                saved.push({
                    spotifylterId: Number(updatedRow.spotifylterId),
                    trackUri: updatedRow.trackUri
                });
            } else {
                maxId += 1;
                const spotifylterId = Number(t.spotifylterId) > maxId ? Number(t.spotifylterId) : maxId;
                if (spotifylterId > maxId) maxId = spotifylterId;
                const newRow = {
                    spotifylterId,
                    spotifyId: t.spotifyId || String(t.trackUri).replace(/^spotify:track:/, ''),
                    trackUri: t.trackUri,
                    name: t.name || '',
                    artists: t.artists || '',
                    durationMs: Number(t.durationMs) || 0,
                    image: t.image || '',
                    isrc: t.isrc || ''
                };
                const inserted = await wixData.insert(TRACKS_METADATA_COLLECTION, newRow, { suppressAuth: true });
                byUri.set(t.trackUri, inserted || newRow);
                saved.push({
                    spotifylterId,
                    trackUri: t.trackUri
                });
            }
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true, items: saved })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export function options_spotplaylists() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_spotplaylists(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const playlistId = request.query.playlistId;
        const rows = await queryAllByEq(SPOT_PLAYLISTS_COLLECTION, 'spotifyUser', userId, true);
        const matches = playlistId ? rows.filter(r => r.playlistId === playlistId) : rows;
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: matches.map(r => ({
                    playlistId: r.playlistId,
                    label: r.label || '',
                    image: r.image || '',
                    isLocal: Boolean(r.isLocal),
                    snapshotId: r.snapshotId || '',
                    loadedAt: Number(r.loadedAt) || 0,
                    trackIds: JSON.parse(r.trackIdsJson || '[]')
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_spotplaylists(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        if (!body.playlistId) throw new Error('ERROR no playlistId');
        const trackIds = Array.isArray(body.trackIds) ? body.trackIds.map(Number).filter(n => Number.isFinite(n)) : [];
        const existing = await wixData.query(SPOT_PLAYLISTS_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', body.playlistId)
            .limit(1)
            .find({ suppressAuth: true });
        const record = {
            spotifyUser: userId,
            playlistId: body.playlistId,
            label: body.label || '',
            image: body.image || '',
            isLocal: Boolean(body.isLocal),
            snapshotId: body.snapshotId || '',
            loadedAt: Number(body.loadedAt) || Date.now(),
            trackIdsJson: JSON.stringify(trackIds)
        };
        if (existing.items.length) {
            await wixData.update(SPOT_PLAYLISTS_COLLECTION, { ...existing.items[0], ...record }, { suppressAuth: true });
        } else {
            await wixData.insert(SPOT_PLAYLISTS_COLLECTION, record, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export function options_hiddenplaylists() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_hiddenplaylists(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const rows = await queryAllByEq(SPOT_HIDDEN_COLLECTION, 'spotifyUser', userId, true);
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: rows.map(r => ({
                    playlistId: r.playlistId,
                    hiddenIds: JSON.parse(r.hiddenIdsJson || '[]')
                }))
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_hiddenplaylists(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        if (!body.playlistId) throw new Error('ERROR no playlistId');
        const hiddenIds = Array.isArray(body.hiddenIds) ? body.hiddenIds.map(Number).filter(n => Number.isFinite(n)) : [];
        const existing = await wixData.query(SPOT_HIDDEN_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('playlistId', body.playlistId)
            .limit(1)
            .find({ suppressAuth: true });
        const record = {
            spotifyUser: userId,
            playlistId: body.playlistId,
            hiddenIdsJson: JSON.stringify(hiddenIds)
        };
        if (existing.items.length) {
            await wixData.update(SPOT_HIDDEN_COLLECTION, { ...existing.items[0], ...record }, { suppressAuth: true });
        } else {
            await wixData.insert(SPOT_HIDDEN_COLLECTION, record, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

const ALBUM_COLORS_COLLECTION = 'SpotAlbumColors';

export function options_albumcolors() {
    return response({ status: 204, headers: corsHeaders() });
}

export async function get_albumcolors(request) {
    try {
        const userId = await verify(request.query.accessToken);
        const rows = await queryAllByEq(ALBUM_COLORS_COLLECTION, 'spotifyUser', userId, true);
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({
                items: rows.map(r => {
                    let parsed = {};
                    if (r.paramsJson) {
                        try {
                            parsed = JSON.parse(r.paramsJson) || {};
                        } catch (_) {
                            parsed = {};
                        }
                    }
                    const paramsObj = parsed && typeof parsed.params === 'object' && parsed.params !== null
                        ? { ...parsed.params, ...parsed }
                        : parsed;
                    return {
                        albumKey: r.albumKey || '',
                        category: r.category || parsed.category || 'auto',
                        params: paramsObj,
                        directHues: parsed.directHues || null,
                        lockedSlots: parsed.lockedSlots || null,
                        customColors: Array.isArray(parsed.customColors) ? parsed.customColors : null,
                        slotCustomAssignments: parsed.slotCustomAssignments || null,
                        theme: parsed.theme || null,
                        updatedAt: Number(r.updatedAt) || 0
                    };
                })
            })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}

export async function post_albumcolors(request) {
    try {
        const bodyText = await request.body.text();
        const body = JSON.parse(bodyText);
        const userId = await verify(body.accessToken);
        const albumKey = String(body.albumKey || '').trim();
        if (!albumKey) throw new Error('ERROR no albumKey');
        const existing = await wixData.query(ALBUM_COLORS_COLLECTION)
            .eq('spotifyUser', userId)
            .eq('albumKey', albumKey)
            .limit(1)
            .find({ suppressAuth: true });
        if (body.action === 'delete' || !body.overrideData) {
            for (const row of existing.items) {
                await wixData.remove(ALBUM_COLORS_COLLECTION, row._id, { suppressAuth: true });
            }
            return ok({
                headers: { ...corsHeaders(), "Content-Type": "application/json" },
                body: JSON.stringify({ ok: true, deleted: existing.items.length })
            });
        }
        const ov = body.overrideData || {};
        const baseParams = typeof ov.params === 'string'
            ? (() => { try { return JSON.parse(ov.params) || {}; } catch (_) { return {}; } })()
            : (ov.params && typeof ov.params === 'object' ? ov.params : {});
        const fullPayload = {
            ...baseParams,
            category: ov.category || baseParams.category || 'auto',
            directHues: ov.directHues !== undefined ? ov.directHues : (baseParams.directHues || null),
            lockedSlots: ov.lockedSlots !== undefined ? ov.lockedSlots : (baseParams.lockedSlots || null),
            customColors: Array.isArray(ov.customColors) ? ov.customColors : (baseParams.customColors || null),
            slotCustomAssignments: ov.slotCustomAssignments !== undefined ? ov.slotCustomAssignments : (baseParams.slotCustomAssignments || null),
            theme: ov.theme !== undefined ? ov.theme : (baseParams.theme || null)
        };
        const record = {
            spotifyUser: userId,
            albumKey,
            category: fullPayload.category,
            paramsJson: JSON.stringify(fullPayload),
            updatedAt: Number(ov.updatedAt) || Date.now()
        };
        if (existing.items.length) {
            await wixData.update(ALBUM_COLORS_COLLECTION, { ...existing.items[0], ...record }, { suppressAuth: true });
        } else {
            await wixData.insert(ALBUM_COLORS_COLLECTION, record, { suppressAuth: true });
        }
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ ok: true })
        });
    } catch (error) {
        return ok({
            headers: { ...corsHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify({ error: error.message })
        });
    }
}