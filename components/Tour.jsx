'use client';

import { useState, useEffect } from 'react';
import { KitchenIcon } from './Illustrations';
import Mochi from './Mochi';

export default function Tour({userId,name,item,first}) {
  const key='little-kitchen:tour:'+userId;
  const [index,setIndex]=useState(null);
  const steps=[
    ['pet','Meet '+name,'Tap your capybara for a greeting. Open Customize pet to choose a name and outfit.'],
    ['cook','Cook something you love','Open Add dish, take a photo or choose one, name your dish and save it to the fridge.'],
    ['fridge','Collect five points','Every saved dish earns five points. Open a fridge magnet to revisit your meal.'],
    ['shop','Make the cottage yours','Preview furniture in Shop. Your first five points can buy a Daisy rug or Mushroom lamp.'],
    ['pet','Give '+name+' more room','Cook three different dishes for your first expansion. Your own recipes count too.']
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
