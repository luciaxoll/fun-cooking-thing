'use server';

import { inspectPhoto } from '../lib/photos.mjs';
import { furniture } from '../lib/furniture.mjs';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { filters, lines, art, difficulties } from '../lib/catalog';
import { database } from '../lib/supabase';

function notice(path, message) {
  redirect(path + (path.includes('?') ? '&notice=' : '?notice=') + encodeURIComponent(message));
}

function field(form, name) {
  return String(form.get(name) ?? '').trim();
}

async function session() {
  const client = await database();
  const { data: { user } } = await client.auth.getUser();
  if (!user) notice('/account', 'Sign in to continue.');
  return { client, user };
}

export async function authenticate(form) {
  const client = await database();
  const email = field(form, 'email');
  const password = String(form.get('password') ?? '');
  if (form.get('mode') === 'register') {
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) notice('/account', 'Could not create your account. Check the email address and use at least eight characters for your password.');
    if (data.session) redirect('/');
    notice('/account', 'Check your email for a confirmation link. Open it in this browser.');
  }

  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) notice('/account', 'Sign-in failed. Check your credentials and confirm your email.');
  redirect('/');
}

export async function signOut() {
  const client = await database();
  const { error } = await client.auth.signOut({ scope: 'local' });
  if (error) notice('/', 'Could not sign out. Try again.');
  redirect('/');
}

async function savePortrait(client, user, form) {
  const file = form.get('photo');
  const { error: invalid, extension } = await inspectPhoto(file);
  if (invalid) notice('/', invalid);
  const path = user.id + '/portraits/' + randomUUID() + '.' + extension;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error } = await client.storage.from('player-photos').upload(path, bytes, { contentType: file.type, upsert: false });
  if (error) notice('/', 'Could not upload your portrait. Try again.');
  return path;
}

export async function furnishPet(form) {
  const { client } = await session();
  const item = furniture.find(entry => entry.id === field(form, 'piece'));
  const operation = field(form, 'operation');
  if (!item || !['buy', 'place', 'store', 'style'].includes(operation)) notice('/?tab=shop', 'Choose a furniture item.');
  const finish = field(form, 'finish') || 'original';
  if (!item.variants.some(v => v.id === finish)) notice('/?tab=shop', 'Choose an available color.');
  const args = { piece: item.id, operation };
  const { data, error } = operation === 'style' || (operation === 'buy' && finish !== 'original')
    ? await client.rpc('style_furniture', { ...args, finish })
    : await client.rpc('furnish_pet', args);
  if (error) notice('/?tab=shop', 'Could not confirm that change. Check your collection before trying again.');
  revalidatePath('/');
  if (data === 'styled') notice(form.get('shop') ? '/?tab=shop' : '/', item.name + ' color saved.');
  if (data === 'invalid') notice('/?tab=shop', 'That color is unavailable. Choose another.');
  if (data === 'insufficient') notice('/?tab=shop', 'You need more points for that item.');
  if (data === 'owned') notice('/?tab=shop', 'You already own that item.');
  if (data === 'unowned') notice('/?tab=shop', 'Buy this item before placing it.');
  if (data === 'store') notice('/', item.name + ' put away. Find it under My furniture.');
  if (data === 'place' || data === 'bought') notice('/', item.name + ' placed in your room!');
  notice('/?tab=shop', 'Could not update your room. Refresh to try again.');
}

export async function updatePreferences(form) {
  const { client } = await session();
  const timezone = field(form, 'timezone');
  try { new Intl.DateTimeFormat('en', { timeZone: timezone }); }
  catch { notice('/account', 'Enter a timezone such as America/Los_Angeles.'); }
  const preference = field(form, 'goal');
  const { error } = await client.rpc('save_preferences', {
    zone: timezone, preference: filters.goals.includes(preference) ? preference : null
  });
  notice('/account', error ? 'Could not save preferences.' : 'Preferences saved.');
}

