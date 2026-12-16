import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadFileToR2 } from '../src/services/fileService.js';

test('file uploads report service unavailable when object storage is not bound', async () => {
  await assert.rejects(
    uploadFileToR2({ DB: {} }, {}),
    (error) => error.statusCode === 503 && error.code === 'SERVICE_UNAVAILABLE'
  );
});
