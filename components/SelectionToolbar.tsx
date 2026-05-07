'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';

const QUICK_ACTIONS = [
  { label: 'Clarify',  instruction: 'Make this clearer and more specific' },
  { label: 'Shorten',  instruction: 'Make this shorter without losing meaning' },
  { label: 'Stronger', instruction: 'Make this more impactful and confident' },
  { label: 'Formal',   instruction: 'Make this more formal and professional' },
];

interface SelectionToolbarProps {
  rect: DOMRect;
  onAction: (instruction: string) => void;
  onDismiss: () => void;
}

export default function SelectionToolbar({ rect, onAction, onDismiss }: SelectionToolbarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [customText, setCustomText] = useState('');

  // Position: centered above the selection
  const top = rect.top - 52;
  const left = rect.left + rect.width / 2;

  // Dismiss on Escape or click outside
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onDismiss();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [onDismiss]);

  // Focus input when Ask AI expands
  useEffect(() => {
    if (askOpen) inputRef.current?.focus();
  }, [askOpen]);

  const handleSubmitCustom = () => {
    const trimmed = customText.trim();
    if (!trimmed) return;
    onAction(trimmed);
    setCustomText('');
    setAskOpen(false);
  };

  return (
    <div
      ref={ref}
      style={{
        position: 'fixed',
        top: Math.max(8, top),
        left,
        transform: 'translateX(-50%)',
        zIndex: 50,
      }}
      className="flex items-center gap-1 bg-gray-900 text-white rounded-lg px-2 py-1.5 shadow-lg text-xs whitespace-nowrap"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {!askOpen ? (
        <>
          {QUICK_ACTIONS.map(({ label, instruction }) => (
            <button
              key={label}
              onClick={() => onAction(instruction)}
              className="px-2 py-1 rounded hover:bg-gray-700 transition-colors font-medium"
            >
              {label}
            </button>
          ))}
          <div className="w-px h-4 bg-gray-600 mx-1" />
          <button
            onClick={() => setAskOpen(true)}
            className="px-2 py-1 rounded hover:bg-gray-700 transition-colors text-gray-300 hover:text-white"
          >
            Ask AI
          </button>
        </>
      ) : (
        <div className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmitCustom();
              if (e.key === 'Escape') { setAskOpen(false); setCustomText(''); }
            }}
            placeholder="How should I improve this?"
            className="bg-gray-800 text-white placeholder-gray-500 rounded px-2 py-1 text-xs outline-none w-52"
          />
          <button
            onClick={handleSubmitCustom}
            disabled={!customText.trim()}
            className="text-gray-300 hover:text-white disabled:opacity-40 transition-colors"
          >
            <Send size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

export function SelectionToolbarLoading({ rect }: { rect: DOMRect }) {
  const top = rect.top - 52;
  const left = rect.left + rect.width / 2;

  return (
    <div
      style={{
        position: 'fixed',
        top: Math.max(8, top),
        left,
        transform: 'translateX(-50%)',
        zIndex: 50,
      }}
      className="flex items-center gap-2 bg-gray-900 text-white rounded-lg px-3 py-1.5 shadow-lg text-xs whitespace-nowrap"
    >
      <Loader2 size={12} className="animate-spin text-gray-400" />
      <span className="text-gray-300">AI is thinking…</span>
    </div>
  );
}
