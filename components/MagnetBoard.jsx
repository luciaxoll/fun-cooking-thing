'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import DishMagnet from './DishMagnet';

export default function MagnetBoard({ dishes, userId, firstPage }) {
  const key = 'little-kitchen:deleted-magnets:' + userId;
  const [deleted, setDeleted] = useState([]);
  const [showDeleted, setShowDeleted] = useState(false);

  useEffect(() => {
    function sync() {
      try {
        const stored = JSON.parse(localStorage.getItem(key) || '[]');
        setDeleted(Array.isArray(stored) ? stored : []);
      } catch {
        setDeleted([]);
      }
    }
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);

  function change(id, remove) {
    const current = new Set(JSON.parse(localStorage.getItem(key) || '[]'));
    if (remove) current.add(id);
    else current.delete(id);
    const next = [...current];
    localStorage.setItem(key, JSON.stringify(next));
    setDeleted(next);
    setShowDeleted(false);
  }

  const removed = dishes.filter(dish => deleted.includes(dish.id));
  const trash = showDeleted && removed.length > 0;
  const visible = trash ? removed : dishes.filter(dish => !deleted.includes(dish.id));

  return <>
    {trash && <h3>Deleted magnets</h3>}
    <ul className="magnet-grid">
      {visible.map(({ photo, ...dish }) => <DishMagnet key={dish.id} dish={dish} photo={photo} deleted={trash} onChange={change} />)}
      {!trash && firstPage && <li><Link className="dish-invite" href="/?tab=cook"><span aria-hidden="true">+</span>Add a dish</Link></li>}
    </ul>
    {removed.length > 0 && <button className="trash-toggle" onClick={() => setShowDeleted(!trash)}>
      {trash ? 'Back to fridge' : 'Deleted magnets (' + removed.length + ')'}
    </button>}
  </>;
}
