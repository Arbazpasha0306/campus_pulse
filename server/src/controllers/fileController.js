import { ROLES } from '../config/constants.js';
import { uploadFileToR2 } from '../services/fileService.js';
import { logAudit } from '../services/auditService.js';
import {
  badRequest,
  forbidden,
  notFound,
  serviceUnavailable,
  unauthorized,
} from '../utils/errors.js';
import { created, ok } from '../utils/response.js';

export async function uploadFile(c) {
  const user = c.get('user');
  const formData = await c.req.formData().catch(() => null);
  if (!formData) {
    throw badRequest('Expected multipart/form-data request');
  }

  const file = formData.get('file');
  const category = String(formData.get('category') || 'attachment');
  const isPublicRaw = formData.get('is_public');
  const isPublic =
    category === 'poster' ||
    category === 'avatar' ||
    isPublicRaw === '1' ||
    isPublicRaw === 'true';

  const record = await uploadFileToR2(c.env, {
    file,
    category,
    userId: user.id,
    isPublic,
  });

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'FILE_UPLOAD',
    targetType: 'file',
    targetId: record.id,
    details: `${record.category}: ${record.original_name} (${record.size_bytes} bytes)`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { file: record }, 'File uploaded successfully');
}

export async function getFile(c) {
  const id = c.req.param('id');
  const user = c.get('user');
  const download = c.req.query('download') === '1';

  const fileRecord = await c.env.DB.prepare('SELECT * FROM files WHERE id = ?')
    .bind(id)
    .first();

  if (!fileRecord) {
    throw notFound('File not found');
  }

  if (fileRecord.is_public !== 1 && !user) {
    throw unauthorized('Authentication required to access this file');
  }

  if (!c.env.STORAGE) {
    throw serviceUnavailable('File storage is unavailable; configure the STORAGE binding to enable file operations');
  }

  const object = await c.env.STORAGE.get(fileRecord.object_key);
  if (!object) {
    throw notFound('File contents not found in object storage');
  }

  const headers = new Headers();
  headers.set('Content-Type', fileRecord.mime_type);
  headers.set(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${fileRecord.original_name}"`
  );
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set(
    'Cache-Control',
    fileRecord.is_public === 1 ? 'public, max-age=3600' : 'private, max-age=300'
  );

  return new Response(object.body, { status: 200, headers });
}

export async function deleteFile(c) {
  const user = c.get('user');
  const id = c.req.param('id');

  const fileRecord = await c.env.DB.prepare('SELECT * FROM files WHERE id = ?')
    .bind(id)
    .first();

  if (!fileRecord) {
    throw notFound('File not found');
  }

  if (user.role !== ROLES.SUPER_ADMIN && fileRecord.uploaded_by !== user.id) {
    throw forbidden('Only the uploader or an admin can delete this file');
  }

  if (!c.env.STORAGE) {
    throw serviceUnavailable('File storage is unavailable; configure the STORAGE binding to enable file operations');
  }

  await c.env.STORAGE.delete(fileRecord.object_key);
  await c.env.DB.prepare('DELETE FROM files WHERE id = ?').bind(id).run();

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'FILE_DELETE',
    targetType: 'file',
    targetId: id,
    details: fileRecord.original_name,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'File deleted successfully');
}
