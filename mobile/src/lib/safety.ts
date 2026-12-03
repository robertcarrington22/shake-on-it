import { Alert, Platform } from 'react-native';
import { api } from './api';

/**
 * Report and block, the two things every piece of other people's content needs (Apple 1.2).
 * Native gets a real action sheet via Alert; the web build falls back to the browser's confirm.
 */
type Option = { text: string; destructive?: boolean; run: () => void | Promise<void> };

function choose(title: string, message: string, options: Option[]) {
  if (Platform.OS === 'web') {
    for (const o of options) if (window.confirm(`${o.text}?`)) return void o.run();
    return;
  }
  Alert.alert(title, message, [
    ...options.map((o) => ({ text: o.text, style: o.destructive ? ('destructive' as const) : ('default' as const), onPress: () => void o.run() })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}

function tell(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(`${title}. ${message}`);
  else Alert.alert(title, message);
}

function confirm(title: string, message: string, action: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title} ${message}`));
  return new Promise((done) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => done(false) },
      { text: action, style: 'destructive', onPress: () => done(true) },
    ]),
  );
}

export async function blockPerson(userId: string, name: string, after?: () => void) {
  const first = name.split(' ')[0];
  if (!(await confirm(`Block ${first}?`, `${first} won’t be able to challenge you, follow you, or see your trash talk, and you won’t see theirs. Unblock anytime in Settings.`, 'Block'))) return;
  await api.block(userId);
  after?.();
}

/** The "···" menu on someone else's comment. */
export function commentMenu(c: { id: number | string; author: { id: string; name: string } }, after?: () => void) {
  const first = c.author.name.split(' ')[0];
  choose('Trash talk', `From ${first}`, [
    {
      text: 'Report comment',
      run: async () => {
        await api.report('comment', String(c.id));
        tell('Reported', 'It’s hidden for you now, and we’ll review it within 24 hours.');
        after?.();
      },
    },
    { text: `Block ${first}`, destructive: true, run: () => blockPerson(c.author.id, c.author.name, after) },
  ]);
}

/** The "···" menu on someone's profile. */
export function personMenu(p: { id: string; name: string }, after?: () => void) {
  const first = p.name.split(' ')[0];
  choose(p.name, '', [
    {
      text: `Report ${first}`,
      run: async () => {
        await api.report('user', p.id);
        tell('Reported', 'Thanks. We’ll review it within 24 hours.');
      },
    },
    { text: `Block ${first}`, destructive: true, run: () => blockPerson(p.id, p.name, after) },
  ]);
}

/** A public bet a spectator finds objectionable. */
export async function reportBet(betId: string) {
  if (!(await confirm('Report this?', 'We’ll review it within 24 hours.', 'Report'))) return;
  await api.report('bet', betId);
  tell('Reported', 'Thanks for flagging it.');
}

/** The menu on a group chat message: report or block someone else's; delete your own (owners can delete any). */
export function messageMenu(m: { id: number; author: { id: string; name: string } | null }, opts: { mine: boolean; owner: boolean }, after?: () => void) {
  const first = m.author?.name.split(' ')[0] ?? 'them';
  const options: Option[] = [];
  if (!opts.mine && m.author) {
    options.push({
      text: 'Report message',
      run: async () => {
        await api.report('message', String(m.id));
        tell('Reported', 'It’s hidden for you now, and we’ll review it within 24 hours.');
        after?.();
      },
    });
    options.push({ text: `Block ${first}`, destructive: true, run: () => blockPerson(m.author!.id, m.author!.name, after) });
  }
  if (opts.mine || opts.owner) {
    options.push({
      text: 'Delete message', destructive: true,
      run: async () => {
        if (await confirm('Delete this message?', 'It’s gone for everyone.', 'Delete')) {
          await api.deleteGroupMessage(m.id);
          after?.();
        }
      },
    });
  }
  if (options.length) choose('Message', opts.mine ? 'Yours' : `From ${first}`, options);
}

/** The "···" on a bet you're in: report it, or block the other person (blocking declines anything they sent you). */
export function betMenu(betId: string, other: { id: string; name: string } | null, afterBlock?: () => void) {
  const options: Option[] = [{
    text: 'Report this',
    run: async () => {
      await api.report('bet', betId);
      tell('Reported', 'Thanks. We’ll review it within 24 hours.');
    },
  }];
  if (other) options.push({ text: `Block ${other.name.split(' ')[0]}`, destructive: true, run: () => blockPerson(other.id, other.name, afterBlock) });
  choose('This challenge', '', options);
}
