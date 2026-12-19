'use client';

import Link from 'next/link';
import { useRef, useState, useEffect, useMemo } from 'react';
import { useFormStatus } from 'react-dom';
import { furnishPet } from '../app/actions';
import { itemState, appearance, replacement, slotNames, availableFurniture } from '../lib/furniture.mjs';
import { CookingJournal, Milestones } from './Progress';
import RoomScene from './RoomScene';
import { LightPicker, useLight } from './HomeLife';
import { activities } from '../lib/home-life.mjs';
import FurnitureSprite, { Sprite } from './FurnitureSprite';
import './Cottage.css';

function Wallet({ points }) {
  return <span className="pet-wallet"><Sprite cell={8} />{points ?? '—'} pts</span>;
}

function PetRoom({ paused, stage, name, variants, owned, asset, companion, onSelect }) {
  const [reaction, react] = useState(null);
  const latest = companion?.latest;
  const [activity,setActivity]=useState(null);
  const [automatic,setAutomatic]=useState(true);
  const [reduce,setReduce]=useState(true);
  const lighting=useLight();
  const [cursor,setCursor]=useState(0);
  const choices=useMemo(()=>activities(stage,owned),[stage,owned]);
  const sleeping = reaction?.mood === 'sleep';
  const idle=automatic && !reduce && !paused && !reaction && !activity;
  const next=choices[cursor%choices.length];
  function play() {
    setCursor(n=>n+1);
    react(null);
    setActivity(next);
  }
  useEffect(()=>{
    try { setAutomatic(localStorage.getItem('little-kitchen:auto-play')!=='off'); }
    catch { /* Keep the session default. */ }
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setReduce(media.matches);
    sync();
    media.addEventListener('change',sync);
    return ()=>media.removeEventListener('change',sync);
  },[]);
  useEffect(()=>{
    if(!idle) return;
    const timer=setInterval(()=>{
      if(!document.hidden) {
        setCursor(n=>n+1);
        setActivity(next);
      }
    },20000);
    return ()=>clearInterval(timer);
  },[idle,next]);
  useEffect(()=>{
    if(!activity) return;
    const timer=setTimeout(()=>setActivity(null),10000);
    return ()=>clearTimeout(timer);
  },[activity]);
  function toggleAutomatic(event) {
    const enabled=event.target.checked;
    setAutomatic(enabled);
    setActivity(null);
    try { localStorage.setItem('little-kitchen:auto-play',enabled?'on':'off'); }
    catch { /* In-memory controls still work. */ }
  }
  function interact(value) {
    setActivity(null);
    react(value);
  }
  useEffect(() => {
    if (!reaction || sleeping) return;
    const timer = setTimeout(() => react(null), 3400);
    return () => clearTimeout(timer);
  }, [reaction, sleeping]);

  function greet() {
    const lines = ['I saved you a seat!', 'Tea time?', 'What’s cooking?', 'Hello, chef!'];
    if (latest) lines.push('That was delicious!', 'Seconds, please!');
    const options = lines.filter(line => line !== reaction?.line);
    const line = options[Math.floor(Math.random() * options.length)];
    interact({ mood: reaction?.mood === 'greet' ? 'excited' : 'greet', line });
  }
  return <div className="pet-room">
    <div className="room-frame">
      <RoomScene stage={stage} name={name} variants={variants} owned={owned} asset={asset} onSelect={onSelect} item={companion?.outfit ?? companion?.equipped}
        light={lighting.light} activity={activity} mood={reaction?.mood ?? activity?.mood} message={reaction?.line} greet={greet}/>
    </div>
    <div className="home-controls">
      <LightPicker {...lighting}/>
      <button type="button" onClick={play}>{activity?'Next activity':'Play together'}</button>
      {!reduce && <label><input type="checkbox" checked={automatic} onChange={toggleAutomatic}/> Auto play</label>}
    </div>
    <div className="pet-play">
      <p aria-live="polite" aria-atomic="true">
        {reaction?.line || activity?.line || (latest ? 'I loved your ' + latest + '!' : 'Tap me to say hello!')}
        {reaction?.mood === 'eat' && ' Thanks for sharing ' + latest + '!'}
      </p>
      <div className="pet-actions">
        {asset?.model_url && <button onClick={greet}>Say hello</button>}
        <button onClick={()=>interact({mood:'happy',line:'More cuddles!'})}>Pet</button>
        <button onClick={()=>interact(latest ? {mood:'eat',line:'Yum!'} : {mood:'excited',line:'Let’s cook together!'})}>Feed</button>
        <button aria-pressed={sleeping} onClick={()=>sleeping ? greet() : interact({mood:'sleep',line:'Sweet dreams…'})}>{sleeping ? 'Wake up' : 'Nap'}</button>
      </div>
    </div>
  </div>;
}

