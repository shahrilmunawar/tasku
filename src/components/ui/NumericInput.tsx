import React from 'react';

export interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: string;
  onValueChange: (value: string) => void;
  decimal?: boolean;
  error?: string;
  hideErrorMessage?: boolean;
  errorId?: string;
}

/**
 * Komponen input angka terkontrol berbasis string.
 * Memisahkan teks yang sedang diketik (mengizinkan string kosong "" dan edit di tengah/belakang)
 * dari nilai numerik yang divalidasi saat Simpan atau perhitungan.
 */
export const NumericInput = React.forwardRef<HTMLInputElement, NumericInputProps>(
  function NumericInput(
    {
      value,
      onValueChange,
      decimal = false,
      error,
      hideErrorMessage = false,
      errorId,
      className = '',
      id,
      ...rest
    },
    ref,
  ) {
    const resolvedErrorId = errorId ?? (id ? `${id}-error` : undefined);
    const hasError = Boolean(error);

    return (
      <div className="w-full">
        <input
          ref={ref}
          id={id}
          type="text"
          inputMode={decimal ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError && resolvedErrorId ? resolvedErrorId : undefined}
          className={`w-full bg-surface-elevated border rounded-xl text-ink placeholder:text-placeholder font-mono tabular-nums focus:outline-none focus:ring-2 transition-colors ${
            hasError
              ? 'border-danger-solid dark:border-danger-fg focus:border-danger-solid focus:ring-danger-solid/20'
              : 'border-line focus:border-primary-bg dark:focus:border-violet-dot focus:ring-violet-brand/25 dark:focus:ring-violet-dot/30'
          } ${className}`}
          {...rest}
        />
        {hasError && !hideErrorMessage && (
          <p
            id={resolvedErrorId}
            role="alert"
            className="mt-1 text-[11px] font-medium text-danger-fg"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);
