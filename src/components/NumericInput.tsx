import React from 'react';
import { sanitizeNumericInput } from '../utils/numericInput';

export interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value: string;
  onValueChange: (next: string) => void;
  allowDecimal?: boolean;
  allowNegative?: boolean;
}

/**
 * Controlled string-backed numeric input that guarantees empty strings ("") and
 * partial inputs ("-", ".", "0.") remain editable without snapping back to "0" or "1".
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onValueChange,
  allowDecimal = true,
  allowNegative = true,
  inputMode,
  autoComplete = 'off',
  ...rest
}) => {
  return (
    <input
      {...rest}
      type="text"
      inputMode={inputMode ?? (allowDecimal ? 'decimal' : 'numeric')}
      autoComplete={autoComplete}
      value={value}
      onChange={(e) => {
        onValueChange(sanitizeNumericInput(e.target.value, { allowDecimal, allowNegative }));
      }}
    />
  );
};
