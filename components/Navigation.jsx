'use client';

import Link, { useLinkStatus } from 'next/link';
import { KitchenIcon } from './Illustrations';

function Tab({id,label}) {
  const {pending}=useLinkStatus();
  return <span className="tab-label" aria-busy={pending}>
    <KitchenIcon kind={id}/>{label}
    {pending && <span className="tab-loading" role="status">Opening {label}…</span>}
  </span>;
}

export default function Navigation({active}) {
  return <nav className="bottom-tabs" aria-label="Little Kitchen tabs">
    {Object.entries({pet:'Pet',fridge:'Fridge',cook:'Add dish',shop:'Shop'}).map(([id,label]) =>
      <Link key={id} href={id==='pet'?'/':'/?tab='+id} aria-current={active===id?'page':undefined}>
        <Tab id={id} label={label}/>
      </Link>)}
  </nav>;
}
