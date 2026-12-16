import { randomUUID } from 'node:crypto';
import { loadFridge, pendingPhotos } from '../lib/fridge.mjs';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { checkIn, saveCustomDish, updatePet } from './actions';
import FridgeDoor from '../components/FridgeDoor';
import MagnetBoard from '../components/MagnetBoard';
import Cottage from '../components/Cottage';
import PetViewer from '../components/PetViewer';
import { filters, labels, recipeQuery } from '../lib/catalog';
import { configured, database } from '../lib/supabase';

const publicRecipeQuery = recipeQuery.replace('source_notes,', '');
const pageSize = 12;

function publishedRecipes(client, user) {
  const fields = user ? publicRecipeQuery + ',check_ins(id)' : publicRecipeQuery;
  const query = client.from('recipes').select(fields).eq('published', true).order('title');
  return user ? query.eq('check_ins.user_id', user.id).limit(1, { referencedTable: 'check_ins' }) : query;
}

function Recipe({ recipe, signedIn }) {
  const completed = recipe.recommended_week && recipe.check_ins?.length > 0;
  const tags = [...recipe.meals, ...recipe.cuisines.map(cuisine => cuisine === 'Other' ? recipe.other_cuisine || 'Other' : cuisine), ...recipe.goals];
  const nutrition = [
    recipe.servings + (recipe.servings === 1 ? ' serving' : ' servings'),
    recipe.calories == null ? null : recipe.calories + ' kcal per serving',
    recipe.protein == null ? null : recipe.protein + ' g protein per serving'
  ].filter(Boolean);
  return <article className="recipe">
    <h3>{recipe.title}</h3>
    {completed && <small>✓ Checked in</small>}
    {recipe.summary && <p>{recipe.summary}</p>}
    <ul className="tags">{tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
    <details>
      <summary>View recipe</summary>
      <p className="muted">{nutrition.join(' · ')}</p>
      <h4>Ingredients</h4><ul>{recipe.ingredients.map((line, index) => <li key={index}>{line}</li>)}</ul>
      <h4>Steps</h4><ol>{recipe.steps.map((line, index) => <li key={index}>{line}</li>)}</ol>
      {recipe.source_url ? <a href={recipe.source_url} rel="noreferrer">Recipe source{recipe.source_credit && ' · ' + recipe.source_credit}</a> : recipe.source_credit && <p>{recipe.source_credit}</p>}
      {completed ? <p>You’ve already checked in this recommendation. You can still cook it and upload your own version.</p>
      : signedIn ? <form action={checkIn} className="stack check-in">
        <input type="hidden" name="submissionId" value={randomUUID()} />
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

function PetSettings({ pet, assets, portrait }) {
  const asset = assets.find(candidate => candidate.id === pet.asset_id);
  return <details className="pet-settings">
    <summary>Customize pet</summary>
    <PetViewer asset={asset} portrait={portrait} expanded={pet.room_level === 2} />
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
  </details>;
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
  const [profile, pet, assets, entries, progress, owner, shop] = user ? await Promise.all([
    client.from('profiles').select('goal').eq('user_id', user.id).single(),
    client.from('pets').select('name,asset_id,room_level,portrait_path').eq('user_id', user.id).single(),
    client.from('pet_assets').select('id,name,model_url,idle_clip').order('name'),
    tab === 'fridge' ? loadFridge(client, user.id, skip, pageSize) : empty,
    tab === 'pet' ? client.rpc('recipe_progress') : empty,
    client.rpc('is_owner'),
    tab === 'pet' || tab === 'shop' ? client.rpc('pet_shop') : empty
  ]) : [empty, empty, empty, empty, empty, empty, empty];
  const selected = Object.fromEntries(Object.entries(filters).map(([kind, options]) => {
    const value = params[kind] ?? (kind === 'goals' ? profile.data?.goal : '');
    return [kind, options.includes(value) ? value : ''];
  }));
  let recipeResult = empty;
  if (client && tab === 'cook') {
    let query = publishedRecipes(client, user);
    for (const [kind, option] of Object.entries(selected)) {
      if (option) query = query.contains(kind, [option]);
    }
    recipeResult = await query;
  }
  const monday = new Date();
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const week = monday.toISOString().slice(0, 10);
  const weekly = client && tab === 'cook'
    ? await publishedRecipes(client, user).eq('recommended_week', week)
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
      {typeof params.notice === 'string' && <p className="notice" role="status">{params.notice}</p>}
      {!ready && <p className="notice">Connect Supabase using the README instructions to enable accounts, recipes, and check-ins.</p>}
      {user && tab !== 'fridge' && [profile, pet, assets, progress].some(result => result.error) && <p className="notice" role="alert">Some player data could not be loaded. Refresh to retry.</p>}
      {(tab === 'pet' || tab === 'shop') && <Cottage
        key={JSON.stringify([user?.id, tab, shop.data?.owned, params.notice])}
        signedIn={Boolean(user)} shopping={tab === 'shop'} shop={shop.data}
        pet={pet.data} asset={assets.data?.find(asset => asset.id === pet.data?.asset_id)}
        portrait={photos.get(portraitPath)} dishProgress={progress.data}>
        {pet.data && <PetSettings pet={pet.data} assets={assets.data ?? []} portrait={photos.get(portraitPath)} />}
      </Cottage>}
      {tab === 'cook' && <div className="workspace">
        <section className="card">
          <h2>Upload your own dish</h2>
          <p className="muted">Upload as many dishes as you like, including repeats. Each dish earns 5 points.</p>
          {user ? <form action={saveCustomDish} className="stack">
            <input type="hidden" name="submissionId" value={randomUUID()} />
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
          <p className="muted">Check in each recommended recipe once to earn 5 points.</p>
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
            : 'Name each dish to save it to your fridge.'}</p>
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
                <button>Save to fridge</button>
              </form>}
            </li>)}
          </ul>
        </section>}
      </>}
    </main>
    <nav className="bottom-tabs" aria-label="Little Kitchen tabs">
      {tabs.map(([id, icon, label]) => <Link key={id} href={id === 'pet' ? '/' : '/?tab=' + id} aria-current={tab === id ? 'page' : undefined}>
        <span aria-hidden="true">{icon}</span>{label}
      </Link>)}
    </nav>
  </>;
}
