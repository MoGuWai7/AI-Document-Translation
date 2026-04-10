import { describe, it, expect } from 'vitest';
import { estimatePageCount } from '../pdf';

describe('estimatePageCount', () => {
  it('extracts page count from /Count field', () => {
    expect(estimatePageCount(Buffer.from('/Count 5'))).toBe(5);
  });

  it('returns the maximum when multiple /Count fields exist', () => {
    expect(estimatePageCount(Buffer.from('/Count 3 /Count 7 /Count 2'))).toBe(7);
  });

  it('returns null when no /Count field exists', () => {
    expect(estimatePageCount(Buffer.from('no count here'))).toBeNull();
  });

  it('returns null for empty buffer', () => {
    expect(estimatePageCount(Buffer.from(''))).toBeNull();
  });
});
