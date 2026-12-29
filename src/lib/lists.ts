/** Swaps an item with the nearest item before or after it in the same group. */
export function moveWithinGroup<T extends { id: string }>(
  items: readonly T[],
  id: string,
  direction: -1 | 1,
  isSameGroup: (a: T, b: T) => boolean,
): T[] {
  const result = [...items];
  const index = result.findIndex((item) => item.id === id);
  const item = result[index];
  if (!item) return result;

  for (let i = index + direction; i >= 0 && i < result.length; i += direction) {
    const other = result[i];
    if (other && isSameGroup(item, other)) {
      result[index] = other;
      result[i] = item;
      break;
    }
  }
  return result;
}
