import { tokenizeForRag } from './ragMath.js';
import { parseRawNoticeFallback } from './noticeParserFallback.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const REFUSAL_MESSAGE =
  "I couldn't find this in the current active college documents.";

/**
 * Generates a vector embedding using Gemini REST API (Workers fetch compatible).
 * Returns null gracefully if GEMINI_API_KEY is missing or the API call fails.
 */
export async function generateEmbedding(env, text) {
  const apiKey = env?.GEMINI_API_KEY?.trim();
  if (!apiKey || !text?.trim()) {
    return null;
  }

  const model = env?.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
  try {
    const res = await fetch(`${GEMINI_API_BASE}/models/${model}:embedContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        content: {
          parts: [{ text: String(text).slice(0, 8000) }],
        },
      }),
    });

    if (!res.ok) {
      console.warn(`[Gemini Embed] HTTP ${res.status}`);
      return null;
    }

    const data = await res.json();
    const values = data?.embedding?.values;
    return Array.isArray(values) && values.length > 0 ? values : null;
  } catch (err) {
    console.warn('[Gemini Embed] Failed:', err?.message || err);
    return null;
  }
}

function buildLocalFallbackAnswer(question, contextChunks) {
  const queryTokens = new Set(tokenizeForRag(question));
  const bullets = [];

  for (let i = 0; i < Math.min(3, contextChunks.length); i += 1) {
    const chunk = contextChunks[i];
    const cite = `[${i + 1}]`;
    const sentences = String(chunk.content || '')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    let bestSentences = sentences.filter((s) => {
      const sToks = tokenizeForRag(s);
      return sToks.some((t) => queryTokens.has(t));
    });

    if (bestSentences.length === 0) {
      bestSentences = sentences.slice(0, 2);
    }

    const snippet = bestSentences.slice(0, 2).join(' ');
    bullets.push(`- ${snippet} ${cite}`);
  }

  return `Based on the current active college policy documents:\n\n${bullets.join('\n')}`;
}

/**
 * Generates a strictly grounded, citation-backed answer using Gemini REST API,
 * or falls back cleanly to structured excerpt answers when GEMINI_API_KEY is unset.
 */
export async function generateGroundedAnswer(
  env,
  { question, contextChunks = [], conversationHistory = [] }
) {
  if (!contextChunks || contextChunks.length === 0) {
    return {
      answer: REFUSAL_MESSAGE,
      mode: env?.GEMINI_API_KEY?.trim() ? 'gemini' : 'local_fallback',
      wasAnswered: false,
    };
  }

  const apiKey = env?.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      answer: buildLocalFallbackAnswer(question, contextChunks),
      mode: 'local_fallback',
      wasAnswered: true,
    };
  }

  const model = env?.GEMINI_CHAT_MODEL?.trim() || 'gemini-2.5-flash';
  const sourcesText = contextChunks
    .map(
      (c, idx) =>
        `[${idx + 1}] Document: "${c.title}" (${c.academic_year}, Category: ${c.category}, Page ${c.page_number})\nExcerpt: ${c.content}`
    )
    .join('\n\n');

  const systemInstruction = [
    'You are the CampusPulse Academic Policy Assistant.',
    'Answer the student question STRICTLY using ONLY the numbered source excerpts below.',
    'Always cite supporting facts inline using [1], [2], etc.',
    'Do NOT invent numbers, dates, or policies not explicitly present in the excerpts.',
    `If the provided excerpts do not contain the answer, respond ONLY with: "${REFUSAL_MESSAGE}"`,
  ].join(' ');

  const contents = [];
  for (const turn of (conversationHistory || []).slice(-4)) {
    if (!turn?.content) continue;
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(turn.content).slice(0, 1500) }],
    });
  }

  contents.push({
    role: 'user',
    parts: [
      {
        text: `Active College Document Excerpts:\n\n${sourcesText}\n\nQuestion: ${question}`,
      },
    ],
  });

  try {
    const res = await fetch(`${GEMINI_API_BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents,
        generationConfig: {
          temperature: 0.15,
          maxOutputTokens: 700,
        },
      }),
    });

    if (!res.ok) {
      console.warn(`[Gemini Chat] HTTP ${res.status} — falling back to local excerpts`);
      return {
        answer: buildLocalFallbackAnswer(question, contextChunks),
        mode: 'local_fallback',
        wasAnswered: true,
      };
    }

    const data = await res.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!rawText) {
      return {
        answer: buildLocalFallbackAnswer(question, contextChunks),
        mode: 'local_fallback',
        wasAnswered: true,
      };
    }

    const refused = rawText.toLowerCase().includes("couldn't find this in the current active college documents");
    return {
      answer: rawText,
      mode: 'gemini',
      wasAnswered: !refused,
    };
  } catch (err) {
    console.warn('[Gemini Chat] Error:', err?.message || err);
    return {
      answer: buildLocalFallbackAnswer(question, contextChunks),
      mode: 'local_fallback',
      wasAnswered: true,
    };
  }
}

