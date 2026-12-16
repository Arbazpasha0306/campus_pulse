/**
 * Validates Cloudflare Worker bindings and parses typed environment variables.
 */
export function getEnvConfig(env = {}) {
  const allowedOriginsRaw =
    env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173';

  return {
    appName: env.APP_NAME || 'CampusPulse',
    environment: env.ENVIRONMENT || 'development',
    allowedOrigins: allowedOriginsRaw
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    accessTokenTtlSeconds: Number.parseInt(env.ACCESS_TOKEN_TTL_SECONDS || '900', 10),
    refreshTokenTtlSeconds: Number.parseInt(env.REFRESH_TOKEN_TTL_SECONDS || '604800', 10),
    maxUploadSizeBytes: Number.parseInt(env.MAX_UPLOAD_SIZE_BYTES || '10485760', 10),
    hasDatabaseBinding: Boolean(env.DB && typeof env.DB.prepare === 'function'),
    hasStorageBinding: Boolean(env.STORAGE && typeof env.STORAGE.get === 'function'),
    hasJwtSecret: typeof env.JWT_SECRET === 'string' && env.JWT_SECRET.length >= 16,
  };
}

/**
 * Checks that critical Cloudflare bindings are present on the Worker environment.
 */
export function validateRequiredBindings(env = {}, { requireJwt = false } = {}) {
  const missing = [];
  if (!env.DB || typeof env.DB.prepare !== 'function') {
    missing.push('DB (D1 Database binding)');
  }
  if (requireJwt && (!env.JWT_SECRET || env.JWT_SECRET.length < 16)) {
    missing.push('JWT_SECRET');
  }
  return {
    valid: missing.length === 0,
    missing,
  };
}
