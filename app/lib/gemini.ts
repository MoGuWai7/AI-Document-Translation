/**
 * Gemini API utilities — model resolution, error classification, and prompt template.
 * Isolated from the route handler to keep the API layer thin and each concern testable.
 */

import type { AllowedModel } from './constants';
import type { TranslateResponse } from './types';
import { ALLOWED_MODELS, DEFAULT_MODEL } from './constants';

/** Validates the requested model against the allowlist, falling back to default */
export function resolveModel(requested: string | undefined): AllowedModel {
  return ALLOWED_MODELS.includes(requested as AllowedModel)
    ? (requested as AllowedModel)
    : DEFAULT_MODEL;
}

/** Maps Gemini API errors to user-friendly Korean messages */
export function classifyGeminiError(err: unknown): Pick<TranslateResponse, 'error' | 'detail'> {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes('api_key') || lower.includes('api key') || lower.includes('invalid key') || lower.includes('unauthorized')) {
    return { error: 'API 키가 유효하지 않습니다. GEMINI_API_KEY를 확인해 주세요.', detail: msg };
  }
  if (lower.includes('quota') || lower.includes('resource_exhausted') || lower.includes('billing')) {
    return { error: '사용량 한도(Quota)를 초과했습니다. Gemini 콘솔에서 사용량을 확인해 주세요.', detail: msg };
  }
  if (lower.includes('rate') || lower.includes('too many requests') || lower.includes('429')) {
    return { error: '요청 속도 제한(Rate Limit)에 걸렸습니다. 잠시 후 다시 시도해 주세요.', detail: msg };
  }
  if (lower.includes('model') && (lower.includes('not found') || lower.includes('unsupported') || lower.includes('does not exist'))) {
    return { error: '선택한 모델을 사용할 수 없습니다. 다른 모델을 선택해 주세요.', detail: msg };
  }
  if (lower.includes('safety') || lower.includes('blocked') || lower.includes('harm')) {
    return { error: '콘텐츠 안전 정책으로 인해 번역이 차단되었습니다.', detail: msg };
  }

  return { error: '번역 처리 중 오류가 발생했습니다.', detail: msg };
}

/** Paragraph-level EN→KO translation prompt for Gemini */
export const TRANSLATION_PROMPT = `이 PDF 문서의 영어 내용을 문단 단위로 읽고 한국어로 번역해줘.

누락 금지 규칙 (최우선):
- PDF 첫 줄부터 마지막 줄까지 문서에 존재하는 모든 문단을 빠짐없이 포함해야 한다
- 첫 번째 문단은 반드시 결과의 첫 번째 항목이어야 한다. 절대 생략하지 마
- 대괄호로 묶인 짧은 문장 (예: [Test Material: Optimized for Paragraph Tracking]) 도 실제 문서에 있으면 반드시 포함해야 한다
- 제목, 헤더, 짧은 문장, 메타처럼 보이는 문구라도 문서에 있으면 모두 포함해야 한다
- "불필요하다", "추적용 문구다", "메타 정보다" 같은 이유로 임의로 제외하지 마
- 문서에 보이는 순서를 그대로 유지해야 한다

출력 규칙:
- 반드시 문단 단위로 출력
- 각 문단은 영어 원문(en) + 한국어 번역(ko) 쌍으로 구성
- 문단 순서는 원문과 동일하게 유지
- 원문은 임의로 수정하지 말고 그대로 유지
- 번역은 자연스럽고 읽기 좋은 한국어로 해줘

제거 금지:
- 각 문단 앞에 [1], [2], English, Korean, 원문, 번역, Paragraph 같은 라벨/번호를 붙이지 마
- 설명, 요약, 해설, 머리말, 꼬리말을 넣지 마
- 오직 JSON 배열만 반환해

반환 형식:
[
  { "en": "영어 원문 문단", "ko": "한국어 번역 문단" }
]

마크다운 없이, 설명 없이, 오직 JSON 배열만 반환해.`;
