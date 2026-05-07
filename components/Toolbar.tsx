'use client';

import { type Editor } from '@tiptap/react';
import {
  Heading1, Heading2, Heading3,
  Bold, Italic,
  Code, CodeSquare,
  List, ListOrdered,
  Quote,
  Undo2, Redo2,
  Sparkles,
  Feather,
} from 'lucide-react';

interface ToolbarProps {
  editor: Editor | null;
  aiEnabled: boolean;
  onToggleAI: () => void;
}

interface ToolbarButton {
  icon: React.ReactNode;
  label: string;
  action: () => void;
  isActive?: boolean;
  disabled?: boolean;
}

export default function Toolbar({ editor, aiEnabled, onToggleAI }: ToolbarProps) {
  if (!editor) return null;

  const groups: ToolbarButton[][] = [
    [
      {
        icon: <Heading1 size={16} />,
        label: 'Heading 1',
        action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
        isActive: editor.isActive('heading', { level: 1 }),
      },
      {
        icon: <Heading2 size={16} />,
        label: 'Heading 2',
        action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        isActive: editor.isActive('heading', { level: 2 }),
      },
      {
        icon: <Heading3 size={16} />,
        label: 'Heading 3',
        action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
        isActive: editor.isActive('heading', { level: 3 }),
      },
    ],
    [
      {
        icon: <Bold size={16} />,
        label: 'Bold',
        action: () => editor.chain().focus().toggleBold().run(),
        isActive: editor.isActive('bold'),
      },
      {
        icon: <Italic size={16} />,
        label: 'Italic',
        action: () => editor.chain().focus().toggleItalic().run(),
        isActive: editor.isActive('italic'),
      },
    ],
    [
      {
        icon: <Code size={16} />,
        label: 'Inline code',
        action: () => editor.chain().focus().toggleCode().run(),
        isActive: editor.isActive('code'),
      },
      {
        icon: <CodeSquare size={16} />,
        label: 'Code block',
        action: () => editor.chain().focus().toggleCodeBlock().run(),
        isActive: editor.isActive('codeBlock'),
      },
      {
        icon: <Quote size={16} />,
        label: 'Blockquote',
        action: () => editor.chain().focus().toggleBlockquote().run(),
        isActive: editor.isActive('blockquote'),
      },
    ],
    [
      {
        icon: <List size={16} />,
        label: 'Bullet list',
        action: () => editor.chain().focus().toggleBulletList().run(),
        isActive: editor.isActive('bulletList'),
      },
      {
        icon: <ListOrdered size={16} />,
        label: 'Ordered list',
        action: () => editor.chain().focus().toggleOrderedList().run(),
        isActive: editor.isActive('orderedList'),
      },
    ],
    [
      {
        icon: <Undo2 size={16} />,
        label: 'Undo',
        action: () => editor.chain().focus().undo().run(),
        disabled: !editor.can().undo(),
      },
      {
        icon: <Redo2 size={16} />,
        label: 'Redo',
        action: () => editor.chain().focus().redo().run(),
        disabled: !editor.can().redo(),
      },
    ],
  ];

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-gray-200 bg-white">
      <div className="flex items-center gap-1 flex-wrap">
        {/* Wordmark */}
        <div className="flex items-center gap-1.5 mr-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-indigo-600">
            <Feather size={13} className="text-white" strokeWidth={2.2} />
          </div>
          <span className="text-sm font-semibold tracking-tight leading-none">
            <span className="text-gray-400 font-normal">Sebas</span><span className="text-indigo-600">Chiri</span>
          </span>
        </div>
        <div className="w-px h-5 bg-gray-200 mr-1" />
        {groups.map((group, i) => (
          <div key={i} className="flex items-center gap-0.5">
            {i > 0 && <div className="w-px h-5 bg-gray-200 mx-1" />}
            {group.map((btn) => (
              <button
                key={btn.label}
                onClick={btn.action}
                disabled={btn.disabled}
                title={btn.label}
                className={`
                  p-1.5 rounded transition-colors
                  ${btn.isActive
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }
                  ${btn.disabled ? 'opacity-30 cursor-not-allowed' : ''}
                `}
              >
                {btn.icon}
              </button>
            ))}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onToggleAI}
        title={aiEnabled ? 'Disable AI mode' : 'Enable AI mode'}
        aria-pressed={aiEnabled}
        className={`
          inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all
          ${aiEnabled
            ? 'border-indigo-200 bg-indigo-50 text-indigo-700 shadow-[0_6px_18px_rgba(79,70,229,0.10)] hover:bg-indigo-100'
            : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-700'
          }
        `}
      >
        <Sparkles size={13} />
        AI {aiEnabled ? 'on' : 'off'}
      </button>
    </div>
  );
}
