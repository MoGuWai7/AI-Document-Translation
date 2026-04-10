/**
 * Integration tests for POST /api/translate route handler.
 *
 * Validates the full request lifecycle — FormData parsing, file validation,
 * model allowlist enforcement, Gemini API interaction, JSON response parsing
 * (including repair fallback), output sanitization, and temp file cleanup.
 *
 * External dependencies (Gemini SDK, filesystem) are mocked at the module
 * level; all other route logic (validation, parsing, error classification)
 * runs as-is to catch real integration issues.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

/* ── External dependency mocks ─────────────────────────────── */
/* vi.mock is hoisted above imports — vi.hoisted ensures mock fns exist in time.
   Gemini SDK classes are instantiated with `new`, so mocks must use class syntax. */

const {
  mockUploadFile, mockGenerateContent, mockGetGenerativeModel,
  mockWriteFileSync, mockUnlinkSync,
} = vi.hoisted(() => {
  const _mockGenerateContent = vi.fn();
  return {
    mockUploadFile: vi.fn(),
    mockGenerateContent: _mockGenerateContent,
    mockGetGenerativeModel: vi.fn(() => ({ generateContent: _mockGenerateContent })),
    mockWriteFileSync: vi.fn(),
    mockUnlinkSync: vi.fn(),
  };
});

vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel = mockGetGenerativeModel;
  },
}));

vi.mock('@google/generative-ai/server', () => ({
  GoogleAIFileManager: class {
    uploadFile = mockUploadFile;
  },
}));

vi.mock('fs', () => ({
  writeFileSync: mockWriteFileSync,
  unlinkSync: mockUnlinkSync,
}));

/* ── Test helpers ──────────────────────────────────────────── */

/** Creates a minimal buffer that passes PDF type/size validation */
function createPdfFile(name = 'test.pdf', sizeBytes = 1024): File {
  const header = '%PDF-1.4 /Count 1 ';
  const padding = 'x'.repeat(Math.max(0, sizeBytes - header.length));
  return new File([header + padding], name, { type: 'application/pdf' });
}

/** Builds a NextRequest with optional file and model in FormData */
function buildRequest(file?: File, model?: string): NextRequest {
  const body = new FormData();
  if (file) body.append('file', file);
  if (model) body.append('model', model);
  return new NextRequest('http://localhost/api/translate', { method: 'POST', body });
}

/** Sets up Gemini mocks for a successful end-to-end translation */
function mockGeminiSuccess(pairs: Array<{ en: string; ko: string }>) {
  mockUploadFile.mockResolvedValue({
    file: { uri: 'gs://bucket/test.pdf', mimeType: 'application/pdf' },
  });
  mockGenerateContent.mockResolvedValue({
    response: { text: () => JSON.stringify(pairs) },
  });
}

/* ── Import route handler (after mocks are registered) ───── */

import { POST } from '../route';

/* ── Tests ─────────────────────────────────────────────────── */