export async function updatePet(form) {
  const { client, user } = await session();
  const change = field(form, 'change');
  if (!['appearance', 'portrait', 'reset'].includes(change)) notice('/', 'Choose a pet change.');
  const { data: pet } = await client.from('pets').select('portrait_path').eq('user_id', user.id).maybeSingle();
  const portrait = change === 'portrait' ? await savePortrait(client, user, form) : null;
  const { error } = await client.rpc('save_pet', {
    change, appearance: field(form, 'appearance') || null, portrait
  });
  if (error) notice('/', 'Could not save the pet appearance.');
  if (change !== 'appearance' && pet?.portrait_path && pet.portrait_path !== portrait) {
    // Previous files are allowed to be removed once they are no longer referenced.
    await client.storage.from('player-photos').remove([pet.portrait_path]);
  }
  notice('/', 'Pet appearance saved.');
}

function httpsUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return parsed.href;
  } catch {}
  notice('/owner', 'Use a valid HTTPS URL.');
}

async function ownerSession() {
  const auth = await session();
  const { data, error } = await auth.client.rpc('is_owner');
  if (error || !data) notice('/', 'The owner dashboard requires owner access.');
  return auth.client;
}

export async function saveRecipe(form) {
  const client = await ownerSession();
  const id = field(form, 'id');
  const title = field(form, 'title');
  const ingredients = lines(form.get('ingredients'));
  const steps = lines(form.get('steps'));
  if (!title || !ingredients.length || !steps.length) notice('/owner', 'Add a title, ingredients and steps.');
  const tags = Object.fromEntries(Object.entries(filters).map(([key, options]) => [
    key, options.filter(option => form.getAll(key).includes(option))
  ]));
  const number = key => field(form, key) ? Number(field(form, key)) : null;
  const recipe = {
    title, ingredients, steps, ...tags,
    summary: field(form, 'summary'),
    servings: number('servings'), calories: number('calories'), protein: number('protein'),
    other_cuisine: tags.cuisines.includes('Other') ? field(form, 'other_cuisine') : '',
    source_url: httpsUrl(field(form, 'source_url')),
    source_credit: field(form, 'source_credit'), source_notes: field(form, 'source_notes'),
    recommended_week: field(form, 'recommended_week') || null,
    published: form.get('mode') === 'publish'
  };
  if (form.has('illustration')) {
    const illustration = field(form,'illustration');
    const difficulty = field(form,'difficulty') || null;
    if (!Object.hasOwn(art,illustration) || (difficulty && !difficulties.includes(difficulty))) {
      notice('/owner','Choose a recipe illustration and difficulty.');
    }
    Object.assign(recipe, { illustration, difficulty, prep_minutes:number('prep_minutes'), cook_minutes:number('cook_minutes') });
  }
  const query = client.from('recipes');
  const { error } = await (id ? query.update(recipe).eq('id', id) : query.insert(recipe)).select('id').single();
  notice('/owner', error ? 'Could not save the recipe. Check the required fields and numeric values.' : 'Recipe saved.');
}

export async function addAppearance(form) {
  const client = await ownerSession();
  const name = field(form, 'name');
  const model_url = httpsUrl(field(form, 'model_url'));
  if (!name || !model_url) notice('/owner', 'Add a name and a public HTTPS model URL.');
  const { error } = await client.from('pet_assets').insert({
    name, model_url, idle_clip: field(form, 'idle_clip') || null
  });
  notice('/owner', error ? 'Could not add the appearance.' : 'Appearance added to the pet room.');
}

export async function stylePet(_previous, form) {
  const { client } = await session();
  const pet_name = field(form, 'pet_name');
  const outfit = form.getAll('accessory');
  if (!pet_name || pet_name.length > 32 || outfit.length > 4 || outfit.some(id=>typeof id !== 'string' || id.length>32)) {
    return { error: 'Enter a name of up to 32 characters and choose an outfit.' };
  }
  const { data, error } = form.has('layered')
    ? await client.rpc('dress_pet', { pet_name, outfit })
    : await client.rpc('style_pet', { pet_name, accessory:outfit[0] ?? '' });
  if (error || !data) return { error: 'Could not save. Check your name and choose an unlocked accessory.' };
  revalidatePath('/');
  return { saved: true };
}
