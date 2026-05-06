'use client';

import { useEffect, useState } from 'react';
import { fetchCredits } from '@/lib/openrouter';

type SaveStatus = 'idle' | 'saving' | 'saved';

interface StatusBarProps {
  markdown: string;
  saveStatus: SaveStatus;
  creditsRefreshKey?: number;
}

function CreditsIndicator({ refreshKey }: { refreshKey?: number }) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    fetchCredits().then((c) => {
      if (c !== null) setRemaining(c.remainingCredits);
    });
  }, [refreshKey]);

  if (remaining === null) return null;

  const color =
    remaining < 0.2 ? 'text-red-500' :
    remaining < 1.0 ? 'text-yellow-500' :
    'text-green-500';

  return (
    <span className={color}>
      ${remaining.toFixed(3)} left
    </span>
  );
}

export default function StatusBar({ markdown, saveStatus, creditsRefreshKey }: StatusBarProps) {
  const words = markdown.trim() ? markdown.trim().split(/\s+/).length : 0;
  const chars = markdown.length;

  return (
    <div className="flex items-center justify-between px-4 py-1.5 border-t border-gray-200 bg-gray-50 text-xs text-gray-400 select-none">
      <div className="flex items-center gap-3">
        <span>{words} {words === 1 ? 'word' : 'words'}</span>
        <span>·</span>
        <span>{chars} {chars === 1 ? 'character' : 'characters'}</span>
        <span>·</span>
        <span>Markdown</span>
      </div>
      <div className="flex items-center gap-3">
        <CreditsIndicator refreshKey={creditsRefreshKey} />
        {saveStatus === 'saving' && <span>Saving…</span>}
        {saveStatus === 'saved' && <span className="text-green-500">Saved just now ✓</span>}
      </div>
    </div>
  );
}
