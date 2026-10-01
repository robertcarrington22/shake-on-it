import { Linking } from 'react-native';

/** "$50", "$12.50 and a beer" -> 50 / 12.5. Non-cash stakes return null. */
export function cashAmount(stakes: string): number | null {
  const m = stakes.match(/\$\s?(\d{1,5}(?:\.\d{1,2})?)/);
  return m ? Number(m[1]) : null;
}

export function cleanHandle(raw: string): string {
  return raw.trim().replace(/^@/, '');
}
export const validHandle = (h: string) => /^[A-Za-z0-9_-]{5,30}$/.test(cleanHandle(h));

/**
 * Open Venmo with the payment filled in: recipient, amount (when the stake is cash), and the bet as the note.
 * Venmo has no public API for person-to-person payments, so the payer still taps Pay inside Venmo.
 * Tries the app first, then the web link (which also hands off to the app on most phones).
 */
export async function openVenmo({ handle, amount, note }: { handle: string; amount: number | null; note: string }) {
  const h = encodeURIComponent(cleanHandle(handle));
  const n = encodeURIComponent(note.slice(0, 280));
  const amt = amount ? `&amount=${amount.toFixed(2)}` : '';
  const app = `venmo://paycharge?txn=pay&recipients=${h}${amt}&note=${n}`;
  const web = `https://venmo.com/${h}?txn=pay${amt}&note=${n}`;
  try {
    await Linking.openURL(app);
  } catch {
    await Linking.openURL(web);
  }
}
