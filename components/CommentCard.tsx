'use client';

import type { CommentSuggestion, SuggestionCategory } from '@/lib/types';

const CATEGORY_COLORS: Record<SuggestionCategory, { dot: string; badge: string }> = {
  clarity:   { dot: 'bg-blue-400',   badge: 'bg-blue-50 text-blue-700'   },
  tone:      { dot: 'bg-violet-400', badge: 'bg-violet-50 text-violet-700' },
  structure: { dot: 'bg-orange-400', badge: 'bg-orange-50 text-orange-700' },
  code:      { dot: 'bg-cyan-400',   badge: 'bg-cyan-50 text-cyan-700'   },
  grammar:   { dot: 'bg-green-400',  badge: 'bg-green-50 text-green-700'  },
  style:     { dot: 'bg-pink-400',   badge: 'bg-pink-50 text-pink-700'   },
};

interface CommentCardProps {
  suggestion: CommentSuggestion;
  isActive: boolean;
  onFocus: (id: string) => void;
  onDismiss: (id: string) => void;
  onRemove: (id: string) => void;
}

export default function CommentCard({ suggestion, isActive, onFocus, onDismiss, onRemove }: CommentCardProps) {
  const colors = CATEGORY_COLORS[suggestion.category];
  const label = suggestion.category.charAt(0).toUpperCase() + suggestion.category.slice(1);
  const isDeletion = suggestion.replacement === '';
  const hasReplacement = suggestion.replacement !== undefined && !isDeletion;

  return (
    <div
      onClick={() => onFocus(suggestion.id)}
      className={`
        group rounded-lg border p-3 cursor-pointer transition-all text-sm
        ${isActive
          ? 'border-gray-400 bg-white shadow-md'
          : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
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

      {/* Anchor preview */}
      {suggestion.anchor && (
        <p className="text-xs text-gray-400 italic mb-1.5 truncate">
          "{suggestion.anchor.originalText}"
        </p>
      )}

      {/* Reason */}
      <p className="text-gray-700 leading-snug mb-3">{suggestion.reason}</p>

      {/* Actions */}
      <div className="flex gap-2">
        {hasReplacement && (
          <button
            onClick={(e) => { e.stopPropagation(); onFocus(suggestion.id); }}
            className="flex-1 text-xs px-2 py-1 rounded border border-gray-200 hover:bg-gray-50 text-gray-600 transition-colors"
          >
            Show suggestion
          </button>
        )}
        {isDeletion && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(suggestion.id); }}
            className="flex-1 text-xs px-2 py-1 rounded border border-red-200 hover:bg-red-50 text-red-600 transition-colors"
          >
            Remove
          </button>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onDismiss(suggestion.id); }}
          className="flex-1 text-xs px-2 py-1 rounded border border-gray-200 hover:bg-gray-50 text-gray-500 transition-colors"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}