function SubmitPiece({ label }) {
  const { pending } = useFormStatus();
  return <button className="wood-button" disabled={pending}>{pending ? 'Saving…' : label}</button>;
}

function ItemDialog({ shopping, stage, item, shop, signedIn, asset, accessory, close }) {
  const modal = useRef(null);
  const [compare,setCompare]=useState(false);
  useEffect(() => { modal.current.showModal(); }, []);
  const action = itemState(shop, item.id);
  const price = shop?.prices?.[item.id];
  const owned = shop?.owned ?? {};
  const previous = replacement(item,owned);
  const saved = appearance(item, shop?.variants?.[item.id]);
  const [finish, setFinish] = useState(saved);
  const editing = Object.hasOwn(owned,item.id) && finish !== saved;
  const labels = { style: 'Save color', buy: 'Buy for ' + price + ' pts', place: 'Place in room', store: 'Put away' };
  return <dialog ref={modal} className="cottage-dialog" aria-labelledby="piece-title" onClose={close}
      onClick={event => { if (event.target === modal.current) modal.current.close(); }}>
    <div>
      <button type="button" className="cottage-close" aria-label="Close preview" onClick={() => modal.current.close()}>×</button>
      <RoomScene stage={stage} variants={{...shop?.variants,[item.id]:finish.id}} item={accessory} owned={{...owned,[item.id]:false}} preview={compare?null:item.id} asset={asset} />
      <div className="piece-details">
        <h2 id="piece-title">{item.name}</h2>
        <p>{action==='store'?'Owned · In room':action==='place'?'Owned · In storage':'Available finishes'}</p>
        <p>{item.description}</p>
        <p className="slot-note"><b>{slotNames[item.slot]}</b>
          {previous && !editing && <span>Placing this will put {previous.name} in storage. You can swap back for free.</span>}
        </p>
        {item.variants.length > 1 && (!signedIn || shop?.variants) &&
          <fieldset className="finish-picker">
            <legend>{finish.name} · Free colors</legend>
            {item.variants.map(v => <button type="button" key={v.id} aria-label={v.name}
              title={v.name} aria-pressed={finish === v} style={{'--swatch':v.color}}
              onClick={() => { setFinish(v); setCompare(false); }}>
              {finish === v && <span aria-hidden="true">✓</span>}
            </button>)}
          </fieldset>}
        <button className="secondary compare" onClick={()=>setCompare(!compare)}>{compare?'Preview with item':'Preview without item'}</button>
        {!signedIn ? <Link href="/account">Sign in to shop</Link> : !shop ? <p>Shop unavailable. Refresh to try again.</p> :
          action === 'locked' ? <><p>You need {price - shop.points} more points.</p><Link href="/?tab=cook">Cook a dish</Link></> :
            <form action={furnishPet}>
              <p>{editing ? 'Your piece will stay where it is.' : action === 'buy' ? 'You’ll have ' + (shop.points - price) + ' points left.' :
                action === 'store' ? 'Keep it in your collection to use again anytime.' : 'You already own this piece. Placing it is free.'}</p>
              <input type="hidden" name="piece" value={item.id} />
              <input type="hidden" name="operation" value={editing ? 'style' : action} />
              <input type="hidden" name="finish" value={finish.id}/>
              {shopping && <input type="hidden" name="shop" value="1"/>}
              <SubmitPiece label={labels[editing ? 'style' : action]} />
              {editing && <button type="button" className="secondary" onClick={()=>setFinish(saved)}>Cancel</button>}
            </form>}
      </div>
    </div>
  </dialog>;
}

