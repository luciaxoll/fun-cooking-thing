'use client';

import { useId, useRef, useState } from 'react';

function dateLabel(day) {
  return new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'
  });
}

export default function DishMagnet({ dish, photo, deleted, onChange }) {
  const dialog = useRef(null);
  const heading = useId();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { recipe_title: title, cooked_on: day, ingredients, steps, note } = dish;
  const date = <time dateTime={day}>{dateLabel(day)}</time>;

  async function change() {
    setBusy(true);
    try {
      await onChange(dish.id, !deleted);
      dialog.current?.close();
    } catch {
      setError('Could not update this magnet. Refresh and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <li>
    <button className="photo-magnet" aria-haspopup="dialog" onClick={() => {
      setConfirming(false);
      setError('');
      dialog.current.showModal();
    }}>
      {photo ? <img loading="lazy" src={photo} alt="" /> : <span className="no-photo">Photo unavailable</span>}
      <strong>{title}</strong>
      {date}
    </button>
    <dialog className="dish-dialog" ref={dialog} aria-labelledby={heading}
      onClick={e => { if (e.target === dialog.current && !busy) dialog.current.close(); }}>
      <div className="dish-sheet">
        <button className="dish-close" aria-label="Close dish details" onClick={() => dialog.current.close()}>×</button>
        <h2 id={heading}>{title}</h2>
        {date}
        {photo ? <img src={photo} alt={'Your ' + title} /> : <p>Photo unavailable. Refresh to try again.</p>}
        {!!ingredients?.length && <><h3>Ingredients</h3><ul>{ingredients.map((item, i) => <li key={i}>{item}</li>)}</ul></>}
        {!!steps?.length && <><h3>Steps</h3><ol>{steps.map((step, i) => <li key={i}>{step}</li>)}</ol></>}
        {note && <><h3>Cooking notes</h3><p className="dish-note">{note}</p></>}
        {!ingredients?.length && !steps?.length && !note && <p className="muted">No recipe or cooking notes were saved with this photo.</p>}
        <div className="dish-controls">
          {deleted ? <button disabled={busy} onClick={change}>Restore magnet</button> :
            confirming ? <>
              <p role="alert"><strong>Delete this magnet?</strong> This removes it only in this browser. You can restore it from Deleted magnets. Your photo, check-in and rewards will stay saved.</p>
              <div className="row">
                <button type="button" className="secondary" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
                <button className="confirm-delete" disabled={busy} onClick={change}>Yes, delete magnet</button>
              </div>
            </> : <button className="delete-link" onClick={() => setConfirming(true)}>
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round">
                <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>
              </svg>Delete magnet
            </button>}
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
    </dialog>
  </li>;
}