describe('POST /api/translate', () => {
  const SAVED_ENV = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...SAVED_ENV, GEMINI_API_KEY: 'test-key' };
  });

  afterEach(() => {
    process.env = SAVED_ENV;
  });

  /* ── Request validation ──────────────────────────────── */

  describe('request validation', () => {
    it('rejects request with no file (400)', async () => {
      const res = await POST(buildRequest());
      expect(res.status).toBe(400);

      const body = await res.json();
      expect(body.error).toContain('파일');
    });

    it('rejects non-PDF file type (400)', async () => {
      const txt = new File(['plain text'], 'doc.txt', { type: 'text/plain' });
      const res = await POST(buildRequest(txt));
      expect(res.status).toBe(400);

      const body = await res.json();
      expect(body.error).toContain('PDF');
    });

    it('rejects file exceeding 10MB limit (413)', async () => {
      const oversized = createPdfFile('huge.pdf', 11 * 1024 * 1024);
      const res = await POST(buildRequest(oversized));
      expect(res.status).toBe(413);

      const body = await res.json();
      expect(body.error).toContain('크기');
    });

    it('rejects empty PDF file (400)', async () => {
      const empty = new File([], 'empty.pdf', { type: 'application/pdf' });
      const res = await POST(buildRequest(empty));
      expect(res.status).toBe(400);

      const body = await res.json();
      expect(body.error).toContain('빈 파일');
    });
  });

  /* ── Environment validation ──────────────────────────── */

  describe('environment validation', () => {
    it('returns 500 when GEMINI_API_KEY is not configured', async () => {
      delete process.env.GEMINI_API_KEY;

      const res = await POST(buildRequest(createPdfFile()));
      expect(res.status).toBe(500);

      const body = await res.json();
      expect(body.error).toContain('GEMINI_API_KEY');
    });
  });

  /* ── Model allowlist ─────────────────────────────────── */

  describe('model allowlist', () => {
    it('passes valid model to Gemini', async () => {
      mockGeminiSuccess([{ en: 'Hi', ko: '안녕' }]);

      await POST(buildRequest(createPdfFile(), 'gemini-2.5-pro'));

      // resolveModel should pass 'gemini-2.5-pro' through to getGenerativeModel
      expect(mockGetGenerativeModel).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'gemini-2.5-pro' }),
      );
    });

    it('falls back to gemini-2.5-flash for unrecognized model', async () => {
      mockGeminiSuccess([{ en: 'Hi', ko: '안녕' }]);

      await POST(buildRequest(createPdfFile(), 'gpt-4-turbo'));

      expect(mockGetGenerativeModel).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'gemini-2.5-flash' }),
      );
    });
  });

  /* ── Gemini API errors ───────────────────────────────── */

  describe('Gemini API errors', () => {
    it('returns 502 when file upload fails', async () => {
      mockUploadFile.mockRejectedValue(new Error('network timeout'));

      const res = await POST(buildRequest(createPdfFile()));
      expect(res.status).toBe(502);

      const body = await res.json();
      expect(body.error).toContain('업로드 실패');
    });

    it('returns 502 when translation generation fails', async () => {
      mockUploadFile.mockResolvedValue({
        file: { uri: 'gs://bucket/file', mimeType: 'application/pdf' },
      });
      mockGenerateContent.mockRejectedValue(new Error('model overloaded'));

      const res = await POST(buildRequest(createPdfFile()));
      expect(res.status).toBe(502);

      const body = await res.json();
      expect(body.error).toContain('번역 생성 실패');
    });

    it('classifies quota errors with specific Korean message', async () => {
      mockUploadFile.mockRejectedValue(new Error('RESOURCE_EXHAUSTED: quota limit'));

      const res = await POST(buildRequest(createPdfFile()));
      const body = await res.json();

      // classifyGeminiError should detect quota keywords
      expect(body.error).toContain('한도');
    });
  });

  /* ── Response parsing ────────────────────────────────── */

  describe('response parsing', () => {
    it('returns parsed translation pairs on success (200)', async () => {
      const pairs = [
        { en: 'Hello world', ko: '안녕하세요' },
        { en: 'Good morning', ko: '좋은 아침입니다' },
      ];
      mockGeminiSuccess(pairs);

      const res = await POST(buildRequest(createPdfFile()));
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.results).toHaveLength(2);
      expect(body.results[0]).toEqual({ en: 'Hello world', ko: '안녕하세요' });
      expect(body.results[1]).toEqual({ en: 'Good morning', ko: '좋은 아침입니다' });
    });

    it('extracts JSON from markdown code blocks', async () => {
      mockUploadFile.mockResolvedValue({
        file: { uri: 'gs://bucket/file', mimeType: 'application/pdf' },
      });
      // Gemini occasionally wraps output in ```json ... ``` despite instructions
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '```json\n[{"en":"Hello","ko":"안녕"}]\n```' },
      });

      const res = await POST(buildRequest(createPdfFile()));
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.results).toEqual([{ en: 'Hello', ko: '안녕' }]);
    });

    it('repairs broken JSON via json-repair fallback', async () => {
      mockUploadFile.mockResolvedValue({
        file: { uri: 'gs://bucket/file', mimeType: 'application/pdf' },
      });
      // Unescaped newline inside string — strict JSON.parse fails,
      // but repairJsonString should fix it
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '[{"en":"line1\nline2","ko":"줄바꿈"}]' },
      });

      const res = await POST(buildRequest(createPdfFile()));
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.results[0].en).toContain('line1');
    });

    it('returns 500 when response contains no JSON array', async () => {
      mockUploadFile.mockResolvedValue({
        file: { uri: 'gs://bucket/file', mimeType: 'application/pdf' },
      });
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'I cannot translate this document.' },
      });

      const res = await POST(buildRequest(createPdfFile()));
      expect(res.status).toBe(500);

      const body = await res.json();
      expect(body.error).toContain('파싱');
    });
  });

  /* ── Output sanitization ─────────────────────────────── */

  describe('output sanitization', () => {
    it('strips numbering/label prefixes from paragraphs', async () => {
      // Gemini sometimes adds [1], Paragraph N:, English: etc. despite instructions
      mockGeminiSuccess([
        { en: '[1] Introduction to the system', ko: '[1] 시스템 소개' },
        { en: 'Paragraph 2: Architecture overview', ko: 'Paragraph 2: 아키텍처 개요' },
      ]);

      const res = await POST(buildRequest(createPdfFile()));
      const body = await res.json();

      expect(body.results[0].en).toBe('Introduction to the system');
      expect(body.results[0].ko).toBe('시스템 소개');
      expect(body.results[1].en).toBe('Architecture overview');
    });
  });

  /* ── Temp file cleanup ───────────────────────────────── */

  describe('temp file cleanup', () => {
    it('deletes temp file after successful translation', async () => {
      mockGeminiSuccess([{ en: 'Hi', ko: '안녕' }]);

      await POST(buildRequest(createPdfFile()));

      // finally block should always call unlinkSync for the temp PDF
      expect(mockUnlinkSync).toHaveBeenCalledTimes(1);
    });

    it('deletes temp file even when Gemini fails', async () => {
      mockUploadFile.mockRejectedValue(new Error('fail'));

      await POST(buildRequest(createPdfFile()));

      // cleanup must happen regardless of success/failure
      expect(mockUnlinkSync).toHaveBeenCalledTimes(1);
    });
  });
});
