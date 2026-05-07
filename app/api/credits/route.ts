import { NextResponse } from 'next/server';

interface CreditsResponse {
  totalCredits: number;
  usedCredits: number;
  remainingCredits: number;
}

interface ErrorResponse {
  error: string;
  code: 'no_key' | 'upstream_error';
}

export async function GET(): Promise<NextResponse<CreditsResponse | ErrorResponse>> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return NextResponse.json({ error: 'No API key configured', code: 'no_key' }, { status: 503 });
  }

  let res: Response;
  try {
    res = await fetch('https://openrouter.ai/api/v1/credits', {
      headers: { 'Authorization': `Bearer ${key}` },
      next: { revalidate: 0 },
    });
  } catch (e) {
    return NextResponse.json({ error: `Fetch failed: ${e}`, code: 'upstream_error' }, { status: 502 });
  }

  if (!res.ok) {
    return NextResponse.json({ error: `OpenRouter error ${res.status}`, code: 'upstream_error' }, { status: 502 });
  }

  const data = await res.json();

  // OpenRouter returns { data: { total_credits, usage } }
  const total = data?.data?.total_credits ?? 0;
  const used = data?.data?.total_usage ?? 0;

  return NextResponse.json({
    totalCredits: total,
    usedCredits: used,
    remainingCredits: Math.max(0, total - used),
  });
}
