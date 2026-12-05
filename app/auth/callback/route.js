import { NextResponse } from 'next/server';
import { configured, database } from '../../../lib/supabase';

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  if (code && configured()) {
    const client = await database();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/', url));
  }

  const account = new URL('/account', url);
  account.searchParams.set('notice', 'Could not finish signing in. If your email is confirmed, sign in with your password. Otherwise, open the link in the browser where you signed up.');
  return NextResponse.redirect(account);
}
