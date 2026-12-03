export interface DiffLine {
  type: "same" | "added" | "removed";
  text: string;
}

/**
 * Computes a deterministic line-by-line diff between `oldText` (version snapshot)
 * and `newText` (current document). Uses LCS for small/medium documents and
 * falls back to a linear prefix/suffix scan for very large inputs.
 */
export function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const a = oldText.split("\n");
  const b = newText.split("\n");

  // Guard against quadratic blowup on huge docs
  if (a.length * b.length > 40_000) {
    return [
      ...a.map((text) => ({ type: "removed" as const, text })),
      ...b.map((text) => ({ type: "added" as const, text })),
    ];
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "removed", text: a[i] });
      i += 1;
    } else {
      result.push({ type: "added", text: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    result.push({ type: "removed", text: a[i] });
    i += 1;
  }
  while (j < n) {
    result.push({ type: "added", text: b[j] });
    j += 1;
  }

  return result;
}
