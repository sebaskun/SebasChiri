import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { CommentSuggestion } from './types';

const pluginKey = new PluginKey<DecorationSet>('suggestions-highlight');

const SUGGESTIONS_META = 'setSuggestions';

export const SuggestionsHighlight = Extension.create({
  name: 'suggestionsHighlight',

  addCommands() {
    return {
      setSuggestions:
        (suggestions: CommentSuggestion[]) =>
        ({ tr, dispatch, state }: { tr: import('@tiptap/pm/state').Transaction; dispatch: ((tr: import('@tiptap/pm/state').Transaction) => void) | undefined; state: import('@tiptap/pm/state').EditorState }) => {
          if (!dispatch) return false;

          const decorations = suggestions
            .filter((s) => s.status === 'pending' && s.anchor)
            .map((s) =>
              Decoration.inline(s.anchor!.from, s.anchor!.to, {
                class: `suggestion-highlight suggestion-highlight--${s.category}`,
                'data-suggestion-id': s.id,
              })
            );

          const decoSet = DecorationSet.create(state.doc, decorations);
          dispatch(tr.setMeta(pluginKey, decoSet));
          return true;
        },
    } as Record<string, unknown>;
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: pluginKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old) {
            const meta = tr.getMeta(pluginKey);
            if (meta !== undefined) return meta as DecorationSet;
            // Map existing decorations through document changes
            return old.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations(state) {
            return pluginKey.getState(state);
          },
        },
      }),
    ];
  },
});
