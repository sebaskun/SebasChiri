'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { editorExtensions } from '@/lib/editor-config';
import { useAISuggestions } from '@/hooks/useAISuggestions';
import Toolbar from './Toolbar';
import StatusBar from './StatusBar';
import CommentsPanel from './CommentsPanel';

const STORAGE_KEY = 'chiri-document';

type SaveStatus = 'idle' | 'saving' | 'saved';
type FocusOptions = { selectAnchor?: boolean };

const DEFAULT_CONTENT = `# Welcome to AI Co-Author

Start writing here. You can use **bold**, *italic*, \`inline code\`, and more.

## Getting started

- Write naturally in Markdown
- Use the toolbar above for formatting
- Your document is saved automatically

\`\`\`python
def greet(name):
    print(f"Hello, {name}!")
\`\`\`
`;

export default function Editor() {
  const [markdown, setMarkdown] = useState('');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [creditsRefreshKey, setCreditsRefreshKey] = useState(0);
  const [focusKey, setFocusKey] = useState(0);
  const shouldSelectAnchorRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshCredits = useCallback(() => setCreditsRefreshKey((k) => k + 1), []);

  const handleUpdate = useCallback((md: string) => {
    setMarkdown(md);
    setSaveStatus('saving');

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, md);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    }, 500);
  }, []);

  const editor = useEditor({
    extensions: editorExtensions,
    content: '',
    immediatelyRender: false,
    onUpdate({ editor }) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const md = (editor.storage as any).markdown.getMarkdown() as string;
      handleUpdate(md);
    },
  });

  // Load persisted content on mount
  useEffect(() => {
    if (!editor) return;
    const saved = localStorage.getItem(STORAGE_KEY);
    editor.commands.setContent(saved ?? DEFAULT_CONTENT);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const md = (editor.storage as any).markdown.getMarkdown() as string;
    queueMicrotask(() => setMarkdown(md));
  }, [editor]);

  const {
    suggestions,
    isAnalyzing,
    scanningLabel,
    activeSuggestionId,
    setActiveSuggestionId,
    showSuggestion,
    acceptSuggestion,
    rejectSuggestion,
    dismissSuggestion,
  } = useAISuggestions(editor, markdown);

  // Always re-triggers the focus effect even when clicking the same card twice
  const handleFocusSuggestion = useCallback((id: string, options: FocusOptions = {}) => {
    shouldSelectAnchorRef.current = options.selectAnchor ?? false;
    setActiveSuggestionId(id);
    setFocusKey((k) => k + 1);
  }, [setActiveSuggestionId]);

  const handleRemove = useCallback((id: string) => {
    const suggestion = suggestions.find((s) => s.id === id);
    if (!suggestion?.anchor || !editor) return;
    editor.chain().focus().deleteRange(suggestion.anchor).run();
    dismissSuggestion(id);
  }, [suggestions, editor, dismissSuggestion]);

  // Pulse + scroll editor highlight when a suggestion is focused
  useEffect(() => {
    if (!editor) return;

    editor.view.dom.querySelectorAll<HTMLElement>('.suggestion-highlight.is-active, .suggestion-highlight.is-pulsing').forEach((el) => {
      el.classList.remove('is-active', 'is-pulsing');
    });

    if (!activeSuggestionId) return;

    const suggestion = suggestions.find((s) => s.id === activeSuggestionId);
    const shouldSelectAnchor = shouldSelectAnchorRef.current;
    shouldSelectAnchorRef.current = false;

    if (shouldSelectAnchor && suggestion?.anchor) {
      editor.chain().focus().setTextSelection({
        from: suggestion.anchor.from,
        to: suggestion.anchor.to,
      }).run();
    }

    // Find by class + dataset. ProseMirror can split inline decorations, so pulse every segment.
    const elements = Array.from(
      editor.view.dom.querySelectorAll<HTMLElement>('.suggestion-highlight')
    ).filter((el) => el.dataset.suggestionId === activeSuggestionId);

    elements.forEach((el) => {
      el.classList.remove('is-pulsing'); // reset so animation restarts
      void el.offsetWidth;              // force reflow
      el.classList.add('is-active', 'is-pulsing');
    });

    elements[0]?.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const timer = setTimeout(() => {
      elements.forEach((el) => el.classList.remove('is-pulsing'));
    }, 800);

    return () => {
      clearTimeout(timer);
      elements.forEach((el) => el.classList.remove('is-pulsing'));
    }
  }, [activeSuggestionId, focusKey, editor, suggestions]);

  // Click on highlighted text in editor → focus the matching card
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;

    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('.suggestion-highlight');
      if (target?.dataset.suggestionId) {
        handleFocusSuggestion(target.dataset.suggestionId);
      }
    };

    dom.addEventListener('click', handleClick);
    return () => dom.removeEventListener('click', handleClick);
  }, [editor, handleFocusSuggestion]);

  // Refresh credits after each AI analysis completes
  const prevIsAnalyzing = useRef(false);
  useEffect(() => {
    if (prevIsAnalyzing.current && !isAnalyzing) refreshCredits();
    prevIsAnalyzing.current = isAnalyzing;
  }, [isAnalyzing, refreshCredits]);

  return (
    <div className="flex flex-col h-screen bg-white">
      <Toolbar editor={editor} />
      <div className="flex flex-1 min-h-0">
        {/* Editor column */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="max-w-2xl mx-auto px-8 py-12">
            <EditorContent
              editor={editor}
              className="prose prose-gray max-w-none focus:outline-none"
            />
          </div>
        </div>
        {/* Comments panel */}
        <CommentsPanel
          suggestions={suggestions}
          isAnalyzing={isAnalyzing}
          scanningLabel={scanningLabel}
          activeSuggestionId={activeSuggestionId}
          focusKey={focusKey}
          onFocus={handleFocusSuggestion}
          onShow={showSuggestion}
          onAccept={acceptSuggestion}
          onReject={rejectSuggestion}
          onDismiss={dismissSuggestion}
          onRemove={handleRemove}
        />
      </div>
      <StatusBar markdown={markdown} saveStatus={saveStatus} creditsRefreshKey={creditsRefreshKey} />
    </div>
  );
}
