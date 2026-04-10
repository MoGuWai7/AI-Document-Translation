/**
 * Lightweight PDF inspection without a full parser dependency.
 * Extracts metadata directly from the raw binary structure,
 * keeping the server bundle small and deployment fast.
 */

/** Estimates PDF page count by scanning raw binary for /Count entries */
export function estimatePageCount(buf: Buffer): number | null {
  try {
    const text = buf.toString('latin1');
    const counts = [...text.matchAll(/\/Count\s+(\d+)/g)].map(m => parseInt(m[1], 10));
    return counts.length > 0 ? Math.max(...counts) : null;
  } catch {
    return null;
  }
}
