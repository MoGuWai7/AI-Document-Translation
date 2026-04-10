/**
 * Application-wide constants.
 * MODEL_OPTIONS drives both the client-side select UI and server-side allowlist,
 * ensuring the two can never fall out of sync.
 */

/** Maximum upload size in megabytes — covers most English reports and papers */
export const MAX_PDF_SIZE_MB = 10;

/** Maximum upload size in bytes — used for File.size comparisons */
export const MAX_PDF_SIZE_BYTES = MAX_PDF_SIZE_MB * 1024 * 1024;

/** Model options — single source of truth for UI select and server allowlist */
export const MODEL_OPTIONS = [
  { id: 'gemini-2.5-flash-lite', label: '2.5 Flash Lite — 가장 빠름 · 저비용' },
  { id: 'gemini-2.5-flash',      label: '2.5 Flash — 권장 · 속도/정확도 균형' },
  { id: 'gemini-2.5-pro',        label: '2.5 Pro — 최고 정확도 · 느림' },
] as const;

export type AllowedModel = (typeof MODEL_OPTIONS)[number]['id'];

export const ALLOWED_MODELS: readonly AllowedModel[] = MODEL_OPTIONS.map(m => m.id);

/** Fallback when the client sends an unrecognized model value */
export const DEFAULT_MODEL: AllowedModel = 'gemini-2.5-flash';
