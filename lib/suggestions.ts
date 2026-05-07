import type { Node as PMNode } from '@tiptap/pm/model';
import type { AISuggestion, CommentAnchor, CommentSuggestion } from './types';

/**
 * Tiered anchor resolution:
 * 1. Fast path — if hintPos provided and stored text still matches, return immediately.
 * 2. Windowed search ±500 chars around hintPos — use if exactly 1 match found.
 * 3. Global search — use if exactly 1 match found globally.
 * 4. 0 or ≥2 matches → return null (missing or ambiguous; caller should mark stale).
 */
export function resolveAnchorConfident(
  doc: PMNode,
  anchorText: string,
  hintPos?: number
): CommentAnchor | null {
  if (!anchorText) return null;

  // Fast path: stored positions still valid
  if (hintPos !== undefined) {
    try {
      const end = hintPos + anchorText.length;
      if (end <= doc.content.size && doc.textBetween(hintPos, end) === anchorText) {
        return { from: hintPos, to: end, originalText: anchorText };
      }
    } catch { /* position out of bounds */ }
  }

  // Collect all occurrences in the full document
  const matches: CommentAnchor[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    let idx = 0;
    while ((idx = node.text.indexOf(anchorText, idx)) !== -1) {
      matches.push({ from: pos + idx, to: pos + idx + anchorText.length, originalText: anchorText });
      idx++;
    }
  });

  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  // Multiple matches — prefer the one closest to hintPos (within ±500)
  if (hintPos !== undefined) {
    const windowed = matches.filter(
      (m) => m.from >= hintPos - 500 && m.from <= hintPos + 500
    );
    if (windowed.length === 1) return windowed[0];
  }

  // Ambiguous (multiple matches, no confident winner) — caller should treat as stale
  return null;
}

/** Convenience wrapper — first unambiguous global match, or null. */
export function resolveAnchor(doc: PMNode, anchorText: string): CommentAnchor | null {
  return resolveAnchorConfident(doc, anchorText);
}

export function isSuggestionStale(doc: PMNode, suggestion: CommentSuggestion): boolean {
  if (!suggestion.anchor) return false;
  const { from, to, originalText } = suggestion.anchor;

  try {
    const textSlice = doc.textBetween(from, to);
    return textSlice !== originalText;
  } catch {
    return true;
  }
}

export function deduplicateSuggestions(
  incoming: AISuggestion[],
  existing: CommentSuggestion[]
): AISuggestion[] {
  const existingTexts = new Set(
    existing
      .filter((s) => s.status === 'pending' && s.anchor)
      .map((s) => s.anchor!.originalText)
  );
  return incoming.filter((s) => !existingTexts.has(s.anchor_text));
}
