import { generateId } from '../utils/crypto.js';

function getDb(envOrDb) {
  if (envOrDb && typeof envOrDb.prepare === 'function') {
    return envOrDb;
  }
  return envOrDb?.DB;
}

/**
 * Records an administrative or security-relevant action in audit_logs.
 */
export async function logAudit(
  envOrDb,
  { actorId = null, action, targetType, targetId = null, details = '', ipAddress = '', metadata = {} }
) {
  const db = getDb(envOrDb);
  if (!db) return;
  try {
    await db
      .prepare(
        `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, details, metadata_json, ip_address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        generateId(),
        actorId,
        action,
        targetType,
        targetId,
        details,
        JSON.stringify(metadata || {}),
        ipAddress
      )
      .run();
  } catch {
    // Audit logging should not crash primary user requests if non-critical
  }
}

/**
 * Phase 9 alias helper accepting { userId, action, entityType, entityId, details, metadata }.
 */
export async function logAuditEvent(
  envOrDb,
  { userId = null, action, entityType, entityId = null, details = '', metadata = {}, ipAddress = '' }
) {
  return logAudit(envOrDb, {
    actorId: userId,
    action,
    targetType: entityType,
    targetId: entityId,
    details,
    metadata,
    ipAddress,
  });
}
