'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { type Editor } from '@tiptap/react';
import { nanoid } from 'nanoid';
import { requestAI, AIError } from '@/lib/openrouter';
import { resolveAnchor, resolveAnchorConfident, isSuggestionStale, deduplicateSuggestions } from '@/lib/suggestions';
import type { AISuggestion, CommentAnchor, CommentSuggestion } from '@/lib/types';

const MIN_PARAGRAPH_LENGTH = 20;
const MAX_PARALLEL_SCANS = 2;
const STRUCTURAL_COOLDOWN_MS = 30_000;

function getCurrentBlockPos(editor: Editor): number {
  const { $anchor } = editor.state.selection;
  return $anchor.depth > 0 ? $anchor.before($anchor.depth) : -1;
}

function isExpectedBackgroundAIError(err: unknown): boolean {
  return err instanceof AIError && (err.code === 'no_key' || err.code === 'parse_error');
}

function extractOutline(editor: Editor): string[] {
  const headings: string[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'heading') {
      headings.push('#'.repeat(node.attrs.level) + ' ' + node.textContent);
    }
  });
  return headings;
}

function freshenAnchor(editor: Editor, suggestion: CommentSuggestion): CommentAnchor | null {
  if (!suggestion.anchor) return null;
  return resolveAnchorConfident(
    editor.state.doc,
    suggestion.anchor.originalText,
    suggestion.anchor.from
  );
}

