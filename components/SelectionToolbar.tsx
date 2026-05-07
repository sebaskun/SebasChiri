'use client';

import { useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, Loader2, Scissors, Send, Sparkles, WandSparkles, Zap } from 'lucide-react';

const QUICK_ACTIONS = [
  { label: 'Clarify',  progressLabel: 'Clarifying', instruction: 'Make this clearer and more specific', icon: WandSparkles },
  { label: 'Shorten',  progressLabel: 'Shortening', instruction: 'Make this shorter without losing meaning', icon: Scissors },
  { label: 'Stronger', progressLabel: 'Strengthening', instruction: 'Make this more impactful and confident', icon: Zap },
  { label: 'Formal',   progressLabel: 'Polishing', instruction: 'Make this more formal and professional', icon: BriefcaseBusiness },
];

export interface SelectionAction {
  instruction: string;
  progressLabel: string;
}

interface SelectionToolbarProps {
  rect: DOMRect;
  onAction: (action: SelectionAction) => void;
  onDismiss: () => void;
}

export default function SelectionToolbar({ rect, onAction, onDismiss }: SelectionToolbarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [customText, setCustomText] = useState('');

  // Position: centered above the selection
  const top = rect.top - 46;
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
    onAction({ instruction: trimmed, progressLabel: 'Thinking' });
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
      className="selection-toolbar flex items-center gap-0.5 rounded-lg border border-white/10 bg-gray-950/82 px-1.5 py-1 text-xs text-white shadow-2xl shadow-indigo-950/25 backdrop-blur-md whitespace-nowrap"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {!askOpen ? (
        <>
          {QUICK_ACTIONS.map(({ label, progressLabel, instruction, icon: Icon }) => (
            <button
              key={label}
              onClick={() => onAction({ instruction, progressLabel })}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-gray-100 transition-all duration-150 hover:-translate-y-px hover:bg-white/10 hover:text-white hover:shadow-[0_0_18px_rgba(129,140,248,0.22)]"
            >
              <Icon size={12} strokeWidth={2} />
              {label}
            </button>
          ))}
          <div className="mx-1 h-4 w-px bg-white/15" />
          <button
            onClick={() => setAskOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-gray-400 transition-all duration-150 hover:-translate-y-px hover:bg-white/[0.08] hover:text-gray-100"
          >
            <Sparkles size={12} />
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
            className="w-56 rounded-md border border-white/10 bg-white/[0.08] px-2 py-1 text-xs text-white outline-none placeholder:text-gray-500 focus:border-indigo-300/40"
          />
          <button
            onClick={handleSubmitCustom}
            disabled={!customText.trim()}
            className="rounded-md p-1 text-gray-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <Send size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

export function SelectionToolbarLoading({ rect, label }: { rect: DOMRect; label: string }) {
  const top = rect.top - 46;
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
      className="selection-toolbar flex items-center gap-2 rounded-lg border border-white/10 bg-gray-950/82 px-2.5 py-1.5 text-xs text-white shadow-2xl shadow-indigo-950/25 backdrop-blur-md whitespace-nowrap"
    >
      <Loader2 size={12} className="animate-spin text-indigo-200" />
      <span className="text-gray-200">{label}...</span>
    </div>
  );
}
