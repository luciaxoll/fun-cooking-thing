'use client';

import Link from 'next/link';
import { useRef, useState, useEffect } from 'react';
import { useFormStatus } from 'react-dom';
import { furnishPet } from '../app/actions';
import { furniture, itemState } from '../lib/furniture.mjs';
import PetViewer from './PetViewer';
import './Cottage.css';

function Sprite({ cell }) {
  return <span aria-hidden="true" className="cottage-sprite"
    style={{ backgroundPosition: (cell % 3) * 50 + '% ' + Math.floor(cell / 3) * 50 + '%' }} />;
}

function Wallet({ points }) {
  return <span className="pet-wallet"><Sprite cell={8} />{points ?? '—'} pts</span>;
}

function Scene({ name, owned, preview, asset, onSelect }) {
  const [greeting, setGreeting] = useState(0);
  const sayings = ['One more chapter…', 'I saved you a seat!', 'What’s cooking today?', 'Tea time?'];
  useEffect(() => {
    if (!greeting) return;
    const timer = setTimeout(() => setGreeting(0), 3500);
    return () => clearTimeout(timer);
  }, [greeting]);

  return <div className="cottage-scene">
    <div className="sun-dust" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    {furniture.map(item => {
      const { id, name, sprite, x, y, width } = item;
      if (!owned[id] && id !== preview) return null;
      const style = { left: x + '%', top: y + '%', width: width + '%', zIndex: id === 'rug' ? 1 : Math.round(y) };
      return onSelect
        ? <button key={id} className={'furnishing piece-' + id} style={style} aria-label={'Manage ' + name} onClick={() => onSelect(item)}><Sprite cell={sprite} /></button>
        : <span key={id} className={'furnishing piece-' + id} style={style}><Sprite cell={sprite} /></span>;
    })}
    {asset?.model_url && onSelect ? <div className="room-model"><PetViewer asset={asset} embedded /></div>
      : onSelect ? <button className="room-reader" onClick={() => setGreeting(value => value + 1)} aria-label={'Say hello to ' + name}><Sprite cell={0} /></button>
      : !asset?.model_url && <span className="room-reader"><Sprite cell={0} /></span>}
    {greeting > 0 && <span role="status" className="room-speech">{sayings[(greeting - 1) % sayings.length]}</span>}
  </div>;
}

function SubmitPiece({ label }) {
  const { pending } = useFormStatus();
  return <button className="wood-button" disabled={pending}>{pending ? 'Saving…' : label}</button>;
}

function ItemDialog({ item, shop, signedIn, asset, close }) {
  const modal = useRef(null);
  useEffect(() => { modal.current.showModal(); }, []);
  const action = itemState(shop, item.id);
  const price = shop?.prices?.[item.id];
  const owned = shop?.owned ?? {};
  const labels = { buy: 'Buy for ' + price + ' pts', place: 'Place in room', store: 'Put away' };
  return <dialog ref={modal} className="cottage-dialog" aria-labelledby="piece-title" onClose={close}
      onClick={event => { if (event.target === modal.current) modal.current.close(); }}>
    <div>
      <button type="button" className="cottage-close" aria-label="Close preview" onClick={() => modal.current.close()}>×</button>
      <Scene owned={owned} preview={item.id} asset={asset} />
      <div className="piece-details">
        <h2 id="piece-title">{item.name}</h2>
        {!signedIn ? <Link href="/account">Sign in to shop</Link> : !shop ? <p>Shop unavailable. Refresh to try again.</p> :
          action === 'locked' ? <><p>You need {price - shop.points} more points.</p><Link href="/?tab=cook">Cook a dish</Link></> :
            <form action={furnishPet}>
              <p>{action === 'buy' ? 'You’ll have ' + (shop.points - price) + ' points left.' :
                action === 'store' ? 'Keep it in your collection to use again anytime.' : 'You already own this piece. Placing it is free.'}</p>
              <input type="hidden" name="piece" value={item.id} />
              <input type="hidden" name="operation" value={action} />
              <SubmitPiece label={labels[action]} />
            </form>}
      </div>
    </div>
  </dialog>;
}

export default function Cottage({ shop, signedIn, shopping, pet, asset, portrait, dishProgress, children }) {
  const [selection, setSelection] = useState(null);
  const [collection, setCollection] = useState(false);
  const owned = shop?.owned ?? {};
  const name = pet?.name ?? 'Mochi';
  const count = Object.keys(owned).length;
  const expanded = pet?.room_level === 2;
  const list = furniture.filter(item => !collection || Object.hasOwn(owned, item.id));
  return <section className="cottage">
    {signedIn && !shop && <p className="notice" role="alert">Couldn’t load your points or furniture. Refresh to try again.</p>}
    {shopping ? <div className="market">
      <div className="market-heading"><h1>Furniture shop</h1>{signedIn && <Wallet points={shop?.points} />}</div>
      <div className="market-tools">
        <div className="market-filters">
          <button aria-pressed={!collection} onClick={() => setCollection(false)}>All items</button>
          {signedIn && <button aria-pressed={collection} onClick={() => setCollection(true)}>My furniture ({count})</button>}
        </div>
        <Link href="/">Back to room</Link>
      </div>
      {list.length === 0 && shop && <p>Your collection is empty. <button className="market-browse" onClick={() => setCollection(false)}>Browse furniture</button></p>}
      <ul className="goods">{list.map(item => {
        const action = itemState(shop, item.id);
        return <li key={item.id}><button onClick={() => setSelection(item)} aria-haspopup="dialog" disabled={signedIn && !shop}>
          <Sprite cell={item.sprite} />
          <strong>{item.name}</strong>
          {action === 'place' || action === 'store'
            ? <span className="owned-piece">{action === 'store' ? 'In room' : 'In storage'}</span>
            : shop ? <><Wallet points={shop.prices[item.id]} /><small>{action === 'buy' ? 'Preview & buy' : (shop.prices[item.id] - shop.points) + ' more pts needed'}</small></> : <small>Preview</small>}
        </button></li>;
      })}</ul>
      <p className="market-help">{signedIn ? 'Earn 5 points per dish. Tap any piece to preview it in your room.' : <Link href="/account">Sign in to earn points and shop for furniture.</Link>}</p>
    </div> : <div className={'room-layout' + (expanded ? ' larger' : '')}>
      <div className="room-frame">
        <Scene name={name} owned={owned} onSelect={setSelection} asset={asset} />
      </div>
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
          {dishProgress != null && <div className="room-progress">
            <strong>{expanded ? 'Room expanded!' : 'Room expansion'}</strong>
            <progress aria-label="Different dishes for room expansion" value={dishProgress} max={3} />
            <small>{dishProgress} of 3 different dishes.{!expanded && ' Your own dishes count too!'}</small>
          </div>}
          {children}
        </>}
      </aside>
    </div>}
    {selection && <ItemDialog item={selection} signedIn={signedIn} shop={shop} asset={asset} close={() => setSelection(null)} />}
  </section>;
}
