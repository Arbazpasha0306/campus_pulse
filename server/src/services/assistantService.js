import { ROLES } from '../config/constants.js';
import { generateId } from '../utils/crypto.js';
import { badRequest, notFound } from '../utils/errors.js';
import { chunkPages } from '../utils/textChunker.js';
import { hybridRankChunks } from '../utils/ragMath.js';
import { generateEmbedding, generateGroundedAnswer } from '../utils/geminiClient.js';

function getDb(envOrDb) {
  if (envOrDb && typeof envOrDb.prepare === 'function') {
    return { db: envOrDb, env: {} };
  }
  return { db: envOrDb.DB, env: envOrDb };
}

function inferTopicTag(question, rankedChunks = []) {
  if (rankedChunks.length > 0 && rankedChunks[0].category) {
    return rankedChunks[0].category;
  }
  const q = String(question || '').toLowerCase();
  if (/attendance|cgpa|backlog|cie|see|grade|syllabus/.test(q)) return 'academic_rules';
  if (/fee|tuition|hostel|curfew|mess|rebate/.test(q)) return 'fees';
  if (/exam|hall ticket|supplementary/.test(q)) return 'exam_policy';
  if (/placement|offer|ppt|internship/.test(q)) return 'placement_policy';
  return 'general';
}

export async function listDocuments(env, user, filters = {}) {
  const { db } = getDb(env);
  const isStaff = user.role === ROLES.FACULTY || user.role === ROLES.SUPER_ADMIN;

  const conditions = [];
  const params = [];

  if (!isStaff) {
    conditions.push("cd.status = 'active'");
  } else if (filters.status && filters.status !== 'all') {
    conditions.push('cd.status = ?');
    params.push(filters.status);
  }

  if (filters.category && filters.category !== 'all') {
    conditions.push('cd.category = ?');
    params.push(filters.category);
  }

  const trimmedSearch = String(filters.search || '').trim();
  if (trimmedSearch) {
    conditions.push('(cd.title LIKE ? OR cd.summary LIKE ? OR cd.file_name LIKE ?)');
    const like = `%${trimmedSearch}%`;
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { results } = await db
    .prepare(
      `SELECT cd.*, d.code AS department_code, d.name AS department_name,
              u.full_name AS uploader_name
       FROM college_documents cd
       LEFT JOIN departments d ON cd.department_id = d.id
       LEFT JOIN users u ON cd.uploaded_by = u.id
       ${whereClause}
       ORDER BY CASE cd.status WHEN 'active' THEN 1 ELSE 2 END,
                cd.academic_year DESC, cd.updated_at DESC`
    )
    .bind(...params)
    .all();

  return results || [];
}

export async function ingestDocument(env, staffUser, payload) {
  const { db } = getDb(env);

  if (payload.departmentId) {
    const dept = await db
      .prepare('SELECT id FROM departments WHERE id = ?')
      .bind(payload.departmentId)
      .first();
    if (!dept) {
      throw badRequest('Selected department does not exist');
    }
  }

  const chunks = chunkPages(payload.pages);
  if (chunks.length === 0) {
    throw badRequest('No extractable text found in uploaded pages');
  }

  const docId = generateId();
  const now = new Date().toISOString();
  const pageCount = payload.pages.length;
  const summaryText =
    payload.summary ||
    chunks[0].content.slice(0, 220).trim() +
      (chunks[0].content.length > 220 ? '...' : '');

  await db
    .prepare(
      `INSERT INTO college_documents (
        id, title, category, academic_year, department_id, status,
        file_name, page_count, chunk_count, summary, uploaded_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      docId,
      payload.title,
      payload.category,
      payload.academicYear,
      payload.departmentId || null,
      payload.status || 'active',
      payload.fileName || '',
      pageCount,
      chunks.length,
      summaryText,
      staffUser.id,
      now,
      now
    )
    .run();

  // Generate embeddings in safe batches of 5 (no-op if GEMINI_API_KEY is unset)
  const hasGeminiKey = Boolean(env?.GEMINI_API_KEY?.trim());
  const embeddings = new Array(chunks.length).fill(null);

  if (hasGeminiKey) {
    const EMBED_BATCH = 5;
    for (let i = 0; i < chunks.length; i += EMBED_BATCH) {
      const slice = chunks.slice(i, i + EMBED_BATCH);
      const vecs = await Promise.all(
        slice.map((ch) => generateEmbedding(env, ch.content))
      );
      for (let j = 0; j < vecs.length; j += 1) {
        embeddings[i + j] = vecs[j] ? JSON.stringify(vecs[j]) : null;
      }
    }
  }

  // Insert chunks via D1 batch
  const D1_BATCH_SIZE = 40;
  for (let i = 0; i < chunks.length; i += D1_BATCH_SIZE) {
    const slice = chunks.slice(i, i + D1_BATCH_SIZE);
    const statements = slice.map((ch, offset) =>
      db
        .prepare(
          `INSERT INTO document_chunks (
            id, document_id, chunk_index, page_number, content, embedding_json, token_estimate, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          generateId(),
          docId,
          ch.chunkIndex,
          ch.pageNumber,
          ch.content,
          embeddings[i + offset],
          ch.tokenEstimate,
          now
        )
    );
    await db.batch(statements);
  }

  return db
    .prepare(
      `SELECT cd.*, d.code AS department_code, d.name AS department_name,
              u.full_name AS uploader_name
       FROM college_documents cd
       LEFT JOIN departments d ON cd.department_id = d.id
       LEFT JOIN users u ON cd.uploaded_by = u.id
       WHERE cd.id = ?`
    )
    .bind(docId)
    .first();
}

