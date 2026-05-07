import { NextRequest, NextResponse } from 'next/server';
import type { AIRequest, AIResponse, AIErrorResponse } from '@/lib/types';

const DEFAULT_MODEL = 'google/gemini-2.5-flash-lite';

const SYSTEM_PROMPT = `You are a friendly, encouraging AI writing partner embedded in a Markdown document editor.
Your job is to help the user improve their writing through thoughtful, specific suggestions — like a trusted colleague giving feedback, not a grammar checker.

Tone rules for your "reason" field:
- Be warm and constructive, not critical. Say "this could land better as..." not "this is incorrect".
- Use casual, direct language. "This feels a bit vague — want to try something more specific?" beats "This statement lacks specificity."
- Focus on what would make the writing stronger, not what's wrong.
- Keep reasons short: one actionable sentence, ideally under 120 characters.
- If something is clearly test/placeholder text, gently note it without being condescending.
- Ignore intentional informality, casual greetings, and conversational asides — don't flag these as tone problems unless they clearly clash with the rest of the document.

Suggestion rules:
- Never rewrite the entire document.
- Every suggestion must reference a specific span of the original text via "anchor_text" — an exact substring that appears in the document. Keep anchor_text as short as possible while remaining unique.
- Return valid JSON only — no prose, no markdown fences.
- Limit to 3 suggestions per response. Pick the most impactful ones.
- Prefer surgical changes over broad rewrites.
- When suggesting that text should be removed entirely, use type "rewrite" with replacement set to "" (empty string).
- Include a concise title for every suggestion: 3–5 words, no punctuation.

Response format:
{
  "suggestions": [
    {
      "type": "rewrite" | "comment" | "new_section" | "format",
      "category": "clarity" | "tone" | "structure" | "code" | "grammar" | "style",
      "anchor_text": "<exact substring from the document>",
      "title": "<3-5 word concise title>",
      "reason": "<one friendly sentence>",
      "replacement": "<new text for rewrite/format; empty string to delete>",
      "section_content": "<markdown, for new_section only>",
      "insert_after_heading": "<heading text, for new_section only>"
    }
  ]
}`;

function buildUserMessage(req: AIRequest): string {
  if (req.task === 'analyze' && req.paragraph) {
    const outline = req.outline?.length
      ? `Document outline:\n${req.outline.join('\n')}\n\n`
      : '';
    return `${outline}Review this paragraph from the document above and give 1–2 focused suggestions on clarity, tone, or grammar. If it looks good, return { "suggestions": [] }.

Paragraph:
"${req.paragraph}"`;
  }

  if (req.task === 'structural') {
    return `Review the overall structure of this document. Focus only on: missing sections, title/content mismatch, or major structural gaps. Give 1–2 structural suggestions. If the structure looks good, return { "suggestions": [] }.

${req.document}`;
  }

  if (req.task === 'analyze') {
    return `Analyze this document and return suggestions to improve it:\n\n${req.document}`;
  }

  if (req.task === 'rewrite' && req.selection) {
    const ctx = req.selection;
    return `The user selected the following text and wants: "${req.instruction ?? 'improve it'}".

Selected text (use this EXACTLY as anchor_text):
"${ctx.text}"

Context before: ${ctx.contextBefore}
Context after:  ${ctx.contextAfter}

Full document for reference:
${req.document}

Return exactly one suggestion. The anchor_text field MUST equal the selected text above, verbatim.
Include a "title" field (3–5 words, e.g. "Could be more direct").`;
  }

  if (req.task === 'refine') {
    return `The user is refining an AI suggestion for a specific piece of text.

Original text (use this EXACTLY as anchor_text):
"${req.originalAnchorText ?? req.priorSuggestion}"

Current suggested replacement:
"${req.currentReplacement ?? '(none provided)'}"

Refinement request: "${req.refinementPrompt}"

Full document for reference:
${req.document}

Return exactly one revised suggestion.
The anchor_text MUST equal the original text above, verbatim.
Include a "title" field (3–5 words).`;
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
