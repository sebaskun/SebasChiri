import { NextRequest, NextResponse } from 'next/server';
import type { AIRequest, AIResponse, AIErrorResponse } from '@/lib/types';

const DEFAULT_MODEL = 'google/gemini-flash-1.5';

const SYSTEM_PROMPT = `You are an AI co-author embedded in a Markdown document editor.
Your job is to help the user improve their document through targeted, specific suggestions.

Rules:
- Never rewrite the entire document.
- Every suggestion must reference a specific span of the original text via "anchor_text" — an exact substring that appears in the document. Keep anchor_text as short as possible while remaining unique.
- Return valid JSON only — no prose, no markdown fences.
- Limit to 5 suggestions per response.
- Prefer surgical changes over broad rewrites.
- "reason" must be one concise sentence explaining the issue (shown directly to the user).

Response format:
{
  "suggestions": [
    {
      "type": "rewrite" | "comment" | "new_section" | "format",
      "category": "clarity" | "tone" | "structure" | "code" | "grammar" | "style",
      "anchor_text": "<exact substring from the document>",
      "reason": "<one sentence>",
      "replacement": "<new text, for rewrite/format only>",
      "section_content": "<markdown, for new_section only>",
      "insert_after_heading": "<heading text, for new_section only>"
    }
  ]
}`;

function buildUserMessage(req: AIRequest): string {
  if (req.task === 'analyze') {
    return `Analyze this document and return suggestions to improve it:\n\n${req.document}`;
  }

  if (req.task === 'rewrite' && req.selection) {
    const ctx = req.selection;
    return `The user selected this text and wants: "${req.instruction ?? 'improve it'}".

Selected text:
${ctx.text}

Context before: ${ctx.contextBefore}
Context after: ${ctx.contextAfter}

Full document for reference:
${req.document}

Return a single rewrite suggestion for the selected text.`;
  }

  if (req.task === 'refine') {
    return `The user wants to refine a previous suggestion.

Prior suggestion:
${req.priorSuggestion}

Refinement request: "${req.refinementPrompt}"

Full document for reference:
${req.document}

Return a single revised suggestion.`;
  }

  return `Analyze this document:\n\n${req.document}`;
}

export async function POST(request: NextRequest): Promise<NextResponse<AIResponse | AIErrorResponse>> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return NextResponse.json({ error: 'No API key configured', code: 'no_key' }, { status: 503 });
  }

  let body: AIRequest;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body', code: 'parse_error' }, { status: 400 });
  }

  const model = body.model ?? DEFAULT_MODEL;

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'AI Co-Author',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserMessage(body) },
        ],
        response_format: { type: 'json_object' },
      }),
    });
  } catch (e) {
    return NextResponse.json(
      { error: `Upstream fetch failed: ${e}`, code: 'upstream_error' },
      { status: 502 }
    );
  }

  if (!upstreamRes.ok) {
    const text = await upstreamRes.text();
    return NextResponse.json(
      { error: `OpenRouter error ${upstreamRes.status}: ${text}`, code: 'upstream_error' },
      { status: 502 }
    );
  }

  let data: { choices?: Array<{ message?: { content?: string } }> };
  try {
    data = await upstreamRes.json();
  } catch {
    return NextResponse.json({ error: 'Failed to parse upstream response', code: 'parse_error' }, { status: 502 });
  }

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    return NextResponse.json({ error: 'Empty response from model', code: 'parse_error' }, { status: 502 });
  }

  let parsed: AIResponse;
  try {
    parsed = JSON.parse(content);
    if (!Array.isArray(parsed.suggestions)) throw new Error('Missing suggestions array');
  } catch {
    return NextResponse.json({ error: 'Model returned invalid JSON', code: 'parse_error' }, { status: 502 });
  }

  return NextResponse.json(parsed);
}