export async function updateDocumentStatus(env, docId, status) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT id FROM college_documents WHERE id = ?')
    .bind(docId)
    .first();

  if (!existing) {
    throw notFound('College document not found');
  }

  const now = new Date().toISOString();
  await db
    .prepare('UPDATE college_documents SET status = ?, updated_at = ? WHERE id = ?')
    .bind(status, now, docId)
    .run();

  return db
    .prepare(
      `SELECT cd.*, d.code AS department_code, d.name AS department_name,
              u.full_name AS uploader_name
       FROM college_documents cd
       LEFT JOIN departments d ON cd.department_id = d.id
       LEFT JOIN users u ON cd.uploaded_by = u.id
       WHERE cd.id = ?`
    )
    .bind(docId)
    .first();
}

export async function deleteDocument(env, docId) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT id, title FROM college_documents WHERE id = ?')
    .bind(docId)
    .first();

  if (!existing) {
    throw notFound('College document not found');
  }

  await db.prepare('DELETE FROM college_documents WHERE id = ?').bind(docId).run();
  return existing;
}

export async function askAssistant(env, user, { question, category = '', history = [] }) {
  const { db } = getDb(env);

  // Strictly retrieve chunks ONLY from ACTIVE documents
  const conditions = ["cd.status = 'active'"];
  const params = [];

  if (category && category !== 'all') {
    conditions.push('cd.category = ?');
    params.push(category);
  }

  const { results: candidateChunks } = await db
    .prepare(
      `SELECT dc.id, dc.document_id, dc.chunk_index, dc.page_number, dc.content, dc.embedding_json,
              cd.title, cd.academic_year, cd.category
       FROM document_chunks dc
       JOIN college_documents cd ON dc.document_id = cd.id
       WHERE ${conditions.join(' AND ')}`
    )
    .bind(...params)
    .all();

  const queryEmbedding = await generateEmbedding(env, question);
  const rankedChunks = hybridRankChunks(question, queryEmbedding, candidateChunks || [], 5);

  const generated = await generateGroundedAnswer(env, {
    question,
    contextChunks: rankedChunks,
    conversationHistory: history,
  });

  const sources = generated.wasAnswered
    ? rankedChunks.map((c, idx) => ({
        citationIndex: idx + 1,
        documentId: c.document_id,
        title: c.title,
        academicYear: c.academic_year,
        category: c.category,
        pageNumber: c.page_number,
        excerpt: c.content,
        score: c.score,
      }))
    : [];

  const citedDocIds = [...new Set(sources.map((s) => s.documentId))];
  const topicTag = inferTopicTag(question, rankedChunks);

  await db
    .prepare(
      `INSERT INTO assistant_query_logs (
        id, user_id, question, topic_tag, cited_document_ids, was_answered, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      generateId(),
      user.id,
      question,
      topicTag,
      JSON.stringify(citedDocIds),
      generated.wasAnswered ? 1 : 0,
      new Date().toISOString()
    )
    .run();

  return {
    answer: generated.answer,
    mode: generated.mode,
    wasAnswered: generated.wasAnswered,
    sources,
  };
}

export async function getSuggestedQuestions(env) {
  const { db } = getDb(env);
  const { results } = await db
    .prepare(
      "SELECT DISTINCT category FROM college_documents WHERE status = 'active'"
    )
    .all();

  const categories = new Set((results || []).map((r) => r.category));
  const suggestions = [];

  if (categories.has('academic_rules')) {
    suggestions.push('What is the minimum attendance requirement and medical condonation rule?');
    suggestions.push('How do CIE/SEE passing marks and backlog carry-over limits work?');
  }
  if (categories.has('fees') || categories.has('hostel')) {
    suggestions.push('What is the current 2026-27 tuition fee, due date, and late fee penalty?');
    suggestions.push('What are the hostel curfew timings and mess rebate rules?');
  }
  if (categories.has('placement_policy')) {
    suggestions.push('How does the Dream Tier upgrade work under the placement policy?');
  }
  if (categories.has('exam_policy')) {
    suggestions.push('What are the semester end examination eligibility guidelines?');
  }

  if (suggestions.length === 0) {
    suggestions.push(
      'What is the minimum attendance requirement?',
      'What are the hostel curfew timings?',
      'What is the late fee penalty for tuition payments?'
    );
  }

  return suggestions.slice(0, 6);
}
