import { describe, it, expect } from 'vitest';
import { repairJsonString } from '../json-repair';

describe('repairJsonString', () => {
  it('passes valid JSON unchanged', () => {
    const valid = '[{"en":"Hello","ko":"안녕하세요"}]';
    expect(JSON.parse(repairJsonString(valid))).toEqual(JSON.parse(valid));
  });

  it('escapes bare newlines inside string values', () => {
    const broken = '[{"en":"line1\nline2","ko":"줄1"}]';
    const repaired = repairJsonString(broken);
    expect(() => JSON.parse(repaired)).not.toThrow();
    expect(JSON.parse(repaired)[0].en).toBe('line1\nline2');
  });

  it('escapes bare quotes inside string values', () => {
    const broken = '[{"en":"He said "hello" to me","ko":"인사했다"}]';
    const repaired = repairJsonString(broken);
    expect(() => JSON.parse(repaired)).not.toThrow();
  });

  it('escapes tab characters inside strings', () => {
    const broken = '[{"en":"col1\tcol2","ko":"열1"}]';
    const repaired = repairJsonString(broken);
    expect(() => JSON.parse(repaired)).not.toThrow();
  });

  it('preserves structural whitespace outside strings', () => {
    const formatted = '[\n  {\n    "en": "Hello",\n    "ko": "안녕"\n  }\n]';
    expect(JSON.parse(repairJsonString(formatted))).toEqual([{ en: 'Hello', ko: '안녕' }]);
  });

  it('handles already-escaped sequences correctly', () => {
    const valid = '[{"en":"line1\\nline2","ko":"ok"}]';
    expect(JSON.parse(repairJsonString(valid))).toEqual([{ en: 'line1\nline2', ko: 'ok' }]);
  });
});
