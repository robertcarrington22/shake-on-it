import { Redirect } from 'expo-router';
import { useSession } from '@/state/session';

export default function Gate() {
  const { session, profile } = useSession();
  if (!session) return <Redirect href="/welcome" />;
  if (!profile) return <Redirect href="/profile" />;
  return <Redirect href="/home" />;
}
