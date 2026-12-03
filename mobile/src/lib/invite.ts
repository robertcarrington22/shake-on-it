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

/** Privacy policy and terms live on the invite site too (Apple needs both linked from the app). */
export function legalLink(page: 'privacy' | 'terms'): string {
  return `${BASE || 'https://shake-on-it.shake-on-it.workers.dev'}/${page}/`;
}

export function inviteLink(code: string): string | null {
  return BASE ? `${BASE}/?b=${encodeURIComponent(code)}` : null;
}

/** The text a friend receives. It only says a bet is waiting; the bet itself stays behind the link. */
export function inviteText(b: Pick<Bet, 'invite_code'>, fromName: string): string {
  const me = fromName.split(' ')[0] || 'A friend';
  const link = inviteLink(b.invite_code);
  return link
    ? `${me} challenged you on Shake On It. See it, then shake on it or pass: ${link}`
    : `${me} challenged you on Shake On It. Get the app and sign up with this number to see it.`;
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

/** The text a friend who isn't on the app gets when you add them to a group. */
export function groupInviteText(groupName: string, fromName: string): string {
  const me = fromName.split(' ')[0] || 'A friend';
  return `${me} added you to “${groupName}” on Shake On It, where your group keeps its challenges. ` +
    (BASE ? `Get the app and sign up with this number: ${BASE}` : 'Get the app and sign up with this number to join.');
}

/** A group's invite link: the web page shows the group and how to join with its code. */
export function groupLink(code: string): string {
  return `${BASE || 'https://shake-on-it.shake-on-it.workers.dev'}/g/?c=${encodeURIComponent(code)}`;
}
