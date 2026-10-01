import { router } from 'expo-router';
import { api } from './api';

/**
 * Finish sign-in / onboarding. Someone who joined because a friend bet them should land on that bet,
 * ready to accept or pass, not on an empty home screen. Home sits underneath, so Back goes there.
 */
export async function landHome() {
  const s = await api.getSession();
  const bets = s ? await api.listBets().catch(() => []) : [];
  const waiting = bets
    .filter((b) => b.status === 'offered' && b.maker_id !== s?.userId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  router.replace('/home');
  if (waiting) setTimeout(() => router.push({ pathname: '/bet/[id]', params: { id: waiting.id } }), 60);
}
