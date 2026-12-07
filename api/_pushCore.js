// api/_pushCore.js
// Shared Web Push backend logic compatible with both Express (server.js)
// and Vercel Serverless Functions (/api/push/*.js).

import crypto from 'node:crypto';
import net from 'node:net';
import express from 'express';
import * as webpush from 'web-push';

const FIREBASE_PROJECT_ID = 'heaterclassic-2c462';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const FIRESTORE_SUBS_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/artifacts/heater-freezer-club/public/data/golf_push_subs`;

const ALLOWED_CATEGORIES = new Set(['trashTalk', 'highlights', 'closeouts', 'commissioner', 'test']);
const DEFAULT_PREFS = Object.freeze({
  trashTalk: true,
  highlights: true,
  closeouts: true,
  commissioner: true,
});

// Explicit allowlist of legitimate browser Web Push services (blocks SSRF / internal IPs)
const ALLOWED_PUSH_EXACT_HOSTS = new Set([
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
]);

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.push.apple.com',
  '.notify.windows.com',
  '.push.samsungosp.com',
  '.push.opera.com',
];

const BASE64_KEY_RE = /^[A-Za-z0-9+/_-]+={0,2}$/;
const SAFE_PATH_RE = /^\/[A-Za-z0-9/_?=&%#.-]*$/;
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

let vapidState = null;

function cleanEnv(val) {
  return String(val || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

function normalizeVapidSubject(raw) {
  const cleaned = cleanEnv(raw).replace(/[<>]/g, '').replace(/\s+/g, '');
  if (!cleaned) {
    return { subject: 'mailto:clubhouse@heaterfreezer.golf', source: 'fallback' };
  }
  if (/^mailto:[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/i.test(cleaned)) {
    return { subject: `mailto:${cleaned.slice(7)}`, source: 'env-mailto' };
  }
  if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleaned)) {
    return { subject: `mailto:${cleaned}`, source: 'env-email-normalized' };
  }
  if (/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(cleaned) && !cleaned.includes('localhost')) {
    try {
      const parsed = new URL(cleaned);
      return { subject: parsed.origin, source: 'env-https' };
    } catch {
      // fall through
    }
  }
  return { subject: 'mailto:clubhouse@heaterfreezer.golf', source: 'fallback-invalid-env' };
}

function deriveVapidPublicKey(privateKeyBase64Url) {
  const privBuf = Buffer.from(privateKeyBase64Url, 'base64url');
  if (privBuf.length !== 32) return '';
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(privBuf);
  let pub = ecdh.getPublicKey();
  if (pub.length < 65) {
    pub = Buffer.concat([Buffer.alloc(65 - pub.length), pub]);
  }
  return pub.toString('base64url');
}

function selfVerifyVapidJwt(subject, publicKey, privateKey) {
  try {
    const headers = webpush.getVapidHeaders(
      'https://web.push.apple.com',
      subject,
      publicKey,
      privateKey,
      'aes128gcm'
    );
    const token = headers.Authorization?.match(/t=([^,]+)/)?.[1];
    if (!token) return false;
    const [h, p, s] = token.split('.');
    const pubBuf = Buffer.from(publicKey, 'base64url');
    const pubKeyObj = crypto.createPublicKey({
      key: {
        kty: 'EC',
        crv: 'P-256',
        x: pubBuf.subarray(1, 33).toString('base64url'),
        y: pubBuf.subarray(33, 65).toString('base64url'),
      },
      format: 'jwk',
    });
    return crypto.verify(
      'sha256',
      Buffer.from(`${h}.${p}`),
      { key: pubKeyObj, dsaEncoding: 'ieee-p1363' },
      Buffer.from(s, 'base64url')
    );
  } catch {
    return false;
  }
}

function initVapid() {
  if (vapidState) return vapidState;

  const envPub = cleanEnv(process.env.VAPID_PUBLIC_KEY).replace(/=+$/g, '');
  const envPriv = cleanEnv(process.env.VAPID_PRIVATE_KEY).replace(/=+$/g, '');
  const { subject, source: subjectSource } = normalizeVapidSubject(process.env.VAPID_SUBJECT);

  if (envPub && envPriv) {
    try {
      const derivedPub = deriveVapidPublicKey(envPriv);
      const keyPairValid = Boolean(derivedPub && derivedPub === envPub);
      if (!keyPairValid) {
        console.error(
          'VAPID_PUBLIC_KEY does not match VAPID_PRIVATE_KEY. Using the public key derived from VAPID_PRIVATE_KEY so Apple/Google JWT signatures verify cleanly.'
        );
      }
      const effectivePub = keyPairValid ? envPub : derivedPub || envPub;
      const jwtVerified = selfVerifyVapidJwt(subject, effectivePub, envPriv);
      webpush.setVapidDetails(subject, effectivePub, envPriv);
      vapidState = {
        publicKey: effectivePub,
        isEphemeral: false,
        configured: true,
        keyPairValid,
        jwtVerified,
        subjectSource,
      };
      return vapidState;
    } catch (err) {
      console.error('Invalid VAPID env keys; falling back to ephemeral session keys:', err.message);
    }
  }

  const ephemeral = webpush.generateVAPIDKeys();
  webpush.setVapidDetails(subject, ephemeral.publicKey, ephemeral.privateKey);
  vapidState = {
    publicKey: ephemeral.publicKey,
    isEphemeral: true,
    configured: true,
    keyPairValid: true,
    jwtVerified: true,
    subjectSource,
  };
  console.info(
    'Web Push initialized with ephemeral session VAPID keys. Configure VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in environment secrets for persistent subscriptions across restarts.'
  );
  return vapidState;
}

export function isAllowedPushEndpoint(rawEndpoint) {
  if (typeof rawEndpoint !== 'string') return false;
  const trimmed = rawEndpoint.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port !== '') return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  if (net.isIP(host) !== 0) return false;

  if (ALLOWED_PUSH_EXACT_HOSTS.has(host)) return true;
  return ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
}

export function validatePushSubscription(sub) {
  if (!sub || typeof sub !== 'object') return { ok: false, error: 'Missing push subscription' };
  const endpoint = typeof sub.endpoint === 'string' ? sub.endpoint.trim() : '';
  if (!isAllowedPushEndpoint(endpoint)) {
    return { ok: false, error: 'Unsupported or invalid push service endpoint' };
  }

  const p256dh = typeof sub.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
  const auth = typeof sub.keys?.auth === 'string' ? sub.keys.auth.trim() : '';
  if (
    !p256dh ||
    !auth ||
    p256dh.length < 40 ||
    p256dh.length > 200 ||
    auth.length < 16 ||
    auth.length > 64 ||
    !BASE64_KEY_RE.test(p256dh) ||
    !BASE64_KEY_RE.test(auth)
  ) {
    return { ok: false, error: 'Invalid push encryption keys' };
  }

  return {
    ok: true,
    subscription: {
      endpoint,
      keys: { p256dh, auth },
    },
  };
}

export function sanitizePrefs(rawPrefs) {
  if (!rawPrefs || typeof rawPrefs !== 'object') return { ...DEFAULT_PREFS };
  return {
    trashTalk: rawPrefs.trashTalk !== false,
    highlights: rawPrefs.highlights !== false,
    closeouts: rawPrefs.closeouts !== false,
    commissioner: rawPrefs.commissioner !== false,
  };
}

export function validatePushPayload(body) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request body' };

  const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
  if (!SAFE_ID_RE.test(eventId)) {
    return { ok: false, error: 'Invalid eventId' };
  }

  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (!ALLOWED_CATEGORIES.has(category)) {
    return { ok: false, error: 'Invalid notification category' };
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
  const message = typeof body.body === 'string' ? body.body.trim().slice(0, 240) : '';
  if (!title || !message) {
    return { ok: false, error: 'Notification title and body are required' };
  }

  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '/';
  const url =
    rawUrl.startsWith('/') && !rawUrl.startsWith('//') && rawUrl.length <= 200 && SAFE_PATH_RE.test(rawUrl)
      ? rawUrl
      : '/';

  const rawTag = typeof body.tag === 'string' ? body.tag.trim() : `hf-${category}`;
  const tag = rawTag.replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 64) || `hf-${category}`;

  return {
    ok: true,
    payload: { eventId, category, title, body: message, url, tag },
  };
}

export function createRateLimiter(maxRequests, windowMs) {
  const buckets = new Map();
  return function checkRateLimit(key) {
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || now - existing.windowStart >= windowMs) {
      buckets.set(key, { count: 1, windowStart: now });
      if (buckets.size > 5000) {
        for (const [k, v] of buckets.entries()) {
          if (now - v.windowStart >= windowMs) buckets.delete(k);
        }
      }
      return true;
    }
    if (existing.count >= maxRequests) return false;
    existing.count += 1;
    return true;
  };
}

// --- Firebase ID Token Cryptographic Verification (Google X.509 certs) ---
let cachedCerts = null;
let cachedCertsExpiry = 0;

async function getFirebasePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCertsExpiry) return cachedCerts;

  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) throw new Error(`Failed to fetch Firebase public keys (${res.status})`);
  const certs = await res.json();
  const cc = res.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Math.max(60, Math.min(86400, Number(match[1]))) : 3600;
  cachedCerts = certs;
  cachedCertsExpiry = now + maxAgeSec * 1000;
  return certs;
}

function decodeBase64UrlJson(segment) {
  const buf = Buffer.from(segment, 'base64url');
  return JSON.parse(buf.toString('utf8'));
}

async function verifyFirebaseIdToken(idToken) {
  if (typeof idToken !== 'string' || idToken.length < 40 || idToken.length > 8192) {
    return null;
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  let header;
  let payload;
  try {
    header = decodeBase64UrlJson(parts[0]);
    payload = decodeBase64UrlJson(parts[1]);
  } catch {
    return null;
  }

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string') return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload?.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload?.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
  if (typeof payload?.sub !== 'string' || !payload.sub || payload.sub.length > 128) return null;
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) return null;

  let certs = await getFirebasePublicCerts();
  let certPem = certs?.[header.kid];
  if (!certPem) {
    certs = await getFirebasePublicCerts(true);
    certPem = certs?.[header.kid];
  }
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const signature = Buffer.from(parts[2], 'base64url');
  if (!verifier.verify(certPem, signature)) return null;

  return { uid: payload.sub, idToken };
}

export async function authenticateRequest(req, res) {
  const customHeader = req.headers['x-firebase-auth'];
  const authHeader = req.headers.authorization || '';
  let token = '';

  if (typeof customHeader === 'string' && customHeader.trim()) {
    token = customHeader.trim();
  } else if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  try {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired authentication token' });
      return null;
    }
    return verified;
  } catch (err) {
    console.error('Firebase auth verification failed:', err.message);
    res.status(401).json({ error: 'Authentication check failed' });
    return null;
  }
}

function parseJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

// --- Subscription Store (In-memory cache + Firestore REST sync) ---
const subscriptionsById = new Map();
let lastFirestoreSyncAt = 0;

function getSubDocId(endpoint) {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
}

function toFirestoreDoc(record) {
  return {
    fields: {
      uid: { stringValue: record.uid },
      eventId: { stringValue: record.eventId },
      playerId: { stringValue: record.playerId || '' },
      playerName: { stringValue: record.playerName || '' },
      endpoint: { stringValue: record.subscription.endpoint },
      p256dh: { stringValue: record.subscription.keys.p256dh },
      auth: { stringValue: record.subscription.keys.auth },
      trashTalk: { booleanValue: record.prefs.trashTalk !== false },
      highlights: { booleanValue: record.prefs.highlights !== false },
      closeouts: { booleanValue: record.prefs.closeouts !== false },
      commissioner: { booleanValue: record.prefs.commissioner !== false },
      vapidKeyHash: { stringValue: record.vapidKeyHash || '' },
      updatedAt: { integerValue: String(record.updatedAt) },
    },
  };
}

function fromFirestoreDoc(doc) {
  const f = doc?.fields;
  if (!f) return null;
  const endpoint = f.endpoint?.stringValue || '';
  const p256dh = f.p256dh?.stringValue || '';
  const auth = f.auth?.stringValue || '';
  const validation = validatePushSubscription({ endpoint, keys: { p256dh, auth } });
  if (!validation.ok) return null;

  return {
    id: getSubDocId(endpoint),
    uid: f.uid?.stringValue || '',
    eventId: f.eventId?.stringValue || '',
    playerId: f.playerId?.stringValue || '',
    playerName: f.playerName?.stringValue || '',
    subscription: validation.subscription,
    prefs: {
      trashTalk: f.trashTalk?.booleanValue !== false,
      highlights: f.highlights?.booleanValue !== false,
      closeouts: f.closeouts?.booleanValue !== false,
      commissioner: f.commissioner?.booleanValue !== false,
    },
    vapidKeyHash: f.vapidKeyHash?.stringValue || '',
    updatedAt: Number(f.updatedAt?.integerValue || Date.now()),
  };
}

async function persistSubToFirestore(record, idToken) {
  try {
    const res = await fetch(`${FIRESTORE_SUBS_BASE}/${record.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(toFirestoreDoc(record)),
    });
    if (!res.ok) {
      console.warn(`Firestore push sub sync returned ${res.status}`);
    }
  } catch (err) {
    console.warn('Firestore push sub sync skipped:', err.message);
  }
}

