'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { discardUpload, submitDish } from '../app/dishes';
import { inspectPhoto, photoAccept } from '../lib/photos.mjs';
import { filters } from '../lib/catalog';
import { goals, levels, milestone } from '../lib/progress.mjs';
import Mochi from './Mochi';
import PetViewer from './PetViewer';
import RoomScene from './RoomScene';
import { rooms } from '../lib/rooms.mjs';
import './DishUploadForm.css';

function RoomReveal({ stage, furnishings, buddy }) {
  return <div className="room-reveal">
    {[stage-1,stage].map(level=><figure key={level}>
      <RoomScene stage={level} {...furnishings} item={buddy.item} asset={buddy.asset}/>
      <figcaption>{level===stage?'Now':'Before'}</figcaption>
    </figure>)}
    <p>{rooms[stage].feature}</p>
  </div>;
}

function Celebration({ receipt, preview, name, buddy }) {
  const dialog = useRef(null);
  const heading = useId();
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const { expanded, balance, progress, journey } = receipt;
  const room = journey && milestone(journey.rooms,journey.different);
  const level = journey && milestone(levels,journey.total);
  const levelUp = level && journey.total === level.current.needed;
  return <dialog ref={dialog} className={'dish-reward' + (expanded ? ' milestone' : '')}
    aria-labelledby={heading} onClose={() => window.location.assign('/?tab=fridge')}>
    <div className="reward-art">
      <img src={preview} alt={name} />
      <div className="reward-pet" role="img" aria-label={buddy.name + ' celebrating'}>
        {buddy.asset?.model_url ? <PetViewer asset={buddy.asset} embedded mood="celebrate" item={buddy.item}/> :
          <Mochi mood="celebrate" item={buddy.item}/>}
      </div>
      <span className="sparkles" aria-hidden="true">✦</span>
    </div>
    <h2 id={heading}>{expanded ? 'Your room grew!' : 'Nicely cooked!'}</h2>
    <p>{expanded ? room ? 'Welcome to your ' + room.current.theme + '!' : 'Three different dishes unlocked a bigger home for your pet.' : 'Your dish is on the fridge.'}</p>
    {expanded && <RoomReveal stage={room?.current.stage ?? 2} furnishings={receipt.furnishings} buddy={buddy}/>}
    <strong className="reward-points">+5 points</strong>
    <p>{balance == null ? 'Visit your pet to see your balance.' : balance + ' points to spend'}</p>
    {levelUp && <p><strong>Level {level.number} · {level.current.title}</strong></p>}
    {journey?.earned?.length > 0 && <p className="fresh-awards">
      {journey.earned.map(id => goals[id] && <span key={id}>{goals[id][2]} {goals[id][0]} ✓</span>)}
    </p>}
    {room && <div className="reward-progress">
      {room.next ? <>
        <progress aria-label="Room expansion" value={journey.different} max={room.next.needed}/>
        <span>{journey.different} of {room.next.needed} dishes · {room.next.theme}</span>
      </> : <span>All five rooms unlocked</span>}
    </div>}
    {progress != null && <div className="reward-progress">
      <progress aria-label="Room expansion" value={progress} max={3} />
      <span>{progress} of 3 dishes · {progress === 3 ? 'Room expanded' : 'Room expansion'}</span>
    </div>}
    <nav aria-label="After cooking">
      {expanded && <a href="/">Return to my pet</a>}
      <a href="/?tab=fridge">View my fridge</a>
      {!expanded && <a href="/">Return to my pet</a>}
      <a href="/?tab=cook">Add another dish</a>
    </nav>
  </dialog>;
}

