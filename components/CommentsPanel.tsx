'use client';

import type { CommentSuggestion } from '@/lib/types';
import CommentCard from './CommentCard';
import { Loader2 } from 'lucide-react';

type FocusOptions = { selectAnchor?: boolean };

interface CommentsPanelProps {
  suggestions: CommentSuggestion[];
  isAnalyzing: boolean;
  scanningLabel: string | null;
  activeSuggestionId: string | null;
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

export default function CommentsPanel({
  suggestions,
  isAnalyzing,
  scanningLabel,
  activeSuggestionId,
  focusKey,
  onFocus,
  onShow,
  onAccept,
  onReject,
  onRefine,
  onTryAgain,
  onDismiss,
  onRemove,
}: CommentsPanelProps) {
  const isVisible = isAnalyzing || !!scanningLabel || suggestions.length > 0;

  return (
    <div
      className={`
        flex flex-col border-l border-gray-200/80 bg-gray-50/70 overflow-y-auto
        transition-all duration-300 ease-in-out shrink-0
        ${isVisible ? 'w-80' : 'w-0 border-l-0 overflow-hidden'}
      `}
    >
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200/80 bg-white/85 px-4 py-3 backdrop-blur">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          {suggestions.length > 0
            ? `${suggestions.length} suggestion${suggestions.length === 1 ? '' : 's'}`
            : 'Suggestions'}
        </span>
        {(isAnalyzing || !!scanningLabel) && (
          <Loader2 size={12} className="text-gray-400 animate-spin" />
        )}
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-4 p-4">
        {suggestions.map((s) => (
          <CommentCard
            key={s.id}
            suggestion={s}
            isActive={s.id === activeSuggestionId}
            focusKey={focusKey}
            onFocus={onFocus}
            onShow={onShow}
            onAccept={onAccept}
            onReject={onReject}
            onRefine={onRefine}
            onTryAgain={onTryAgain}
            onDismiss={onDismiss}
            onRemove={onRemove}
          />
        ))}
        {scanningLabel && (
          <p className="comment-card-enter text-xs text-gray-400 text-center py-3">{scanningLabel}...</p>
        )}
        {suggestions.length === 0 && isAnalyzing && !scanningLabel && (
          <p className="comment-card-enter text-xs text-gray-400 text-center py-3">Reviewing document...</p>
        )}
      </div>
    </div>
  );
}
