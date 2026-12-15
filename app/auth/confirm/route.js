import { NextResponse } from 'next/server';
import { database } from '../../../lib/supabase';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get('token_hash');
  if (token_hash && searchParams.get('type') === 'email') {
    const client = await database();
    const { error } = await client.auth.verifyOtp({ token_hash, type: 'email' });
    if (!error) return NextResponse.redirect(new URL('/', request.url));
  }
  return NextResponse.redirect(new URL('/account?notice=The+confirmation+link+is+invalid+or+expired.', request.url));
}
