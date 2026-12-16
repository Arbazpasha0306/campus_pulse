import {
  ALLOWED_DOCUMENT_MIMES,
  ALLOWED_IMAGE_MIMES,
  FILE_CATEGORIES,
} from '../config/constants.js';
import { generateId } from '../utils/crypto.js';
import { badRequest, serviceUnavailable } from '../utils/errors.js';
import { sanitizeFilename } from '../validators/common.js';

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

function matchesSignature(bytes, mimeType) {
  if (!bytes || bytes.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === 'image/gif') {
    return bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38;
  }
  if (mimeType === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  if (mimeType === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  return true;
}

/**
 * Validates and uploads a file to private Cloudflare R2 storage and records metadata in D1.
 */
export async function uploadFileToR2(env, { file, category, userId, isPublic = false }) {
  if (!env.STORAGE) {
    throw serviceUnavailable('File storage is unavailable; configure the STORAGE binding to enable file operations');
  }
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw badRequest('A valid file upload is required');
  }
  if (!FILE_CATEGORIES.includes(category)) {
    throw badRequest(`Invalid file category. Must be one of: ${FILE_CATEGORIES.join(', ')}`);
  }

  const maxBytes = Number.parseInt(env.MAX_UPLOAD_SIZE_BYTES || String(DEFAULT_MAX_BYTES), 10);
  if (file.size <= 0) {
    throw badRequest('Uploaded file cannot be empty');
  }
  if (file.size > maxBytes) {
    throw badRequest(`File exceeds maximum size limit of ${Math.round(maxBytes / (1024 * 1024))} MB`);
  }

  const mimeType = file.type || 'application/octet-stream';
  const imageOnly = category === 'avatar' || category === 'poster';
  const allowed = imageOnly
    ? ALLOWED_IMAGE_MIMES.has(mimeType)
    : ALLOWED_IMAGE_MIMES.has(mimeType) || ALLOWED_DOCUMENT_MIMES.has(mimeType);

  if (!allowed) {
    throw badRequest(
      imageOnly
        ? 'Only JPEG, PNG, WebP, and GIF images are allowed for avatars and posters'
        : 'Unsupported file type. Allowed: images, PDF, TXT, DOC, DOCX'
    );
  }

  const buffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(buffer.slice(0, 16));
  if (!matchesSignature(headerBytes, mimeType)) {
    throw badRequest('File contents do not match declared MIME type');
  }

  const fileId = generateId();
  const safeName = sanitizeFilename(file.name);
  const objectKey = `${category}/${userId}/${fileId}-${safeName}`;

  await env.STORAGE.put(objectKey, buffer, {
    httpMetadata: {
      contentType: mimeType,
    },
    customMetadata: {
      uploadedBy: userId,
      category,
      originalName: safeName,
    },
  });

  await env.DB.prepare(
    `INSERT INTO files (id, object_key, original_name, mime_type, size_bytes, category, uploaded_by, is_public)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      fileId,
      objectKey,
      safeName,
      mimeType,
      file.size,
      category,
      userId,
      isPublic ? 1 : 0
    )
    .run();

  return {
    id: fileId,
    object_key: objectKey,
    original_name: safeName,
    mime_type: mimeType,
    size_bytes: file.size,
    category,
    is_public: isPublic ? 1 : 0,
    url: `/api/files/${fileId}`,
  };
}
