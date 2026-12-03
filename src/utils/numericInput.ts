export interface NumericValidationOptions {
  label: string;
  min: number;
  max: number;
  integer?: boolean;
  decimalPlaces?: number;
}

export type NumericValidationResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

const STRICT_NUMERIC_PATTERN = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

/**
 * Mengonversi nilai angka awal menjadi string input secara aman
 * tanpa memaksa angka default saat nilai kosong.
 */
export function toNumericInputString(value: number | null | undefined, fallback = ''): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return String(value);
}

/**
 * Normalisasi teks input angka saat validasi (misalnya koma desimal -> titik),
 * TANPA memodifikasi state ketikan pengguna saat mengetik.
 */
export function normalizeNumericText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Dukung pemisah desimal koma (mis. 3,75) jika tidak ada titik
  if (trimmed.includes(',') && !trimmed.includes('.')) {
    return trimmed.replace(',', '.');
  }
  return trimmed;
}

/**
 * Validasi string input numerik secara ketat pada saat Simpan / hitung:
 * - Menolak string kosong ("") alih-alih mengubahnya menjadi 0 atau 1
 * - Menolak karakter non-angka
 * - Memeriksa bilangan bulat bila integer = true
 * - Memeriksa batas minimum dan maksimum
 */
export function validateNumericInput(
  raw: string,
  options: NumericValidationOptions,
): NumericValidationResult {
  const normalized = normalizeNumericText(raw);

  if (normalized === '') {
    return { ok: false, error: `${options.label} tidak boleh kosong.` };
  }

  if (!STRICT_NUMERIC_PATTERN.test(normalized)) {
    return { ok: false, error: `${options.label} harus berupa angka yang valid.` };
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: `${options.label} harus berupa angka yang valid.` };
  }

  if (options.integer && !Number.isInteger(parsed)) {
    return { ok: false, error: `${options.label} harus berupa bilangan bulat.` };
  }

  if (parsed < options.min) {
    return {
      ok: false,
      error: `${options.label} minimal ${options.integer ? options.min : options.min.toFixed(2)}.`,
    };
  }

  if (parsed > options.max) {
    return {
      ok: false,
      error: `${options.label} maksimal ${options.integer ? options.max : options.max.toFixed(2)}.`,
    };
  }

  const finalValue =
    typeof options.decimalPlaces === 'number'
      ? Number(parsed.toFixed(options.decimalPlaces))
      : parsed;

  return { ok: true, value: finalValue };
}

export function validateCurrentSemester(raw: string): NumericValidationResult {
  return validateNumericInput(raw, {
    label: 'Semester aktif',
    min: 1,
    max: 14,
    integer: true,
  });
}

export function validateTargetGpa(raw: string): NumericValidationResult {
  return validateNumericInput(raw, {
    label: 'Target IPK',
    min: 0,
    max: 4,
    integer: false,
    decimalPlaces: 2,
  });
}

export function validateCourseSks(raw: string): NumericValidationResult {
  return validateNumericInput(raw, {
    label: 'Jumlah SKS',
    min: 1,
    max: 12,
    integer: true,
  });
}

export function validateSimulatedSemesterSks(raw: string): NumericValidationResult {
  return validateNumericInput(raw, {
    label: 'SKS semester depan',
    min: 1,
    max: 30,
    integer: true,
  });
}
