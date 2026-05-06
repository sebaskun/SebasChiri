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
    setMarkdown(md);
  }, [editor]);

  const {
    suggestions,
    isAnalyzing,
    activeSuggestionId,
    setActiveSuggestionId,
    dismissSuggestion,
  } = useAISuggestions(editor, markdown);

  const handleRemove = useCallback((id: string) => {
    const suggestion = suggestions.find((s) => s.id === id);
    if (!suggestion?.anchor || !editor) return;
    editor.chain().focus().deleteRange(suggestion.anchor).run();
    dismissSuggestion(id);
  }, [suggestions, editor, dismissSuggestion]);

  // Scroll editor to active suggestion's anchor and pulse highlight
  useEffect(() => {
    if (!activeSuggestionId || !editor) return;
    const suggestion = suggestions.find((s) => s.id === activeSuggestionId);
    if (!suggestion?.anchor) return;

    const { from } = suggestion.anchor;
    editor.commands.focus();
    editor.commands.setTextSelection(from);

    // Find the DOM element with the suggestion highlight and pulse it
    const el = editor.view.dom.querySelector(
      `[data-suggestion-id="${activeSuggestionId}"]`
    ) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('is-pulsing');
      setTimeout(() => el.classList.remove('is-pulsing'), 1100);
    }
  }, [activeSuggestionId, editor, suggestions]);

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
          activeSuggestionId={activeSuggestionId}
          onFocus={setActiveSuggestionId}
          onDismiss={dismissSuggestion}
          onRemove={handleRemove}
        />
      </div>
      <StatusBar markdown={markdown} saveStatus={saveStatus} creditsRefreshKey={creditsRefreshKey} />
    </div>
  );
}
