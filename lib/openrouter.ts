import type { AIRequest, AIResponse, AIErrorCode } from './types';

export class AIError extends Error {
  code: AIErrorCode;
  constructor(message: string, code: AIErrorCode) {
    super(message);
    this.name = 'AIError';
    this.code = code;
  }
}

export async function requestAI(request: AIRequest, model?: string): Promise<AIResponse> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...request, model }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new AIError(data.error ?? 'Unknown error', data.code ?? 'upstream_error');
  }

  return data as AIResponse;
}

export interface Credits {
  totalCredits: number;
  usedCredits: number;
  remainingCredits: number;
}

export async function fetchCredits(): Promise<Credits | null> {
  try {
    const res = await fetch('/api/credits');
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
