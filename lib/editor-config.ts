import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import Placeholder from '@tiptap/extension-placeholder';

export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
  }),
  Markdown.configure({
    html: false,
    transformPastedText: true,
  }),
  Placeholder.configure({
    placeholder: 'Start writing… or paste markdown here.',
  }),
];
