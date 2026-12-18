'use client';

import Link from 'next/link';
import { useRef, useState, useEffect } from 'react';
import { useFormStatus } from 'react-dom';
import { furnishPet } from '../app/actions';
import { furniture, itemState, collections, appearance } from '../lib/furniture.mjs';
import PetViewer from './PetViewer';
import Mochi from './Mochi';
import { CookingJournal, Milestones } from './Progress';
import RoomDecor from './RoomDecor';
import './Cottage.css';

import FurnitureSprite, { Sprite } from './FurnitureSprite';

function Wallet({ points }) {
  return <span className="pet-wallet"><Sprite cell={8} />{points ?? '—'} pts</span>;
}

function Scene({ stage=1, name, variants, owned, preview, asset, onSelect, item, mood, greet, message }) {
  return <div className="cottage-scene" data-room={stage}>
    <RoomDecor stage={stage}/>
    <div className="sun-dust" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    {furniture.map(item => {
      const { id, name, x, y, width } = item;
      if (!owned[id] && id !== preview) return null;
      const style = { left: x + '%', top: y + '%', width: width + '%', zIndex: id === 'rug' ? 1 : Math.round(y) };
      return onSelect
        ? <button key={id} className={'furnishing piece-' + id} style={style} aria-label={'Manage ' + name} onClick={() => onSelect(item)}><FurnitureSprite piece={item} variant={variants?.[id]} /></button>
        : <span key={id} className={'furnishing piece-' + id} style={style}><FurnitureSprite piece={item} variant={variants?.[id]} /></span>;
    })}
    {asset?.model_url && onSelect ? <div className="room-model">
      <PetViewer asset={asset} embedded mood={mood} item={item} onTap={greet} />
    </div> : onSelect ? <button className="room-reader" onClick={greet} aria-label={'Say hello to ' + name}>
      <Mochi mood={mood} item={item}/>
    </button> : !asset?.model_url && <span className="room-reader"><Mochi item={item}/></span>}
    {message && <span className="room-speech" aria-hidden="true">{message}</span>}
  </div>;
}

