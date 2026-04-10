# AI Document Translation

영어 PDF 문서를 업로드하면 Gemini API로 문단 단위 한국어 번역을 수행하고,
원문-번역 병렬 비교 화면과 Word(DOCX) 다운로드를 제공하는 내부 업무용 웹 도구입니다.

## 주요 기능

- **PDF 업로드** — 드래그 앤 드롭 / 클릭 선택 (최대 10MB)
- **Gemini 모델 선택** — Flash Lite / Flash(기본) / Pro 중 선택
- **문단 단위 번역** — 원문 순서 유지, `[{ en, ko }]` 구조 반환
- **병렬 비교 뷰** — 좌측 영문 / 우측 한국어 2컬럼 표시
- **DOCX 다운로드** — 클라이언트에서 docx 생성 후 즉시 다운로드
- **에러 분류** — API key / quota / rate limit / model / safety 별 한국어 메시지
- **운영 로그** — JSON structured log + `/api/debug` 실시간 버퍼 조회

## 기술 스택

| 영역 | 기술 |
|------|------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| AI | Google Gemini API (`@google/generative-ai`) |
| Document | docx (DOCX 생성) |
| Test | Vitest |
| Deploy | Vercel |

## 프로젝트 구조

```
app/
  api/
    translate/route.ts   # POST — PDF → Gemini 번역 → JSON 응답
    debug/route.ts       # GET  — 운영 로그 버퍼 조회
  components/
    DropZone.tsx          # 파일 드래그 앤 드롭 업로드 영역
    ProgressIndicator.tsx # 번역 진행률 표시 (4단계 시뮬레이션)
    TranslationResults.tsx# 원문/번역 병렬 비교 테이블
    ErrorAlert.tsx        # 에러 배너 (상세 정보 포함)
  hooks/
    use-document-translation.ts  # 전체 워크플로우 상태 머신 (useReducer)
  lib/
    gemini.ts             # 모델 검증, 에러 분류, 프롬프트 템플릿
    json-repair.ts        # LLM JSON 출력 복구 유틸리티
    constants.ts          # 모델 목록, 파일 크기 제한 (single source of truth)
    types.ts              # 공유 타입 정의 (TranslationPair, TranslateResponse)
    format.ts             # 파일 크기 포맷팅
    pdf.ts                # PDF 페이지 수 추정 (경량 바이너리 파싱)
    docx.ts               # DOCX 생성 (클라이언트 전용)
    logger.ts             # 개발 전용 콘솔 로거
    ops-log.ts            # 운영 로거 (JSON structured, 항상 활성)
    __tests__/            # 유닛 테스트 (format, json-repair, gemini, pdf)
  page.tsx                # 메인 페이지 (thin orchestrator)
  layout.tsx              # 루트 레이아웃
  error.tsx               # 글로벌 에러 바운더리
  loading.tsx             # 로딩 스켈레톤
middleware.ts             # 보안 헤더 (X-Content-Type-Options, X-Frame-Options)
```

## 아키텍처 요약

```
[Client]                          [Server]
                                  
page.tsx                          /api/translate (POST)
  └─ useDocumentTranslation()       ├─ FormData 파싱 + 검증
       ├─ 파일 선택/검증              ├─ 모델 allowlist 검증
       ├─ fetch('/api/translate')    ├─ Gemini File API 업로드
       ├─ 진행률 시뮬레이션           ├─ Gemini 번역 생성
       ├─ 결과 표시                   ├─ JSON 파싱 (+ repair fallback)
       └─ DOCX 생성/다운로드          └─ 구조화 응답 반환
```

- API key는 서버에서만 사용 — 클라이언트 노출 없음
- 모델 선택값은 서버에서 allowlist 검증 후 사용
- LLM JSON 파싱은 strict → repair 2단계 fallback
- 로깅은 개발용(`logger`)과 운영용(`opsLog`) 2계층 분리

## 시작하기

### 1. 의존성 설치

```bash
npm install
```

### 2. 환경 변수 설정

`.env.local` 파일을 프로젝트 루트에 생성:

```
GEMINI_API_KEY=your_gemini_api_key
```

Gemini API key는 [Google AI Studio](https://aistudio.google.com/apikey)에서 발급합니다.

### 3. 개발 서버 실행

```bash
npm run dev
```

`http://localhost:3000`에서 확인할 수 있습니다.

### 4. 빌드 및 프로덕션 실행

```bash
npm run build
npm start
```

## 테스트

```bash
npm test            # 전체 테스트 실행
npm run test:watch  # watch 모드
```

현재 테스트 대상: `formatFileSize`, `repairJsonString`, `resolveModel`, `classifyGeminiError`, `estimatePageCount`

## 배포

Vercel에 연결 후 환경 변수 `GEMINI_API_KEY`를 설정하면 자동 배포됩니다.

## 번역 결과 형식

API 응답과 내부 데이터 구조 모두 아래 형식을 따릅니다:

```json
[
  { "en": "Original English paragraph", "ko": "한국어 번역 문단" }
]
```
