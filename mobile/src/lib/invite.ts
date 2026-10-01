import { Platform, Share } from 'react-native';
import * as SMS from 'expo-sms';
import { toE164 } from './phone';
import type { Bet } from './types';

// Where the invite page is hosted (the static site in shake-on-it/invite-site). Set it once it's deployed.
const BASE = (process.env.EXPO_PUBLIC_INVITE_URL ?? '').replace(/\/$/, '');

/** The invite page itself, with no bet attached (for plain "join me" invites). */
export function appLink(): string | null {
  return BASE || null;
}

export function inviteLink(code: string): string | null {
  return BASE ? `${BASE}/?b=${encodeURIComponent(code)}` : null;
}

/** The text a friend receives: the bet in one line, what they're risking, and where to get the app. */
export function inviteText(b: Pick<Bet, 'terms' | 'taker_call' | 'stakes' | 'taker_stakes' | 'invite_code'>, fromName: string): string {
  const me = fromName.split(' ')[0] || 'A friend';
  const risk = b.taker_stakes ?? b.stakes;
  const money = b.taker_stakes ? `You risk ${risk} to win ${b.stakes}.` : `Loser owes ${b.stakes}.`;
  const link = inviteLink(b.invite_code);
  return `${me} bet you: “${b.terms}”. You’d have “${b.taker_call}”. ${money} ` +
    (link ? `Accept or pass: ${link}` : 'Get the Shake On It app and sign up with this number to accept or pass.');
}

/** Text it straight to their number when we can; otherwise hand it to the share sheet (iMessage, WhatsApp, DMs…). */
export async function sendInvite(phoneKey: string | null, message: string, via: 'sms' | 'share' = 'sms') {
  try {
    if (via === 'sms' && phoneKey && Platform.OS !== 'web' && (await SMS.isAvailableAsync())) {
      await SMS.sendSMSAsync([toE164(phoneKey)], message);
    } else {
      await Share.share({ message });
    }
  } catch {
    // The bet is saved either way; the text is a courtesy.
  }
}
