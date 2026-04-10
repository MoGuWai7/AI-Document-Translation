/**
 * Shared type contracts between client and server.
 * Keeping these co-located ensures the API request/response shapes
 * stay in sync without runtime validation overhead.
 */

/** Bilingual paragraph pair returned by the Gemini translation API */
export interface TranslationPair {
  en: string;
  ko: string;
}

/** Page-level processing status */
export type TranslationStatus = 'idle' | 'loading' | 'done' | 'error';

/** POST /api/translate response contract */
export interface TranslateResponse {
  results?: TranslationPair[];
  error?: string;
  detail?: string;
}
