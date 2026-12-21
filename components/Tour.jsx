'use client';

import { useState, useEffect } from 'react';
import { KitchenIcon } from './Illustrations';
import Mochi from './Mochi';

export default function Tour({userId,name,item,first}) {
  const key='little-kitchen:tour:'+userId;
  const [index,setIndex]=useState(null);
  const steps=[
    ['pet','Meet '+name,'Tap to say hello. Choose Customize pet to dress up.'],
    ['cook','Cook something you love','In Add dish, save a photo and dish name.'],
    ['fridge','Collect five points','Each save earns 5 points and a fridge magnet.'],
    ['shop','Make the cottage yours','Preview furniture in Shop. Pieces start at 5 points.'],
    ['pet','Give '+name+' more room','Save 3 different dishes, including your own recipes.']
  ];
  useEffect(()=>{
    if (!first) return;
    try { if (!localStorage.getItem(key)) setIndex(0); }
    catch { /* The tour can still be opened manually. */ }
  },[first,key]);
  function close() {
    setIndex(null);
    try { localStorage.setItem(key,'done'); } catch { /* Storage may be disabled. */ }
  }
  if (index===null) return <div className="tour-link"><button onClick={()=>setIndex(0)}>Kitchen tour</button></div>;
  const [kind,title,copy]=steps[index];
  return <section className="tour" aria-label="Kitchen tour">
    <div className="tour-art">{kind==='pet'?<Mochi item={item}/>:<KitchenIcon kind={kind}/>}</div>
    <div aria-live="polite" aria-atomic="true">
      <small>Kitchen tour · {index+1} of {steps.length}</small>
      <h2>{title}</h2><p>{copy}</p>
    </div>
    <div className="row">
      {index>0 && <button className="secondary" onClick={()=>setIndex(index-1)}>Back</button>}
      <button onClick={()=>index===steps.length-1?close():setIndex(index+1)}>{index===steps.length-1?'Finish tour':'Next'}</button>
      <button className="skip" onClick={close}>Skip tour</button>
    </div>
  </section>;
}