async function deleteSubFromFirestore(subId, idToken) {
  try {
    await fetch(`${FIRESTORE_SUBS_BASE}/${subId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch {
    // Best-effort cleanup
  }
}

async function syncSubsFromFirestore(idToken, force = false) {
  const now = Date.now();
  if (!force && subscriptionsById.size > 0 && now - lastFirestoreSyncAt < 30_000) {
    return;
  }
  try {
    const res = await fetch(`${FIRESTORE_SUBS_BASE}?pageSize=300`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    const docs = Array.isArray(data?.documents) ? data.documents : [];
    const seenIds = new Set();
    for (const doc of docs) {
      const parsed = fromFirestoreDoc(doc);
      if (parsed && parsed.uid && parsed.eventId) {
        seenIds.add(parsed.id);
        subscriptionsById.set(parsed.id, parsed);
      }
    }
    // Reconcile subscriptions removed from Firestore (keep brand-new writes <5s old for eventual consistency)
    for (const [id, rec] of subscriptionsById.entries()) {
      if (!seenIds.has(id) && now - (rec.updatedAt || 0) > 5_000) {
        subscriptionsById.delete(id);
      }
    }
    lastFirestoreSyncAt = now;
  } catch (err) {
    console.warn('Firestore push sub load skipped:', err.message);
  }
}

const sendRateLimiter = createRateLimiter(25, 60_000);
const testRateLimiter = createRateLimiter(10, 60_000);
const subRateLimiter = createRateLimiter(30, 60_000);

async function dispatchToSubscriptions(records, notificationPayload, idToken) {
  const serialized = JSON.stringify(notificationPayload);
  let sent = 0;
  let pruned = 0;
  let failed = 0;
  let lastError = '';

  await Promise.all(
    records.map(async (record) => {
      try {
        await webpush.sendNotification(record.subscription, serialized, {
          TTL: 60 * 60 * 12,
          urgency: 'high',
        });
        sent += 1;
      } catch (err) {
        const statusCode = err?.statusCode;
        const rawBody = typeof err?.body === 'string' ? err.body.slice(0, 160) : '';
        const errMsg = `${statusCode ? `HTTP ${statusCode} ` : ''}${rawBody || err?.message || 'Push service error'}`.trim();
        console.warn('Web push delivery failed:', { statusCode, reason: rawBody || err?.message });
        if (statusCode === 404 || statusCode === 410) {
          subscriptionsById.delete(record.id);
          pruned += 1;
          lastError = 'Device push subscription expired (toggle alerts off and on again)';
          if (idToken) {
            await deleteSubFromFirestore(record.id, idToken);
          }
        } else {
          failed += 1;
          lastError = errMsg;
        }
      }
    })
  );

  return { sent, pruned, failed, ...(lastError ? { lastError } : {}) };
}

// --- Portable Serverless + Express Route Handlers ---

export function handlePushConfig(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const state = initVapid();
  return res.status(200).json({
    configured: state.configured,
    publicKey: state.publicKey,
    isEphemeral: state.isEphemeral,
  });
}

export async function handlePushSubscribe(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const authInfo = await authenticateRequest(req, res);
  if (!authInfo) return undefined;

  const { uid, idToken } = authInfo;
  if (!subRateLimiter(uid)) {
    return res.status(429).json({ error: 'Too many subscription updates. Please wait a moment.' });
  }

  const state = initVapid();
  const body = parseJsonBody(req);
  const subCheck = validatePushSubscription(body?.subscription);
  if (!subCheck.ok) {
    return res.status(400).json({ error: subCheck.error });
  }

  const eventId = typeof body?.eventId === 'string' ? body.eventId.trim() : '';
  if (!SAFE_ID_RE.test(eventId)) {
    return res.status(400).json({ error: 'Invalid eventId' });
  }

  const playerId = typeof body?.playerId === 'string' ? body.playerId.trim().slice(0, 128) : '';
  const playerName = typeof body?.playerName === 'string' ? body.playerName.trim().slice(0, 80) : '';
  const prefs = sanitizePrefs(body?.prefs);

  const id = getSubDocId(subCheck.subscription.endpoint);
  const vapidKeyHash = crypto.createHash('sha256').update(state.publicKey).digest('hex').slice(0, 16);

  const record = {
    id,
    uid,
    eventId,
    playerId,
    playerName,
    subscription: subCheck.subscription,
    prefs,
    vapidKeyHash,
    updatedAt: Date.now(),
  };

  subscriptionsById.set(id, record);
  await persistSubToFirestore(record, idToken);

  return res.status(200).json({ ok: true, id, prefs });
}

export async function handlePushUnsubscribe(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const authInfo = await authenticateRequest(req, res);
  if (!authInfo) return undefined;

  const { uid, idToken } = authInfo;
  const body = parseJsonBody(req);
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
  if (!isAllowedPushEndpoint(endpoint)) {
    return res.status(400).json({ error: 'Invalid push endpoint' });
  }

  const id = getSubDocId(endpoint);
  const existing = subscriptionsById.get(id);
  if (existing && existing.uid !== uid) {
    return res.status(403).json({ error: 'Cannot remove another user’s subscription' });
  }

  subscriptionsById.delete(id);
  await deleteSubFromFirestore(id, idToken);

  return res.status(200).json({ ok: true });
}

export async function handlePushSend(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const authInfo = await authenticateRequest(req, res);
  if (!authInfo) return undefined;

  const { uid, idToken } = authInfo;
  if (!sendRateLimiter(uid)) {
    return res.status(429).json({ error: 'Rate limit exceeded for notifications' });
  }

  const state = initVapid();
  const body = parseJsonBody(req);
  const check = validatePushPayload(body);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }

  const { eventId, category, title, body: messageBody, url, tag } = check.payload;
  const includeSelf = body?.includeSelf === true && category === 'commissioner';
  const currentVapidHash = crypto.createHash('sha256').update(state.publicKey).digest('hex').slice(0, 16);

  await syncSubsFromFirestore(idToken, true);

  const targets = [];
  for (const record of subscriptionsById.values()) {
    if (record.eventId !== eventId) continue;
    if (!includeSelf && record.uid === uid) continue;
    if (record.vapidKeyHash && record.vapidKeyHash !== currentVapidHash) continue;
    if (category !== 'test' && record.prefs?.[category] === false) continue;
    targets.push(record);
  }

  if (targets.length === 0) {
    return res.status(200).json({ ok: true, sent: 0, pruned: 0, failed: 0 });
  }

  const result = await dispatchToSubscriptions(
    targets,
    { title, body: messageBody, url, tag },
    idToken
  );
  return res.status(200).json({ ok: true, ...result });
}

export async function handlePushTest(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const authInfo = await authenticateRequest(req, res);
  if (!authInfo) return undefined;

  const { uid, idToken } = authInfo;
  if (!testRateLimiter(uid)) {
    return res.status(429).json({ error: 'Too many test alerts. Wait a moment and try again.' });
  }

  const state = initVapid();
  const currentVapidHash = crypto.createHash('sha256').update(state.publicKey).digest('hex').slice(0, 16);
  const body = parseJsonBody(req);
  const specificEndpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';

  await syncSubsFromFirestore(idToken, true);

  const targets = [];
  if (specificEndpoint && isAllowedPushEndpoint(specificEndpoint)) {
    const rec = subscriptionsById.get(getSubDocId(specificEndpoint));
    if (rec && rec.uid === uid && (!rec.vapidKeyHash || rec.vapidKeyHash === currentVapidHash)) {
      targets.push(rec);
    }
  }
  if (targets.length === 0) {
    for (const record of subscriptionsById.values()) {
      if (record.uid !== uid) continue;
      if (record.vapidKeyHash && record.vapidKeyHash !== currentVapidHash) continue;
      targets.push(record);
    }
  }

  if (targets.length === 0) {
    return res.status(404).json({
      error: 'No active push subscription found for this device. Toggle alerts off and on again.',
    });
  }

  const result = await dispatchToSubscriptions(
    targets,
    {
      title: 'Heater & Freezer Golf Club',
      body: 'Lock-screen alerts are active! You’ll get buzzed for trash talk, highlights, and tournament updates.',
      url: '/',
      tag: `hf-test-${Date.now()}`,
    },
    idToken
  );

  return res.status(200).json({ ok: true, ...result });
}

const router = express.Router();
router.get('/config', handlePushConfig);
router.post('/subscribe', handlePushSubscribe);
router.post('/unsubscribe', handlePushUnsubscribe);
router.post('/send', handlePushSend);
router.post('/test', handlePushTest);

export default router;
