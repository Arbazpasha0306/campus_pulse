import { created, ok } from '../utils/response.js';
import {
  validateAskPayload,
  validateDocumentStatusPayload,
  validateIngestDocumentPayload,
} from '../validators/assistantValidator.js';
import * as assistantService from '../services/assistantService.js';
import { logAudit } from '../services/auditService.js';

export async function listDocuments(c) {
  const user = c.get('user');
  const query = c.req.query();
  const documents = await assistantService.listDocuments(c.env, user, {
    status: query.status || 'all',
    category: query.category || 'all',
    search: query.search || '',
  });
  return ok(c, { documents });
}

export async function ingestDocument(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateIngestDocumentPayload(body);

  const document = await assistantService.ingestDocument(c.env, user, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'ASSISTANT_DOC_INGEST',
    targetType: 'college_document',
    targetId: document.id,
    details: `${document.title} (${document.chunk_count} chunks)`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { document }, 'Document indexed into Knowledge Base');
}

export async function updateDocumentStatus(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const { status } = validateDocumentStatusPayload(body);

  const document = await assistantService.updateDocumentStatus(c.env, id, status);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'ASSISTANT_DOC_STATUS',
    targetType: 'college_document',
    targetId: id,
    details: `${document.title} -> ${status}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { document }, `Document marked as ${status}`);
}

export async function deleteDocument(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const deleted = await assistantService.deleteDocument(c.env, id);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'ASSISTANT_DOC_DELETE',
    targetType: 'college_document',
    targetId: id,
    details: deleted.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'Document deleted from Knowledge Base');
}

export async function askAssistant(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateAskPayload(body);

  const result = await assistantService.askAssistant(c.env, user, input);
  return ok(c, result);
}

export async function getSuggestedQuestions(c) {
  const suggestions = await assistantService.getSuggestedQuestions(c.env);
  return ok(c, { suggestions });
}
