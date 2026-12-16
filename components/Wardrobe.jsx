'use client';

import { useActionState, useState } from 'react';
import { stylePet } from '../app/actions';
import PetViewer from './PetViewer';
import Mochi, { accessories } from './Mochi';

export default function Wardrobe({ pet, companion, portrait, asset, children }) {
  const [open,setOpen] = useState(false);
  const [item,setItem] = useState(companion?.equipped ?? '');
  const [name,setName] = useState(pet.name);
  const [status,save,pending] = useActionState(stylePet,null);
  const changed = item !== companion?.equipped || name.trim() !== pet.name;
  return <details className="pet-settings" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Customize pet</summary>
    {open && <div className="dressing-room">
      <div>
        <PetViewer asset={asset} portrait={portrait} expanded={pet.room_level === 2} item={item} />
        {asset?.model_url && <p>Wearables fit the starter capybara. Your selection stays saved when you switch models.</p>}
      </div>
      <div>
        {companion ? <form action={save} className="stack" onReset={event=>event.preventDefault()}>
          <label>Pet name<input name="pet_name" required maxLength={32} value={name} disabled={pending}
            onChange={event=>setName(event.target.value)}/></label>
          <fieldset className="wardrobe" disabled={pending}>
            <legend>Accessories</legend>
            <div className="outfits">
              {companion.items.map(({id,owned,dishes})=><label key={id}>
                <input name="accessory" type="radio" value={id} disabled={!owned}
                  checked={item===id} onChange={()=>setItem(id)} />
                <Mochi item={id}/>
                {accessories[id]}
                <small>{owned ? (item===id ? 'Selected' : 'Owned') : dishes + (dishes===1 ? ' dish' : ' dishes')}</small>
              </label>)}
            </div>
            <label className="plain-outfit"><input type="radio" name="accessory" value="" checked={!item} onChange={()=>setItem('')}/> No accessory</label>
          </fieldset>
          <small>Each of your first six dishes unlocks a free accessory. Change it anytime.</small>
          <button disabled={pending || !name.trim() || !changed}>{pending ? 'Saving…' : 'Save name and outfit'}</button>
          {status?.error ? <small role="alert">{status.error}</small> : status && !changed && <small role="status">Name and outfit saved.</small>}
        </form> : <p>Name and wardrobe settings are unavailable. Check the pet companion migration or try again.</p>}
      </div>
      <div className="appearance-settings">{children}</div>
    </div>}
  </details>;
}
