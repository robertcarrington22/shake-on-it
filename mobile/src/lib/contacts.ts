import { Platform } from 'react-native';
import * as Contacts from 'expo-contacts';
import { Contact, ContactField, ContactsSortOrder } from 'expo-contacts';
import { toKey } from './phone';
import { DEMO_CONTACTS } from './demo';

export type BookEntry = { phone: string; name: string; image: string | null };
export type ContactAccess = 'granted' | 'limited' | 'denied' | 'undetermined' | 'unsupported';

const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

export async function contactAccess(ask: boolean): Promise<ContactAccess> {
  if (Platform.OS === 'web') return DEMO ? 'granted' : 'unsupported';
  const r = ask ? await Contacts.requestPermissionsAsync() : await Contacts.getPermissionsAsync();
  if (r.status === 'granted') return (r as { accessPrivileges?: string }).accessPrivileges === 'limited' ? 'limited' : 'granted';
  return r.status === 'denied' ? 'denied' : 'undetermined';
}

/** Address book as phone key -> best name. One entry per number. */
export async function readBook(): Promise<BookEntry[]> {
  if (Platform.OS === 'web') {
    return DEMO ? DEMO_CONTACTS.map((c) => ({ phone: toKey(c.phone)!, name: c.name, image: null })) : [];
  }
  const fields = [ContactField.FULL_NAME, ContactField.GIVEN_NAME, ContactField.FAMILY_NAME, ContactField.PHONES, ContactField.THUMBNAIL] as const;
  const all = await Contact.getAllDetails(fields, { sortOrder: ContactsSortOrder.GivenName });
  const seen = new Map<string, BookEntry>();
  for (const c of all) {
    const name = (c.fullName || [c.givenName, c.familyName].filter(Boolean).join(' ')).trim();
    if (!name) continue;
    for (const p of c.phones ?? []) {
      const key = toKey(p.number ?? '');
      if (key && !seen.has(key)) seen.set(key, { phone: key, name, image: c.thumbnail ?? null });
    }
  }
  return [...seen.values()];
}
