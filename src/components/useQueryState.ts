import { useSearchParams } from 'react-router';

/** Keeps a screen's choices in the address, so going back restores them. */
export function useQueryState() {
  const [params, setParams] = useSearchParams();

  function setQuery(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) next.set(key, value);
    setParams(next, { replace: true });
  }

  /** Reads a value only if it is one of the allowed ones. */
  function oneOf<T extends string>(
    key: string,
    allowed: readonly T[],
    fallback: T,
  ): T {
    return allowed.find((value) => value === params.get(key)) ?? fallback;
  }

  function dateOr(key: string, fallback: string): string {
    const value = params.get(key) ?? '';
    const isDate =
      /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
    return isDate ? value : fallback;
  }

  return { params, setQuery, oneOf, dateOr };
}
