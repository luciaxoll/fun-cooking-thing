import DishUploadForm from '../components/DishUploadForm';
import { pendingPhotos } from '../lib/fridge.mjs';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { updatePet } from './actions';
import Journal from '../components/Journal';
import Recipes from '../components/Recipes';
import { fridgeFilters, journalPage, pageSize, recipes } from '../lib/library';
import Navigation from '../components/Navigation';
import Tour from '../components/Tour';
import Cottage from '../components/Cottage';
import Wardrobe from '../components/Wardrobe';
import { configured, database } from '../lib/supabase';

function PetSettings({ pet, assets, portrait, companion }) {
  const asset = assets.find(candidate => candidate.id === pet.asset_id);
  return <Wardrobe pet={pet} companion={companion} asset={asset} portrait={portrait}>
    <form action={updatePet} className="stack">
      <input type="hidden" name="change" value="appearance" />
      <label>3D appearance <select name="appearance" defaultValue={pet.asset_id}>
        {assets.map(item => <option key={item.id} value={item.id}>{item.model_url ? item.name : item.name + ' (capybara)'}</option>)}
      </select></label>
      <button>Save appearance</button>
    </form>
    <form action={updatePet} className="stack">
      <input type="hidden" name="change" value="portrait" />
      {portrait && <img className="portrait" src={portrait} alt="Your pet portrait" />}
      <label>Custom portrait <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
      <button>Save portrait</button>
    </form>
    {portrait && <form action={updatePet}><button className="secondary" name="change" value="reset">Remove portrait</button></form>}
  </Wardrobe>;
}

async function signedPhotos(client, paths) {
  if (!paths.length) return new Map();
  const { data } = await client.storage.from('player-photos').createSignedUrls(paths, 3600);
  return new Map((data ?? []).filter(item => item.signedUrl).map(item => [item.path, item.signedUrl]));
}

