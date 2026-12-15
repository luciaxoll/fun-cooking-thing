import { loadFridge, pendingPhotos } from '../lib/fridge.mjs';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { checkIn, saveCustomDish, updatePet } from './actions';
import FridgeDoor from '../components/FridgeDoor';
import MagnetBoard from '../components/MagnetBoard';
import PetViewer from '../components/PetViewer';
import { filters, labels, recipeQuery } from '../lib/catalog';
import { configured, database } from '../lib/supabase';

const publicRecipeQuery = recipeQuery.replace('source_notes,', '');
const pageSize = 12;
const decorationIcons = { 'Windowsill plant': '🪴', 'Teddy bear': '🧸', 'Picnic basket': '🧺' };

function Recipe({ recipe, signedIn }) {
  const tags = [...recipe.meals, ...recipe.cuisines.map(cuisine => cuisine === 'Other' ? recipe.other_cuisine || 'Other' : cuisine), ...recipe.goals];
  const nutrition = [
    recipe.servings + (recipe.servings === 1 ? ' serving' : ' servings'),
    recipe.calories == null ? null : recipe.calories + ' kcal per serving',
    recipe.protein == null ? null : recipe.protein + ' g protein per serving'
  ].filter(Boolean);
  return <article className="recipe">
    <h3>{recipe.title}</h3>
    {recipe.summary && <p>{recipe.summary}</p>}
    <ul className="tags">{tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
    <details>
      <summary>View recipe</summary>
      <p className="muted">{nutrition.join(' · ')}</p>
      <h4>Ingredients</h4><ul>{recipe.ingredients.map((line, index) => <li key={index}>{line}</li>)}</ul>
      <h4>Steps</h4><ol>{recipe.steps.map((line, index) => <li key={index}>{line}</li>)}</ol>
      <p>First-time reward <strong>{recipe.reward}</strong></p>
      {recipe.source_url ? <a href={recipe.source_url} rel="noreferrer">Recipe source{recipe.source_credit && ' · ' + recipe.source_credit}</a> : recipe.source_credit && <p>{recipe.source_credit}</p>}
      {signedIn ? <form action={checkIn} className="stack check-in">
        <input type="hidden" name="recipe" value={recipe.id} />
        <label>Dish photo <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
        <label>Cooking notes <textarea name="note" maxLength={500} placeholder="What would you try next time?" /></label>
        <button>Check in</button>
      </form> : <p><Link href="/account">Sign in to log this dish</Link></p>}
    </details>
  </article>;
}

function FilterForm({ selected }) {
  return <form method="get" className="filter">
    {Object.entries(filters).map(([kind, options]) => <label key={kind}>{labels[kind]}
      <select name={kind} defaultValue={selected[kind]}>
        <option value="">Any</option>
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
    </label>)}
    <input type="hidden" name="tab" value="cook" />
    <button>Filter recipes</button>
  </form>;
}

function PetRoom({ pet, assets, portrait, rewards }) {
  const asset = assets.find(candidate => candidate.id === pet?.asset_id);
  return <section className="card pet-room" aria-labelledby="room-heading">
    <h2 id="room-heading">{pet ? pet.name + '’s room' : 'Meet Mochi'}</h2>
    <div className="room-scene">
      <PetViewer asset={asset} portrait={portrait} expanded={pet?.room_level === 2} />
      {rewards.length > 0 && <div className="decorations" aria-hidden="true">
        {rewards.slice(0, 5).map(reward => <span key={reward.recipe_id} title={reward.label}>{decorationIcons[reward.label] ?? '🎁'}</span>)}
      </div>}
    </div>
    <p className="muted">{pet?.room_level === 2 ? 'Expanded room' : rewards.length + ' / 3 recipes to expand the room'}</p>
    {rewards.length > 0 && <ul className="tags">{rewards.map(reward => <li key={reward.recipe_id}>{reward.label}</li>)}</ul>}
    {pet && <details>
      <summary>Customize pet</summary>
      <form action={updatePet} className="stack">
        <input type="hidden" name="change" value="appearance" />
        <label>3D appearance <select name="appearance" defaultValue={pet.asset_id}>
          {assets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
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
    </details>}
  </section>;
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
  const tabs = [['pet', '🐾', 'Pet'], ['fridge', '🧲', 'Fridge'], ['cook', '🍳', 'Add dish'], ['shop', '🛍️', 'Shop']];
  const tab = tabs.some(([id]) => id === params.tab) ? params.tab : 'pet';
  const journal = Math.max(1, Math.min(10000, parseInt(params.journal, 10) || 1));
  const skip = (journal - 1) * pageSize;
  const empty = { data: null };
  const [profile, pet, assets, entries, rewards, owner] = user ? await Promise.all([
    client.from('profiles').select('goal').eq('user_id', user.id).single(),
    client.from('pets').select('name,asset_id,room_level,portrait_path').eq('user_id', user.id).single(),
    client.from('pet_assets').select('id,name,model_url,idle_clip').order('name'),
    tab === 'fridge' ? loadFridge(client, user.id, skip, pageSize) : empty,
    client.from('reward_grants').select('recipe_id,label').eq('user_id', user.id).order('label'),
    client.rpc('is_owner')
  ]) : [empty, empty, empty, empty, empty, empty];
  const selected = Object.fromEntries(Object.entries(filters).map(([kind, options]) => {
    const value = params[kind] ?? (kind === 'goals' ? profile.data?.goal : '');
    return [kind, options.includes(value) ? value : ''];
  }));
  let recipeResult = empty;
  if (client && tab === 'cook') {
    let query = client.from('recipes').select(publicRecipeQuery).eq('published', true).order('title');
    for (const [kind, option] of Object.entries(selected)) {
      if (option) query = query.contains(kind, [option]);
    }
    recipeResult = await query;
  }
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const week = monday.toISOString().slice(0, 10);
  const weekly = client && tab === 'cook'
    ? await client.from('recipes').select(publicRecipeQuery).eq('published', true).eq('recommended_week', week).order('title')
    : empty;
  const visibleEntries = (entries.data ?? []).slice(0, pageSize);
  const pending = user && tab === 'fridge' && journal === 1 && !entries.error
    ? await pendingPhotos(client, user.id) : [];
  const portraitPath = pet.data?.portrait_path;
  const paths = [...(pending ?? []), ...visibleEntries.map(entry => entry.photo_path), ...(portraitPath ? [portraitPath] : [])];
  const photos = client ? await signedPhotos(client, paths) : new Map();
  const journalLink = number => '/?' + new URLSearchParams({ tab: 'fridge', journal: String(number) }) + '#journal';

  return <>
    <header className="top">
      <Link className="brand" href="/">Little Kitchen</Link>
      <nav aria-label="Main navigation" className="row">
        {owner.data && <Link href="/owner">Owner dashboard</Link>}
        <Link href="/account">{user ? 'Account' : 'Sign in'}</Link>
      </nav>
    </header>
    <main className="tab-content">
      {tab === 'pet' && !user && <section className="intro">
        <h1>Cook a dish.<br />Grow a little home.</h1>
        <p>Try a recipe, log what you made, and earn something for your pet.</p>
      </section>}
      {typeof params.notice === 'string' && <p className="notice" role="status">{params.notice}</p>}
      {!ready && <p className="notice">Connect Supabase using the README instructions to enable accounts, recipes, and check-ins.</p>}
      {user && tab !== 'fridge' && [profile, pet, assets, rewards].some(result => result.error) && <p className="notice" role="alert">Some player data could not be loaded. Refresh to retry.</p>}
      {tab === 'pet' && <PetRoom pet={pet.data} assets={assets.data ?? []} portrait={photos.get(portraitPath)} rewards={rewards.data ?? []} />}
      {tab === 'cook' && <div className="workspace">
        <section className="card">
          <h2>Upload your own dish</h2>
          {user ? <form action={saveCustomDish} className="stack">
            <label>Dish name <input name="title" required maxLength={120} /></label>
            <label>Ingredients, one per line <textarea name="ingredients" maxLength={5000} /></label>
            <label>Steps, one per line <textarea name="steps" maxLength={5000} /></label>
            <label>Cooking notes <textarea name="note" maxLength={500} /></label>
            <label>Dish photo <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
            <button>Save to fridge</button>
          </form> : <Link href="/account">Sign in to add your dish</Link>}
        </section>
        <aside id="recipes" className="card" aria-labelledby="recipes-heading">
          <h2 id="recipes-heading">This week’s recommendations</h2>
          {weekly.error ? <p role="alert">Could not load weekly recommendations.</p> :
            !weekly.data?.length && <p>No recommendations this week.</p>}
          {weekly.data?.map(recipe => <Recipe key={recipe.id} recipe={recipe} signedIn={Boolean(user)} />)}
          <details>
          <summary>Browse all recipes</summary>
          {ready && <FilterForm selected={selected} />}
          {recipeResult.error && <p role="alert">Could not load recipes. Refresh to retry.</p>}
          {ready && !recipeResult.error && !recipeResult.data?.length && <p>No recipes match these filters.</p>}
          {recipeResult.data?.map(recipe => <Recipe key={recipe.id} recipe={recipe} signedIn={Boolean(user)} />)}
          </details>
        </aside>
      </div>}
      {tab === 'fridge' && <>
        <FridgeDoor>
          {!user && <Link href="/account">Sign in to see your fridge magnets</Link>}
          {user && !entries.error && <MagnetBoard key={user.id + ':' + journal} userId={user.id} firstPage={journal === 1}
            dishes={visibleEntries.map(({ photo_path, ...entry }) => ({ ...entry, photo: photos.get(photo_path) }))} />}
          {user && !entries.error && journal > 1 && !visibleEntries.length && <p>No more entries.</p>}
        {entries.error && <p role="alert">Could not load saved dishes. Refresh before uploading again.</p>}
        {entries.missingDetails && <p role="status">{visibleEntries.length ? 'Showing dishes without ingredients or steps.' : 'No saved dishes found on this page.'} Custom uploads need the fridge database update.</p>}
        </FridgeDoor>
        {(journal > 1 || entries.data?.length > pageSize) && <div className="row fridge-links">
          {journal > 1 && <Link href={journalLink(journal - 1)}>Newer dishes</Link>}
          {entries.data?.length > pageSize && <Link href={journalLink(journal + 1)}>Older dishes</Link>}
        </div>}
        {pending === null && <p role="alert">Could not check for unfinished uploads. Refresh to try again.</p>}
        {pending?.length > 0 && <section className="card journal">
          <h3>Unfinished uploads</h3>
          <p>These photos uploaded without a saved dish. {entries.missingDetails
            ? 'After the database update, refresh to finish saving.'
            : 'Add a name to save a photo as today’s check-in. You can save one dish per day.'}</p>
          <ul className="entries fridge">
            {pending.map(path => <li key={path} className="magnet">
              {photos.has(path) ? <img src={photos.get(path)} alt="Unfinished dish upload" /> : <p>Preview unavailable. Refresh to retry.</p>}
              {!entries.missingDetails && photos.has(path) && <form action={saveCustomDish} className="stack">
                <input type="hidden" name="existingPhoto" value={path} />
                <label>Dish name <input name="title" required maxLength={120} /></label>
                <details><summary>Recipe and notes</summary>
                  <label>Ingredients, one per line <textarea name="ingredients" maxLength={5000} /></label>
                  <label>Steps, one per line <textarea name="steps" maxLength={5000} /></label>
                  <label>Cooking notes <textarea name="note" maxLength={500} /></label>
                </details>
                <button>Save for today</button>
              </form>}
            </li>)}
          </ul>
        </section>}
      </>}
      {tab === 'shop' && <section className="card"><h2>Shop</h2><p>Pet accessories and room decor are coming soon.</p></section>}
    </main>
    <nav className="bottom-tabs" aria-label="Little Kitchen tabs">
      {tabs.map(([id, icon, label]) => <Link key={id} href={id === 'pet' ? '/' : '/?tab=' + id} aria-current={tab === id ? 'page' : undefined}>
        <span aria-hidden="true">{icon}</span>{label}
      </Link>)}
    </nav>
  </>;
}
