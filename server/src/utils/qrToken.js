const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const PASS_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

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

async function importHmacKey(secret, usage) {
  if (!secret || typeof secret !== 'string' || secret.length < 16) {
    throw new Error('QR signing secret is not configured properly');
  }
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
}

/**
 * Generates an 8-character uppercase fallback pass code.
 */
export function generatePassCode(length = 8) {
  const random = crypto.getRandomValues(new Uint8Array(length));
  let code = '';
  for (let i = 0; i < length; i++) {
    code += PASS_CODE_CHARS[random[i] % PASS_CODE_CHARS.length];
  }
  return code;
}

/**
 * Signs an event pass payload ({ regId, eventId, userId, passCode }) with HMAC-SHA256.
 */
export async function signQrPayload(payload, secret) {
  const canonical = {
    regId: payload.regId,
    eventId: payload.eventId,
    userId: payload.userId,
    passCode: payload.passCode,
  };
  const encodedPayload = base64UrlEncode(textEncoder.encode(JSON.stringify(canonical)));
  const key = await importHmacKey(secret, 'sign');
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(encodedPayload));
  const encodedSig = base64UrlEncode(new Uint8Array(sig));
  return `${encodedPayload}.${encodedSig}`;
}

/**
 * Verifies an HMAC-SHA256 signed QR token and returns { valid, payload, reason }.
 */
export async function verifyQrPayload(token, secret) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, payload: null, reason: 'Malformed QR token' };
  }

  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, payload: null, reason: 'Malformed QR token' };
  }

  const [encodedPayload, encodedSig] = parts;

  try {
    const key = await importHmacKey(secret, 'verify');
    const sigBytes = base64UrlDecode(encodedSig);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      textEncoder.encode(encodedPayload)
    );
    if (!ok) {
      return { valid: false, payload: null, reason: 'Invalid or tampered QR signature' };
    }

    const decoded = JSON.parse(textDecoder.decode(base64UrlDecode(encodedPayload)));
    if (!decoded?.regId || !decoded?.eventId || !decoded?.userId) {
      return { valid: false, payload: null, reason: 'Incomplete QR payload' };
    }

    return { valid: true, payload: decoded, reason: null };
  } catch {
    return { valid: false, payload: null, reason: 'Invalid QR token encoding' };
  }
}
