const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const WHITESPACE_REGEX = /\s/;
const EXPLICIT_HTTP_PREFIX_REGEX = /^https?:\/\//i;
const SCHEME_BEFORE_AUTHORITY_REGEX = /^[^/?#]*:/;

export type UrlValidationResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

/**
 * Validasi URL lampiran/tautan eksternal secara ketat:
 * - Hanya mengizinkan protokol `http:` dan `https:`
 * - Menolak `javascript:`, `data:`, `vbscript:`, `file:`, `blob:`, `//`, dan manipulasi spasi/karakter kontrol
 * - Mengembalikan URL ternormalisasi (skema huruf kecil) atau alasan penolakan yang aman
 */
export function validateSafeAttachmentUrl(
  rawUrl: unknown,
  options: { allowImplicitHttps?: boolean } = {},
): UrlValidationResult {
  if (typeof rawUrl !== 'string') {
    return { ok: false, error: 'Tautan lampiran harus berupa teks URL yang valid.' };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Tautan lampiran tidak boleh kosong.' };
  }

  if (CONTROL_CHAR_REGEX.test(trimmed)) {
    return { ok: false, error: 'Tautan lampiran mengandung karakter kontrol yang tidak diizinkan.' };
  }

  if (WHITESPACE_REGEX.test(trimmed)) {
    return { ok: false, error: 'Tautan lampiran tidak boleh mengandung spasi atau karakter baris baru.' };
  }

  if (trimmed.startsWith('//')) {
    return { ok: false, error: 'Gunakan alamat lengkap dengan protokol https:// atau http://.' };
  }

  const hasExplicitHttpPrefix = EXPLICIT_HTTP_PREFIX_REGEX.test(trimmed);

  // Tolak skema apa pun selain http:// atau https:// (termasuk javascript:, data:, vbscript:, dll.)
  if (!hasExplicitHttpPrefix && SCHEME_BEFORE_AUTHORITY_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: 'Protokol tautan tidak diizinkan. Hanya tautan http:// atau https:// yang diperbolehkan.',
    };
  }

  let candidate = trimmed;
  if (!hasExplicitHttpPrefix) {
    if (!options.allowImplicitHttps) {
      return {
        ok: false,
        error: 'Protokol tautan wajib diawali http:// atau https://.',
      };
    }
    candidate = `https://${trimmed}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Format tautan lampiran tidak valid.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      error: 'Protokol tautan tidak diizinkan. Hanya http:// dan https:// yang diperbolehkan.',
    };
  }

  if (!parsed.hostname || parsed.hostname.length > 253) {
    return { ok: false, error: 'Nama domain pada tautan lampiran tidak valid.' };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return {
      ok: false,
      error: 'Tautan dengan kredensial tersemat (@) tidak diizinkan demi keamanan.',
    };
  }

  if (parsed.href.length > 1000) {
    return { ok: false, error: 'Panjang tautan lampiran maksimal 1000 karakter.' };
  }

  return { ok: true, url: parsed.href };
}

/**
 * Mengembalikan URL aman berprotokol http/https untuk dirender sebagai tautan `<a href>`,
 * atau `null` jika URL berpotensi berbahaya/tidak valid.
 */
export function getSafeExternalHref(rawUrl: unknown): string | null {
  const result = validateSafeAttachmentUrl(rawUrl, { allowImplicitHttps: false });
  return result.ok ? result.url : null;
}
