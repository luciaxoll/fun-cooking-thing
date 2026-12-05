import Link from 'next/link';
import { authenticate, signOut, updatePreferences } from '../actions';
import { filters } from '../../lib/catalog';
import { configured, database } from '../../lib/supabase';

export default async function Account({ searchParams }) {
  const { notice } = await searchParams;
  if (!configured()) return <main><h1>Connect Supabase</h1><p>Follow the setup in the repository README to enable accounts.</p><Link href="/">Back to Little Kitchen</Link></main>;
  const client = await database();
  const { data: { user } } = await client.auth.getUser();
  const { data: profile } = user ? await client.from('profiles').select('timezone,goal').eq('user_id', user.id).single() : {};
  return <main className="narrow">
    <Link href="/">← Little Kitchen</Link>
    <h1>{user ? 'Your account' : 'Welcome to Little Kitchen'}</h1>
    {notice && <p className="notice" role="status">{notice}</p>}
    {user ? <>
      <p>{user.email}</p>
      <form className="card stack" action={updatePreferences}>
        <label>Timezone <input name="timezone" defaultValue={profile?.timezone ?? 'UTC'} required placeholder="America/Los_Angeles" /></label>
        <small>Use an IANA timezone such as America/Los_Angeles. Your check-in day follows this timezone.</small>
        <label>Default recipe preference <select name="goal" defaultValue={profile?.goal ?? ''}><option value="">Any preference</option>{filters.goals.map(goal => <option key={goal}>{goal}</option>)}</select></label>
        <button>Save preferences</button>
      </form>
      <form action={signOut}><button className="secondary">Sign out</button></form>
    </> : <form action={authenticate} className="card stack">
      <label>Email <input type="email" name="email" autoComplete="email" required /></label>
      <label>Password <input type="password" name="password" autoComplete="current-password" minLength={8} required /></label>
      <div className="row"><button name="mode" value="sign-in">Sign in</button><button name="mode" value="register" className="secondary">Create account</button></div>
    </form>}
  </main>;
}
