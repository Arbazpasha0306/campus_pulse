const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where',
  'what', 'which', 'who', 'whom', 'whose', 'why', 'how', 'is', 'are', 'was',
  'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  'in', 'on', 'at', 'to', 'for', 'of', 'from', 'by', 'with', 'about', 'as',
  'into', 'like', 'through', 'after', 'over', 'between', 'out', 'against',
  'during', 'without', 'before', 'under', 'around', 'among', 'me', 'my', 'we',
  'our', 'you', 'your', 'they', 'their', 'it', 'its', 'this', 'that', 'these',
  'those', 'tell', 'please', 'explain', 'give', 'current', 'college',
]);

export function tokenizeForRag(text) {
  const rawTokens = String(text ?? '')
    .toLowerCase()
    .match(/[a-z0-9%.-]+/g);
  if (!rawTokens) return [];

  const tokens = [];
  for (const tok of rawTokens) {
    const cleaned = tok.replace(/^[.-]+|[.-]+$/g, '');
    if (!cleaned || STOP_WORDS.has(cleaned)) continue;
    tokens.push(cleaned);
    if (cleaned.endsWith('%') && cleaned.length > 1) {
      tokens.push(cleaned.slice(0, -1));
    }
  }
  return tokens;
}

export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB)) return 0;
  if (vecA.length === 0 || vecA.length !== vecB.length) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

export function keywordScore(query, text) {
  const queryTokens = [...new Set(tokenizeForRag(query))];
  if (queryTokens.length === 0) return 0;

  const textTokens = tokenizeForRag(text);
  if (textTokens.length === 0) return 0;

  const freqMap = new Map();
  for (const tok of textTokens) {
    freqMap.set(tok, (freqMap.get(tok) || 0) + 1);
  }

  let matchedCount = 0;
  let tfSum = 0;
  for (const qt of queryTokens) {
    const tf = freqMap.get(qt) || 0;
    if (tf > 0) {
      matchedCount += 1;
      tfSum += Math.min(3, tf) / 3;
    }
  }

  if (matchedCount === 0) return 0;

  const coverage = matchedCount / queryTokens.length;
  const density = tfSum / queryTokens.length;
  const lowerText = String(text ?? '').toLowerCase();
  const normalizedQuery = queryTokens.join(' ');
  const phraseBonus =
    queryTokens.length >= 2 && lowerText.includes(normalizedQuery) ? 0.15 : 0;

  return Math.min(1, coverage * 0.7 + density * 0.3 + phraseBonus);
}

export function parseEmbedding(embeddingJson) {
  if (Array.isArray(embeddingJson)) return embeddingJson;
  if (typeof embeddingJson !== 'string' || !embeddingJson.trim()) return null;
  try {
    const parsed = JSON.parse(embeddingJson);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function hybridRankChunks(query, queryEmbedding, chunks = [], topK = 5) {
  const hasQueryEmbedding = Array.isArray(queryEmbedding) && queryEmbedding.length > 0;
  const scored = [];

  for (const chunk of chunks) {
    const kw = keywordScore(query, chunk.content);
    const chunkEmbedding = hasQueryEmbedding ? parseEmbedding(chunk.embedding_json) : null;
    const sim =
      hasQueryEmbedding && chunkEmbedding
        ? Math.max(0, cosineSimilarity(queryEmbedding, chunkEmbedding))
        : null;

    const score = sim !== null ? sim * 0.6 + kw * 0.4 : kw;
    const passesThreshold = sim !== null ? score >= 0.28 || kw >= 0.25 : kw >= 0.22;

    if (passesThreshold) {
      scored.push({
        ...chunk,
        keywordScore: Number(kw.toFixed(4)),
        vectorScore: sim !== null ? Number(sim.toFixed(4)) : null,
        score: Number(score.toFixed(4)),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.chunk_index - b.chunk_index);
  return scored.slice(0, topK);
}
