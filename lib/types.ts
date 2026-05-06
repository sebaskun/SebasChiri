export type TaskType = 'analyze' | 'rewrite' | 'refine';
export type SuggestionType = 'rewrite' | 'comment' | 'new_section' | 'format';
export type SuggestionCategory = 'clarity' | 'tone' | 'structure' | 'code' | 'grammar' | 'style';

export interface AISuggestion {
  type: SuggestionType;
  category: SuggestionCategory;
  anchor_text: string;
  reason: string;
  replacement?: string;
  section_content?: string;
  insert_after_heading?: string;
}

export interface AIRequest {
  task: TaskType;
  document: string;
  model?: string;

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
}

export interface AIResponse {
  suggestions: AISuggestion[];
}

export type AIErrorCode = 'no_key' | 'upstream_error' | 'parse_error';

export interface AIErrorResponse {
  error: string;
  code: AIErrorCode;
}
