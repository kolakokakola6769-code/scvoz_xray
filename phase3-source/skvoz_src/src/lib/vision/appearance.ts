/**
 * Gate appearance-cache updates so partial or noisy detections cannot replace
 * the last complete visible cutout for a selected object.
 */
export function hasUsableAppearanceMask(
  state: string,
  mask: Uint8Array,
  targetIndex: number,
  minCells = 4,
): boolean {
  if (state !== "visible" || targetIndex < 0 || minCells < 1) return false;
  const targetValue = targetIndex + 1;
  let matchedCells = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === targetValue) matchedCells++;
  }
  return matchedCells >= minCells;
}
