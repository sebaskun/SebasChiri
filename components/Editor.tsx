'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { editorExtensions } from '@/lib/editor-config';
import Toolbar from './Toolbar';
import StatusBar from './StatusBar';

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

  // Call this after any AI request to refresh the credits display
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const refreshCredits = () => setCreditsRefreshKey((k) => k + 1);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  return (
    <div className="flex flex-col h-screen bg-white">
      <Toolbar editor={editor} />
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-2xl mx-auto px-8 py-12">
          <EditorContent
            editor={editor}
            className="prose prose-gray max-w-none focus:outline-none"
          />
        </div>
      </div>
      <StatusBar markdown={markdown} saveStatus={saveStatus} creditsRefreshKey={creditsRefreshKey} />
    </div>
  );
}
