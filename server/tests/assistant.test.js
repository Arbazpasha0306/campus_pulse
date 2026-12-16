import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkPages } from '../src/utils/textChunker.js';
import { cosineSimilarity, hybridRankChunks, keywordScore } from '../src/utils/ragMath.js';
import { generateGroundedAnswer, REFUSAL_MESSAGE } from '../src/utils/geminiClient.js';

test('chunkPages preserves pageNumber, chunkIndex, and splits long pages with overlap', () => {
  const longSentence = 'Attendance must be at least 85% across all theory and lab courses. ';
  const page1Text = longSentence.repeat(25); // ~1675 chars -> 2 chunks
  const pages = [
    { pageNumber: 1, text: page1Text },
    { pageNumber: 2, text: 'Hostel curfew timing is 10:00 PM on weekdays.' },
  ];

  const chunks = chunkPages(pages, { maxChars: 900, overlapChars: 150 });
  assert.ok(chunks.length >= 3, `Expected >=3 chunks, got ${chunks.length}`);
  assert.equal(chunks[0].chunkIndex, 0);
  assert.equal(chunks[0].pageNumber, 1);
  assert.equal(chunks[1].chunkIndex, 1);
  assert.equal(chunks[1].pageNumber, 1);
  const lastChunk = chunks[chunks.length - 1];
  assert.equal(lastChunk.pageNumber, 2);
  assert.ok(lastChunk.tokenEstimate > 0);
});

test('cosineSimilarity computes exact similarity and handles invalid/mismatched vectors', () => {
  assert.equal(Math.round(cosineSimilarity([1, 0, 0], [1, 0, 0]) * 1000) / 1000, 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 2], [1]), 0);
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity(null, [1, 2]), 0);
});

test('keywordScore and hybridRankChunks rank matching policy chunks high and filter unrelated noise', () => {
  const chunks = [
    {
      id: 'c1',
      document_id: 'doc-001',
      chunk_index: 0,
      page_number: 1,
      title: 'Academic & Attendance Regulations 2026-27',
      academic_year: '2026-27',
      category: 'academic_rules',
      content: 'Students must maintain at least 85% attendance to appear for SEE exams.',
      embedding_json: JSON.stringify([0.9, 0.1, 0]),
    },
    {
      id: 'c2',
      document_id: 'doc-002',
      chunk_index: 0,
      page_number: 2,
      title: 'Fee Structure & Hostel Guidelines 2026-27',
      academic_year: '2026-27',
      category: 'fees',
      content: 'Hostel gate curfew is 10:00 PM on weekdays and 10:30 PM on weekends.',
      embedding_json: JSON.stringify([0.1, 0.9, 0]),
    },
  ];

  assert.ok(keywordScore('minimum 85% attendance', chunks[0].content) > 0.5);

  const ranked = hybridRankChunks('85% attendance requirement', [0.9, 0.1, 0], chunks, 3);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].id, 'c1');

  const unrelated = hybridRankChunks('Who won the 2011 Cricket World Cup?', null, chunks, 3);
  assert.equal(unrelated.length, 0);
});

test('generateGroundedAnswer refuses cleanly when no active excerpts match', async () => {
  const res = await generateGroundedAnswer(
    {},
    { question: 'Who won the 2011 Cricket World Cup?', contextChunks: [] }
  );
  assert.equal(res.wasAnswered, false);
  assert.equal(res.answer, REFUSAL_MESSAGE);
});
