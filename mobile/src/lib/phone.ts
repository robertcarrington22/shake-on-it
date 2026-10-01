import { AsYouType, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

export const DEFAULT_COUNTRY: CountryCode = 'US';

/** Any typed or stored number -> E.164 digits without "+", or null if it isn't a real number. */
export function toKey(raw: string, country: CountryCode = DEFAULT_COUNTRY): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const p = parsePhoneNumberFromString(trimmed.startsWith('+') ? trimmed : trimmed, country);
  if (!p || !p.isValid()) return null;
  return p.number.replace(/\D/g, '');
}

export function toE164(key: string) {
  return '+' + key;
}

/** Pretty display for a stored key: (212) 555-0182 for US, international format otherwise. */
export function pretty(key: string): string {
  const p = parsePhoneNumberFromString('+' + key);
  if (!p) return '+' + key;
  return p.country === DEFAULT_COUNTRY ? p.formatNational() : p.formatInternational();
}

export function typeAhead(input: string): string {
  return new AsYouType(DEFAULT_COUNTRY).input(input);
}