/**
 * Parses unstructured circular/notice text into a structured draft for Announcements,
 * Events, or Placement Drives via Gemini structured JSON output, with seamless deterministic fallback.
 */
export async function parseRawNoticeWithGemini(
  env,
  { rawText, departments = [], preferredModuleType = null }
) {
  const fallback = parseRawNoticeFallback(rawText, { departments, preferredModuleType });
  const apiKey = env?.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return fallback;
  }

  const deptList = departments.map((d) => `${d.code} (${d.name})`).join(', ') || 'CSE, ECE, ME, ISE';
  const model = env?.GEMINI_CHAT_MODEL?.trim() || 'gemini-2.5-flash';

  const instruction = [
    'Extract structured CampusPulse form data from the provided campus circular or notice.',
    `Available department codes: ${deptList}.`,
    preferredModuleType
      ? `Preferred moduleType is "${preferredModuleType}" unless clearly contradictory.`
      : 'Classify moduleType as one of: "announcement", "event", or "placement".',
    'Return ONLY valid JSON with keys: moduleType, confidence (0..1), warnings (string[]), announcement, event, placement.',
    'announcement: { title, body, channel ("mandatory"|"club"), category ("academic"|"exam"|"placement"|"event"|"emergency"|"general"), priority ("urgent"|"normal"), isCampusWide (boolean), targetDepartmentCodes (string[]), targetSemesters (number[]), isPinned (boolean) }.',
    'event: { title, description, category ("tech"|"workshop"|"cultural"|"sports"|"seminar"|"academic"|"other"), clubName, venue, startTime (ISO), endTime (ISO), registrationDeadline (ISO), capacity (number) }.',
    'placement: { companyName, roleTitle, jobType ("full_time"|"internship"|"intern_to_fte"), packageLpa, stipendMonthly, location, description, eligibleDepartmentCodes (string[]), eligibleSemesters (number[]), minCgpa (number), maxBacklogs (number), applicationDeadline (ISO), driveDate (ISO|null) }.',
  ].join(' ');

  try {
    const res = await fetch(`${GEMINI_API_BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instruction }] },
        contents: [{ role: 'user', parts: [{ text: String(rawText).slice(0, 15000) }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      console.warn(`[Gemini Notice Parser] HTTP ${res.status} — using local fallback`);
      return fallback;
    }

    const data = await res.json();
    const jsonText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
    if (!jsonText) return fallback;

    const parsed = JSON.parse(jsonText);
    const validModuleTypes = ['announcement', 'event', 'placement'];
    const moduleType = validModuleTypes.includes(parsed?.moduleType)
      ? parsed.moduleType
      : fallback.moduleType;

    return {
      moduleType,
      confidence:
        typeof parsed?.confidence === 'number'
          ? Math.min(1, Math.max(0, parsed.confidence))
          : fallback.confidence,
      mode: 'gemini',
      warnings: Array.isArray(parsed?.warnings) ? parsed.warnings.map(String) : fallback.warnings,
      announcement: { ...fallback.announcement, ...(parsed?.announcement || {}) },
      event: { ...fallback.event, ...(parsed?.event || {}) },
      placement: { ...fallback.placement, ...(parsed?.placement || {}) },
    };
  } catch (err) {
    console.warn('[Gemini Notice Parser] Error:', err?.message || err);
    return fallback;
  }
}
