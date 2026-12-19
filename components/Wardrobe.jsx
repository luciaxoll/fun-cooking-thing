'use client';

import { useActionState, useState } from 'react';
import { stylePet } from '../app/actions';
import PetViewer from './PetViewer';
import Mochi from './Mochi';
import { slots } from '../lib/outfit.mjs';

export default function Wardrobe({ pet, companion, portrait, asset, children }) {
  const [open,setOpen] = useState(false);
  const layered=Array.isArray(companion?.outfit);
  const saved=companion?.outfit ?? (companion?.equipped?[companion.equipped]:[]);
  const [item,setItem] = useState(saved);
  const [group,setGroup] = useState('Headwear');
  const options=layered ? slots[group] : Object.assign({},...Object.values(slots));
  const current=item.find(id=>Object.hasOwn(options,id));
  function choose(id) {
    const keep=item.filter(key=>!Object.hasOwn(options,key));
    setItem(id?[...keep,id]:keep);
  }
  const [name,setName] = useState(pet.name);
  const [status,save,pending] = useActionState(stylePet,null);
  const changed = item.length!==saved.length || item.some(id=>!saved.includes(id)) || name.trim() !== pet.name;
  return <details className="pet-settings" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Customize pet</summary>
    {open && <div className="dressing-room">
      <div>
        <PetViewer asset={asset} portrait={portrait} expanded={pet.room_level >= 2} item={item} />
        {asset?.model_url && <p>Wearables fit the starter capybara. Your selection stays saved when you switch models.</p>}
      </div>
      <div>
        {companion ? <form action={save} className="stack" onReset={event=>event.preventDefault()}>
          <label>Pet name<input name="pet_name" required maxLength={32} value={name} disabled={pending}
            onChange={event=>setName(event.target.value)}/></label>
          {layered && <input type="hidden" name="layered" value="1"/>}
          {item.map(id=><input key={id} type="hidden" name="accessory" value={id}/>)}
          <fieldset className="wardrobe" disabled={pending}>
            <legend>Accessories · {companion.items.filter(i=>i.owned).length} of {companion.items.length} unlocked</legend>
            {layered && <div className="wardrobe-tabs">
              {Object.entries(slots).map(([key,values])=><button key={key} type="button" aria-pressed={group===key}
                onClick={()=>setGroup(key)}>{key}{item.some(id=>Object.hasOwn(values,id)) && ' ✓'}</button>)}
            </div>}
            <div className="outfits">
              {companion.items.filter(i=>Object.hasOwn(options,i.id)).map(({id,owned,dishes})=><label key={id}>
                <input name="preview" type="radio" value={id} disabled={!owned}
                  checked={current===id} onChange={()=>choose(id)} />
                <Mochi item={id}/>
                {options[id]}
                <small>{owned ? (current===id ? 'Selected' : 'Owned') : dishes + (dishes===1 ? ' dish' : ' dishes')}</small>
              </label>)}
            </div>
            <label className="plain-outfit"><input type="radio" name="preview" value="" checked={!current} onChange={()=>choose('')}/> {layered?'No '+group.toLowerCase():'No accessory'}</label>
            {layered && <button type="button" className="secondary" disabled={!item.length} onClick={()=>setItem([])}>Clear outfit</button>}
          </fieldset>
          <small>{layered?'Wear one item from each group. Every saved dish counts toward free unlocks.':'Each of your first six dishes unlocks a free accessory.'}</small>
          <button disabled={pending || !name.trim() || !changed}>{pending ? 'Saving…' : 'Save name and outfit'}</button>
          {status?.error ? <small role="alert">{status.error}</small> : status && !changed && <small role="status">Name and outfit saved.</small>}
        </form> : <p>Name and wardrobe settings are unavailable. Check the pet companion migration or try again.</p>}
      </div>
      <div className="appearance-settings">{children}</div>
    </div>}
  </details>;
}