export default function DishUploadForm({ buddy, recipe, recovery, canDiscard = false }) {
  const router = useRouter();
  const id = useId();
  const picker = useRef(null);
  const camera = useRef(null);
  const version = useRef(0);
  const busy = useRef(false);
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(Boolean(recovery?.discarding));
  const [receipt, setReceipt] = useState(null);
  const preview = recovery?.url || selection?.url;

  useEffect(() => () => {
    version.current++;
    if (selection) URL.revokeObjectURL(selection.url);
  }, [selection]);

  async function choose(file) {
    if (!file || busy.current) return;
    const current = ++version.current;
    setError('');
    setChecking(true);
    let url;
    try {
      const validation = await inspectPhoto(file);
      if (current !== version.current) return;
      if (validation.error) return setError(validation.error);
      url = URL.createObjectURL(file);
      const image = new Image();
      image.src = url;
      await image.decode();
      if (current !== version.current) return;
      setSelection({ file, url, id:crypto.randomUUID() });
      url = null;
    } catch {
      if (current === version.current) setError('Could not open this photo. Choose another JPEG, PNG or WebP.');
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (current === version.current) setChecking(false);
    }
  }

  function pick(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    choose(file);
  }

  async function send(event) {
    event.preventDefault();
    if (busy.current || checking || receipt) return;
    if (confirm && event.type !== 'click') return;
    if (!preview && !confirm) return setError('Choose a photo first.');
    const form = new FormData(confirm ? event.currentTarget.form : event.currentTarget);
    if (recipe) form.set('recipe', recipe.id);
    if (recovery) form.set('existingPhoto', recovery.path);
    else {
      form.set('photo', selection.file);
      form.set('submissionId', selection.id);
    }
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const result = confirm ? await discardUpload(recovery.path) : await submitDish(form);
      if (result.error) setError(result.error);
      else if (result.discarded) {
        setReceipt({discarded:true});
        router.refresh();
      } else if (result.saved) {
        setReceipt({...result, name:recipe?.title || form.get('title').trim()});
      }
    } catch {
      setError('Connection interrupted. Retry here or check your fridge.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  if (receipt?.discarded) return <p role="status">Upload discarded.</p>;
  if (receipt?.saved) return <Celebration buddy={buddy} receipt={receipt} preview={preview} name={receipt.name} />;

  return <form method="post" onSubmit={send} className="dish-upload" aria-busy={saving}>
    <fieldset disabled={saving}>
      <legend>{recipe ? 'Log this recipe' : recovery ? 'Finish your upload' : 'Your dish'}</legend>
      <div className="photo-well">
        {preview && <img className="dish-preview" src={preview} alt={recovery ? 'Unfinished dish upload' : 'Selected dish preview'} />}
        {!recovery && <>
          <input ref={picker} id={id} className="photo-picker" type="file" accept={photoAccept} onChange={pick}
            aria-label="Dish photo (required)" aria-describedby={id+'-help'} />
          <input ref={camera} hidden type="file" accept={photoAccept} capture="environment" onChange={pick} />
          <div className="photo-tools">
            <label htmlFor={id}>{preview ? 'Replace photo' : 'Choose photo'}</label>
            <button type="button" className="camera" onClick={() => camera.current.click()}>Take photo</button>
            {preview && <button type="button" onClick={() => {
              version.current++;
              setSelection(null);
              setChecking(false);
              setError('');
              picker.current.focus();
            }}>Remove photo</button>}
          </div>
          <small id={id+'-help'}>Required · JPEG, PNG or WebP · up to 5 MB</small>
        </>}
      </div>
      {recovery?.possibleCopy && !confirm && <label className="copy-warning">
        <input type="checkbox" required /> This photo matches a saved dish. I’m logging a separate meal.
      </label>}
      {!recipe && !recovery?.discarding && <>
        <label>Dish name <small>Required</small>
          <input name="title" required maxLength={120} placeholder="What did you cook?" />
        </label>
        {buddy.tagsEnabled && <details>
          <summary>Meal and cuisine <small>Optional</small></summary>
          <label>Meal type<select name="meal">
            <option value="">Choose a meal</option>
            {filters.meals.map(meal=><option key={meal}>{meal}</option>)}
          </select></label>
          <label>Dish cuisine<input name="cuisine" maxLength={60} placeholder="e.g. Thai" /></label>
          <small>These tags count toward badges and weekly challenges.</small>
        </details>}
        <details>
          <summary>Ingredients and steps <small>Optional</small></summary>
          <label>Ingredients, one per line<textarea name="ingredients" maxLength={5000} /></label>
          <label>Steps, one per line<textarea name="steps" maxLength={5000} /></label>
        </details>
      </>}
      {!recovery?.discarding && <label>Cooking notes <small>Optional</small>
        <textarea name="note" maxLength={500} rows={2} placeholder="What would you try next time?" />
      </label>}
      {error && <p className="upload-error" role="alert">{error} <a href="/?tab=fridge">View fridge</a></p>}
      {checking && <p role="status">Checking photo…</p>}
      {saving && <p role="status">{confirm ? 'Discarding…' : 'Saving your dish…'}</p>}
      {confirm ? <div className="discard-confirm">
        <p>Permanently discard this unfinished photo? This cannot be undone.</p>
        {!recovery?.discarding && <button type="button" className="secondary" onClick={() => setConfirm(false)}>Cancel</button>}
        <button type="button" className="discard-button" onClick={send}>Yes, discard photo</button>
      </div> : <>
        <button type="submit" disabled={checking}>{recipe ? 'Check in' : 'Save to fridge'}</button>
        {canDiscard && <button className="secondary" type="button" onClick={() => setConfirm(true)}>Discard upload</button>}
      </>}
    </fieldset>
  </form>;
}
