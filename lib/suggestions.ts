import type { Node as PMNode } from '@tiptap/pm/model';
import type { AISuggestion, CommentAnchor, CommentSuggestion } from './types';

export function resolveAnchor(doc: PMNode, anchorText: string): CommentAnchor | null {
  let result: CommentAnchor | null = null;

  doc.descendants((node, pos) => {
    if (result) return false;
    if (!node.isText || !node.text) return;

    const idx = node.text.indexOf(anchorText);
    if (idx !== -1) {
      result = {
        from: pos + idx,
        to: pos + idx + anchorText.length,
        originalText: anchorText,
      };
      return false;
    }
  });

  return result;
}

export function isSuggestionStale(doc: PMNode, suggestion: CommentSuggestion): boolean {
  if (!suggestion.anchor) return false;
  const { from, to, originalText } = suggestion.anchor;

  try {
    const textSlice = doc.textBetween(from, to);
    return textSlice !== originalText;
  } catch {
    // Position out of bounds — doc shrank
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
