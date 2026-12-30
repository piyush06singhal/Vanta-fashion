export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function clip(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function makeStoreId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function formatStoreTimestamp(
  value: unknown,
  options: { includeTime?: boolean } = {}
): { label: string; ms: number } {
  const { includeTime = false } = options;

  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    const d = (value as { toDate: () => Date }).toDate();
    return {
      label: includeTime
        ? d.toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }),
      ms: d.getTime(),
    };
  }

  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return { label: value, ms: Number.isNaN(parsed) ? 0 : parsed };
  }

  return { label: '', ms: 0 };
}