export function useAISuggestions(editor: Editor | null, markdown: string, aiEnabled = true) {
  const [suggestions, setSuggestions] = useState<CommentSuggestion[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanningLabel, setScanningLabel] = useState<string | null>(null);
  const [activeSuggestionId, setActiveSuggestionId] = useState<string | null>(null);

  const suggestionsRef = useRef<CommentSuggestion[]>([]);
  const scannedParagraphsRef = useRef<Set<string>>(new Set());
  const prevBlockPosRef = useRef<number>(-1);
  const lastHeadingsRef = useRef<string[]>([]);
  const lastStructuralScanAt = useRef<number>(0);
  const activeScansRef = useRef(0);
  const markdownRef = useRef(markdown);
  const aiEnabledRef = useRef(aiEnabled);

  useEffect(() => { markdownRef.current = markdown; }, [markdown]);
  useEffect(() => { aiEnabledRef.current = aiEnabled; }, [aiEnabled]);
  useEffect(() => { suggestionsRef.current = suggestions; }, [suggestions]);

  useEffect(() => {
    if (aiEnabled) return;
    queueMicrotask(() => {
      setIsAnalyzing(false);
      setScanningLabel(null);
      setActiveSuggestionId(null);
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editor?.commands as any)?.setSuggestions([]);
  }, [aiEnabled, editor]);

  const pushSuggestions = useCallback(
    (next: CommentSuggestion[]) => {
      setSuggestions(next);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (editor?.commands as any)?.setSuggestions(next);
    },
    [editor]
  );

  const appendNewSuggestions = useCallback(
    (incoming: AISuggestion[], doc: ReturnType<Editor['state']['doc']['nodeAt']> extends infer T ? NonNullable<T> extends never ? never : import('@tiptap/pm/model').Node : never) => {
      const fresh = deduplicateSuggestions(incoming, suggestionsRef.current);
      const newItems = fresh.reduce<CommentSuggestion[]>((acc, s) => {
        const anchor = resolveAnchor(doc as import('@tiptap/pm/model').Node, s.anchor_text);
        if (!anchor) return acc;
        acc.push({
          id: nanoid(),
          type: s.type,
          category: s.category,
          anchor,
          title: s.title ?? '',
          reason: s.reason,
          replacement: s.replacement,
          sectionContent: s.section_content,
          status: 'pending',
          createdAt: Date.now(),
        });
        return acc;
      }, []);

      if (newItems.length > 0) {
        if (!aiEnabledRef.current) return;
        pushSuggestions([...suggestionsRef.current, ...newItems]);
      }
    },
    [pushSuggestions]
  );

  const addReviewingSuggestion = useCallback(
    (incoming: AISuggestion): boolean => {
      if (!aiEnabledRef.current) return false;
      if (!editor) return false;
      const anchor = resolveAnchor(editor.state.doc, incoming.anchor_text);
      if (!anchor) return false;
      const item: CommentSuggestion = {
        id: nanoid(),
        type: incoming.type,
        category: incoming.category,
        anchor,
        title: incoming.title ?? '',
        reason: incoming.reason,
        replacement: incoming.replacement,
        status: 'reviewing',
        createdAt: Date.now(),
      };
      pushSuggestions([...suggestionsRef.current, item]);
      return true;
    },
    [editor, pushSuggestions]
  );

  const showSuggestion = useCallback(
    (id: string) => {
      if (!aiEnabledRef.current) return;
      const next = suggestionsRef.current.map((s) =>
        s.id === id ? { ...s, status: 'reviewing' as const } : s
      );
      pushSuggestions(next);
    },
    [pushSuggestions]
  );

  const acceptSuggestion = useCallback(
    (id: string) => {
      if (!aiEnabledRef.current) return;
      const s = suggestionsRef.current.find((s) => s.id === id);
      if (!s?.anchor || !editor || s.replacement === undefined) return;

      // Re-resolve at use-time — stored positions may have drifted
      const freshAnchor = freshenAnchor(editor, s);
      if (!freshAnchor) {
        pushSuggestions(suggestionsRef.current.map((s) =>
          s.id === id ? { ...s, status: 'stale' as const } : s
        ));
        return;
      }

      editor.chain().focus()
        .deleteRange({ from: freshAnchor.from, to: freshAnchor.to })
        .insertContentAt(freshAnchor.from, s.replacement)
        .run();
      try {
        const $pos = editor.state.doc.resolve(freshAnchor.from);
        const paraText = $pos.node($pos.depth).textContent.trim();
        if (paraText) scannedParagraphsRef.current.add(paraText);
      } catch { /* ok */ }
      pushSuggestions(suggestionsRef.current.map((s) =>
        s.id === id ? { ...s, status: 'dismissed' as const } : s
      ));
      setActiveSuggestionId((cur) => (cur === id ? null : cur));
    },
    [editor, pushSuggestions]
  );

  const rejectSuggestion = useCallback(
    (id: string) => {
      if (!aiEnabledRef.current) return;
      const next = suggestionsRef.current.map((s) =>
        s.id === id ? { ...s, status: 'pending' as const } : s
      );
      pushSuggestions(next);
    },
    [pushSuggestions]
  );

  const dismissSuggestion = useCallback(
    (id: string) => {
      const next = suggestionsRef.current.map((s) =>
        s.id === id ? { ...s, status: 'dismissed' as const } : s
      );
      pushSuggestions(next);
      setActiveSuggestionId((cur) => (cur === id ? null : cur));
    },
    [pushSuggestions]
  );

  const refineSuggestion = useCallback(
    async (id: string, prompt: string) => {
      if (!aiEnabledRef.current) return;
      const s = suggestionsRef.current.find((s) => s.id === id);
      if (!s?.anchor || !editor) return;

      // Soft-freeze: pulse the highlight while refining
      pushSuggestions(suggestionsRef.current.map((s) =>
        s.id === id ? { ...s, isRefining: true } : s
      ));

      try {
        const response = await requestAI({
          task: 'refine',
          document: markdownRef.current,
          originalAnchorText: s.anchor.originalText,
          currentReplacement: s.replacement,
          refinementPrompt: prompt,
        });
        const incoming = response.suggestions[0];
        if (!aiEnabledRef.current) return;

        // Guard: suggestion may have been dismissed while the API call was in flight
        const current = suggestionsRef.current.find((s) => s.id === id);
        if (!current || current.status === 'dismissed') {
          pushSuggestions(suggestionsRef.current.map((s) =>
            s.id === id ? { ...s, isRefining: false } : s
          ));
          return;
        }

        if (!incoming || incoming.replacement === undefined) {
          pushSuggestions(suggestionsRef.current.map((s) =>
            s.id === id ? { ...s, isRefining: false, refineError: true } : s
          ));
          setTimeout(() => {
            pushSuggestions(suggestionsRef.current.map((s) =>
              s.id === id ? { ...s, refineError: false } : s
            ));
          }, 3000);
          return;
        }

        // Re-resolve anchor — document may have changed during the API call
        const freshAnchor = resolveAnchorConfident(
          editor.state.doc,
          s.anchor.originalText,
          s.anchor.from
        );
        if (!freshAnchor) {
          pushSuggestions(suggestionsRef.current.map((s) =>
            s.id === id ? { ...s, isRefining: false, status: 'stale' as const } : s
          ));
          return;
        }

        pushSuggestions(suggestionsRef.current.map((s) =>
          s.id === id
            ? {
                ...s,
                isRefining: false,
                anchor: freshAnchor,
                title: incoming.title ?? s.title,
                reason: incoming.reason,
                replacement: incoming.replacement,
                status: 'reviewing' as const,
              }
            : s
        ));
      } catch (err) {
        if (err instanceof AIError && err.code === 'no_key') {
          pushSuggestions(suggestionsRef.current.map((s) =>
            s.id === id ? { ...s, isRefining: false } : s
          ));
          return;
        }
        console.error('[refine]', err);
        pushSuggestions(suggestionsRef.current.map((s) =>
          s.id === id ? { ...s, isRefining: false, refineError: true } : s
        ));
        setTimeout(() => {
          pushSuggestions(suggestionsRef.current.map((s) =>
            s.id === id ? { ...s, refineError: false } : s
          ));
        }, 3000);
      }
    },
    [editor, pushSuggestions]
  );

  const tryAgainSuggestion = useCallback(
    (id: string) => {
      if (!aiEnabledRef.current) return;
      if (!editor) return;
      const s = suggestionsRef.current.find((s) => s.id === id);
      if (!s?.anchor) return;
      const freshAnchor = freshenAnchor(editor, s);
      if (!freshAnchor) return; // still can't find it — card stays stale
      pushSuggestions(suggestionsRef.current.map((s) =>
        s.id === id ? { ...s, anchor: freshAnchor, status: 'pending' as const } : s
      ));
    },
    [editor, pushSuggestions]
  );

  // Staleness sweep on every markdown change. Re-resolve shifted anchors before
  // marking them stale so edits elsewhere do not dismiss unrelated suggestions.
  useEffect(() => {
    if (!aiEnabled || !editor || suggestionsRef.current.length === 0) return;
    const doc = editor.state.doc;
    const isActive = (s: (typeof suggestionsRef.current)[0]) =>
      s.status === 'pending' || s.status === 'reviewing';

    let changed = false;
    const next = suggestionsRef.current.map((s) => {
      if (!isActive(s) || !s.anchor || !isSuggestionStale(doc, s)) return s;

      const freshAnchor = resolveAnchorConfident(doc, s.anchor.originalText, s.anchor.from);
      changed = true;

      return freshAnchor
        ? { ...s, anchor: freshAnchor }
        : { ...s, status: 'dismissed' as const };
    });

    if (changed) pushSuggestions(next);
  }, [markdown, aiEnabled, editor, pushSuggestions]);

  // Paragraph-on-leave + structural scan triggers
  useEffect(() => {
    if (!aiEnabled || !editor) return;

    const runParagraphScan = async (content: string, outline: string[]) => {
      if (!aiEnabledRef.current) return;
      if (activeScansRef.current >= MAX_PARALLEL_SCANS) return;
      activeScansRef.current++;
      const label = content.length > 28 ? content.slice(0, 28).trimEnd() + '…' : content;
      setScanningLabel(`Reviewing "${label}"`);
      try {
        const response = await requestAI({
          task: 'analyze',
          document: markdownRef.current,
          paragraph: content,
          outline,
        });
        if (!aiEnabledRef.current) return;
        appendNewSuggestions(response.suggestions, editor.state.doc);
      } catch (err) {
        if (isExpectedBackgroundAIError(err)) return;
        console.error('[paragraph scan]', err);
      } finally {
        activeScansRef.current--;
        if (activeScansRef.current === 0) setScanningLabel(null);
      }
    };

    const runStructuralScan = async (doc: string) => {
      if (!aiEnabledRef.current) return;
      setIsAnalyzing(true);
      setScanningLabel('Reviewing document structure');
      try {
        const response = await requestAI({ task: 'structural', document: doc });
        if (!aiEnabledRef.current) return;
        appendNewSuggestions(response.suggestions, editor.state.doc);
      } catch (err) {
        if (isExpectedBackgroundAIError(err)) return;
        console.error('[structural scan]', err);
      } finally {
        setIsAnalyzing(false);
        setScanningLabel(null);
      }
    };

    const onSelectionUpdate = () => {
      if (!editor.state.selection.empty) {
        prevBlockPosRef.current = getCurrentBlockPos(editor);
        return;
      }

      const currentBlockPos = getCurrentBlockPos(editor);

      if (prevBlockPosRef.current !== -1 && currentBlockPos !== prevBlockPosRef.current) {
        try {
          const oldNode = editor.state.doc.nodeAt(prevBlockPosRef.current);
          if (oldNode && oldNode.type.name === 'paragraph') {
            const content = oldNode.textContent.trim();
            if (content.length >= MIN_PARAGRAPH_LENGTH && !scannedParagraphsRef.current.has(content)) {
              scannedParagraphsRef.current.add(content);
              runParagraphScan(content, extractOutline(editor));
            }
          }
        } catch { /* position out of bounds after edits */ }
      }

      prevBlockPosRef.current = currentBlockPos;
    };

    const onUpdate = () => {
      const currentHeadings = extractOutline(editor);
      if (currentHeadings.length > lastHeadingsRef.current.length) {
        const now = Date.now();
        if (now - lastStructuralScanAt.current >= STRUCTURAL_COOLDOWN_MS) {
          lastStructuralScanAt.current = now;
          lastHeadingsRef.current = currentHeadings;
          runStructuralScan(markdownRef.current);
        }
      } else {
        lastHeadingsRef.current = currentHeadings;
      }
    };

    editor.on('selectionUpdate', onSelectionUpdate);
    editor.on('update', onUpdate);

    return () => {
      editor.off('selectionUpdate', onSelectionUpdate);
      editor.off('update', onUpdate);
    };
  }, [aiEnabled, editor, appendNewSuggestions]);

  return {
    suggestions: aiEnabled ? suggestions.filter(
      (s) => s.status === 'pending' || s.status === 'reviewing' || s.status === 'stale'
    ) : [],
    isAnalyzing: aiEnabled ? isAnalyzing : false,
    scanningLabel: aiEnabled ? scanningLabel : null,
    activeSuggestionId,
    setActiveSuggestionId,
    addReviewingSuggestion,
    showSuggestion,
    acceptSuggestion,
    rejectSuggestion,
    refineSuggestion,
    tryAgainSuggestion,
    dismissSuggestion,
  };
}