export default async function Home({ searchParams }) {
  const params = await searchParams;
  // Supabase's default confirmation email returns the PKCE code to Site URL.
  if (typeof params.code === 'string' && params.code) {
    redirect('/auth/callback?' + new URLSearchParams({ code: params.code }));
  }
  if (typeof params.error === 'string') {
    redirect('/account?notice=' + encodeURIComponent('The confirmation link is invalid or expired.'));
  }
  const ready = configured();
  const client = ready ? await database() : null;
  const { data: { user } } = client ? await client.auth.getUser() : { data: {} };
  const tab = ['fridge','cook','shop'].includes(params.tab) ? params.tab : 'pet';
  const options = fridgeFilters(params);
  const empty = { data: null };
  const [profile, pet, assets, entries, owner, shop, companion, journey] = user ? await Promise.all([
    client.from('profiles').select('goal').eq('user_id', user.id).single(),
    client.from('pets').select('name,asset_id,room_level,portrait_path').eq('user_id', user.id).single(),
    client.from('pet_assets').select('id,name,model_url,idle_clip').order('name'),
    tab === 'fridge' ? journalPage(client,user.id,options) : empty,
    client.rpc('is_owner'),
    tab === 'pet' || tab === 'shop' ? client.rpc('pet_shop') : empty,
    client.rpc('pet_companion'),
    tab === 'pet' ? client.rpc('cooking_progress')
      : tab === 'cook' || tab === 'fridge' ? client.from('check_ins').select('meal_tags,cuisine_tags').eq('user_id',user.id).limit(0) : empty
  ]) : [empty, empty, empty, empty, empty, empty, empty, empty];
  const progress = user && tab === 'pet' && !journey.data ? await client.rpc('recipe_progress') : empty;
  const library = client && tab==='cook' ? await recipes(client,user,params,profile.data?.goal) : null;
  const visibleEntries = (entries.data ?? []).slice(0, pageSize);
  const pending = user && tab === 'fridge' && entries.page === 1 && (!options.hidden_only || entries.legacy) && !entries.error
    ? await pendingPhotos(client, user.id, params.after) : { items:[] };
  const asset = assets.data?.find(asset => asset.id === pet.data?.asset_id);
  const buddy = { tagsEnabled:Boolean(journey.data), name:pet.data?.name ?? 'Mochi', item:companion.data?.outfit ?? companion.data?.equipped ?? '', asset };
  const portraitPath = pet.data?.portrait_path;
  const paths = [...(pending?.items ?? []).map(item => item.photo_path), ...visibleEntries.map(entry => entry.photo_path), ...(portraitPath ? [portraitPath] : [])];
  const photos = client ? await signedPhotos(client, paths) : new Map();
  return <>
    <header className="top">
      <Link className="brand" href="/">Little Kitchen</Link>
      <nav aria-label="Main navigation" className="row">
        {owner.data && <Link href="/owner">Owner dashboard</Link>}
        <Link href="/account">{user ? 'Account' : 'Sign in'}</Link>
      </nav>
    </header>
    <main className="tab-content">
      {typeof params.notice === 'string' && <p className="notice" role="status">{params.notice}</p>}
      {!ready && <p className="notice">Connect Supabase using the README instructions to enable accounts, recipes, and check-ins.</p>}
      {user && tab !== 'fridge' && [profile, pet, assets, progress].some(result => result.error) && <p className="notice" role="alert">Some player data could not be loaded. Refresh to retry.</p>}
      {tab==='pet' && user && pet.data && <Tour key={user.id} userId={user.id} name={pet.data.name} item={buddy.item} first={shop.data?.dishes===0}/>}
      {(tab === 'pet' || tab === 'shop') && <Cottage
        key={JSON.stringify([user?.id, tab, shop.data?.owned, shop.data?.variants, params.notice])}
        signedIn={Boolean(user)} shopping={tab === 'shop'} shop={shop.data}
        pet={pet.data} asset={asset} companion={companion.data}
        portrait={photos.get(portraitPath)} dishProgress={progress.data} journey={journey.data}>
        {pet.data && <PetSettings companion={companion.data} pet={pet.data} assets={assets.data ?? []} portrait={photos.get(portraitPath)} />}
      </Cottage>}
      {tab === 'cook' && <div className="workspace">
        <section className="card">
          <div className="row related upload-heading">
            <h2>Add your dish</h2>
            {library && <a href="#recipes">Explore recipes ↓</a>}
          </div>
          <p className="muted">Earn 5 points per dish. No daily limit, and repeats are welcome.</p>
          {user ? <DishUploadForm buddy={buddy} /> : <Link href="/account">Sign in to add your dish</Link>}
        </section>
        {library && <Recipes library={library} userId={user?.id} buddy={buddy} />}
      </div>}
      {tab === 'fridge' && <>
        <Journal entries={entries} options={options} userId={user?.id} photos={photos}/>
        {pending === null && <p role="alert">Could not check for unfinished uploads. Refresh to try again.</p>}
        {(pending?.items.length > 0 || pending?.cursor) && <section id="unfinished" className="card journal">
          <h3>Unfinished uploads</h3>
          <p>These photos have no saved dish. {entries.missingDetails
            ? 'Refresh after the database update to finish saving.'
            : 'Name a photo to save it as a custom dish.'}</p>
          {pending.legacy && <p role="status">Install the recovery update to enable discard and pagination.</p>}
          <ul className="recovery-list">
            {pending.items.map(({photo_path:path, discarding, possible_copy}) => <li key={path}>
              {entries.missingDetails || !photos.has(path)
                ? photos.has(path) ? <img src={photos.get(path)} alt="Unfinished dish upload" /> : <p>Preview unavailable. Refresh to retry.</p>
                : <DishUploadForm buddy={buddy} recovery={{ path, url:photos.get(path), discarding, possibleCopy:possible_copy }} canDiscard={!pending.legacy} />}
            </li>)}
          </ul>
          <nav className="row" aria-label="Unfinished uploads">
            {pending.cursor && <Link href="/?tab=fridge#unfinished">First uploads</Link>}
            {pending.next && <Link href={'/?tab=fridge&after=' + encodeURIComponent(pending.next) + '#unfinished'}>More uploads</Link>}
          </nav>
        </section>}
      </>}
    </main>
    <Navigation active={tab}/>
  </>;
}
