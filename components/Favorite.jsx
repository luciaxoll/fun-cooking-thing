'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { favoriteRecipe } from '../app/library';

export default function Favorite({ userId, id, title, liked }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState(false);
  function toggle() {
    start(async()=>{
      setError(false);
      try {
        if (await favoriteRecipe(userId,id,!liked)) router.refresh();
        else setError(true);
      } catch { setError(true); }
    });
  }
  return <div className="favorite">
    <button type="button" disabled={busy} onClick={toggle} aria-pressed={liked} aria-label={'Favorite '+title}>
      <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21C7 17 2 13 2 8a5.3 5.3 0 0 1 10-2 5.3 5.3 0 0 1 10 2c0 5-5 9-10 13Z" stroke="currentColor" strokeWidth="2" fill={liked?'currentColor':'none'}/>
      </svg>
    </button>
    {error && <small role="alert">Couldn’t save. Retry.</small>}
  </div>;
}
