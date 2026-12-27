export function normalizePhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return digits.slice(2);
  }
  return digits;
}

export function formatPhoneBR(raw: string): string {
  const digits = normalizePhoneBR(raw).slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function isValidPhoneBR(raw: string): boolean {
  const digits = normalizePhoneBR(raw);
  if (digits.length !== 10 && digits.length !== 11) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  const ddd = Number(digits.slice(0, 2));
  if (!Number.isInteger(ddd) || ddd < 11 || ddd > 99) return false;
  // Celulares brasileiros (11 dígitos) começam com 9 após o DDD
  if (digits.length === 11 && digits[2] !== '9') return false;
  // Telefones fixos (10 dígitos) não começam com 0 ou 1
  if (digits.length === 10 && (digits[2] === '0' || digits[2] === '1')) return false;
  return true;
}
