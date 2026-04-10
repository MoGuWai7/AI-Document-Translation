import { describe, it, expect } from 'vitest';
import { resolveModel, classifyGeminiError } from '../gemini';

describe('resolveModel', () => {
  it('returns valid model as-is', () => {
    expect(resolveModel('gemini-2.5-pro')).toBe('gemini-2.5-pro');
    expect(resolveModel('gemini-2.5-flash')).toBe('gemini-2.5-flash');
    expect(resolveModel('gemini-2.5-flash-lite')).toBe('gemini-2.5-flash-lite');
  });

  it('falls back to default for invalid model', () => {
    expect(resolveModel('gpt-4')).toBe('gemini-2.5-flash');
    expect(resolveModel('')).toBe('gemini-2.5-flash');
  });

  it('falls back to default for undefined', () => {
    expect(resolveModel(undefined)).toBe('gemini-2.5-flash');
  });
});

describe('classifyGeminiError', () => {
  it('classifies API key errors', () => {
    const { error } = classifyGeminiError(new Error('Invalid API key'));
    expect(error).toContain('API 키');
  });

  it('classifies quota errors', () => {
    const { error } = classifyGeminiError(new Error('RESOURCE_EXHAUSTED'));
    expect(error).toContain('한도');
  });

  it('classifies rate limit errors', () => {
    const { error } = classifyGeminiError(new Error('429 Too Many Requests'));
    expect(error).toContain('속도 제한');
  });

  it('classifies model-not-found errors', () => {
    const { error } = classifyGeminiError(new Error('Model not found'));
    expect(error).toContain('모델');
  });

  it('classifies safety-blocked errors', () => {
    const { error } = classifyGeminiError(new Error('Content blocked by safety'));
    expect(error).toContain('안전 정책');
  });

  it('returns generic message for unknown errors', () => {
    const result = classifyGeminiError(new Error('unknown'));
    expect(result.error).toContain('오류');
    expect(result.detail).toBe('unknown');
  });

  it('handles non-Error values', () => {
    const result = classifyGeminiError('string error');
    expect(result.detail).toBe('string error');
  });
});
