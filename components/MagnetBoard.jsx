'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { setMagnets } from '../app/library';
import { uuid } from '../lib/photos.mjs';
import DishMagnet from './DishMagnet';

export default function MagnetBoard({ dishes, userId, firstPage, legacy, hidden, filtered }) {
  const key = 'little-kitchen:deleted-magnets:' + userId;
  const [local, setLocal] = useState([]);
  const [showLocal, setShowLocal] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [message, setMessage] = useState('');
  const router = useRouter();

  useEffect(() => {
    let active = true;
    async function sync() {
      try {
        const raw=localStorage.getItem(key);
        const stored=JSON.parse(raw || '[]');
        const ids=Array.isArray(stored) ? stored.filter(id=>typeof id==='string' && uuid.test(id)) : [];
        if (legacy) return setLocal(ids);
        if (!ids.length) return;
        for (let i=0;i<ids.length;i+=200) {
          if (!active) return;
          if (!await setMagnets(userId,ids.slice(i,i+200),'import')) throw Error();
        }
        if (!active) return;
        if (localStorage.getItem(key)===raw) localStorage.removeItem(key);
        router.refresh();
      } catch { if (active) setSyncError(true); }
    }
    sync();
    window.addEventListener('storage',sync);
    return ()=>{active=false; window.removeEventListener('storage',sync);};
  }, [key,legacy,router,userId]);

  async function change(id,hide) {
    if (legacy) {
      const next=new Set(JSON.parse(localStorage.getItem(key) || '[]'));
      if (hide) next.add(id);
      else next.delete(id);
      localStorage.setItem(key,JSON.stringify([...next]));
      setLocal([...next]);
      setShowLocal(false);
    } else {
      if (!await setMagnets(userId,[id],hide?'hide':'restore')) throw Error();
      router.refresh();
    }
    setMessage(hide?'Magnet hidden. Find it in Hidden magnets.':'Magnet restored to the fridge.');
  }

  const showingHidden=legacy ? showLocal : hidden;
  const visible=legacy ? dishes.filter(d=>local.includes(d.id)===showingHidden) : dishes;
  return <>
    {legacy && <p>Magnet changes stay in this browser until the database update.</p>}
    {syncError && <p role="alert">Couldn’t read or sync older hidden magnets. Check browser storage and refresh.</p>}
    {message && <p role="status">{message}</p>}
    {!visible.length && <p className="empty">{filtered ? 'No matches. Try clearing the filters.' :
      showingHidden ? 'No hidden magnets here.' : 'Save a dish to pin its photo here.'}</p>}
    <ul className="magnet-grid">
      {visible.map(({ photo, ...dish }) => <DishMagnet key={dish.id} dish={dish} photo={photo} hidden={showingHidden} onChange={change} />)}
      {!showingHidden && firstPage && !filtered && <li><Link className="dish-invite" href="/?tab=cook"><span aria-hidden="true">+</span>Add a dish</Link></li>}
    </ul>
    {legacy && (showLocal || local.length>0) && <button className="trash-toggle" onClick={()=>setShowLocal(!showLocal)}>
      {showLocal?'Back to fridge':'Hidden magnets on this page'}
    </button>}
  </>;
}
