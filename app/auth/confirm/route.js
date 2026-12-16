import { redirect } from 'next/navigation';
import { configured, database } from '../../../lib/supabase';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get('token_hash');
  if (configured() && token_hash && searchParams.get('type') === 'email') {
    const client = await database();
    const { error } = await client.auth.verifyOtp({ token_hash, type: 'email' });
    if (!error) redirect('/');
  }
  redirect('/account?notice=The+confirmation+link+is+invalid+or+expired.');
}
