import Link from 'next/link';
import FridgeDoor from './FridgeDoor';
import MagnetBoard from './MagnetBoard';
import { pageSize } from '../lib/library';

export default function Journal({entries,options,userId,photos}) {
  const {day_filter:day,cuisine,term,hidden_only:hidden}=options;
  const {legacy,error,page,hiddenCount,total}=entries;
  const filtered=!legacy && Boolean(day || cuisine || term);
  const link = n=>{
    const q=new URLSearchParams({tab:'fridge',journal:n});
    if (hidden) q.set('hidden','1');
    if (term) q.set('dish',term);
    if (day) q.set('day',day);
    if (cuisine) q.set('cuisine',cuisine);
    return '/?'+q+'#journal';
  };
  const pages=legacy ? null : Math.ceil(total/pageSize);
  const more=legacy ? entries.data?.length>pageSize : page<pages;
  const synced=userId && !legacy && !error;
  return <>
    {synced && <section className="journal-tools card" aria-label="Find a magnet">
      <div className="row related">
        <h2>{hidden?'Hidden magnets':'My magnets'}</h2>
        <Link href={hidden?'/?tab=fridge':'/?tab=fridge&hidden=1'}>
          {hidden?'Back to fridge':'Hidden magnets ('+hiddenCount+')'}
        </Link>
      </div>
      {hidden && <p>Restore a magnet anytime. Its photo, journal entry and rewards are still saved.</p>}
      <form method="get" className="journal-filter" key={link(1)}>
        <input type="hidden" name="tab" value="fridge"/>
        {hidden && <input type="hidden" name="hidden" value="1"/>}
        <label>Dish name<input type="search" name="dish" defaultValue={term} maxLength={120} placeholder="Find a dish"/></label>
        <label>Cooked on<input type="date" name="day" defaultValue={day||''}/></label>
        <label>Cuisine<select name="cuisine" defaultValue={cuisine}>
          <option value="">Any cuisine</option>
          {[...new Set([...entries.cuisines,cuisine].filter(Boolean))].map(c=><option value={c} key={c}>{c[0].toUpperCase()+c.slice(1)}</option>)}
        </select></label>
        <button>Search</button>
        {filtered && <Link href={'/?tab=fridge'+(hidden?'&hidden=1':'')}>Clear filters</Link>}
      </form>
    </section>}
    <FridgeDoor>
      {!userId && <p><Link href="/account">Sign in to see your fridge magnets</Link></p>}
      {userId && !error && <MagnetBoard key={userId+link(page)} userId={userId} firstPage={page===1}
        hidden={hidden} legacy={legacy} filtered={filtered}
        dishes={entries.data.slice(0,pageSize).map(({photo_path,...entry})=>({...entry,photo:photos.get(photo_path)}))}/>}
      {error && <p role="alert">Could not load the fridge. <Link href="/?tab=fridge">Try again</Link> before uploading.</p>}
      {entries.missingDetails && <p role="status">The fridge database update is needed to show ingredients and steps.</p>}
    </FridgeDoor>
    {userId && !error && (page>1 || more || total>0) && <nav className="pager" aria-label="Journal pages">
      {page>1 && <Link href={link(page-1)}>← Newer</Link>}
      <span>Page {page}{pages ? ' of '+pages+' · '+total+(total===1?' dish':' dishes') : ''}</span>
      {more && <Link href={link(page+1)}>Older →</Link>}
    </nav>}
  </>;
}
