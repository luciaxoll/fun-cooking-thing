'use client';

import { furniture } from '../lib/furniture.mjs';
import { rooms, position } from '../lib/rooms.mjs';
import FurnitureSprite from './FurnitureSprite';
import { ActivityArt, useLight } from './HomeLife';
import { activityPosition } from '../lib/home-life.mjs';
import RoomDecor from './RoomDecor';
import PetViewer from './PetViewer';
import Mochi from './Mochi';
import './Cottage.css';

export default function RoomScene({ activity, light, stage=1, name, variants, owned={}, preview, asset, onSelect, item, mood, greet, message }) {
  const layout = rooms[stage] ?? rooms[1];
  const previewSlot = furniture.find(piece=>piece.id===preview)?.slot;
  const lighting=useLight(light);
  const petStyle = position(activityPosition(layout,activity),layout.height);
  const prop=<ActivityArt id={activity?.id}/>;
  return <div className="cottage-scene" data-room={stage} data-light={light ?? lighting.light} data-activity={activity?.id} style={{aspectRatio:'100 / '+layout.height}}>
    <RoomDecor layout={layout}/>
    <div className="sun-dust" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    {furniture.map(item => {
      const { id, name } = item;
      const slot = layout.pieces[item.slot];
      if (!slot || (item.slot===previewSlot ? id!==preview : !owned[id])) return null;
      const style = { ...position(slot,layout.height), zIndex: id === 'rug' ? 1 : activity?.slot==='table' && item.slot==='table' ? 74 : Math.round(slot[1]) };
      return onSelect
        ? <button key={id} className={'furnishing piece-' + id} style={style} aria-label={'Manage ' + name} onClick={() => onSelect(item)}><FurnitureSprite piece={item} variant={variants?.[id]} /></button>
        : <span key={id} className={'furnishing piece-' + id} style={style}><FurnitureSprite piece={item} variant={variants?.[id]} /></span>;
    })}
    {asset?.model_url ? <div className="room-model" style={petStyle}>
      <PetViewer asset={asset} embedded mood={mood} item={item} onTap={greet} />{prop}
    </div> : onSelect ? <button className="room-reader" style={petStyle} onClick={greet} aria-label={'Say hello to ' + name}>
      <Mochi mood={mood} item={item}/>{prop}
    </button> : <span className="room-reader" style={petStyle}><Mochi item={item}/></span>}
    <div className="room-light" aria-hidden="true"/>
    {message && <span className="room-speech" style={{left:petStyle.left,bottom:(100-100*(layout.pet[1]-layout.pet[2]/2)/layout.height)+'%'}} aria-hidden="true">{message}</span>}
  </div>;
}