function PetRoom({ stage, name, variants, owned, asset, companion, onSelect }) {
  const [reaction, react] = useState(null);
  const latest = companion?.latest;
  const sleeping = reaction?.mood === 'sleep';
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
    react({ mood: reaction?.mood === 'greet' ? 'excited' : 'greet', line });
  }
  return <div className="pet-room">
    <div className="room-frame">
      <Scene stage={stage} name={name} variants={variants} owned={owned} asset={asset} onSelect={onSelect} item={companion?.equipped}
        mood={reaction?.mood} message={reaction?.line} greet={greet}/>
    </div>
    <div className="pet-play">
      <p aria-live="polite" aria-atomic="true">
        {reaction?.line || (latest ? 'I loved your ' + latest + '!' : 'Tap me to say hello!')}
        {reaction?.mood === 'eat' && ' Thanks for sharing ' + latest + '!'}
      </p>
      <div className="pet-actions">
        {asset?.model_url && <button onClick={greet}>Say hello</button>}
        <button onClick={()=>react({mood:'happy',line:'More cuddles!'})}>Pet</button>
        <button onClick={()=>react(latest ? {mood:'eat',line:'Yum!'} : {mood:'excited',line:'Let’s cook together!'})}>Feed</button>
        <button aria-pressed={sleeping} onClick={()=>sleeping ? greet() : react({mood:'sleep',line:'Sweet dreams…'})}>{sleeping ? 'Wake up' : 'Nap'}</button>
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
  const saved = appearance(item, shop?.variants?.[item.id]);
  const [finish, setFinish] = useState(saved);
  const editing = Object.hasOwn(owned,item.id) && finish !== saved;
  const labels = { style: 'Save color', buy: 'Buy for ' + price + ' pts', place: 'Place in room', store: 'Put away' };
  return <dialog ref={modal} className="cottage-dialog" aria-labelledby="piece-title" onClose={close}
      onClick={event => { if (event.target === modal.current) modal.current.close(); }}>
    <div>
      <button type="button" className="cottage-close" aria-label="Close preview" onClick={() => modal.current.close()}>×</button>
      <Scene stage={stage} variants={{...shop?.variants,[item.id]:finish.id}} item={accessory} owned={{...owned,[item.id]:false}} preview={compare?null:item.id} asset={asset} />
      <div className="piece-details">
        <h2 id="piece-title">{item.name}</h2>
        <p>{action==='store'?'Owned · In room':action==='place'?'Owned · In storage':item.category}</p>
        <p>{item.description}</p>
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
  const [category,setCategory]=useState('');
  const [season,setSeason]=useState('');
  const theme=collections[season];
  const list=furniture.filter(item=>(!collection || Object.hasOwn(owned,item.id)) &&
    (!category || item.category===category) && (!theme || theme.pieces.includes(item.id)));
  function resetFilters() {
    setCollection(false);
    setCategory('');
    setSeason('');
  }
  return <section className="cottage">
    {signedIn && !shop && <p className="notice" role="alert">Couldn’t load your points or furniture. Refresh to try again.</p>}
    {shopping ? <div className="market">
      <div className="market-heading"><h1>Furniture shop</h1>{signedIn && <Wallet points={shop?.points} />}</div>
      <div className="market-tools">
        <div className="market-filters">
          <button aria-pressed={!collection && !category && !season} onClick={resetFilters}>All items</button>
          {signedIn && <button aria-pressed={collection} onClick={() => {resetFilters(); setCollection(true);}}>My furniture ({count})</button>}
        </div>
        <label>Category
          <select value={category} onChange={e=>setCategory(e.target.value)}>
            <option value="">All categories</option>
            {[...new Set(furniture.map(item=>item.category))].map(cat=><option key={cat}>{cat}</option>)}
          </select>
        </label>
        <Link href="/">Back to room</Link>
      </div>
      <section className="seasons" aria-label="Seasonal collections">
        {Object.entries(collections).map(([key,{title,pieces}])=>
          <button key={key} data-season={key} aria-pressed={season===key} onClick={()=>{
            setCategory('');
            setSeason(season===key?'':key);
          }}>
            <Sprite cell={furniture.find(piece=>piece.id===pieces[0]).sprite}/>
            <span><strong>{key}</strong>{title}
              {shop && <small>{pieces.filter(id=>Object.hasOwn(owned,id)).length} of {pieces.length} owned</small>}
            </span>
          </button>)}
      </section>
      <h2 className="goods-title">{theme?.title || (collection?'My furniture':'Cottage essentials')}</h2>
      {list.length===0 && <p className="empty">No pieces here yet. <button className="market-browse" onClick={resetFilters}>Browse furniture</button></p>}
      <ul className="goods">{list.map(item => {
        const action = itemState(shop, item.id);
        return <li key={item.id}><button onClick={() => setSelection(item)} aria-haspopup="dialog" disabled={signedIn && !shop}>
          <FurnitureSprite piece={item} variant={shop?.variants?.[item.id]} />
          <strong>{item.name}</strong>
          {action === 'place' || action === 'store'
            ? <span className="owned-piece">Owned · {action === 'store' ? 'In room' : 'In storage'}</span>
            : shop ? <><Wallet points={shop.prices[item.id]} /><small>{action === 'buy' ? 'Preview & buy' : (shop.prices[item.id] - shop.points) + ' more pts needed'}</small></> : <small>Preview</small>}
        </button></li>;
      })}</ul>
      <p className="market-help">{signedIn ? 'Earn 5 points per dish. Tap any piece to preview it in your room.' : <Link href="/account">Sign in to earn points and shop for furniture.</Link>}</p>
    </div> : <div className={'room-layout' + (expanded ? ' larger' : '')}>
      <PetRoom stage={stage} key={companion?.latest} name={name} variants={shop?.variants} owned={owned} onSelect={setSelection} asset={asset} companion={companion}/>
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
          {journey ? <Milestones journey={journey}/> : dishProgress != null && <div className="room-progress">
            <strong>{expanded ? 'Room expanded!' : 'Room expansion'}</strong>
            <progress aria-label="Different dishes for room expansion" value={dishProgress} max={3} />
            <small>{dishProgress} of 3 different dishes.{!expanded && ' Your own dishes count too!'}</small>
          </div>}
        </>}
      </aside>
      {signedIn && children}
      {journey && <CookingJournal journey={journey}/>}
    </div>}
    {selection && <ItemDialog shopping={shopping} stage={stage} accessory={companion?.equipped} item={selection} signedIn={signedIn} shop={shop} asset={asset} close={() => setSelection(null)} />}
  </section>;
}
