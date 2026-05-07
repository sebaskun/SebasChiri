export type TaskType = 'analyze' | 'rewrite' | 'refine' | 'structural';
export type SuggestionType = 'rewrite' | 'comment' | 'new_section' | 'format';
export type SuggestionCategory = 'clarity' | 'tone' | 'structure' | 'code' | 'grammar' | 'style';

export interface AISuggestion {
  type: SuggestionType;
  category: SuggestionCategory;
  anchor_text: string;
  title?: string;
  reason: string;
  replacement?: string;
  section_content?: string;
  insert_after_heading?: string;
}

export interface AIRequest {
  task: TaskType;
  document: string;
  model?: string;

  // For paragraph scan
  paragraph?: string;
  outline?: string[];

  // For 'rewrite'
  selection?: {
    text: string;
    contextBefore: string;
    contextAfter: string;
  };
  instruction?: string;

  // For 'refine'
  priorSuggestion?: string;
  refinementPrompt?: string;
  originalAnchorText?: string;
  currentReplacement?: string;
}

export interface AIResponse {
  suggestions: AISuggestion[];
}

export type AIErrorCode = 'no_key' | 'upstream_error' | 'parse_error';

export interface AIErrorResponse {
  error: string;
  code: AIErrorCode;
}

export interface CommentAnchor {
  from: number;
  to: number;
  originalText: string;
}

export interface CommentSuggestion {
  id: string;
  type: SuggestionType;
  category: SuggestionCategory;
  anchor: CommentAnchor | null;
  title: string;
  reason: string;
  replacement?: string;
  sectionContent?: string;
  status: 'pending' | 'reviewing' | 'stale' | 'dismissed';
  isRefining?: boolean;
  refineError?: boolean;
  createdAt: number;
}
