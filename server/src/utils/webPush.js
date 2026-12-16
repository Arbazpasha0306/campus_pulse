/**
 * Cloudflare Workers-compatible Web Push sender using Web Crypto API (ES256 VAPID + RFC 8291 aes128gcm).
 * Zero Node.js built-in dependencies.
 */

const textEncoder = new TextEncoder();

function base64UrlEncode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

async function importVapidPrivateKey(publicKeyB64, privateKeyB64) {
  const pubBytes = base64UrlDecode(publicKeyB64);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('Invalid VAPID_PUBLIC_KEY format (expected 65-byte uncompressed P-256 point)');
  }
  const x = base64UrlEncode(pubBytes.slice(1, 33));
  const y = base64UrlEncode(pubBytes.slice(33, 65));

  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d: privateKeyB64,
      ext: true,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
}

async function createVapidAuthorization(endpoint, env) {
  const audience = new URL(endpoint).origin;
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(textEncoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = base64UrlEncode(
    textEncoder.encode(
      JSON.stringify({
        aud: audience,
        exp: now + 12 * 3600,
        sub: env.VAPID_SUBJECT || 'mailto:admin@campuspulse.edu',
      })
    )
  );
  const unsigned = `${header}.${payload}`;
  const key = await importVapidPrivateKey(env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  const sigBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    textEncoder.encode(unsigned)
  );
  const jwt = `${unsigned}.${base64UrlEncode(new Uint8Array(sigBuffer))}`;
  return `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`;
}

async function hkdfExpand(prk, info, length) {
  const key = await crypto.subtle.importKey('raw', prk, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, concatBytes(info, new Uint8Array([1])));
  return new Uint8Array(sig).slice(0, length);
}

async function hkdfExtract(salt, ikm) {
  const key = await crypto.subtle.importKey('raw', salt, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, ikm);
  return new Uint8Array(sig);
}

async function encryptPushPayload(subscription, payloadString) {
  const userPubBytes = base64UrlDecode(subscription.p256dh);
  const authSecret = base64UrlDecode(subscription.auth);

  const serverKeys = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const userPubKey = await crypto.subtle.importKey(
    'raw',
    userPubBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const sharedSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: userPubKey }, serverKeys.privateKey, 256)
  );

  const serverPubBytes = new Uint8Array(await crypto.subtle.exportKey('raw', serverKeys.publicKey));
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const prkKey = await hkdfExtract(authSecret, sharedSecret);
  const keyInfo = concatBytes(
    textEncoder.encode('WebPush: info\0'),
    userPubBytes,
    serverPubBytes
  );
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);

  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(prk, textEncoder.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdfExpand(prk, textEncoder.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plaintext = concatBytes(textEncoder.encode(payloadString), new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext)
  );

  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096, false);

  return concatBytes(
    salt,
    rs,
    new Uint8Array([serverPubBytes.length]),
    serverPubBytes,
    ciphertext
  );
}

/**
 * Sends a Web Push notification to one subscription.
 * Returns { ok, status, expired }.
 */
export async function sendWebPushNotification(env, subscription, payload) {
  if (!env?.VAPID_PUBLIC_KEY || !env?.VAPID_PRIVATE_KEY) {
    return { ok: false, skipped: true, status: 0, expired: false };
  }

  try {
    const authHeader = await createVapidAuthorization(subscription.endpoint, env);
    const encryptedBody = await encryptPushPayload(subscription, JSON.stringify(payload));

    const res = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: payload.priority === 'urgent' ? 'high' : 'normal',
      },
      body: encryptedBody,
    });

    const expired = res.status === 404 || res.status === 410;
    return { ok: res.ok, skipped: false, status: res.status, expired };
  } catch (err) {
    console.warn('[CampusPulse] Web Push delivery error:', err?.message || err);
    return { ok: false, skipped: false, status: 0, expired: false };
  }
}

/**
 * Sends Web Push notifications across a list of subscriptions and collects expired endpoints (404/410).
 */
export async function sendWebPushBatch(env, subscriptions = [], payload = {}) {
  if (!subscriptions || subscriptions.length === 0) {
    return { skipped: false, delivered: 0, failed: 0, expiredEndpoints: [] };
  }

  if (!env?.VAPID_PUBLIC_KEY || !env?.VAPID_PRIVATE_KEY) {
    console.log('[CampusPulse] VAPID keys not configured; skipping Web Push delivery.');
    return {
      skipped: true,
      reason: 'vapid_not_configured',
      delivered: 0,
      failed: 0,
      expiredEndpoints: [],
    };
  }

  let delivered = 0;
  let failed = 0;
  const expiredEndpoints = [];

  const results = await Promise.all(
    subscriptions.map((sub) => sendWebPushNotification(env, sub, payload))
  );

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.ok) {
      delivered++;
    } else {
      failed++;
      if (r.expired) {
        expiredEndpoints.push(subscriptions[i].endpoint);
      }
    }
  }

  return { skipped: false, delivered, failed, expiredEndpoints };
}
