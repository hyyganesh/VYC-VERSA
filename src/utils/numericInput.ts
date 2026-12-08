export interface NumericSanitizeOptions {
  allowDecimal?: boolean;
  allowNegative?: boolean;
}

export interface NumericParseOptions {
  min?: number;
  max?: number;
  integer?: boolean;
}

/**
 * Sanitizes an editable numeric input string without ever restoring default
 * digits ("0" or "1") or enforcing min/max bounds during keystrokes.
 * Preserves intermediate editing states such as "", "-", ".", "-.", and "0.".
 */
export function sanitizeNumericInput(
  raw: string,
  options: NumericSanitizeOptions = {}
): string {
  const { allowDecimal = true, allowNegative = true } = options;
  if (raw === '') return '';

  let cleaned = '';
  let hasDecimal = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') {
      cleaned += ch;
      continue;
    }
    if (ch === '-' && allowNegative && cleaned.length === 0) {
      cleaned += ch;
      continue;
    }
    if (ch === '.' && allowDecimal && !hasDecimal) {
      hasDecimal = true;
      cleaned += ch;
    }
  }

  return cleaned;
}

/**
 * Checks whether a string represents a complete, finite numeric value.
 */
export function isValidNumericInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return false;
  }
  return Number.isFinite(Number(trimmed));
}

/**
 * Converts and validates string-based input only when submitting or computing.
 */
export function parseNumericInput(
  raw: string,
  fallback: number,
  options: NumericParseOptions = {}
): number {
  if (!isValidNumericInput(raw)) {
    return fallback;
  }
  let num = Number(raw.trim());
  if (options.integer) {
    num = Math.trunc(num);
  }
  if (typeof options.min === 'number') {
    num = Math.max(options.min, num);
  }
  if (typeof options.max === 'number') {
    num = Math.min(options.max, num);
  }
  return num;
}
