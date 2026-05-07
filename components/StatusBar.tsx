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
  const [credits, setCredits] = useState<{ remaining: number; total: number } | null>(null);

  useEffect(() => {
    fetchCredits().then((c) => {
      if (c !== null) setCredits({ remaining: c.remainingCredits, total: c.totalCredits });
    });
  }, [refreshKey]);

  if (credits === null || credits.total === 0) return null;

  const pct = Math.max(0, Math.min(100, (credits.remaining / credits.total) * 100));
  const color =
    pct < 5  ? 'text-red-500' :
    pct < 20 ? 'text-yellow-500' :
    'text-green-500';

  return (
    <span className={color}>
      {pct.toFixed(1)}% credits left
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