export default function Cottage({ shop, signedIn, shopping, pet, asset, portrait, dishProgress, companion, journey, children }) {
  const [selection, setSelection] = useState(null);
  const [collection, setCollection] = useState(false);
  const owned = shop?.owned ?? {};
  const name = pet?.name ?? 'Mochi';
  const count = Object.keys(owned).length;
  const stage = pet?.room_level ?? 1;
  const expanded = stage >= 2;
  const list=availableFurniture(shop).filter(item=>!collection || Object.hasOwn(owned,item.id));
  return <section className="cottage">
    {signedIn && !shop && <p className="notice" role="alert">Couldn’t load your points or furniture. Refresh to try again.</p>}
    {shopping ? <div className="market">
      <div className="market-heading"><h1>Furniture shop</h1>{signedIn && <Wallet points={shop?.points} />}</div>
      <div className="market-tools">
        <div className="market-filters">
          <button aria-pressed={!collection} onClick={()=>setCollection(false)}>All items</button>
          {signedIn && <button aria-pressed={collection} onClick={()=>setCollection(true)}>My furniture ({count})</button>}
        </div>
        <Link href="/">Back to room</Link>
      </div>
      {list.length===0 && <p className="empty">No pieces here yet. <button className="market-browse" onClick={()=>setCollection(false)}>Browse furniture</button></p>}
      <ul className="goods">{list.map(item => {
        const action = itemState(shop, item.id);
        return <li key={item.id}><button onClick={() => setSelection(item)} aria-haspopup="dialog" disabled={signedIn && !shop}>
          <FurnitureSprite piece={item} variant={shop?.variants?.[item.id]} />
          <strong>{item.name}</strong>
          <small>{slotNames[item.slot]}</small>
          {action === 'place' || action === 'store'
            ? <span className="owned-piece">Owned · {action === 'store' ? 'In room' : 'In storage'}</span>
            : shop ? <><Wallet points={shop.prices[item.id]} /><small>{action === 'buy' ? 'Preview & buy' : (shop.prices[item.id] - shop.points) + ' more pts needed'}</small></> : <small>Preview</small>}
        </button></li>;
      })}</ul>
      <p className="market-help">{signedIn ? 'Earn 5 points per dish. Tap any piece to preview it in your room.' : <Link href="/account">Sign in to earn points and shop for furniture.</Link>}</p>
    </div> : <div className="room-layout">
      <PetRoom paused={Boolean(selection)} stage={stage} key={companion?.latest} name={name} variants={shop?.variants} owned={owned} onSelect={setSelection} asset={asset} companion={companion}/>
      <aside className="room-journal">
        <div className="room-name">
          {portrait && <img src={portrait} alt="Your pet portrait" />}
          <h1>{name}’s room</h1>
        </div>
        <div className="point-line"><Wallet points={signedIn ? shop?.points : 0}/>{(!signedIn || shop) && <span>{shop?.dishes ?? 0} {shop?.dishes === 1 ? 'dish' : 'dishes'}</span>}</div>
        <p>Cook a dish to earn <b>5 points</b> for furniture.</p>
        <Link href="/?tab=shop" className="wood-button">Furniture shop</Link>
        <Link className="cook-button" href={signedIn ? '/?tab=cook' : '/account'}>{signedIn ? 'Add a dish' : 'Sign in to play'}</Link>
        {signedIn && <>
          {journey ? <Milestones journey={journey} stage={stage} furnishings={{owned,variants:shop?.variants,item:companion?.outfit ?? companion?.equipped,asset}}/> : dishProgress != null && <div className="room-progress">
            <strong>{expanded ? 'Room expanded!' : 'Room expansion'}</strong>
            <progress aria-label="Different dishes for room expansion" value={dishProgress} max={3} />
            <small>{dishProgress} of 3 different dishes.{!expanded && ' Your own dishes count too!'}</small>
          </div>}
        </>}
      </aside>
      {signedIn && children}
      {journey && <CookingJournal journey={journey}/>}
    </div>}
    {selection && <ItemDialog shopping={shopping} stage={stage} accessory={companion?.outfit ?? companion?.equipped} item={selection} signedIn={signedIn} shop={shop} asset={asset} close={() => setSelection(null)} />}
  </section>;
}
