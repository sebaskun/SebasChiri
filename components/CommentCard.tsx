'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import type { CommentSuggestion, SuggestionCategory } from '@/lib/types';

type FocusOptions = { selectAnchor?: boolean };

const CATEGORY_COLORS: Record<SuggestionCategory, { dot: string; badge: string }> = {
  clarity:   { dot: 'bg-blue-400',   badge: 'bg-blue-50 text-blue-700'   },
  tone:      { dot: 'bg-violet-400', badge: 'bg-violet-50 text-violet-700' },
  structure: { dot: 'bg-orange-400', badge: 'bg-orange-50 text-orange-700' },
  code:      { dot: 'bg-cyan-400',   badge: 'bg-cyan-50 text-cyan-700'   },
  grammar:   { dot: 'bg-green-400',  badge: 'bg-green-50 text-green-700'  },
  style:     { dot: 'bg-pink-400',   badge: 'bg-pink-50 text-pink-700'   },
};

function conciseText(text: string, maxLength = 118): string {
  const firstSentence = text.split(/(?<=[.!?])\s+/)[0] ?? text;
  if (firstSentence.length <= maxLength) return firstSentence;
  return firstSentence.slice(0, maxLength).trimEnd() + '...';
}

function fallbackTitle(text: string): string {
  const words = text.replace(/[.!?]/g, '').split(/\s+/).filter(Boolean).slice(0, 5);
  return words.length > 0 ? words.join(' ') : 'Suggested refinement';
}

interface CommentCardProps {
  suggestion: CommentSuggestion;
  isActive: boolean;
  focusKey: number;
  onFocus: (id: string, options?: FocusOptions) => void;
  onShow: (id: string) => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  onRefine: (id: string, prompt: string) => void;
  onTryAgain: (id: string) => void;
  onDismiss: (id: string) => void;
  onRemove: (id: string) => void;
}

export default function CommentCard({ suggestion, isActive, focusKey, onFocus, onShow, onAccept, onReject, onRefine, onTryAgain, onDismiss, onRemove }: CommentCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [refineText, setRefineText] = useState('');
  const colors = CATEGORY_COLORS[suggestion.category];

  useEffect(() => {
    const card = ref.current;
    if (!card) return;

    if (!isActive) {
      if (flashTimer.current) clearTimeout(flashTimer.current);
      card.classList.remove('comment-card-flash');
      return;
    }

    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    card.classList.remove('comment-card-flash');
    void card.offsetWidth;
    card.classList.add('comment-card-flash');

    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => {
      card.classList.remove('comment-card-flash');
    }, 900);
  }, [focusKey, isActive]);

  useEffect(() => {
    return () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, []);

  const label = suggestion.category.charAt(0).toUpperCase() + suggestion.category.slice(1);
  const isDeletion = suggestion.replacement === '';
  const hasReplacement = suggestion.replacement !== undefined && !isDeletion;
  const isReviewing = suggestion.status === 'reviewing';
  const title = suggestion.title || fallbackTitle(suggestion.reason);
  const reason = conciseText(suggestion.reason);

  return (
    <div
      ref={ref}
      onClick={() => onFocus(suggestion.id, { selectAnchor: true })}
      className={`
        comment-card-enter group rounded-lg border p-4 cursor-pointer text-sm shadow-[0_8px_24px_rgba(15,23,42,0.04)] transition-all duration-200
        ${isActive
          ? 'border-indigo-200 bg-white shadow-[0_14px_32px_rgba(79,70,229,0.10)]'
          : 'border-gray-200/80 bg-white/95 hover:-translate-y-0.5 hover:border-gray-300/80 hover:shadow-[0_12px_28px_rgba(15,23,42,0.07)]'
        }
      `}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${colors.badge}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
            {label}
          </span>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onDismiss(suggestion.id); }}
          className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-600 transition-opacity text-xs px-1"
          title="Dismiss"
        >
          ✕
        </button>
      </div>

      {/* Title */}
      <p className="mb-1 text-sm font-medium leading-snug text-gray-800">{title}</p>

      {/* Anchor preview */}
      {suggestion.anchor && (
        <p className="mb-2 truncate text-xs italic text-gray-400">
          &quot;{suggestion.anchor.originalText}&quot;
        </p>
      )}

      {/* Reason */}
      <p className="mb-3 text-xs leading-5 text-gray-500">{reason}</p>

      {/* Actions */}
      {suggestion.status === 'stale' ? (
        <div className="flex items-center justify-between text-xs text-amber-600">
          <span>Selection changed</span>
          <button
            onClick={(e) => { e.stopPropagation(); onTryAgain(suggestion.id); }}
            className="underline hover:text-amber-800 transition-colors"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            {hasReplacement && !isReviewing && (
              <button
                onClick={(e) => { e.stopPropagation(); onShow(suggestion.id); }}
                className="flex-1 rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-600 transition-colors hover:bg-gray-50"
              >
                Show suggestion
              </button>
            )}
            {isReviewing && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); onAccept(suggestion.id); }}
                  className="flex-1 rounded-md border border-green-200 px-2 py-1 text-xs text-green-700 transition-colors hover:bg-green-50"
                >
                  Accept
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onReject(suggestion.id); }}
                  className="flex-1 rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-500 transition-colors hover:bg-gray-50"
                >
                  Reject
                </button>
              </>
            )}
            {isDeletion && (
              <button
                onClick={(e) => { e.stopPropagation(); onRemove(suggestion.id); }}
                className="flex-1 rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 transition-colors hover:bg-red-50"
              >
                Remove
              </button>
            )}
            {!isReviewing && (
              <button
                onClick={(e) => { e.stopPropagation(); onDismiss(suggestion.id); }}
                className="flex-1 rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-500 transition-colors hover:bg-gray-50"
              >
                Dismiss
              </button>
            )}
          </div>

          {/* Refine input — shown when diff is visible */}
          {isReviewing && (
            <div className="mt-2">
              {suggestion.isRefining ? (
                <div className="flex items-center gap-2 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2">
                  <Loader2 size={14} className="shrink-0 animate-spin text-indigo-500" />
                  <span className="text-xs font-medium text-indigo-600">Refining suggestion…</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    value={refineText}
                    onChange={(e) => setRefineText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && refineText.trim()) {
                        onRefine(suggestion.id, refineText.trim());
                        setRefineText('');
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    placeholder={suggestion.refineError ? "Couldn't refine — try again" : 'Refine… e.g. make it shorter'}
                    className={`flex-1 rounded-md border px-2 py-1 text-xs outline-none ${
                      suggestion.refineError
                        ? 'border-red-300 bg-red-50 placeholder:text-red-400'
                        : 'border-gray-200 bg-gray-50 placeholder:text-gray-400 focus:border-indigo-300'
                    }`}
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (refineText.trim()) { onRefine(suggestion.id, refineText.trim()); setRefineText(''); }
                    }}
                    disabled={!refineText.trim()}
                    className="shrink-0 rounded p-1 text-gray-400 transition-colors hover:text-indigo-500 disabled:opacity-30"
                  >
                    <Send size={12} />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
